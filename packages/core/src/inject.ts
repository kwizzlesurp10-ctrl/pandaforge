import { createPageAgent } from "./agent";
import { installPageHooks } from "./pagehook";

declare global {
  interface Window {
    __pandaforge?: ReturnType<typeof createPageAgent>;
  }
}
if (!window.__pandaforge) {
  window.__pandaforge = createPageAgent(document);
  if ((window as any).__PANDAFORGE_HOOKS__) installPageHooks();
}
