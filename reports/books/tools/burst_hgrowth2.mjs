// HOLDER-GROWTH ANALYSIS v2 (18 Dec 2026, research only). Per coin (our FIRST buy), features ChatGPT asked for, each computed only from data at
// or before the time it names: wallet AGE of new holders (first-ever tx, ages.json), token RETENTION of new buyers, DORMANCY before the burst,
// ENTRY POSITION (price at fill ÷ pre-burst baseline), LIQUIDITY (pool token reserve × price ≈ SOL side), coin age. Outcome = confirmed 6 h high
// (same rule as v1). Prints AUC per feature for runner (≥2x) vs not, medians by group, and a CSV (no addresses). usage: burst_hgrowth2.mjs DB [csv]
import { readFileSync, existsSync, createReadStream } from "node:fs"; import { createInterface } from "node:readline";
const H = "/root/burst-holders-full", ST = JSON.parse(readFileSync(H + "/state.json", "utf8")), CSV = process.argv.includes("csv"), D = 864e5;
let AGES = {}; try { AGES = JSON.parse(readFileSync(H + "/ages.json", "utf8")); } catch {}
const T = readFileSync("/root/burst/data/trades.jsonl", "utf8").split("\n").map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter((t) => t && !t.paper && t.fillT && Number.isFinite(t.pnl));
const firstBuy = new Map(); for (const t of T.sort((a, b) => a.fillT - b.fillT)) if (!firstBuy.has(t.mint)) firstBuy.set(t.mint, t);
const med = (v) => { const a = v.filter((x) => Number.isFinite(x)).sort((x, y) => x - y); return a.length ? a[Math.floor(a.length / 2)] : null; };
const rows = [];
for (const [mint, info] of Object.entries(ST.done)) {
  const t = firstBuy.get(mint), f = `${H}/ev/${mint}.jsonl`; if (!t || !existsSync(f) || info.err) continue; const fill = t.fillT;
  const R = []; for await (const l of createInterface({ input: createReadStream(f), crlfDelay: Infinity })) { if (!l) continue; try { R.push(JSON.parse(l)); } catch {} }
  R.sort((a, b) => a.s - b.s || a.i - b.i); const cnt = new Map(); for (const r of R) for (const e of r.ev) cnt.set(e[0], (cnt.get(e[0]) || 0) + 1);
  const pools = new Set([...cnt].filter(([, c]) => c > R.length * 0.2).map(([o]) => o)), poolOwner = [...cnt].sort((a, b) => b[1] - a[1])[0]?.[0];
  const px = []; for (const r of R) for (const [o, pre, post, sol, sg] of r.ev) { if (pools.has(o) || !sg || sol == null) continue; const dt = post - pre; if (!dt || Math.abs(sol) < 0.05 || (dt > 0) !== (sol < 0)) continue; px.push([r.t, Math.abs(sol) / Math.abs(dt)]); }
  const p0 = med(px.filter((p) => p[0] < fill).slice(-7).map((p) => p[1])); if (!p0) continue;
  const after = px.filter((p) => p[0] >= fill && p[0] <= fill + 6 * 3600e3); let peak = 0, prevC = p0;
  for (let i = 2; i < after.length; i++) { const tri = [after[i - 2][1], after[i - 1][1], after[i][1]], c = med(tri); if (tri.some((v) => v < c * 0.75 || v > c * 1.25) || c > prevC * 20 || c < prevC * 0.2) continue; prevC = c; peak = Math.max(peak, c); }
  const reach = peak ? peak / p0 : 1;
  const xAt = (sec) => { const w = px.filter((p) => p[0] >= fill + (sec - 15) * 1000 && p[0] <= fill + (sec + 15) * 1000).map((p) => p[1]); const m = med(w); return m ? +(m / p0).toFixed(3) : null; };
  // entry position: baseline = median swap price in [fill-60m, fill-5m] (else the last 7 swaps before fill-5m)
  let base = med(px.filter((p) => p[0] >= fill - 3600e3 && p[0] < fill - 300e3).map((p) => p[1])); if (!base) base = med(px.filter((p) => p[0] < fill - 300e3).slice(-7).map((p) => p[1]));
  // dormancy: signer, non-pool token changes before the burst window
  const act = (a, b) => { let n = 0; for (const r of R) { if (r.t < fill - a || r.t >= fill - b) continue; for (const e of r.ev) if (e[4] && !pools.has(e[0])) n++; } return n; };
  let lastBefore = null; for (const r of R) { if (r.t >= fill - 300e3) break; if (r.ev.some((e) => e[4] && !pools.has(e[0]))) lastBefore = r.t; }
  // liquidity: pool token reserve just before fill × price → SOL side (constant product)
  let poolTok = null; for (const r of R) { if (r.t >= fill) break; for (const [o, , post] of r.ev) if (o === poolOwner) poolTok = post; }
  const dec = info.dec ?? 6, poolSol = poolTok != null ? (poolTok) * p0 : null; // p0 is SOL per raw token unit
  // new holders + ages + retention
  const entries = []; const balNow = new Map();
  for (const r of R) for (const [o, pre, post, sol, sg] of r.ev) { if (pools.has(o)) continue; if (sg && pre === 0 && post > 0 && r.t >= fill - 300e3 && r.t < fill + 120e3) entries.push({ o, t: r.t, got: post, sol: Math.max(0, -(sol || 0)) }); }
  const byOwner = new Map(); for (const r of R) for (const [o, , post] of r.ev) { if (pools.has(o)) continue; (byOwner.get(o) || byOwner.set(o, []).get(o)).push([r.t, post]); }
  const balAt = (o, tt) => { let b = 0; for (const [x, p] of byOwner.get(o) || []) { if (x > tt) break; b = p; } return b; };
  const win = (a, b) => entries.filter((e) => e.t >= fill + a * 1000 && e.t < fill + b * 1000);
  const ageSplit = (E) => { const o = { n: E.length, sol: 0, n7: 0, sol7: 0, n30: 0, n1: 0, unk: 0 }; for (const e of E) { o.sol += e.sol; const ft = AGES[e.o]; if (!ft) { o.unk++; continue; } const d = (e.t - ft) / D; if (d >= 7) { o.n7++; o.sol7 += e.sol; } if (d >= 30) o.n30++; if (d < 1) o.n1++; } return o; };
  const ret = (E, after) => { let got = 0, kept = 0, wallets = 0, still = 0; for (const e of E) { if (e.t + after * 1000 > fill + 600e3) continue; const b = balAt(e.o, e.t + after * 1000); got += e.got; kept += Math.min(b, e.got); wallets++; if (b >= e.got * 0.1) still++; } return { tok: got ? kept / got : null, wal: wallets ? still / wallets : null }; };
  const pre = ageSplit(win(-300, 0)), a60 = ageSplit(win(0, 60)), a120 = ageSplit(win(60, 120)), Ept = win(-60, 30);
  const firstT = R[0]?.t;
  rows.push({ sym: t.sym, mint6: mint.slice(0, 6), fillUTC: new Date(fill).toISOString().slice(0, 16), book: t.signal?.book, pnl: +t.pnl.toFixed(4), reach: +reach.toFixed(2), x60: xAt(60), x120: xAt(120),
    coinAgeH: !info.capped && firstT ? +((fill - firstT) / 3600e3).toFixed(1) : null, riseAtFill: base ? +(p0 / base).toFixed(2) : null,
    act30m: act(1800e3, 300e3), act1h: act(3600e3, 300e3), act6h: act(6 * 3600e3, 300e3), act24h: act(24 * 3600e3, 300e3), quietMinBefore: lastBefore ? +((fill - 300e3 - lastBefore) / 60e3).toFixed(1) : null,
    poolSol: poolSol != null ? +poolSol.toFixed(1) : null,
    preNew: pre.n, preNew7: pre.n7, preSol7share: pre.sol ? +(pre.sol7 / pre.sol).toFixed(2) : null, preNew30: pre.n30, preNew1d: pre.n1, preAgeUnk: pre.unk,
    a60New: a60.n, a60New7: a60.n7, a60Sol7: +a60.sol7.toFixed(1), a60Sol7share: a60.sol ? +(a60.sol7 / a60.sol).toFixed(2) : null, a120New7: a120.n7, a120Sol7: +a120.sol7.toFixed(1),
    keepTok30: ret(Ept, 30).tok, keepTok60: ret(Ept, 60).tok, keepTok120: ret(Ept, 120).tok, keepWal60: ret(Ept, 60).wal, keepWal120: ret(Ept, 120).wal });
}
const y = rows.map((r) => r.reach >= 2), auc = (k, lowerBetter) => { const P = [], N = []; rows.forEach((r, i) => { const v = r[k]; if (v == null || !Number.isFinite(v)) return; (y[i] ? P : N).push(lowerBetter ? -v : v); }); if (!P.length || !N.length) return null; let s = 0; for (const p of P) for (const n of N) s += p > n ? 1 : p === n ? 0.5 : 0; return { a: s / (P.length * N.length), np: P.length, nn: N.length }; };
console.log(`coins ${rows.length}, runners ≥2x ${y.filter(Boolean).length}, wallet ages known for ${Object.keys(AGES).length} wallets`);
const K = Object.keys(rows[0]).filter((k) => !["sym", "mint6", "fillUTC", "book", "pnl", "reach", "x60", "x120"].includes(k));
const res = K.map((k) => [k, auc(k)]).filter((x) => x[1]).sort((a, b) => Math.abs(b[1].a - 0.5) - Math.abs(a[1].a - 0.5));
console.log("\nAUC runner vs not (0.5 = no signal; below 0.5 = LOWER values go with runners)"); for (const [k, v] of res) console.log(`${v.a.toFixed(3)}  ${k}  (runners ${v.np}, others ${v.nn})`);
const grp = (x) => (x < 1.2 ? "a dead" : x < 1.5 ? "b 1.2-1.5" : x < 2 ? "c 1.5-2" : x < 3 ? "d 2-3" : x < 5 ? "e 3-5" : "f 5x+");
console.log("\nMEDIANS by group"); console.log(["group", "n", ...K].join(" | "));
for (const g of ["a dead", "b 1.2-1.5", "c 1.5-2", "d 2-3", "e 3-5", "f 5x+"]) { const v = rows.filter((r) => grp(r.reach) === g); console.log([g, v.length, ...K.map((k) => { const m = med(v.map((r) => r[k])); return m == null ? "-" : +(+m).toFixed(2); })].join(" | ")); }
if (CSV) { const C = Object.keys(rows[0]); console.log("\nCSV"); console.log(C.join(",")); const q = (v) => (typeof v === "string" ? '"' + v.replace(/"/g, '""') + '"' : v ?? ""); for (const r of rows) console.log(C.map((k) => q(r[k])).join(",")); }
