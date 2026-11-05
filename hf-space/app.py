"""
🐼 PandaForge // Hugging Face Space
Headless Playwright Chromium wrapped in Gradio: snapshot (ARIA tree), markdown, screenshot.
Every Gradio endpoint is also callable via the Gradio API / MCP (launch(mcp_server=True) when gradio[mcp] is installed).
"""
from __future__ import annotations

import asyncio
import base64
import ipaddress
import os
import socket
import tempfile
from urllib.parse import urlparse

import gradio as gr
from markdownify import markdownify as html_to_md
from playwright.async_api import Browser, async_playwright
from readability import Document

_pw = None
_browser: Browser | None = None
_lock = asyncio.Lock()

CSS = """
body, .gradio-container { background: radial-gradient(ellipse at 20% 0%, #2a0035, transparent 55%), #07000d !important; color: #e9e3ff; }
h1 { color: #fff; letter-spacing: 4px; text-shadow: 0 0 10px #ff2bd6, 0 0 22px #b14bff; font-family: ui-monospace, monospace; }
button.primary { background: #12001c !important; border: 1px solid #ff2bd6 !important; box-shadow: 0 0 12px #ff2bd666; font-family: ui-monospace, monospace; letter-spacing: 2px; }
"""


def _check_url(url: str) -> str:
    """Basic SSRF guard: public http(s) only (Spaces are public)."""
    if not url.startswith(("http://", "https://")):
        url = "https://" + url
    host = urlparse(url).hostname or ""
    if os.environ.get("PANDAFORGE_ALLOW_PRIVATE") != "1":
        try:
            for info in socket.getaddrinfo(host, None):
                ip = ipaddress.ip_address(info[4][0])
                if ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved:
                    raise gr.Error(f"refusing private address {ip}")
        except socket.gaierror as e:
            raise gr.Error(f"cannot resolve {host}: {e}") from e
    return url


async def _get_browser() -> Browser:
    global _pw, _browser
    async with _lock:
        if _browser is None or not _browser.is_connected():
            _pw = await async_playwright().start()
            _browser = await _pw.chromium.launch(headless=True, args=["--no-sandbox"])
    return _browser


async def _with_page(url: str, fn, full_page: bool = False):
    url = _check_url(url)
    browser = await _get_browser()
    ctx = await browser.new_context(viewport={"width": 1366, "height": 900})
    try:
        page = await ctx.new_page()
        await page.goto(url, wait_until="domcontentloaded", timeout=45000)
        try:
            await page.wait_for_load_state("networkidle", timeout=5000)
        except Exception:
            pass
        return await fn(page)
    finally:
        await ctx.close()


async def snapshot(url: str) -> str:
    """Accessibility (ARIA) snapshot of the page as YAML — the same shape agents use to pick elements."""
    async def run(page):
        title = await page.title()
        tree = await page.locator("body").aria_snapshot()
        return f"# {title}\n{page.url}\n\n{tree}"
    return await _with_page(url, run)


async def markdown(url: str, article_only: bool = True) -> str:
    """Clean LLM-ready Markdown (Readability main content → markdownify, tables and code kept)."""
    async def run(page):
        html = await page.content()
        title = await page.title()
        if article_only:
            doc = Document(html)
            title = doc.short_title() or title
            html = doc.summary(html_partial=True)
        md = html_to_md(html, heading_style="ATX", code_language_callback=lambda el: (el.get("class") or [""])[0].replace("language-", ""), strip=["script", "style"])
        lines = [l.rstrip() for l in md.splitlines()]
        out, blank = [], 0
        for l in lines:
            blank = blank + 1 if not l else 0
            if blank < 2:
                out.append(l)
        return f"# {title}\n\n" + "\n".join(out).strip()
    return await _with_page(url, run)


async def screenshot(url: str, full_page: bool = False):
    """PNG screenshot (viewport or full page). Returns a filepath for Gradio + base64 for API callers."""
    async def run(page):
        png = await page.screenshot(full_page=full_page, type="png")
        fd, path = tempfile.mkstemp(prefix="pandaforge-", suffix=".png")
        with os.fdopen(fd, "wb") as f:
            f.write(png)
        return path, f"{len(png)} bytes · base64 prefix {base64.b64encode(png[:24]).decode()}…"
    return await _with_page(url, run)


with gr.Blocks(title="PandaForge") as demo:
    gr.Markdown("# 🐼 PANDAFORGE\nGore-neon panda necromancer · headless Chromium on Hugging Face. Snapshot · Markdown · Screenshot.")
    url = gr.Textbox(label="URL", value="https://example.com")
    with gr.Tab("Snapshot"):
        b1 = gr.Button("SNAPSHOT", variant="primary")
        o1 = gr.Code(label="ARIA snapshot", language="yaml")
        b1.click(snapshot, inputs=url, outputs=o1, api_name="snapshot")
    with gr.Tab("Markdown"):
        art = gr.Checkbox(label="Article only (Readability)", value=True)
        b2 = gr.Button("MARKDOWN", variant="primary")
        o2 = gr.Code(label="Markdown", language="markdown")
        b2.click(markdown, inputs=[url, art], outputs=o2, api_name="markdown")
    with gr.Tab("Screenshot"):
        fp = gr.Checkbox(label="Full page", value=False)
        b3 = gr.Button("SCREENSHOT", variant="primary")
        o3 = gr.Image(label="Screenshot", type="filepath")
        o3b = gr.Textbox(label="info")
        b3.click(screenshot, inputs=[url, fp], outputs=[o3, o3b], api_name="screenshot")


if __name__ == "__main__":
    kwargs = dict(server_name="0.0.0.0", server_port=int(os.environ.get("PORT", 7860)))
    try:  # Gradio ≥6 takes css at launch(); older versions at Blocks()
        demo.launch(css=CSS, mcp_server=os.environ.get("GRADIO_MCP_SERVER") == "1", **kwargs)
    except TypeError:
        demo.launch(**kwargs)
