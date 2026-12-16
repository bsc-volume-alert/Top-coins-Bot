// READ-ONLY: the bot's saved position files (what each slot thinks it holds) — no keys in them
import { readdirSync, readFileSync, statSync } from "node:fs"; const D = "/root/burst/";
for (const f of readdirSync(D)) { if (!/pos.*\.json$|position/i.test(f)) continue; const s = readFileSync(D + f, "utf8"); console.log(f, new Date(statSync(D + "data/" + f).mtimeMs).toISOString().slice(11, 19), s.length > 2 ? s.slice(0, 900) : "(empty)"); }
try { console.log("LIVE flag:", readFileSync(D + "LIVE", "utf8").trim()); } catch {}
