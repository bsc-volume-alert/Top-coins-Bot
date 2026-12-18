// HOLDER-GROWTH ANALYSIS v3.1 — v3 corrected after ChatGPT review 2, v3.1 after review 3 (shared burst_hlib loader, same-window absorption, like-for-like exit replay).
// Fixes: (1) capped coins use the re-fetched decision window (/root/burst-holders-recap); a coin whose data does not cover fill−5 min … fill+6 h
// gets outcome UNKNOWN and is excluded (never scored 1x). (2) UNIQUE wallets, first entry only, purchase ≥ 0.05 SOL, our wallet excluded,
// returning holders flagged separately. (3) point-in-time prices: 60 s = swaps 40–60 s, 120 s = swaps 100–120 s (no look-ahead).
// (4) replay only acts on coins we still HELD at 120 s (trades exitT); controls: sell-all-held-at-120 s, and random picks of the same size.
// Also: leading test (first-minute measures vs price change 60→120 s), low-quality-buying flag, 5x+ monetisation table, per-coin (not pooled).
import { readFileSync, existsSync, createReadStream } from "node:fs"; import { createInterface } from "node:readline";
const LIB = await (async () => { const { existsSync: ex } = await import("node:fs"); for (const u of ["./burst_hlib.mjs", "../../reports/books/tools/burst_hlib.mjs", "../reports/books/tools/burst_hlib.mjs", "/root/older-review/reports/books/tools/burst_hlib.mjs"]) { const f = u.startsWith("/") ? u : new URL(u, import.meta.url).pathname; if (ex(f)) return import(f); } throw new Error("burst_hlib.mjs not found"); })();
const { ME, D, SF, med, trades, loadCoin } = LIB; // v3.1: shared loader — program-based pools, start AND end coverage, no-peak = unknown, verified creator
const MIN = 0.05, CSV = process.argv.includes("csv"); let AGES = {}; try { AGES = JSON.parse(readFileSync("/root/burst-holders-full/ages.json", "utf8")); } catch {}
const firstBuy = trades(), rows = [];
for (const mint of Object.keys(SF)) {
  const t = firstBuy.get(mint); if (!t) continue; const c = await loadCoin(mint, t);
  if (c.coverage !== "ok") { rows.push({ sym: t.sym, mint6: mint.slice(0, 6), coverage: c.coverage }); continue; }
  const { R, fill, px, p0, path, lifetime, reach, tPeak } = c, pools = { has: c.pool };
  const xIn = (a, b) => { const m = med(px.filter((p) => p[0] >= fill + a * 1000 && p[0] <= fill + b * 1000).map((p) => p[1])); return m ? m / p0 : null; };
  // unique new holders: first entry only, ≥0.05 SOL, signed, not pool, not us; returning = held this coin before
  const seen = new Set(), held = new Set(), E = [];
  for (const r of R) for (const [o, pre, post, sol, sg] of r.ev) { if (pools.has(o) || o === ME) continue; if (pre === 0 && post > 0 && sg && !seen.has(o) && -(sol || 0) >= MIN) { seen.add(o); E.push({ o, t: r.t, sol: -(sol || 0), ret: lifetime ? held.has(o) : null }); } if (post > 0) held.add(o); /* returning only meaningful with lifetime history; unique: a wallet counts once, at its first entry from zero */ }
  // exits (unique wallets fully out) and net
  const exitsIn = (a, b) => { const s = new Set(); for (const r of R) { if (r.t < fill + a * 1000 || r.t >= fill + b * 1000) continue; for (const [o, pre, post, , sg] of r.ev) if (!pools.has(o) && o !== ME && sg && pre > 0 && post === 0) s.add(o); } return s.size; };
  const win = (a, b) => { const w = E.filter((e) => e.t >= fill + a * 1000 && e.t < fill + b * 1000), u = new Map(); for (const e of w) if (!u.has(e.o)) u.set(e.o, e); const L = [...u.values()];
    const old = L.filter((e) => AGES[e.o] && e.t - AGES[e.o] >= 7 * D), unk = L.filter((e) => !AGES[e.o]); return { n: L.length, sol: L.reduce((s, e) => s + e.sol, 0), n7: old.length, sol7: old.reduce((s, e) => s + e.sol, 0), unk: unk.length, ret: L.filter((e) => e.ret).length, fresh: L.filter((e) => AGES[e.o] && e.t - AGES[e.o] < D).length }; };
  const w0 = win(-300, -60), wl = win(-60, 0), a1 = win(0, 60), a2 = win(60, 120), a12 = win(0, 120);

  // FROZEN TOP-20 holders at fill−5 min (lifetime-history coins only) (non-pool, not us) and what they did next; absorption = new-holder buying − top-20 selling
  const bal5 = new Map(); for (const r of R) { if (r.t >= fill - 300e3) break; for (const [o, , post] of r.ev) if (!pools.has(o) && o !== ME) bal5.set(o, post); }
  const top20 = [...bal5].filter(([, b]) => b > 0).sort((a, b) => b[1] - a[1]).slice(0, 20), topSet = new Set(top20.map(([o]) => o)), topTok = top20.reduce((s, [, b]) => s + b, 0);
  const topFlow = (a, b) => { let sold = 0, solOut = 0, solIn = 0; for (const r of R) { if (r.t < fill + a * 1000 || r.t >= fill + b * 1000) continue; for (const [o, pre, post, sol] of r.ev) { if (!topSet.has(o)) continue; if (post < pre) { sold += pre - post; solOut += Math.max(0, sol || 0); } else solIn += Math.max(0, -(sol || 0)); } } return { soldPct: topTok ? sold / topTok : null, solOut, solIn }; };
  // v3.1: SAME windows on both sides (ChatGPT review 3): top-20 selling 0→+120 s vs newcomer buying 0→+120 s; pre-buy selling kept separate
  const tfPre = topFlow(-300, 0), tf2 = topFlow(0, 120), tf10 = topFlow(0, 600), newBuy2 = win(0, 120).sol;
  // EARLIER ENTRY: cumulative unique new holders (≥0.05 SOL) counted from fill−10 min; price when 5/10/15/20 reached vs our fill price
  const early = {}; { const u = new Set(); let k = 0; for (const e of E) { if (e.t < fill - 600e3 || e.t > fill) continue; if (u.has(e.o)) continue; u.add(e.o); k++; for (const N of [5, 10, 15, 20]) if (k === N) { const pp = med(px.filter((p) => p[0] <= e.t && p[0] >= e.t - 20e3).map((p) => p[1])); early[N] = pp ? { secBefore: Math.round((fill - e.t) / 1000), adv: p0 / pp } : { secBefore: Math.round((fill - e.t) / 1000), adv: null }; } } }
  // CREATOR = signer whose balance rises in the coin's first transaction (full-history coins only)
  const creator = c.creator; // verified pump.fun create fee payer (burst_hverify creators)
  const crHeld5 = creator && lifetime ? (bal5.get(creator) || 0) > 0 : null; let crSellSol10 = 0; if (creator) for (const r of R) { if (r.t < fill - 300e3 || r.t >= fill + 600e3) continue; for (const [o, pre, post, sol] of r.ev) if (o === creator && post < pre) crSellSol10 += Math.max(0, sol || 0); }
  const heldAt120 = t.exitT ? t.exitT > fill + 120e3 : true;
  rows.push({ sym: t.sym, mint6: mint.slice(0, 6), coverage: "ok", fillUTC: new Date(fill).toISOString().slice(0, 16), book: t.signal?.book ?? "", pnl: +t.pnl.toFixed(4), reach: +reach.toFixed(2), minToPeak: tPeak ? +((tPeak - fill) / 60e3).toFixed(1) : null,
    heldSec: t.exitT ? Math.round((t.exitT - fill) / 1000) : null, heldAt120, why: (t.why || "").slice(0, 60), soldX: t.exit && t.entry ? +(t.exit / t.entry).toFixed(2) : null, heldHighX: t.high && t.entry ? +(t.high / t.entry).toFixed(2) : null,
    x60: xIn(40, 60), x120: xIn(100, 120),
    pre5_new: w0.n, pre5_new7: w0.n7, pre5_sol: +w0.sol.toFixed(2), pre5_ret: w0.ret, last60_new: wl.n, last60_new7: wl.n7,
    m1_new: a1.n, m1_new7: a1.n7, m1_sol: +a1.sol.toFixed(2), m1_sol7: +a1.sol7.toFixed(2), m1_exits: exitsIn(0, 60), m1_net: a1.n - exitsIn(0, 60), m1_unk: a1.unk, m1_fresh: a1.fresh,
    m2_new: a2.n, m2_new7: a2.n7, m2_sol: +a2.sol.toFixed(2), m2_sol7: +a2.sol7.toFixed(2), m2_exits: exitsIn(60, 120), m2_net: a2.n - exitsIn(60, 120),
    m12_new: a12.n, m12_new7: a12.n7, m12_sol7: +a12.sol7.toFixed(2), m12_net: a12.n - exitsIn(0, 120), m12_unk: a12.unk, m12_fresh: a12.fresh, m12_ret: a12.ret, path, top20PreSellSol: lifetime ? +tfPre.solOut.toFixed(2) : null, top20PreSoldPct: lifetime ? tfPre.soldPct : null, top20SoldPct2: lifetime ? tf2.soldPct : null, top20SolOut2: lifetime ? +tf2.solOut.toFixed(2) : null, top20SoldPct10: lifetime ? tf10.soldPct : null, top20SolOut10: lifetime ? +tf10.solOut.toFixed(2) : null, absorb2: lifetime ? +(newBuy2 - tf2.solOut).toFixed(2) : null, absorbRatio2: lifetime && newBuy2 ? +(tf2.solOut / newBuy2).toFixed(2) : null, lifetime: lifetime ? 1 : 0, creatorVerified: c.creatorVerified ? 1 : 0,
    e5sec: early[5]?.secBefore ?? null, e5adv: early[5]?.adv ?? null, e10sec: early[10]?.secBefore ?? null, e10adv: early[10]?.adv ?? null, e15sec: early[15]?.secBefore ?? null, e15adv: early[15]?.adv ?? null, e20sec: early[20]?.secBefore ?? null, e20adv: early[20]?.adv ?? null, crKnown: creator ? 1 : 0, crHeld5: crHeld5 == null ? null : crHeld5 ? 1 : 0, crSellSol10: creator ? +crSellSol10.toFixed(2) : null });
}
const ok = rows.filter((r) => r.coverage === "ok"), cov = {}; for (const r of rows) cov[r.coverage] = (cov[r.coverage] || 0) + 1;
console.log(`coins ${rows.length} · coverage ${JSON.stringify(cov)} · analysed ${ok.length} · runners ≥2x ${ok.filter((r) => r.reach >= 2).length} · 5x+ ${ok.filter((r) => r.reach >= 5).length}`);
const auc = (rs, k, y) => { const P = [], N = []; for (const r of rs) { const v = r[k]; if (v == null || !Number.isFinite(v)) continue; (y(r) ? P : N).push(v); } if (!P.length || !N.length) return null; let s = 0; for (const p of P) for (const n of N) s += p > n ? 1 : p === n ? 0.5 : 0; return s / (P.length * N.length); };
const F = ["pre5_new", "pre5_new7", "pre5_sol", "pre5_ret", "last60_new", "last60_new7", "m1_new", "m1_new7", "m1_sol", "m1_sol7", "m1_net", "m1_exits", "m2_new", "m2_new7", "m2_sol", "m2_sol7", "m2_net", "m12_new", "m12_new7", "m12_sol7", "m12_net", "m12_fresh", "m12_ret"];
console.log("\n== AUC runner (≥2x) vs not, unique wallets ≥0.05 SOL, complete coverage only"); for (const k of F) console.log(`${(auc(ok, k, (r) => r.reach >= 2) ?? NaN).toFixed(3)}  ${k}`);
// leading test: first-minute measures vs price change 60→120 s (both point-in-time)
const L = ok.filter((r) => r.x60 && r.x120); console.log(`\n== LEADING TEST (${L.length} coins with 60 s and 120 s prices): does minute-1 activity predict price UP from 60 s to 120 s?`);
for (const k of ["m1_new", "m1_new7", "m1_sol7", "m1_net"]) console.log(`${(auc(L, k, (r) => r.x120 > r.x60) ?? NaN).toFixed(3)}  ${k}`);
console.log(`same-minute (minute-2 activity vs price change 60→120 s): ${["m2_new7", "m2_sol7", "m2_net"].map((k) => k + " " + (auc(L, k, (r) => r.x120 > r.x60) ?? NaN).toFixed(3)).join(" · ")}`);
// groups (per coin medians)
const grp = (x) => (x < 1.2 ? "a dead" : x < 1.5 ? "b 1.2-1.5" : x < 2 ? "c 1.5-2" : x < 3 ? "d 2-3" : x < 5 ? "e 3-5" : "f 5x+");
console.log("\n== MEDIAN per coin by group"); const K = ["pre5_new", "pre5_new7", "last60_new", "m1_new", "m1_new7", "m1_net", "m2_new", "m2_new7", "m2_net", "m12_new7", "m12_sol7", "m12_fresh"]; console.log(["group", "n", ...K].join(" | "));
for (const g of ["a dead", "b 1.2-1.5", "c 1.5-2", "d 2-3", "e 3-5", "f 5x+"]) { const v = ok.filter((r) => grp(r.reach) === g); console.log([g, v.length, ...K.map((k) => med(v.map((r) => r[k])))].join(" | ")); }
// replay with controls
const COST = 0.03, STK = 0.05, base = ok.reduce((s, r) => s + r.pnl, 0), elig = ok.filter((r) => r.heldAt120 && r.x120 != null);
console.log(`\n== REPLAY (first buys, complete coverage). Real total ${base.toFixed(3)} on ${ok.length} coins; eligible (still held at 120 s AND a 100–120 s price) ${elig.length}; picked coin = real P&L + 0.05 × (x120 − model x at real sale)`);
// v3.1 like-for-like: a picked coin scores real P&L + 0.05 × (model price at 120 s − model price at our real sale), so the model's own
// optimism cancels instead of being added to every pick (that bias made "sell everything at 120 s" look +1.4 SOL better).
const xAtR = (r, ms) => { let x = null; for (const [dt, v] of r.path || []) { if (dt > ms) break; x = v; } return x; };
const sim = (pick) => { let tot = 0, n = 0, r2 = 0, r5 = 0; for (const r of ok) { const xa = r.heldSec != null ? xAtR(r, r.heldSec * 1000) : null; if (elig.includes(r) && pick(r) && xa != null) { tot += r.pnl + STK * ((xAtR(r, 120e3) ?? r.x120) - xa); n++; r2 += r.reach >= 2; r5 += r.reach >= 5; } else tot += r.pnl; } return { tot, n, r2, r5 }; };
const rnd = (n, iters = 20000) => { let ge = 0, target = 0; const out = []; for (let i = 0; i < iters; i++) { const s = new Set(); while (s.size < n && s.size < elig.length) s.add(elig[Math.floor(Math.random() * elig.length)]); out.push(sim((r) => s.has(r)).tot); } return out; };
const rules = [["sell ALL held at 120 s (control)", () => true]]; for (const N of [5, 8, 10, 15]) rules.push([`older new holders 0–2 min < ${N}`, (r) => r.m12_new7 < N]); for (const N of [5, 10]) rules.push([`ALL new holders 0–2 min < ${N}`, (r) => r.m12_new < N]); rules.push(["net holders 0–2 min ≤ 0", (r) => r.m12_net <= 0]); rules.push(["older new-holder SOL 0–2 min < 8", (r) => r.m12_sol7 < 8]); rules.push(["LOW-QUALITY: ≥10 new but <10 older (0–2 min)", (r) => r.m12_new >= 10 && r.m12_new7 < 10]);
for (const [lab, f] of rules) { const s = sim(f); let extra = ""; if (!lab.includes("control") && s.n) { const R = rnd(s.n, 5000); const better = R.filter((x) => x >= s.tot).length / R.length; extra = ` · random ${s.n} picks beat it ${(100 * better).toFixed(1)}%`; }
  console.log(`  ${lab}: sells ${s.n} · total ${s.tot.toFixed(3)} (${(s.tot - base >= 0 ? "+" : "")}${(s.tot - base).toFixed(3)}) · cut 2x runners ${s.r2} · cut 5x+ ${s.r5}${extra}`); }

// EXIT STRATEGIES v3.1 (ChatGPT review 3): the ACTUAL exits are run through the SAME price model as every alternative (value of the
// confirmed path at our real sale time), so all rows share identical assumptions. Shown three ways: raw model (3% cost only); calibrated
// with the per-trade gap between model-of-actual and the real P&L measured on ALL scored first buys (not 21 sales); and the old 0.0065.
// Ranking is read against "model of actual exits", never against the real total. Still a diagnostic until sizes/quotes are rebuilt.
{ const xAt = (r, ms) => { let x = null; for (const [dt, v] of r.path || []) { if (dt > ms) break; x = v; } return x; };
  const act = ok.filter((r) => r.heldSec != null), gaps = act.map((r) => { const x = xAt(r, r.heldSec * 1000) ?? 1; return 0.05 * (x - 1 - 0.03) - r.pnl; });
  const meanGap = gaps.reduce((s, x) => s + x, 0) / Math.max(1, gaps.length), medGap = med(gaps);
  console.log(`\n== EXIT STRATEGIES on ${ok.length} first buys · real total ${base.toFixed(3)}`);
  console.log(`  calibration on ${gaps.length} real sales: model-of-actual minus real P&L per trade — mean ${meanGap.toFixed(4)} SOL, median ${(medGap ?? 0).toFixed(4)} SOL (old figure from 21 sales: 0.0065)`);
  const strat = { "MODEL OF OUR ACTUAL EXITS (same model)": null, "hold to 10 min (stop 0.2x)": [600e3, 0.2, null, null], "hold to 30 min (stop 0.2x)": [1800e3, 0.2, null, null], "hold to 60 min (stop 0.2x)": [3600e3, 0.2, null, null], "hold to 6 h (stop 0.2x)": [6 * 3600e3, 0.2, null, null],
    "hold to 30 min (stop 0.5x)": [1800e3, 0.5, null, null], "trail 35% from 2x, stop 0.2x, max 6 h": [6 * 3600e3, 0.2, 2, 0.35], "trail 50% from 2x, stop 0.2x, max 6 h": [6 * 3600e3, 0.2, 2, 0.5], "trail 50% from 3x, stop 0.2x, max 6 h": [6 * 3600e3, 0.2, 3, 0.5], "trail 60% from 2x, stop 0.5x, max 6 h": [6 * 3600e3, 0.5, 2, 0.6] };
  console.log("  strategy | raw model | calibrated (full-sample mean gap) | old 0.0065 | vs model-of-actual (raw) | winners | exits at 5x+");
  let ref = null; for (const [lab, cfg] of Object.entries(strat)) { let raw = 0, won = 0, big = 0, n = 0;
    for (const r of ok) { let out; if (!cfg) { out = r.heldSec != null ? xAt(r, r.heldSec * 1000) ?? 1 : 1; } else { const [maxT, stop, arm, tr] = cfg; const P = r.path || []; let hi = 1; out = null; for (const [dt, x] of P) { if (dt > maxT) break; if (x <= stop) { out = stop * 0.9; break; } hi = Math.max(hi, x); if (arm && hi >= arm && x <= hi * (1 - tr)) { out = x; break; } out = x; } if (out == null) out = 1; }
      raw += 0.05 * (out - 1 - 0.03); won += out > 1.03; big += out >= 5; n++; }
    if (!cfg) ref = raw; console.log(`  ${lab} | ${raw.toFixed(3)} | ${(raw - n * meanGap).toFixed(3)} | ${(raw - n * 0.0065).toFixed(3)} | ${(raw - ref >= 0 ? "+" : "")}${(raw - ref).toFixed(3)} | ${won} | ${big}`); } }


console.log("\n== TOP-20 HOLDERS (frozen 5 min before our buy) and ABSORPTION; AUC runner vs not (below 0.5 = lower goes with runners)");
for (const k of ["top20PreSellSol", "top20PreSoldPct", "top20SoldPct2", "top20SolOut2", "top20SoldPct10", "top20SolOut10", "absorb2", "absorbRatio2", "crHeld5", "crSellSol10"]) console.log(`${(auc(ok, k, (r) => r.reach >= 2) ?? NaN).toFixed(3)}  ${k}`);
console.log("medians by group: " + ["a dead", "b 1.2-1.5", "c 1.5-2", "d 2-3", "e 3-5", "f 5x+"].map((g) => { const v = ok.filter((r) => grp(r.reach) === g); return `${g}: top20 sold ${(100 * (med(v.map((r) => r.top20SoldPct2)) ?? 0)).toFixed(1)}% / ${med(v.map((r) => r.top20SolOut2))} SOL by +2 min, absorption ${med(v.map((r) => r.absorb2))} SOL, ratio ${med(v.map((r) => r.absorbRatio2))}, creator still holding ${(100 * (v.filter((r) => r.crHeld5 === 1).length / Math.max(1, v.filter((r) => r.crKnown).length))).toFixed(0)}%`; }).join(" | "));
console.log("\n== EARLIER ENTRY (only coins we bought — false starts on coins we never bought are NOT counted): when did N unique new holders (≥0.05 SOL, from fill−10 min) arrive, and how much cheaper was the price then?");
for (const N of [5, 10, 15, 20]) { const v = ok.filter((r) => r["e" + N + "sec"] != null && r["e" + N + "adv"]); const g = (f) => v.filter(f); console.log(`  ${N} holders: reached before our fill on ${v.length} coins · median ${med(v.map((r) => r["e" + N + "sec"]))} s earlier · our fill price ÷ price then: median ${(med(v.map((r) => r["e" + N + "adv"])) ?? 0).toFixed(2)}x (runners ${(med(g((r) => r.reach >= 2).map((r) => r["e" + N + "adv"])) ?? 0).toFixed(2)}x, dead ${(med(g((r) => r.reach < 1.2).map((r) => r["e" + N + "adv"])) ?? 0).toFixed(2)}x)`); }

// monetisation of 5x+
console.log("\n== 5x+ COINS: did we monetise them?"); for (const r of ok.filter((r) => r.reach >= 5).sort((a, b) => b.reach - a.reach)) console.log(`  ${r.sym} ${r.fillUTC} ${r.book} · peak ${r.reach}x at ${r.minToPeak} min · held ${r.heldSec}s · high while held ${r.heldHighX}x · sold ${r.soldX}x · pnl ${r.pnl} · ${r.why} · 0–2 min older new ${r.m12_new7}, net ${r.m12_net}`);
if (CSV) { const C = [...new Set(rows.flatMap((r) => Object.keys(r)))]; const q = (v) => (typeof v === "string" ? '"' + v.replace(/"/g, '""') + '"' : v ?? ""); console.log("\nCSV"); console.log(C.filter((k) => k !== "path").join(",")); for (const r of rows) console.log(C.filter((k) => k !== "path").map((k) => q(r[k])).join(",")); }
