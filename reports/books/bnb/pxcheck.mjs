// Read-only: one coin's trades over the last N minutes (by contract-address prefix) + its paper records — to check a paper result against real prints.
// usage: node pxcheck.mjs <0xprefix> [minutes=90]
import { readFileSync, existsSync } from "node:fs"; import { DatabaseSync } from "node:sqlite"; import { DATA } from "./config.mjs";
const pre = String(process.argv[2] || "").toLowerCase(), M = Number(process.argv[3]) || 90; if (pre.length < 8) { console.log("give at least 8 characters"); process.exit(0); }
const db = new DatabaseSync(DATA + "/bnb.db", { readOnly: true }); const since = Date.now() - M * 60e3;
const tok = db.prepare("SELECT token FROM trades WHERE token LIKE ? AND ts_ms>? LIMIT 1").get(pre + "%", since)?.token; if (!tok) { console.log("no trades"); process.exit(0); }
const uk = t => new Date(t).toLocaleTimeString("en-GB", { timeZone: "Europe/London" });
for (const f of ["paper-open.jsonl", "paper.jsonl"]) { const p = DATA + "/" + f; if (!existsSync(p)) continue;
  for (const l of readFileSync(p, "utf8").split("\n")) { if (!l.includes(tok)) continue; try { const r = JSON.parse(l); const { w4, ...o } = r; console.log(f, JSON.stringify(o).slice(0, 600)); } catch {} } }
const T = db.prepare("SELECT ts_ms, side, trader, usd, price_usd FROM trades WHERE token=? AND ts_ms>? ORDER BY ts_ms").all(tok, since);
console.log(`${tok} · ${T.length} trades in ${M} min`); let lo = Infinity, hi = 0;
for (const t of T) { if (t.price_usd > 0) { lo = Math.min(lo, t.price_usd); hi = Math.max(hi, t.price_usd); }
  console.log(`${uk(t.ts_ms)} ${t.side.padEnd(4)} $${(t.usd || 0).toFixed(0).padStart(6)} px ${t.price_usd?.toExponential(4)} ${t.trader?.slice(0, 8)}`); }
console.log(`low ${lo.toExponential(4)} high ${hi.toExponential(4)} = ${(hi / lo).toFixed(2)}x`);
