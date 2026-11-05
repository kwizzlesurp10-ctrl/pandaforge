import type { CommandArgs, CommandName } from "@pandaforge/core/protocol";

/** One interface, three bodies: launch (Playwright), attach (CDP over Playwright), extension (WS to the MV3 extension). */
export interface Driver {
  readonly mode: "launch" | "attach" | "extension" | "remote";
  start(): Promise<void>;
  close(): Promise<void>;
  exec<C extends CommandName>(cmd: C, args: CommandArgs[C], tabId?: number): Promise<unknown>;
  info(): Record<string, unknown>;
}
