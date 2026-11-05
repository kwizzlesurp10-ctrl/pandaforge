/** Lightweight implicit-ARIA role + accessible-name computation (good enough for agents, not a full AccName spec). */

const INPUT_ROLES: Record<string, string> = {
  button: "button",
  submit: "button",
  reset: "button",
  image: "button",
  checkbox: "checkbox",
  radio: "radio",
  range: "slider",
  number: "spinbutton",
  search: "searchbox",
  email: "textbox",
  tel: "textbox",
  text: "textbox",
  url: "textbox",
  password: "textbox",
  file: "button",
};

const TAG_ROLES: Record<string, string> = {
  a: "link",
  article: "article",
  aside: "complementary",
  button: "button",
  dialog: "dialog",
  details: "group",
  summary: "button",
  fieldset: "group",
  figure: "figure",
  footer: "contentinfo",
  form: "form",
  h1: "heading",
  h2: "heading",
  h3: "heading",
  h4: "heading",
  h5: "heading",
  h6: "heading",
  header: "banner",
  hr: "separator",
  img: "img",
  li: "listitem",
  main: "main",
  nav: "navigation",
  ol: "list",
  ul: "list",
  option: "option",
  progress: "progressbar",
  section: "region",
  select: "combobox",
  table: "table",
  tbody: "rowgroup",
  thead: "rowgroup",
  tfoot: "rowgroup",
  td: "cell",
  th: "columnheader",
  tr: "row",
  textarea: "textbox",
  p: "paragraph",
  pre: "code",
  code: "code",
  label: "label",
  video: "video",
  audio: "audio",
  iframe: "iframe",
  canvas: "canvas",
};

export const INTERACTIVE_ROLES = new Set([
  "button",
  "link",
  "textbox",
  "searchbox",
  "checkbox",
  "radio",
  "combobox",
  "listbox",
  "option",
  "slider",
  "spinbutton",
  "switch",
  "tab",
  "menuitem",
  "menuitemcheckbox",
  "menuitemradio",
  "treeitem",
]);

export function roleOf(el: Element): string {
  const explicit = el.getAttribute("role");
  if (explicit) return explicit.split(/\s+/)[0];
  const tag = el.tagName.toLowerCase();
  if (tag === "input") {
    const t = ((el as HTMLInputElement).type || "text").toLowerCase();
    if (t === "hidden") return "none";
    return INPUT_ROLES[t] ?? "textbox";
  }
  if (tag === "a" && !el.hasAttribute("href")) return "generic";
  if (tag === "img" && el.getAttribute("alt") === "") return "presentation";
  if (tag === "select" && ((el as HTMLSelectElement).multiple || (el as HTMLSelectElement).size > 1)) return "listbox";
  return TAG_ROLES[tag] ?? "generic";
}

const clean = (s: string | null | undefined, max = 120) => {
  const t = (s ?? "").replace(/\s+/g, " ").trim();
  return t.length > max ? t.slice(0, max - 1) + "…" : t;
};

export function nameOf(el: Element): string {
  const aria = el.getAttribute("aria-label");
  if (aria) return clean(aria);
  const labelledby = el.getAttribute("aria-labelledby");
  if (labelledby) {
    const doc = el.ownerDocument;
    const txt = labelledby
      .split(/\s+/)
      .map((id) => doc.getElementById(id)?.textContent ?? "")
      .join(" ");
    if (txt.trim()) return clean(txt);
  }
  const tag = el.tagName.toLowerCase();
  if (tag === "input" || tag === "textarea" || tag === "select") {
    const input = el as HTMLInputElement;
    if (input.id) {
      const lbl = el.ownerDocument.querySelector(`label[for="${CSS.escape(input.id)}"]`);
      if (lbl?.textContent?.trim()) return clean(lbl.textContent);
    }
    const parentLabel = el.closest("label");
    if (parentLabel?.textContent?.trim()) return clean(parentLabel.textContent);
    if (["button", "submit", "reset"].includes(input.type) && input.value) return clean(input.value);
    if (input.placeholder) return clean(input.placeholder);
    if (input.title) return clean(input.title);
    return clean(input.name);
  }
  if (tag === "img") return clean(el.getAttribute("alt") || el.getAttribute("title"));
  const title = el.getAttribute("title");
  const text = clean((el as HTMLElement).innerText ?? el.textContent);
  return text || clean(title);
}

export function isVisible(el: Element): boolean {
  const he = el as HTMLElement;
  if (typeof (he as any).checkVisibility === "function") {
    return (he as any).checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
  }
  const style = el.ownerDocument.defaultView?.getComputedStyle(el);
  if (!style || style.display === "none" || style.visibility === "hidden" || style.opacity === "0") return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 || r.height > 0;
}

export function isInteractive(el: Element, role = roleOf(el)): boolean {
  if (INTERACTIVE_ROLES.has(role)) return true;
  const he = el as HTMLElement;
  if (he.isContentEditable) return true;
  if (el.hasAttribute("onclick") || el.hasAttribute("tabindex") && el.getAttribute("tabindex") !== "-1") return true;
  if (el.tagName === "SUMMARY") return true;
  try {
    return el.ownerDocument.defaultView?.getComputedStyle(el).cursor === "pointer" && !el.parentElement?.closest("a,button");
  } catch {
    return false;
  }
}
