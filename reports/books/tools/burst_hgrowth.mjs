// HOLDER-GROWTH ANALYSIS v1 (18 Dec 2026, research only). Reads the collected per-owner balance changes (/root/burst-holders-full/ev) and our
// trades. One row per coin = our FIRST buy of that coin. Outcome = highest CONFIRMED price (median of 3 consecutive swaps of 0.05 SOL+) within
// 6 h after our fill ÷ price at fill (median of the 5 swaps before fill). Per interval relative to the fill: new holders (owner signed, balance
// 0 → >0), full exits (>0 → 0), net, SOL spent by new holders, SOL taken out by OLD holders (= holding 5 min before our fill), SOL old holders
// added. Pool/curve owners (in >20% of txs) excluded. Prints medians per outcome group + a per-coin CSV (no wallet addresses).
// usage: burst_hgrowth.mjs DB [csv]
import { readFileSync, existsSync } from "node:fs"; import { createReadStream } from "node:fs"; import { createInterface } from "node:readline";
const H = "/root/burst-holders-full", ST = JSON.parse(readFileSync(H + "/state.json", "utf8")), CSV = process.argv.includes("csv");
const T = readFileSync("/root/burst/data/trades.jsonl", "utf8").split("\n").map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter((t) => t && !t.paper && t.fillT && Number.isFinite(t.pnl));
const A6 = new Map(); for (const l of readFileSync("/root/burst/data/after6h.jsonl", "utf8").split("\n")) { try { const o = JSON.parse(l); if (o.mint && o.max > 0) A6.set(o.mint, Math.max(A6.get(o.mint) || 0, o.max)); } catch {} }
const firstBuy = new Map(); for (const t of T.sort((a, b) => a.fillT - b.fillT)) if (!firstBuy.has(t.mint)) firstBuy.set(t.mint, t);
const IV = [[-300, -60], [-60, -30], [-30, -10], [-10, 0], [0, 10], [10, 30], [30, 60], [60, 120], [120, 180], [180, 300]];
const lab = (a, b) => `${a}..${b}s`;
const med = (v) => { const a = v.filter((x) => Number.isFinite(x)).sort((x, y) => x - y); return a.length ? a[Math.floor(a.length / 2)] : null; };
const rows = [];
for (const [mint, info] of Object.entries(ST.done)) {
  const t = firstBuy.get(mint), f = `${H}/ev/${mint}.jsonl`; if (!t || !existsSync(f) || info.err) continue; const fill = t.fillT;
  const R = []; for await (const l of createInterface({ input: createReadStream(f), crlfDelay: Infinity })) { if (!l) continue; try { R.push(JSON.parse(l)); } catch {} }
  R.sort((a, b) => a.s - b.s || a.i - b.i); const cnt = new Map(); for (const r of R) for (const e of r.ev) cnt.set(e[0], (cnt.get(e[0]) || 0) + 1);
  const pools = new Set([...cnt].filter(([, c]) => c > R.length * 0.2).map(([o]) => o));
  // prices from signer swaps of 0.05 SOL+
  const px = []; for (const r of R) for (const [o, pre, post, sol, sg] of r.ev) { if (pools.has(o) || !sg || sol == null) continue; const dt = post - pre; if (!dt || Math.abs(sol) < 0.05) continue; if ((dt > 0) !== (sol < 0)) continue; px.push([r.t, Math.abs(sol) / Math.abs(dt)]); }
  const before = px.filter((p) => p[0] < fill).slice(-7).map((p) => p[1]), p0 = med(before); if (!p0) continue; /* sanity vs our own fill price is checked in the CSV (ourX) */
  const after = px.filter((p) => p[0] >= fill && p[0] <= fill + 6 * 3600e3); let peak = 0, low = Infinity, lastP = p0;
  /* confirmed = 3 consecutive swaps within ±25% of their median AND within 0.2x–20x of the previous confirmed price (kills bundle/multi-coin prints) */
  let prevC = p0; for (let i = 2; i < after.length; i++) { const tri = [after[i - 2][1], after[i - 1][1], after[i][1]], c = med(tri); if (tri.some((v) => v < c * 0.75 || v > c * 1.25)) continue; if (c > prevC * 20 || c < prevC * 0.2) continue; prevC = c; peak = Math.max(peak, c); low = Math.min(low, c); }
  const reach = peak ? peak / p0 : 1, worst = low < Infinity ? low / p0 : 1;
  const ref = fill - 300e3, bal = new Map(), firstSeen = new Map(); for (const r of R) for (const [o, pre, post] of r.ev) { if (!firstSeen.has(o)) firstSeen.set(o, [r.t, pre]); if (r.t < ref) bal.set(o, post); }
  const old = (o) => (bal.has(o) ? bal.get(o) > 0 : (firstSeen.get(o)?.[0] >= ref && firstSeen.get(o)[1] > 0));
  const holdersAtRef = [...bal.values()].filter((v) => v > 0).length;
  const row = { sym: t.sym, mint6: mint.slice(0, 6), fillUTC: new Date(fill).toISOString().slice(0, 16), book: t.signal?.book, pnl: t.pnl, reach: +reach.toFixed(2), worst: +worst.toFixed(2), holdersAtRef, tx: info.tx, capped: !!info.capped, botHeldX: t.high && t.entry ? +(t.high / t.entry).toFixed(2) : null, botAfterX: A6.get(mint) && t.entry ? +(A6.get(mint) / t.entry).toFixed(2) : null };
  for (const [a, b] of IV) { let ne = 0, ex = 0, nSol = 0, oSell = 0, oBuy = 0; for (const r of R) { if (r.t < fill + a * 1000 || r.t >= fill + b * 1000) continue;
      for (const [o, pre, post, sol, sg] of r.ev) { if (pools.has(o) || !sg) continue; const isOld = old(o);
        if (pre === 0 && post > 0) { ne++; nSol += Math.max(0, -(sol || 0)); } else if (post === 0 && pre > 0) { ex++; if (isOld) oSell += Math.max(0, sol || 0); } else if (post > pre) { if (isOld) oBuy += Math.max(0, -(sol || 0)); } else if (isOld) oSell += Math.max(0, sol || 0); } }
    const k = lab(a, b); row["new " + k] = ne; row["exit " + k] = ex; row["net " + k] = ne - ex; row["newSOL " + k] = +nSol.toFixed(2); row["oldSell " + k] = +oSell.toFixed(2); row["oldBuy " + k] = +oBuy.toFixed(2); }
  rows.push(row); }
const grp = (x) => (x < 1.2 ? "a dead <1.2x" : x < 1.5 ? "b low 1.2-1.5x" : x < 2 ? "c medium 1.5-2x" : x < 3 ? "d 2-3x" : x < 5 ? "e 3-5x" : "f 5x+");
console.log(`coins analysed: ${rows.length} (first buy per coin; outcome = confirmed high within 6 h after our fill)`);
const G = new Map(); for (const r of rows) (G.get(grp(r.reach)) || G.set(grp(r.reach), []).get(grp(r.reach))).push(r);
for (const m of ["new", "exit", "net", "newSOL", "oldSell", "oldBuy"]) {
  console.log(`\n== MEDIAN ${m} per interval (seconds relative to our fill)`); console.log(["group", "n", ...IV.map(([a, b]) => lab(a, b))].join(" | "));
  for (const g of [...G.keys()].sort()) { const v = G.get(g); console.log([g, v.length, ...IV.map(([a, b]) => med(v.map((r) => r[m + " " + lab(a, b)])))].join(" | ")); } }
console.log("\n== MEDIAN holders 5 min before our fill (seen in history): " + [...G.keys()].sort().map((g) => `${g}: ${med(G.get(g).map((r) => r.holdersAtRef))}`).join(" · "));
if (CSV) { const K = Object.keys(rows[0] || {}); console.log("\nCSV"); console.log(K.join(",")); for (const r of rows) console.log(K.map((k) => r[k]).join(",")); }
