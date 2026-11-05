/** All logs go to stderr so the stdio MCP transport's stdout stays pristine. */
const c = (code: number, s: string) => (process.stderr.isTTY ? `\x1b[${code}m${s}\x1b[0m` : s);
const ts = () => new Date().toTimeString().slice(0, 8);
export const log = {
  info: (...a: unknown[]) => console.error(c(36, `[${ts()}] 🐼`), ...a),
  ok: (...a: unknown[]) => console.error(c(35, `[${ts()}] 🩸`), ...a),
  warn: (...a: unknown[]) => console.error(c(33, `[${ts()}] ⚠`), ...a),
  error: (...a: unknown[]) => console.error(c(31, `[${ts()}] ✖`), ...a),
};
export const BANNER = `
   ▄▄▄▄   ▄▄▄  ▄▄  ▄ ▄▄▄▄   ▄▄▄  ▄▄▄▄▄ ▄▄▄  ▄▄▄▄   ▄▄▄  ▄▄▄▄
   █▄▄█  █▄▄█  █ ▀▄█ █   █ █▄▄█  █▄▄   █   █ █▄▄▀  █ ▄▄ █▄▄
   █     █  █  █   █ █▄▄▄▀ █  █  █     ▀▄▄▄▀ █  ▀▄ ▀▄▄▀ █▄▄▄
        ʕ•ᴥ•ʔ  gore-neon necromancer bridge — stitched with CDP
`;
