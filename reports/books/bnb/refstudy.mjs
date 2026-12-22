// Read-only: for each coin REFUSED for a given reason (first refusal per coin), the price at the refusal vs the next 30 min:
// best price (x), price at +2/+10/+30 min (x). usage: node refstudy.mjs <word in the reason, e.g. slow or pressure> [sinceHoursAgo=24]
import { readFileSync } from "node:fs"; import { DatabaseSync } from "node:sqlite"; import { DATA } from "./config.mjs";
const w = String(process.argv[2] || "slow").toLowerCase(), H = Number(process.argv[3]) || 24, since = Date.now() - H * 3600e3, db = new DatabaseSync(DATA + "/bnb.db", { readOnly: true });
const px = db.prepare("SELECT price_usd p FROM trades WHERE token=? AND ts_ms<=? AND price_usd>0 AND usd>=2.85 ORDER BY ts_ms DESC LIMIT 1"), hi = db.prepare("SELECT MAX(price_usd) p FROM trades WHERE token=? AND ts_ms>? AND ts_ms<=? AND price_usd>0 AND usd>=2.85");
const sym = db.prepare("SELECT symbol FROM tokens WHERE token=?"); const seen = new Set(), rows = [];
for (const l of readFileSync(DATA + "/orders.jsonl", "utf8").split("\n")) { if (!l.includes("buy-refused")) continue; let o; try { o = JSON.parse(l); } catch { continue; }
  if (o.t < since || !String(o.why || "").toLowerCase().includes(w) || seen.has(o.mint)) continue; seen.add(o.mint);
  const p0 = px.get(o.mint, o.t)?.p; if (!p0) continue; const x = (t) => { const p = px.get(o.mint, o.t + t)?.p; return p ? p / p0 : null; };
  rows.push({ s: sym.get(o.mint)?.symbol || o.mint.slice(0, 8), t: o.t, best: (hi.get(o.mint, o.t, o.t + 1800e3)?.p || p0) / p0, m2: x(120e3), m10: x(600e3), m30: x(1800e3), why: o.why }); }
const f = (v) => (v == null ? "  –  " : v.toFixed(2).padStart(5)); const uk = (t) => new Date(t).toLocaleTimeString("en-GB", { timeZone: "Europe/London", hour: "2-digit", minute: "2-digit" });
console.log(`refused for "${w}" in the last ${H} h · ${rows.length} coins (first refusal each) · price vs the refusal moment`);
for (const r of rows) console.log(`${uk(r.t)} ${String(r.s).padEnd(12)} best30 ${f(r.best)}  +2m ${f(r.m2)}  +10m ${f(r.m10)}  +30m ${f(r.m30)}`);
const n = rows.length, c = (k, v) => rows.filter((r) => r[k] != null && r[k] >= v).length;
console.log(`best in 30 min ≥2x: ${c("best", 2)}/${n} · ≥3x: ${c("best", 3)} · +10 min above 1x: ${c("m10", 1)} · +30 min above 1x: ${c("m30", 1)} · +30 min ≥2x: ${c("m30", 2)}`);
const m30 = rows.map((r) => r.m30).filter((v) => v != null); console.log(`average +30 min: ${(m30.reduce((a, b) => a + b, 0) / (m30.length || 1)).toFixed(2)}x · median ${m30.sort((a, b) => a - b)[Math.floor(m30.length / 2)]?.toFixed(2)}x`);
