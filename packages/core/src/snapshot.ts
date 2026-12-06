import { INTERACTIVE_ROLES, isInteractive, isVisible, nameOf, roleOf } from "./aria";
import type { SnapshotNode, SnapshotOptions, SnapshotResult } from "./protocol";
import type { RefRegistry } from "./refs";

const SKIP = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE", "HEAD", "META", "LINK", "BASE"]);
const LEAF_TEXT_ROLES = new Set(["heading", "paragraph", "listitem", "cell", "columnheader", "label", "code", "option"]);
const REF_ROLES = new Set([...INTERACTIVE_ROLES, "heading", "img", "dialog", "form", "table", "iframe", "video"]);
const INTERACTIVE_DESC = "a[href],button,input,select,textarea,summary,[role],[tabindex],[contenteditable=''],[contenteditable='true']";

const clip = (s: string, n: number) => {
  const t = s.replace(/\s+/g, " ").trim();
  return t.length > n ? t.slice(0, n - 1) + "…" : t;
};

export function takeSnapshot(doc: Document, refs: RefRegistry, opts: SnapshotOptions = {}): SnapshotResult {
  const maxNodes = opts.maxNodes ?? 2000;
  const includeHidden = opts.includeHidden ?? false;
  let count = 0;
  let truncated = false;

  const walkChildren = (parent: Node): SnapshotNode[] => {
    const out: SnapshotNode[] = [];
    const kids: Node[] = [];
    const host = parent as Element;
    if (host.shadowRoot) kids.push(...Array.from(host.shadowRoot.childNodes));
    kids.push(...Array.from(parent.childNodes));
    if ((host as Element).tagName === "SLOT") kids.push(...(host as HTMLSlotElement).assignedNodes());
    for (const n of kids) {
      if (count >= maxNodes) {
        truncated = true;
        break;
      }
      if (n.nodeType === 3) {
        if (opts.interactiveOnly) continue;
        const t = clip(n.textContent ?? "", 300);
        if (t) {
          out.push({ role: "text", tag: "#text", name: t });
          count++;
        }
      } else if (n.nodeType === 1) {
        out.push(...walk(n as Element));
      }
    }
    return mergeText(out);
  };

  const walk = (el: Element): SnapshotNode[] => {
    if (SKIP.has(el.tagName)) return [];
    if (el.id === "__pandaforge_overlay" || el.id === "__pandaforge_agent_feedback") return [];
    if (!includeHidden && !isVisible(el) && el.tagName !== "SLOT") {
      // display:contents and slots have no box but render children
      const style = el.ownerDocument.defaultView?.getComputedStyle(el);
      if (style?.display !== "contents") return [];
    }
    const role = roleOf(el);
    const interactive = isInteractive(el, role);

    if (opts.interactiveOnly && !interactive) {
      if (el.tagName === "IFRAME") return iframeChildren(el as HTMLIFrameElement);
      return walkChildren(el);
    }
    if (el.tagName === "IFRAME" && !interactive) {
      const kids = iframeChildren(el as HTMLIFrameElement);
      const node = base(el, role, true);
      node.children = kids;
      return [node];
    }
    if (el.tagName === "svg" || el.tagName === "SVG") {
      const label = el.getAttribute("aria-label") || el.querySelector("title")?.textContent;
      if (!label) return [];
      count++;
      return [{ role: "img", tag: "svg", name: clip(label, 80) }];
    }
    if ((role === "generic" || role === "none" || role === "presentation") && !interactive) {
      return walkChildren(el);
    }
    const node = base(el, role, interactive || REF_ROLES.has(role));
    if (interactive) {
      // don't descend into interactive leaves (button text is already the name)
      if (el.tagName === "SELECT") {
        const sel = el as HTMLSelectElement;
        node.value = sel.value;
        node.children = Array.from(sel.options)
          .slice(0, 50)
          .map((o) => ({ role: "option", tag: "option", name: clip(o.text, 80), checked: o.selected || undefined }));
      }
      return [node];
    }
    if (LEAF_TEXT_ROLES.has(role) && !el.querySelector(INTERACTIVE_DESC)) {
      node.name = clip((el as HTMLElement).innerText ?? el.textContent ?? "", 400);
      return [node];
    }
    node.children = walkChildren(el);
    if (!node.children.length) delete node.children;
    return [node];
  };

  const iframeChildren = (frame: HTMLIFrameElement): SnapshotNode[] => {
    try {
      const d = frame.contentDocument;
      if (d?.body) return walkChildren(d.body);
    } catch {
      /* cross-origin — the extension/bridge handles those per-frame */
    }
    return [{ role: "text", tag: "#text", name: `[cross-origin iframe: ${frame.src}]` }];
  };

  const base = (el: Element, role: string, withRef: boolean): SnapshotNode => {
    count++;
    const node: SnapshotNode = { role, tag: el.tagName.toLowerCase() };
    const name = nameOf(el);
    if (name) node.name = role === "textbox" || role === "searchbox" ? clip(name, 80) : clip(name, 160);
    if (withRef) node.ref = refs.refFor(el);
    const input = el as HTMLInputElement;
    if (role === "checkbox" || role === "radio" || role === "switch") node.checked = !!input.checked || el.getAttribute("aria-checked") === "true";
    if (["textbox", "searchbox", "spinbutton", "slider", "combobox"].includes(role) && "value" in input && input.value)
      node.value = input.type === "password" ? "••••" : clip(String(input.value), 120);
    if ((input as any).disabled || el.getAttribute("aria-disabled") === "true") node.disabled = true;
    if (role === "link") node.href = (el as HTMLAnchorElement).href;
    if (role === "heading") node.level = Number(el.getAttribute("aria-level") ?? el.tagName.slice(1)) || undefined;
    return node;
  };

  let root: Element = doc.body ?? doc.documentElement;
  if (opts.root) {
    const r = doc.querySelector(opts.root);
    if (r) root = r;
  }
  const tree: SnapshotNode = { role: "document", tag: "#document", name: doc.title, children: walkChildren(root) };
  return {
    url: doc.location?.href ?? "",
    title: doc.title,
    text: renderTree(tree.children ?? []),
    tree,
    refCount: refs.size,
    truncated,
  };
}

function mergeText(nodes: SnapshotNode[]): SnapshotNode[] {
  const out: SnapshotNode[] = [];
  for (const n of nodes) {
    const prev = out[out.length - 1];
    if (n.role === "text" && prev?.role === "text") prev.name = clip(`${prev.name} ${n.name}`, 400);
    else out.push(n);
  }
  return out;
}

export function renderTree(nodes: SnapshotNode[], depth = 0): string {
  const pad = "  ".repeat(depth);
  const lines: string[] = [];
  for (const n of nodes) {
    if (n.role === "text") {
      lines.push(`${pad}- text: ${n.name}`);
      continue;
    }
    let line = `${pad}- ${n.role}`;
    if (n.name) line += ` ${JSON.stringify(n.name)}`;
    if (n.level) line += ` [level=${n.level}]`;
    if (n.checked !== undefined) line += ` [checked=${n.checked}]`;
    if (n.disabled) line += ` [disabled]`;
    if (n.value) line += ` [value=${JSON.stringify(n.value)}]`;
    if (n.ref) line += ` [ref=${n.ref}]`;
    if (n.href) line += ` -> ${n.href}`;
    lines.push(line + (n.children?.length ? ":" : ""));
    if (n.children?.length) lines.push(renderTree(n.children, depth + 1));
  }
  return lines.join("\n");
}
