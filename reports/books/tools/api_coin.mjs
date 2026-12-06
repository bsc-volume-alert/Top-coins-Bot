// READ-ONLY (5 Dec 2026): asks the running bot's own /api/coin for one coin (localhost, site key from the bot's settings — never printed) and prints
// the reply as the page receives it, plus how long it took.  usage: node api_coin.mjs <database> <mint>
import { readFileSync, existsSync } from "node:fs";
const a = process.argv.slice(2), mint = a.find((x) => !/\//.test(x) && !/\.db$/.test(x) && x !== "DB");
let key = process.env.OLDER_WEB_KEY || null; for (const p of ["/root/older/.env", "/root/tracker/.env", "/root/.env"]) { if (key) break; try { if (!existsSync(p)) continue; const m = readFileSync(p, "utf8").match(/^\s*(?:export\s+)?(?:OLDER_WEB_KEY|WEB_KEY|SITE_KEY|OLDER_KEY)\s*=\s*["']?([^"'\s#]+)/m); if (m) key = m[1]; } catch {} }
for (const port of [8793]) { const t0 = Date.now(); try { const r = await fetch(`http://127.0.0.1:${port}/api/coin?mint=${mint}${key ? "&k=" + key : ""}`); const txt = await r.text(); console.log("port", port, "http", r.status, "ms", Date.now() - t0, "bytes", txt.length); console.log(txt.slice(0, 150000)); } catch (e) { console.log("port", port, "error", e.message, "ms", Date.now() - t0); } }
