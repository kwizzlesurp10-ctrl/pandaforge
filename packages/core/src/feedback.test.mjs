import { test } from "node:test";
import assert from "node:assert/strict";
import { parseHTML } from "linkedom";
import { createAgentFeedback, elementAtPoint, FEEDBACK_HOST_ID, isFeedbackNode, PF_THEME } from "./feedback.ts";

test("PF_THEME matches gore-neon UI palette", () => {
  assert.equal(PF_THEME.pink, "#ff2bd6");
  assert.equal(PF_THEME.cyan, "#00f0ff");
  assert.equal(PF_THEME.purple, "#b14bff");
});

test("feedback host is ignored by elementFromPoint helper", () => {
  const { document } = parseHTML(`<html><body><button id="go">Go</button></body></html>`);
  const btn = document.getElementById("go");
  const r = btn.getBoundingClientRect();
  Object.defineProperty(btn, "getBoundingClientRect", { value: () => ({ left: 10, top: 10, width: 40, height: 20, right: 50, bottom: 30 }) });
  document.elementFromPoint = (x, y) => {
    if (x >= 10 && x <= 50 && y >= 10 && y <= 30) return btn;
    return document.body;
  };
  const fb = createAgentFeedback(document);
  fb.clickGlowAt(25, 20);
  const host = document.getElementById(FEEDBACK_HOST_ID);
  assert.ok(host);
  assert.equal(isFeedbackNode(host), true);
  const hit = elementAtPoint(document, 25, 20);
  assert.equal(hit?.id, "go");
  fb.destroy();
});

test("createAgentFeedback mounts shadow host without intercepting clicks", () => {
  const { document } = parseHTML(`<html><body></body></html>`);
  const fb = createAgentFeedback(document);
  fb.bumpActivity();
  const host = document.getElementById(FEEDBACK_HOST_ID);
  assert.ok(host);
  assert.equal(host.style.pointerEvents, "none");
  fb.destroy();
  assert.equal(document.getElementById(FEEDBACK_HOST_ID), null);
});
