// Hourly report for the owner (16 Dec 04:47: "very important… every hour"), read-only: every real trade with why it was sold and how high the coin
// went AFTER our sale (at 1 h, 2 h, 4 h and the highest within 6 h, against our buy price); top winner / loser; and the MISSED RUNNERS of the last
// hour (coins that at least doubled and reached $50K+ market cap) with the reason we did not buy them. usage: node report.mjs [hours=1]
import { readFileSync } from "node:fs"; import { DatabaseSync } from "node:sqlite"; import { DATA } from "./config.mjs";
const H = Number(process.argv[2]) || 1, now = Date.now(), db = new DatabaseSync(DATA + "/bnb.db", { readOnly: true });
const rd = (f, max = 200000) => { try { return readFileSync(DATA + "/" + f, "utf8").split("\n").filter(Boolean).slice(-max).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean); } catch { return []; } };
const sym = (t) => { try { return db.prepare("SELECT symbol FROM tokens WHERE token=?").get(t)?.symbol || t.slice(0, 8); } catch { return t.slice(0, 8); } };
const uk = (t) => new Date(t).toLocaleTimeString("en-GB", { timeZone: "Europe/London", hour12: false, hour: "2-digit", minute: "2-digit" });
const hi = db.prepare("SELECT MAX(price_usd) p FROM trades WHERE token=? AND ts_ms>? AND ts_ms<=? AND price_usd>0");
const x = (p, e) => (p && e ? (p / e).toFixed(2) + "x" : "–"), usd = (v) => (v >= 0 ? "+$" : "−$") + Math.abs(v).toFixed(2);
const trades = rd("trades.jsonl");
console.log(`REAL TRADES: ${trades.length} · total ${usd(trades.reduce((a, r) => a + (r.pnlUsd || 0), 0))} · won ${trades.filter((r) => r.pnlUsd > 0).length}`);
for (const r of trades) { const after = [1, 2, 4, 6].map((h) => { const end = Math.min(now, r.exitT + h * 3600e3); return end > r.exitT ? hi.get(r.mint, r.exitT, end)?.p : null; });
  const done = (h) => (now - r.exitT >= h * 3600e3 ? "" : "*");
  console.log(`${sym(r.mint)} · bought ${uk(r.fillT)} sold ${uk(r.exitT)} · ${usd(r.pnlUsd)} (${r.pct?.toFixed(0)}%) · sold because: ${r.why} · high while held ${x(r.high, r.entry)} · after sale: 1h ${x(after[0], r.entry)}${done(1)} 2h ${x(after[1], r.entry)}${done(2)} 4h ${x(after[2], r.entry)}${done(4)} 6h-high ${x(after[3], r.entry)}${done(6)}`); }
if (trades.length) { const s = [...trades].sort((a, b) => b.pnlUsd - a.pnlUsd); console.log(`TOP WINNER: ${sym(s[0].mint)} ${usd(s[0].pnlUsd)} · TOP LOSER: ${sym(s.at(-1).mint)} ${usd(s.at(-1).pnlUsd)}`); }
// missed runners in the last H hours: first and highest price in the window, highest market cap (Flap supply 1e9)
const from = now - H * 3600e3, bought = new Set(trades.map((r) => r.mint));
const cands = db.prepare(`SELECT token, MIN(ts_ms) t0, MAX(price_usd) hi FROM trades WHERE ts_ms>? AND price_usd>0 GROUP BY token HAVING MAX(price_usd)*1e9 >= 50000`).all(from);
const first = db.prepare("SELECT price_usd p FROM trades WHERE token=? AND ts_ms>=? AND price_usd>0 AND usd>=2.85 ORDER BY ts_ms LIMIT 1"); /* ignore dust trades — a $0.0001 first print gave "175,663,789x" */
const orders = rd("orders.jsonl", 20000), eng = rd("engine.jsonl", 60000);
const reason = (t) => { const o = orders.filter((z) => z.mint === t && z.t >= from - 3600e3).at(-1); if (o) return o.kind === "buy" ? "BOUGHT" : o.why;
  const e = eng.filter((z) => z.mint === t && /signal/.test(z.kind || "") && (z.recv || z.t) >= from - 3600e3).at(-1); if (e) return e.why || e.skipped || (e.kind === "signal" ? "signal sent to buy checks" : "signal");
  return "never met any book's buying rule (not enough buyers / net buying / price rise in the windows)"; };
const missed = cands.map((c) => ({ ...c, p0: first.get(c.token, from)?.p })).filter((c) => c.p0 && c.hi / c.p0 >= 2 && !bought.has(c.token)).sort((a, b) => b.hi / b.p0 - a.hi / a.p0).slice(0, 10);
console.log(`MISSED RUNNERS (last ${H} h, doubled and reached $50K+): ${missed.length}`);
for (const m of missed) console.log(`${sym(m.token)} · ${x(m.hi, m.p0)} in the window · high mc $${Math.round(m.hi * 1e9 / 1000)}K · why not bought: ${reason(m.token)}`);
