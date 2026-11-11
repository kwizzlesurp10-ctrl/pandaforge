// Local harness: node scripts/local.mjs  (PANDAFORGE_TOKEN required; PANDAFORGE_CHROME_PATH optional)
import { createServer } from "node:http";
import handler from "../lib/handler.mjs";
const port = Number(process.env.PORT || 8788);
createServer((req, res) => handler(req, res)).listen(port, () => console.error(`🐼 serverless bridge (local) on http://127.0.0.1:${port}`));
