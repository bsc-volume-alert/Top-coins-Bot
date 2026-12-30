// READ-ONLY: which SELL rule would have made HIT50-NOW profitable on its own (29 Nov 2026, owner 01:51 UK: "can we make it at least
// breakeven… irrespective of me buying or selling"). Replays every HIT50-NOW buy on its own minute bars from the database and tries many
// sell rules. Opens the database read-only; changes nothing. Prints one small table.
// usage: node h50_exits.mjs <database> [book=HIT50-NOW]
// Method: price path = minute bars (high / low / close) from the buy minute for 6 hours, as a multiple of the buy minute's close.
// Inside one minute a stop is assumed to hit BEFORE a target (the cautious order); a minute that closes below the stop sells at its close
// (fix 29 Nov 02:06 UK: the first run sold rugs at the stop price — the check line showed −0.24 against the bot's −21.57). Costs: the PumpSwap model of LESSONS.md
// (x/1.02 × 0.967 − 1 − 0.006 − 0.02; a sale at 0.62× or less −0.05 more). 0.5 SOL a buy.
// Check line: the same replay of the book's own 20% trailing stop beside the bot's recorded result — if they differ a lot, trust neither.
import Database from "better-sqlite3";
const db = new Database(process.argv[2], { readonly: true, fileMustExist: true }), BOOK = process.argv[3] || "HIT50-NOW", ST = 0.5, H6 = 360;
const net = (x) => x / 1.02 * 0.967 - 1 - 0.006 - 0.02 - (x <= 0.62 ? 0.05 : 0);
const buys = [];
const bq = db.prepare("SELECT m, h, l, c FROM bars WHERE mint = ? AND m >= ? AND m <= ? ORDER BY m");
for (const r of db.prepare("SELECT json FROM entries WHERE status = 'filled'").all()) { const e = JSON.parse(r.json); if (e.families?.[0] !== BOOK || !e.fill?.t) continue;
  const mins = (t) => Math.floor(t / 60); let rows = bq.all(e.mint, mins(e.fill.t), mins(e.fill.t) + H6); let sec = false;
  if (!rows.length) { rows = bq.all(e.mint, Math.floor(e.fill.t / 60) * 60, Math.floor(e.fill.t / 60) * 60 + H6 * 60); sec = true; } // bars keyed by seconds instead
  if (rows.length < 3) continue; const p0 = rows[0].c; if (!(p0 > 0)) continue;
  const v20 = (e.versions || []).find((v) => v.policy === "trail" && v.stop === 0.2), rec = v20?.exit ? v20.exit.ret : null;
  buys.push({ id: e.id, t: e.fill.t, path: rows.map((b) => [b.h / p0, b.l / p0, b.c / p0]), rec, gate: e.gate || {} }); }
buys.sort((a, b) => a.t - b.t); const half = Math.floor(buys.length / 2);
// one rule on one path → result per 1 SOL. parts: [[share, target]] sold at targets; the rest on the stop logic
function run(path, { sl = null, tp = [], trail = null, act = 1, tmax = H6 }) { let left = 1, res = 0, peak = 1, armed = act <= 1; const done = tp.map(() => false);
  for (let i = 1; i < path.length && i <= tmax; i++) { /* minute 0 holds prices from before the buy */ const [h, l, c] = path[i];
    // stops first (cautious)
    const stopAt = Math.max(sl ?? 0, armed && trail ? peak * (1 - trail) : 0);
    if (stopAt > 0 && l <= stopAt) { res += left * net(Math.min(stopAt, c)); return res; /* a minute that CLOSED below the stop is a fall through it (a rug inside the minute): sold at its close, never at the stop */ }
    for (let k = 0; k < tp.length; k++) if (!done[k] && h >= tp[k][1]) { done[k] = true; const s = Math.min(tp[k][0], left); res += s * net(tp[k][1]); left -= s; if (left <= 1e-9) return res; }
    if (h > peak) peak = h; if (!armed && peak >= act) armed = true; }
  return res + left * net(path[Math.min(path.length - 1, tmax)][2]); }
const rules = [];
for (const t of [0.2, 0.3, 0.4, 0.5]) rules.push([`trail ${t * 100}% from the buy`, { trail: t }]);
for (const a of [1.3, 1.5, 2]) for (const t of [0.2, 0.3, 0.5]) for (const sl of [0.7, 0.8]) rules.push([`stop ${sl}x, from ${a}x trail ${t * 100}%`, { sl, act: a, trail: t }]);
for (const x of [1.3, 1.5, 2, 3]) for (const sl of [0.7, 0.8]) rules.push([`sell all at ${x}x, stop ${sl}x`, { sl, tp: [[1, x]] }]);
for (const sl of [0.7, 0.8]) for (const t of [0.3, 0.5]) { rules.push([`half at 1.5x, rest trail ${t * 100}%, stop ${sl}x`, { sl, tp: [[0.5, 1.5]], act: 1.5, trail: t }]); rules.push([`half at 2x, rest trail ${t * 100}%, stop ${sl}x`, { sl, tp: [[0.5, 2]], act: 2, trail: t }]); rules.push([`third at 1.5x, third at 3x, rest trail ${t * 100}%, stop ${sl}x`, { sl, tp: [[1 / 3, 1.5], [1 / 3, 3]], act: 1.5, trail: t }]); }
for (const x of [2, 3, 4, 5]) for (const sl of [0.5, 0.6]) rules.push([`AWAY: sell all at ${x}x, stop ${sl}x from the buy, else hold 6 h`, { sl, tp: [[1, x]] }]);
for (const sl of [0.5, 0.7, 0.8]) rules.push([`AWAY ladder: third at 2x, third at 3x, third at 5x, stop ${sl}x`, { sl, tp: [[1 / 3, 2], [1 / 3, 3], [1 / 3, 5]] }]);
for (const m of [30, 60, 120]) rules.push([`stop 0.8x, sell all at 2x, else sell at ${m} min`, { sl: 0.8, tp: [[1, 2]], tmax: m }]);
const out = rules.map(([name, r]) => { const v = buys.map((b) => run(b.path, r) * ST), s = v.reduce((a, x) => a + x, 0), srt = [...v].sort((a, b) => b - a);
  return { name, sol: s, won: v.filter((x) => x > 0).length, h1: v.slice(0, half).reduce((a, x) => a + x, 0), h2: v.slice(half).reduce((a, x) => a + x, 0), nob3: s - srt.slice(0, 3).reduce((a, x) => a + x, 0) }; });
out.sort((a, b) => b.sol - a.sol);
const chk = buys.filter((b) => b.rec != null), sim = chk.reduce((a, b) => a + run(b.path, { trail: 0.2 }) * ST, 0), rec = chk.reduce((a, b) => a + b.rec * ST, 0);
console.log(`${BOOK}: ${buys.length} buys with bars · check, 20% trail: replay ${sim.toFixed(2)} SOL vs bot's record ${rec.toFixed(2)} SOL on ${chk.length}`);
console.log("rule | SOL @0.5 | won | 1st half | 2nd half | without best 3");
for (const o of out.slice(0, 15).concat(out.filter((o) => o.name.startsWith("AWAY") && !out.slice(0, 15).includes(o)))) console.log(`${o.name} | ${o.sol.toFixed(2)} | ${o.won}/${buys.length} | ${o.h1.toFixed(2)} | ${o.h2.toFixed(2)} | ${o.nob3.toFixed(2)}`);
console.log("… worst 3:"); for (const o of out.slice(-3)) console.log(`${o.name} | ${o.sol.toFixed(2)}`);
// the same best five rules on the buys where fresh wallets held ≥ 10.5% at the buy (the strongest entry split in the published data, 29 Nov 01:55 UK)
const fr = buys.filter((b) => (b.gate.fresh ?? -1) >= 0.105), rest = buys.filter((b) => !((b.gate.fresh ?? -1) >= 0.105));
console.log(`entry split — fresh wallets ≥ 10.5%: ${fr.length} buys · the others: ${rest.length}`);
for (const o of out.slice(0, 5)) { const r = rules.find((x) => x[0] === o.name)[1], a = fr.reduce((s, b) => s + run(b.path, r) * ST, 0), c = rest.reduce((s, b) => s + run(b.path, r) * ST, 0); console.log(`${o.name} | fresh ≥10.5% ${a.toFixed(2)} | others ${c.toFixed(2)}`); }
