import { Readability } from "@mozilla/readability";
import TurndownService from "turndown";
// @ts-expect-error — no types published for the gfm plugin
import { gfm } from "turndown-plugin-gfm";
import type { MarkdownChunk, MarkdownOptions, MarkdownResult } from "./protocol";

function makeTurndown(): TurndownService {
  const td = new TurndownService({
    headingStyle: "atx",
    codeBlockStyle: "fenced",
    bulletListMarker: "-",
    emDelimiter: "_",
    hr: "---",
    linkStyle: "inlined",
  });
  td.use(gfm);
  td.remove(["script", "style", "noscript", "iframe", "svg", "canvas", "button", "form"] as any);
  // Fenced code that keeps the language from class="language-xxx" / "lang-xxx" / highlight.js wrappers.
  td.addRule("fencedCodeWithLang", {
    filter: (node) => node.nodeName === "PRE",
    replacement: (_content, node) => {
      const el = node as HTMLElement;
      const code = el.querySelector("code") ?? el;
      const cls = `${code.className} ${el.className}`;
      const lang = /(?:language|lang)-([\w+#-]+)/.exec(cls)?.[1] ?? "";
      const text = (code.textContent ?? "").replace(/\n$/, "");
      const fence = text.includes("```") ? "~~~~" : "```";
      return `\n\n${fence}${lang}\n${text}\n${fence}\n\n`;
    },
  });
  // Images → keep alt text, drop data URIs (token bloat).
  td.addRule("lean-img", {
    filter: "img",
    replacement: (_c, node) => {
      const el = node as HTMLImageElement;
      const alt = (el.getAttribute("alt") ?? "").trim();
      const src = el.getAttribute("src") ?? "";
      if (!src || src.startsWith("data:")) return alt ? `[image: ${alt}]` : "";
      return `![${alt}](${el.src || src})`;
    },
  });
  return td;
}

/** Semantic cleaner: kills empty links, nav cruft, collapses blank lines, strips tracking params. */
export function cleanMarkdown(md: string): string {
  return md
    .replace(/\[\s*\]\([^)]*\)/g, "")
    .replace(/(\?|&)(utm_[a-z]+|fbclid|gclid)=[^)&\s]*/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Split markdown at headings into chunks ≤ chunkSize, carrying the heading path for context. Never splits inside code fences. */
export function chunkMarkdown(md: string, chunkSize = 2000): MarkdownChunk[] {
  const lines = md.split("\n");
  const chunks: MarkdownChunk[] = [];
  const path: string[] = [];
  let buf: string[] = [];
  let heading = "";
  let inFence = false;
  const flush = () => {
    const text = buf.join("\n").trim();
    if (text) chunks.push({ id: `c${chunks.length + 1}`, heading, path: [...path], text, chars: text.length });
    buf = [];
  };
  for (const line of lines) {
    if (/^(```|~~~~)/.test(line)) inFence = !inFence;
    const h = !inFence && /^(#{1,6})\s+(.*)$/.exec(line);
    if (h) {
      flush();
      const level = h[1].length;
      path.length = level - 1;
      path[level - 1] = h[2].trim();
      heading = h[2].trim();
    } else if (!inFence && buf.join("\n").length + line.length > chunkSize && line.trim() === "") {
      flush();
    }
    buf.push(line);
    if (!inFence && buf.join("\n").length > chunkSize * 1.5) flush();
  }
  flush();
  return chunks;
}

export function toMarkdown(doc: Document, opts: MarkdownOptions = {}): MarkdownResult {
  const td = makeTurndown();
  let html = "";
  let title = doc.title;
  let byline: string | null | undefined = null;
  if (opts.selector) {
    html = Array.from(doc.querySelectorAll(opts.selector))
      .map((e) => e.outerHTML)
      .join("\n");
  } else if ((opts.mode ?? "article") === "article") {
    try {
      const article = new Readability(doc.cloneNode(true) as Document, { keepClasses: true }).parse();
      if (article?.content && (article.textContent?.length ?? 0) > 200) {
        html = article.content;
        title = article.title || title;
        byline = article.byline;
      }
    } catch {
      /* fall through to full page */
    }
  }
  if (!html) {
    const clone = (doc.body ?? doc.documentElement).cloneNode(true) as HTMLElement;
    clone
      .querySelectorAll("script,style,noscript,template,#__pandaforge_overlay,#__pandaforge_agent_feedback")
      .forEach((n) => n.remove());
    html = clone.innerHTML;
  }
  const body = cleanMarkdown(td.turndown(html));
  const markdown = title && !body.startsWith("# ") ? `# ${title}\n\n${body}` : body;
  return {
    url: doc.location?.href ?? "",
    title,
    byline,
    markdown,
    chunks: chunkMarkdown(markdown, opts.chunkSize ?? 2000),
  };
}
