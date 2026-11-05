#!/usr/bin/env python3
"""
Drive the PandaForge bridge from Python with zero dependencies (HTTP API).
  PANDAFORGE_URL=http://localhost:8787 PANDAFORGE_TOKEN=... python3 examples/python_agent.py https://example.com
For streaming events use the WebSocket API at /ws (e.g. `pip install websockets`), see node-ws-agent.mjs for the protocol.
"""
import base64
import json
import os
import re
import sys
import urllib.request

BASE = os.environ.get("PANDAFORGE_URL", "http://localhost:8787").rstrip("/")
TOKEN = os.environ.get("PANDAFORGE_TOKEN", "")


def call(cmd: str, **args):
    req = urllib.request.Request(
        f"{BASE}/api/command",
        data=json.dumps({"cmd": cmd, "args": args}).encode(),
        headers={"content-type": "application/json", **({"authorization": f"Bearer {TOKEN}"} if TOKEN else {})},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=90) as r:
            body = json.load(r)
    except urllib.error.HTTPError as e:
        body = json.load(e)
    if not body.get("ok"):
        raise RuntimeError(f"{cmd}: {body.get('error')}")
    return body["result"]


def main():
    url = sys.argv[1] if len(sys.argv) > 1 else "https://example.com"
    print("🐼 navigate", call("navigate", url=url))
    snap = call("snapshot", interactiveOnly=True)
    print(f"\n{snap['text']}\n")
    md = call("markdown", mode="article")
    print(f"📝 {len(md['markdown'])} chars of markdown, {len(md['chunks'])} chunks")
    for c in md["chunks"][:3]:
        print(f"   · {' › '.join(c['path']) or '(intro)'}: {c['text'][:80]!r}")
    shot = call("screenshot", kind="annotated")
    with open("pandaforge-py.png", "wb") as f:
        f.write(base64.b64decode(shot["base64"]))
    print("📸 pandaforge-py.png")
    first_link = re.search(r'- link "([^"]+)" \[ref=(@e\d+)\]', snap["text"])
    if first_link:
        print(f"🖱  clicking {first_link.group(1)!r} ({first_link.group(2)})", call("click", ref=first_link.group(2)))
    har = call("har_export")
    with open("pandaforge-py.har", "w") as f:
        json.dump(har, f, indent=2)
    print(f"🌐 HAR with {len(har['log']['entries'])} entries → pandaforge-py.har")


if __name__ == "__main__":
    main()
