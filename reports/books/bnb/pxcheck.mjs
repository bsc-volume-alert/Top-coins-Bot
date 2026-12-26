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
console.log(`${tok} · ${T.length} trades in ${M} min · venues ${[...new Set(db.prepare("SELECT DISTINCT venue FROM trades WHERE token=? AND ts_ms>?").all(tok, since).map(r => r.venue))].join(",")}`);
const B = new Map(); for (const t of T) { const k = Math.floor(t.ts_ms / 300e3) * 300e3; const b = B.get(k) || { n: 0, buy: 0, sell: 0, w: new Set(), lo: Infinity, hi: 0, last: 0 }; b.n++; b[t.side === "buy" ? "buy" : "sell"] += t.usd || 0; b.w.add(t.trader);
  if (t.price_usd > 0) { b.lo = Math.min(b.lo, t.price_usd); b.hi = Math.max(b.hi, t.price_usd); b.last = t.price_usd; } B.set(k, b); }
for (const [k, b] of B) console.log(`${uk(k)} trades ${String(b.n).padStart(4)} wallets ${String(b.w.size).padStart(3)} buy $${b.buy.toFixed(0).padStart(6)} sell $${b.sell.toFixed(0).padStart(6)} lo ${b.lo.toExponential(3)} hi ${b.hi.toExponential(3)} last ${b.last.toExponential(3)}`);
