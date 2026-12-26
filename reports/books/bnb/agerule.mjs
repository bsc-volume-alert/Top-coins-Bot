// Read-only: what did the 30-minute age rule cost / save? Every coin whose buy signal was refused ONLY because it was under 30 minutes old:
// price at its first such signal, highest price in the next 6 hours, price now. Counts how many ran (2x / 5x / 10x+) and how many died.
// Caveat: "highest" is the best possible exit, not what our exit rules would have got. usage: node agerule.mjs
import { readFileSync } from "node:fs"; import { DatabaseSync } from "node:sqlite"; import { DATA } from "./config.mjs";
const db = new DatabaseSync(DATA + "/bnb.db", { readOnly: true }), now = Date.now();
const eng = readFileSync(DATA + "/engine.jsonl", "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
const first = new Map(); for (const e of eng) if (e.kind === "signal-skipped" && /under 30 min old/.test(e.why || "") && e.mint && e.price > 0 && !first.has(e.mint)) first.set(e.mint, e);
const hi = db.prepare("SELECT MAX(price_usd) p FROM trades WHERE token=? AND ts_ms>=? AND ts_ms<=? AND price_usd>0 AND usd>=2.85"), last = db.prepare("SELECT price_usd p FROM trades WHERE token=? AND price_usd>0 ORDER BY ts_ms DESC LIMIT 1");
const sym = (t) => db.prepare("SELECT symbol FROM tokens WHERE token=?").get(t)?.symbol || t.slice(0, 8), uk = (t) => new Date(t).toLocaleString("en-GB", { timeZone: "Europe/London", hour12: false, day: "2-digit", hour: "2-digit", minute: "2-digit" });
const rows = [...first.values()].map((e) => { const t = e.recv || e.t, h = hi.get(e.mint, t, t + 6 * 3600e3)?.p, l = last.get(e.mint)?.p; return { mint: e.mint, t, p: e.price, hiX: h ? h / e.price : null, nowX: l ? l / e.price : null, hiMc: h ? h * 1e9 : null, book: e.book }; }).filter((r) => r.hiX != null);
const n = rows.length, c = (f) => rows.filter(f).length;
console.log(`coins refused ONLY for being under 30 min old: ${n} (since ${uk(Math.min(...rows.map((r) => r.t)))})`);
console.log(`highest within 6 h of the signal: ≥2x ${c((r) => r.hiX >= 2)} · ≥5x ${c((r) => r.hiX >= 5)} · ≥10x ${c((r) => r.hiX >= 10)} · never above 1.2x ${c((r) => r.hiX < 1.2)}`);
console.log(`price NOW vs signal: below 0.5x (dead/dumped) ${c((r) => r.nowX < 0.5)} · above 2x ${c((r) => r.nowX >= 2)}`);
console.log(`reached $100K+ mc: ${c((r) => r.hiMc >= 1e5)} · $500K+: ${c((r) => r.hiMc >= 5e5)} · $1M+: ${c((r) => r.hiMc >= 1e6)}`);
for (const r of rows.filter((r) => r.hiX >= 3 || r.hiMc >= 1e5).sort((a, b) => b.hiX - a.hiX).slice(0, 15)) console.log(`${sym(r.mint)} · signal ${uk(r.t)} (${r.book}) · mc at signal $${Math.round(r.p * 1e6)}K · high ${r.hiX.toFixed(1)}x ($${Math.round(r.hiMc / 1000)}K) · now ${r.nowX?.toFixed(2)}x`);
