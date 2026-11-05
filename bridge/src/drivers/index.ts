import type { Config } from "../config";
import { ExtensionDriver } from "./extension";
import { PlaywrightDriver } from "./playwright";
import type { Driver } from "./types";

export function createDriver(cfg: Config): Driver {
  if (cfg.mode === "extension") return new ExtensionDriver(cfg);
  return new PlaywrightDriver(cfg.mode, cfg);
}
export { ExtensionDriver, PlaywrightDriver };
export type { Driver };
