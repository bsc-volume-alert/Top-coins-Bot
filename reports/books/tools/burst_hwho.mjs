// WHO STARTS THE PUMP? (18 Dec 2026, research only). For each coin (our first buy), the wallets active from 5 min to 1 min BEFORE our fill
// (default window −300..−60 s; pass e.g. w-60-0 for another). Owner-level, signers only, pools excluded. Classifies:
//   NEW from zero → FIRST-EVER (never held this coin in its full history) or RETURNING (held earlier, sold out, came back)
//   EXISTING holders → adding / partly selling / fully exiting
// For new holders: real wallet age band, SOL in, whether they sold before our fill (and their SOL multiple), still holding at our fill,
// at +5 min and +30 min; the first 5 new holders of the window ("initiators"). Also wallets that were early in 2+ coins (in-sample).
// Aggregated by outcome group (confirmed 6 h high, as burst_hgrowth). No addresses printed. usage: burst_hwho.mjs DB [w-300--60]
import { readFileSync, existsSync, createReadStream } from "node:fs"; import { createInterface } from "node:readline";
const H = "/root/burst-holders-full", ST = JSON.parse(readFileSync(H + "/state.json", "utf8")), D = 864e5;
const wa = process.argv.find((x) => /^w-?\d+--?\d+$/.test(x)); const m = wa && wa.match(/^w(-?\d+)-(-?\d+)$/), [WA, WB] = m ? [Number(m[1]), Number(m[2])] : [-300, -60];
let AGES = {}; try { AGES = JSON.parse(readFileSync(H + "/ages.json", "utf8")); } catch {}
const T = readFileSync("/root/burst/data/trades.jsonl", "utf8").split("\n").map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter((t) => t && !t.paper && t.fillT && Number.isFinite(t.pnl));
const firstBuy = new Map(); for (const t of T.sort((a, b) => a.fillT - b.fillT)) if (!firstBuy.has(t.mint)) firstBuy.set(t.mint, t);
const med = (v) => { const a = v.filter((x) => Number.isFinite(x)).sort((x, y) => x - y); return a.length ? a[Math.floor(a.length / 2)] : null; };
const band = (d) => (d == null ? "unknown" : d < 1 / 24 ? "<1h" : d < 1 ? "1h-1d" : d < 7 ? "1-7d" : d < 30 ? "7-30d" : d < 90 ? "30-90d" : d < 365 ? "90d-1y" : "1y+");
const BANDS = ["<1h", "1h-1d", "1-7d", "7-30d", "30-90d", "90d-1y", "1y+", "unknown"];
const grp = (x) => (x < 1.2 ? "a dead <1.2x" : x < 1.5 ? "b 1.2-1.5x" : x < 2 ? "c 1.5-2x" : x < 3 ? "d 2-3x" : x < 5 ? "e 3-5x" : "f 5x+");
const G = new Map(), early = new Map();
for (const [mint, info] of Object.entries(ST.done)) {
  const t = firstBuy.get(mint), f = `${H}/ev/${mint}.jsonl`; if (!t || !existsSync(f) || info.err) continue; const fill = t.fillT;
  const R = []; for await (const l of createInterface({ input: createReadStream(f), crlfDelay: Infinity })) { if (!l) continue; try { R.push(JSON.parse(l)); } catch {} }
  R.sort((a, b) => a.s - b.s || a.i - b.i); const cnt = new Map(); for (const r of R) for (const e of r.ev) cnt.set(e[0], (cnt.get(e[0]) || 0) + 1);
  const pools = new Set([...cnt].filter(([, c]) => c > R.length * 0.2).map(([o]) => o));
  const px = []; for (const r of R) for (const [o, pre, post, sol, sg] of r.ev) { if (pools.has(o) || !sg || sol == null) continue; const dt = post - pre; if (!dt || Math.abs(sol) < 0.05 || (dt > 0) !== (sol < 0)) continue; px.push([r.t, Math.abs(sol) / Math.abs(dt)]); }
  const p0 = med(px.filter((p) => p[0] < fill).slice(-7).map((p) => p[1])); if (!p0) continue;
  const after = px.filter((p) => p[0] >= fill && p[0] <= fill + 6 * 3600e3); let peak = 0, prevC = p0;
  for (let i = 2; i < after.length; i++) { const tri = [after[i - 2][1], after[i - 1][1], after[i][1]], c = med(tri); if (tri.some((v) => v < c * 0.75 || v > c * 1.25) || c > prevC * 20 || c < prevC * 0.2) continue; prevC = c; peak = Math.max(peak, c); }
  const g = grp(peak ? peak / p0 : 1); const A = G.get(g) || G.set(g, { coins: 0, newFirst: [], newRet: [], add: [], addSol: [], part: [], exit: [], exitSol: [], recs: [], init: [] }).get(g); A.coins++;
  // per-owner history
  const hist = new Map(); for (const r of R) for (const [o, pre, post, sol, sg] of r.ev) { if (pools.has(o)) continue; (hist.get(o) || hist.set(o, []).get(o)).push({ t: r.t, pre, post, sol: sol ?? 0, sg }); }
  const balAt = (o, tt) => { let b = 0; for (const h of hist.get(o) || []) { if (h.t > tt) break; b = h.post; } return b; };
  const a = fill + WA * 1000, b = fill + WB * 1000; let nf = 0, nr = 0, ad = 0, adS = 0, pt = 0, ex = 0, exS = 0; const seenNew = new Set(), order = [];
  for (const r of R) { if (r.t < a || r.t >= b) continue; for (const [o, pre, post, sol, sg] of r.ev) { if (pools.has(o) || !sg) continue; const H0 = hist.get(o);
      if (pre === 0 && post > 0) { if (seenNew.has(o)) continue; seenNew.add(o); const heldBefore = H0.some((h) => h.t < r.t && h.post > 0); heldBefore ? nr++ : nf++;
        const ft = AGES[o], ageD = ft ? (r.t - ft) / D : null; let solIn = Math.max(0, -(sol || 0)), solOut = 0, soldBeforeFill = false;
        for (const h of H0) { if (h.t <= r.t) continue; if (h.t < fill) { if (h.post > h.pre) solIn += Math.max(0, -h.sol); else { solOut += Math.max(0, h.sol); if (h.post === 0) soldBeforeFill = true; } } }
        let solOut30 = solOut; for (const h of H0) if (h.t >= fill && h.t < fill + 1800e3 && h.post < h.pre) solOut30 += Math.max(0, h.sol);
        const inPre = H0.some((h) => h.t >= fill - 300e3 && h.t < fill - 60e3), beforeFill = H0.some((h) => h.t < Math.min(r.t, fill));
        const rec = { inPre, beforeFill, type: heldBefore ? "returning" : "first-ever", band: band(ageD), solIn, soldBeforeFill, multBeforeFill: solIn ? solOut / solIn : null, holdFill: balAt(o, fill) > 0, hold5: balAt(o, fill + 300e3) > 0, hold30: balAt(o, fill + 1800e3) > 0, mult30: solIn ? solOut30 / solIn : null };
        A.recs.push(rec); order.push(rec); const e = early.get(o) || early.set(o, []).get(o); e.push(g); }
      else if (post === 0 && pre > 0) { ex++; exS += Math.max(0, sol || 0); } else if (post > pre) { ad++; adS += Math.max(0, -(sol || 0)); } else pt++; } }
  A.newFirst.push(nf); A.newRet.push(nr); A.add.push(ad); A.addSol.push(adS); A.part.push(pt); A.exit.push(ex); A.exitSol.push(exS); A.init.push(...order.slice(0, 5));
}
const pct = (n, d) => (d ? Math.round((100 * n) / d) + "%" : "-");
console.log(`WINDOW ${WA}..${WB} s relative to our fill · first buy per coin · ages known for ${Object.keys(AGES).length} wallets`);
for (const g of [...G.keys()].sort()) { const A = G.get(g), N = A.recs.length;
  console.log(`\n=== ${g} · ${A.coins} coins · new holders in window: ${N} (median per coin: first-ever ${med(A.newFirst)}, returning ${med(A.newRet)})`);
  console.log(`  existing holders per coin (median): adding ${med(A.add)} (${(med(A.addSol) ?? 0).toFixed(2)} SOL) · part-selling ${med(A.part)} · fully exiting ${med(A.exit)} (${(med(A.exitSol) ?? 0).toFixed(2)} SOL)`);
  console.log(`  new holders: first-ever ${pct(A.recs.filter((r) => r.type === "first-ever").length, N)} · returning ${pct(A.recs.filter((r) => r.type === "returning").length, N)}`);
  console.log(`  wallet age: ` + BANDS.map((bd) => `${bd} ${pct(A.recs.filter((r) => r.band === bd).length, N)}`).join(" · "));
  console.log(`  SOL in per new holder: median ${(med(A.recs.map((r) => r.solIn)) ?? 0).toFixed(3)} · total ${A.recs.reduce((s, r) => s + r.solIn, 0).toFixed(1)} · 1+ SOL buyers ${pct(A.recs.filter((r) => r.solIn >= 1).length, N)}`);
  console.log(`  sold out BEFORE our fill ${pct(A.recs.filter((r) => r.soldBeforeFill).length, N)} (median SOL multiple of those ${(med(A.recs.filter((r) => r.soldBeforeFill).map((r) => r.multBeforeFill)) ?? 0).toFixed(2)}x) · still holding at our fill ${pct(A.recs.filter((r) => r.holdFill).length, N)} · at +5 min ${pct(A.recs.filter((r) => r.hold5).length, N)} · at +30 min ${pct(A.recs.filter((r) => r.hold30).length, N)}`);
  console.log(`  realised by +30 min: median SOL multiple ${(med(A.recs.map((r) => r.mult30)) ?? 0).toFixed(2)}x`);
  for (const ty of ["first-ever", "returning"]) { const S = A.recs.filter((r) => r.type === ty); if (!S.length) continue; console.log(`    ${ty} (${S.length}): 7d+ ${pct(S.filter((r) => ["7-30d", "30-90d", "90d-1y", "1y+"].includes(r.band)).length, S.length)} · <1d ${pct(S.filter((r) => ["<1h", "1h-1d"].includes(r.band)).length, S.length)} · median SOL ${(med(S.map((r) => r.solIn)) ?? 0).toFixed(3)} · sold before fill ${pct(S.filter((r) => r.soldBeforeFill).length, S.length)} · holding +30 min ${pct(S.filter((r) => r.hold30).length, S.length)}`); }
  console.log(`  SAME PEOPLE? active in the 5→1 min pre-window ${pct(A.recs.filter((r) => r.inPre).length, N)} · active any time before (this entry or our fill) ${pct(A.recs.filter((r) => r.beforeFill).length, N)}`);
  const I = A.init; console.log(`  FIRST 5 new holders of the window (${I.length}): first-ever ${pct(I.filter((r) => r.type === "first-ever").length, I.length)} · 7d+ ${pct(I.filter((r) => ["7-30d", "30-90d", "90d-1y", "1y+"].includes(r.band)).length, I.length)} · <1d ${pct(I.filter((r) => ["<1h", "1h-1d"].includes(r.band)).length, I.length)} · median SOL ${(med(I.map((r) => r.solIn)) ?? 0).toFixed(3)} · sold before our fill ${pct(I.filter((r) => r.soldBeforeFill).length, I.length)} · holding +30 min ${pct(I.filter((r) => r.hold30).length, I.length)}`);
}
const rep = [...early.values()].filter((v) => v.length >= 2); const hitR = rep.filter((v) => v.some((g) => g >= "d")).length;
console.log(`\nREPEAT EARLY WALLETS (in this window in 2+ of our coins, in-sample): ${rep.length} wallets · in 3+ coins ${rep.filter((v) => v.length >= 3).length} · in 5+ ${rep.filter((v) => v.length >= 5).length}`);
const tally = (v) => { const r = v.filter((g) => g >= "d").length; return r / v.length; }; const multi = rep.filter((v) => v.length >= 3);
console.log(`  share of their coins that ran 2x+: wallets in 3+ coins median ${(med(multi.map(tally)) ?? 0).toFixed(2)} · base rate of all coins ${(([...G].reduce((s, [g, A]) => s + (g >= "d" ? A.coins : 0), 0)) / [...G].reduce((s, [, A]) => s + A.coins, 0)).toFixed(2)}`);
