// OVERNIGHT WHAT-IF (owner 19 Dec 08:59: "if we left buying on overnight, how would we have done?") — read-only estimate.
// Would-be buys = every signal the bot ACCEPTED but could not buy because buying was off (signals.jsonl, armed:false), 02:34 → 09:00 UK,
// one per coin per day (live rule), at most 10 held at once. Priced on the bot's own minute record of each signalled coin
// (data/sigpath.jsonl: confirmed price = median of the last 5 trades ≥0.05 SOL, minute high/low, and who bought/sold that minute).
// Exits, minute by minute, as live (A and B shown separately, and alternating A/B as the live allocation would):
//   2-min wallet check: < 10 buyers or < 10 SOL bought in the first 2 minutes → sell · Book A: under 1.10× at 2 min → sell
//   stop 65% below buy (80% for coins under 1,800 SOL market cap) on the minute low · trailing 35% from 3× (A) / 2× (B) on the minute low
//   new buyers dried up: after 2 min, fewer than 8 new wallets AND under 15 SOL new buying in the last 3 minutes, AND 20% off the high
//   quiet: 3 minutes with no trades → sell at the last price.
// Costs: each trade's result = k × (sale ÷ buy) − spent, with k and spent taken as the average of tonight's real trades.
// MINUTE BARS ARE COARSE: within a minute we can't tell which came first, so stops/trails are checked on the minute LOW (pessimistic).
import { readFileSync } from "node:fs";
const D = "/root/burst/data/", rd = (f) => { try { return readFileSync(D + f, "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean); } catch { return []; } };
const pd = (x, d) => { if (!x) return Date.parse(d); const m = /^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)$/.exec(x); return m ? Date.parse(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:00Z`) : x === "now" ? Date.now() : Date.parse(x); }; /* job args can't carry ":" — 20261219T1249 or now */
const FROM = pd(process.argv[3], "2026-12-19T02:34:00Z"), TO = pd(process.argv[4], "2026-12-19T09:00:00Z");
const R = rd("trades.jsonl").filter((t) => !t.paper && t.xb && Number(t.entry) > 0 && Number(t.sellPrice ?? t.sold ?? t.exit) > 0);
const spent = R.length ? R.reduce((s, t) => s + (Number(t.spent) || 0.055), 0) / R.length : 0.055, k = R.length ? R.reduce((s, t) => s + (Number(t.pnl) + (Number(t.spent) || 0.055)) / (Number(t.sellPrice ?? t.sold ?? t.exit) / Number(t.entry)), 0) / R.length : 0.048;
const S = rd("signals.jsonl").filter((s) => s.armed === false && s.book && (s.recv ?? s.t) >= FROM && (s.recv ?? s.t) < TO).sort((a, b) => (a.recv ?? a.t) - (b.recv ?? b.t));
const seen = new Set(), buys = []; for (const s of S) { const day = s.mint + new Date(s.recv ?? s.t).toISOString().slice(0, 10); if (seen.has(day)) continue; seen.add(day); buys.push(s); }
const P = new Map(); for (const r of rd("sigpath.jsonl")) { if (!buys.some((b) => b.mint === r.mint)) continue; (P.get(r.mint) || P.set(r.mint, []).get(r.mint)).push(r); }
for (const a of P.values()) a.sort((x, y) => x.t - y.t);
function sim(b, xb) { const r = sim0(b, xb); return r; }
function sim0(b, xb) { const t0 = b.recv ?? b.t, e = Number(b.price), rows = (P.get(b.mint) || []).filter((r) => r.t >= Math.floor(t0 / 60e3) * 60e3 && r.t <= t0 + 6 * 3600e3);
  if (!(e > 0) || !rows.length) return null; const floor = e < 1800 ? 0.8 : 0.65, trail = xb === "B" ? 2 : 3; let part = null, hi = 1, last = 1, lastT = t0, nb = [], w2 = 0, s2 = 0;
  for (const r of rows) { const tt = r.t + 60e3; if (tt - lastT >= 180e3 + 60e3) return { part: (typeof part !== "undefined" ? part : null), x: last, why: "no trades for 180 s", t: lastT + 180e3 };
    const lo = r.lo / e, h = r.hi / e; last = r.last / e; if (tt - t0 <= 120e3) { w2 += (r.nNew || 0) + (r.nAgain || 0); s2 += (r.bNew || 0) + (r.bAgain || 0); }
    nb.push({ t: tt, n: r.nNew || 0, s: r.bNew || 0 }); nb = nb.filter((z) => z.t > tt - 180e3);
    if (lo <= 1 - floor) return { part: (typeof part !== "undefined" ? part : null), x: Math.min(last, 1 - floor), why: `stop ${Math.round(floor * 100)}% below our buy`, t: tt };
    if (xb === "C" && !part && h >= 2) part = 2 * 0.97; /* Book C: 25% at the first 2× (filled 3% under 2×, minute bars) */
    hi = Math.max(hi, h); if (hi >= trail && lo <= hi * 0.65) return { part: (typeof part !== "undefined" ? part : null), x: hi * 0.65, why: `35% trail from ${trail}×`, t: tt };
    if (tt - t0 >= 120e3 && tt - t0 < 180e3) { if (w2 < 10 || s2 < 10) return { part: (typeof part !== "undefined" ? part : null), x: last, why: `2-min check: ${w2} wallets / ${s2.toFixed(1)} SOL`, t: tt }; if (xb === "A" && last < 1.1) return { part: (typeof part !== "undefined" ? part : null), x: last, why: `Book A 2-min check ${last.toFixed(2)}×`, t: tt }; }
    if (tt - t0 >= 120e3 && nb.reduce((a, z) => a + z.n, 0) < 8 && nb.reduce((a, z) => a + z.s, 0) < 15 && last <= hi * 0.8) return { part: (typeof part !== "undefined" ? part : null), x: last, why: "new buyers dried up", t: tt }; lastT = tt; }
  return { part: (typeof part !== "undefined" ? part : null), x: last, why: "still held at the end of the record", t: lastT, open: true }; }
const out = []; let held = [];
for (const [i, b] of buys.entries()) { const t0 = b.recv ?? b.t; held = held.filter((h) => h > t0); if (held.length >= 10) { out.push({ b, skip: "10 coins already held" }); continue; }
  const a = sim(b, "A"), bb = sim(b, "B"), cc = sim(b, "C"), xb = i % 2 ? "B" : "A", m = xb === "A" ? a : bb; if (!a) { out.push({ b, skip: "no price record" }); continue; } held.push(m.t); out.push({ b, a, bb, cc, xb, m }); }
const v = (r) => k * (r.part ? 0.25 * r.part + 0.75 * r.x : r.x) - spent - (r.part ? 0.0002 : 0), ok = out.filter((o) => o.a), sum = (f) => ok.reduce((s, o) => s + v(f(o)), 0), won = (f) => ok.filter((o) => v(f(o)) > 0).length;
console.log(`OVERNIGHT WHAT-IF · ${new Date(FROM).toISOString().slice(11, 16)}–${new Date(TO).toISOString().slice(11, 16)} UK · ${S.length} accepted signals while buying was off → ${buys.length} coins (one per coin per day) · ${ok.length} priced, ${out.length - ok.length} skipped`);
console.log(`cost model from ${R.length} real trades tonight: result = ${k.toFixed(4)} × (sale÷buy) − ${spent.toFixed(4)} SOL`);
console.log(`ALL as Book A: ${sum((o) => o.a) >= 0 ? "+" : ""}${sum((o) => o.a).toFixed(4)} SOL · ${won((o) => o.a)}/${ok.length} won`);
console.log(`ALL as Book B: ${sum((o) => o.bb) >= 0 ? "+" : ""}${sum((o) => o.bb).toFixed(4)} SOL · ${won((o) => o.bb)}/${ok.length} won`);
console.log(`ALL as Book C: ${sum((o) => o.cc) >= 0 ? "+" : ""}${sum((o) => o.cc).toFixed(4)} SOL · ${won((o) => o.cc)}/${ok.length} won · 25% sales ${ok.filter((o) => o.cc.part).length}`);
console.log(`A/B alternating (as live): ${sum((o) => o.m) >= 0 ? "+" : ""}${sum((o) => o.m).toFixed(4)} SOL · ${won((o) => o.m)}/${ok.length} won`);
for (const o of out) { const t = new Date(o.b.recv ?? o.b.t).toLocaleTimeString("en-GB", { timeZone: "Europe/London", hour: "2-digit", minute: "2-digit" }), id = (o.b.sym || o.b.mint.slice(0, 6)).padEnd(10).slice(0, 10);
  if (!o.a) { console.log(`  ${t} ${id} skipped: ${o.skip}`); continue; } const f = (r) => `${r.x.toFixed(2)}× ${v(r) >= 0 ? "+" : ""}${v(r).toFixed(4)} (${r.why.slice(0, 34)})`;
  console.log(`  ${t} ${id} ${o.b.book.padEnd(11).slice(0, 11)} $${Math.round(o.b.price * 59 / 1000)}K · A ${f(o.a)} · B ${f(o.bb)} · C ${f(o.cc)}${o.cc.part ? " +25%@2×" : ""}`); }
