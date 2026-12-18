// CONNECTED WALLETS v2 (18 Dec 2026, research only — never touches the bot). Reads funders2.json (Helius getTransfersByAddress, incoming
// native SOL: first-ever funder f0/t0 and most-recent funder fr/tr before the wallet's earliest observed buy). Fixes vs v1:
//  · first funder is ignored when it arrived AFTER the buy being scored (no look-ahead);
//  · EFFECTIVE BUYER COUNT = 1 / Σ(group SOL share)² (brief §7C), alongside raw group counts;
//  · windows pre5 (−5 min→fill), last1 (−60 s→fill), post2 (0→+120 s);
//  · outcome scored here with the same confirmed-price rule as hgrowth3, and a coin with NO confirmed peak is left out (not scored 1×);
//  · every coin is analysed the same way, winners and losers alike (ChatGPT's extra instruction);
//  · funding coverage reported per coin; summary uses coins where ≥70% of window buyers have a completed lookup.
// Funder FAN-OUT = distinct new holders (all coins) it funded; fan-out > HUB = hub (exchange / payment service / distributor — ambiguous),
// links through hubs are ignored. Limitations: recent funder is as of the wallet's EARLIEST observed buy (stale for later coins);
// one hop only; pools still found by >20% frequency (to be replaced by program accounts). No addresses printed.
// usage: burst_hconn.mjs DB [hub20|hub50|hub100] [csv]
import { readFileSync, existsSync, createReadStream } from "node:fs"; import { createInterface } from "node:readline";
const HF = "/root/burst-holders-full", HR = "/root/burst-holders-recap", ME = "4C5Wc31G4YZiP4TrfhS4kWB6etpVaq3WeqvRiNgN5oy2";
const HUB = Number((process.argv.find((a) => /^hub\d+$/.test(a)) || "hub50").slice(3)), CSV = process.argv.includes("csv");
const SF = JSON.parse(readFileSync(HF + "/state.json", "utf8")).done, SR = existsSync(HR + "/state.json") ? JSON.parse(readFileSync(HR + "/state.json", "utf8")).done : {};
const FU = JSON.parse(readFileSync(HF + "/funders2.json", "utf8"));
const fan = new Map(); for (const v of Object.values(FU)) for (const f of new Set([v.f0, v.fr].filter(Boolean))) fan.set(f, (fan.get(f) || 0) + 1);
const hub = (f) => !f || (fan.get(f) || 0) > HUB;
const med = (v) => { const a = v.filter((x) => Number.isFinite(x)).sort((x, y) => x - y); return a.length ? a[Math.floor(a.length / 2)] : null; };
const auc = (rows, k, pos) => { const v = rows.filter((r) => Number.isFinite(r[k])); const P = v.filter(pos).map((r) => r[k]), N = v.filter((r) => !pos(r)).map((r) => r[k]); if (!P.length || !N.length) return null; let s = 0; for (const p of P) for (const n of N) s += p > n ? 1 : p === n ? 0.5 : 0; return s / (P.length * N.length); };
const T = readFileSync("/root/burst/data/trades.jsonl", "utf8").split("\n").map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter((t) => t && !t.paper && t.fillT && Number.isFinite(t.pnl));
const fb = new Map(); for (const t of T.sort((a, b) => a.fillT - b.fillT)) if (!fb.has(t.mint)) fb.set(t.mint, t);
const vals = Object.values(FU);
console.log(`CONNECTED WALLETS v2 · hub = fan-out > ${HUB} · lookups ${vals.length} (completed ${vals.filter((v) => v.ok).length}) · distinct funders ${fan.size} · hubs ${[...fan.values()].filter((c) => c > HUB).length}`);
console.log(`no inflow found: first ${vals.filter((v) => v.ok && !v.f0).length}, recent ${vals.filter((v) => v.ok && !v.fr).length} · first funder dated after earliest buy (ignored where it post-dates the scored buy): ${vals.filter((v) => v.t0 && v.tr && v.t0 > v.tr).length}`);
const W = [["pre5", -300, 0], ["last1", -60, 0], ["post2", 0, 120]], rows = [];
for (const [mint, info] of Object.entries(SF)) { const t = fb.get(mint); if (!t || info.err) continue; let src = HF, meta = info; if (info.capped) { if (SR[mint] && !SR[mint].err) { src = HR; meta = SR[mint]; } else { rows.push({ sym: t.sym, mint6: mint.slice(0, 6), coverage: "capped-no-recap" }); continue; } }
  const f = `${src}/ev/${mint}.jsonl`; if (!existsSync(f)) continue; const fill = t.fillT; const R = [], cnt = new Map();
  for await (const l of createInterface({ input: createReadStream(f), crlfDelay: Infinity })) { if (!l) continue; let r; try { r = JSON.parse(l); } catch { continue; } R.push(r); for (const e of r.ev) cnt.set(e[0], (cnt.get(e[0]) || 0) + 1); }
  R.sort((a, b) => a.s - b.s || a.i - b.i); const pools = new Set([...cnt].filter(([, c]) => c > R.length * 0.2).map(([o]) => o));
  const complete = !meta.capped && (meta.from ?? 0) <= fill - 300e3;
  const px = []; for (const r of R) for (const [o, pre, post, sol, sg] of r.ev) { if (pools.has(o) || o === ME || !sg || sol == null) continue; const dt = post - pre; if (!dt || Math.abs(sol) < 0.05 || (dt > 0) !== (sol < 0)) continue; px.push([r.t, Math.abs(sol) / Math.abs(dt)]); }
  const p0 = med(px.filter((p) => p[0] < fill).slice(-7).map((p) => p[1]));
  let peak = 0, pc = p0; const after = px.filter((p) => p[0] >= fill && p[0] <= fill + 6 * 3600e3);
  for (let i = 2; i < after.length; i++) { const tri = [after[i - 2][1], after[i - 1][1], after[i][1]], c = med(tri); if (tri.some((v) => v < c * 0.75 || v > c * 1.25) || c > pc * 20 || c < pc * 0.2) continue; pc = c; if (c > peak) peak = c; }
  const coverage = !complete ? "incomplete" : !p0 ? "no-price" : !peak ? "no-confirmed-peak" : "ok";
  let creator = null; if (!info.capped && R[0]) creator = R[0].ev.find((e) => e[4] && e[2] > e[1] && !pools.has(e[0]))?.[0] ?? null;
  const seen = new Set(), E = []; for (const r of R) for (const [o, pre, post, sol, sg] of r.ev) { if (pools.has(o) || o === ME) continue; if (pre === 0 && post > 0 && sg && !seen.has(o) && -(sol || 0) >= 0.05) { seen.add(o); E.push({ o, t: r.t, sol: -(sol || 0) }); } }
  const firstT = new Map(E.map((e) => [e.o, e.t]));
  const row = { sym: t.sym, mint6: mint.slice(0, 6), coverage, fillUTC: new Date(fill).toISOString().slice(0, 16), book: t.signal?.book ?? "", pnl: +t.pnl.toFixed(4), reach: coverage === "ok" ? +(peak / p0).toFixed(2) : null };
  for (const [lab, a, b] of W) { const Win = E.filter((e) => e.t >= fill + a * 1000 && e.t < fill + b * 1000), K = Win.filter((e) => FU[e.o]?.ok);
    const g = new Map(), gs = new Map(); let hubN = 0, byBuyer = 0, byCreator = 0, solK = 0;
    for (const e of K) { const v = FU[e.o], f0 = v.t0 && v.t0 <= e.t ? v.f0 : null, fr = v.tr && v.tr <= e.t ? v.fr : null, key = !hub(fr) ? fr : !hub(f0) ? f0 : "solo:" + e.o;
      if (key.startsWith("solo:")) hubN++; g.set(key, (g.get(key) || 0) + 1); gs.set(key, (gs.get(key) || 0) + e.sol); solK += e.sol;
      if ([fr, f0].some((x) => x && firstT.has(x) && firstT.get(x) < e.t)) byBuyer++; if (creator && [fr, f0].includes(creator)) byCreator++; }
    const sizes = [...g.values()], in2 = sizes.filter((s) => s >= 2).reduce((s, x) => s + x, 0), shares = [...gs.values()].map((s) => s / (solK || 1));
    Object.assign(row, { [lab + "_n"]: Win.length, [lab + "_traced"]: Win.length ? +(K.length / Win.length).toFixed(2) : null, [lab + "_groups"]: g.size, [lab + "_effN"]: solK ? +(1 / shares.reduce((s, x) => s + x * x, 0)).toFixed(1) : 0,
      [lab + "_inGroups2pct"]: K.length ? +(in2 / K.length).toFixed(2) : null, [lab + "_largest"]: sizes.length ? Math.max(...sizes) : 0, [lab + "_largestSolShare"]: shares.length ? +Math.max(...shares).toFixed(2) : null,
      [lab + "_fundedByBuyer"]: byBuyer, [lab + "_fundedByCreator"]: creator ? byCreator : null, [lab + "_hubOrUnfunded"]: hubN }); }
  rows.push(row); }
const cov = {}; for (const r of rows) cov[r.coverage] = (cov[r.coverage] || 0) + 1;
const ok = rows.filter((r) => r.coverage === "ok"), good = ok.filter((r) => (r.pre5_traced ?? 1) >= 0.7 && (r.post2_traced ?? 1) >= 0.7);
console.log(`coins ${rows.length} · coverage ${JSON.stringify(cov)} · scored ${ok.length} · funding ≥70% traced in both windows ${good.length} (runners ≥2x ${good.filter((r) => r.reach >= 2).length}, 5x+ ${good.filter((r) => r.reach >= 5).length})`);
console.log(`median share of window buyers with a completed funding lookup: pre5 ${med(ok.map((r) => r.pre5_traced))}, last1 ${med(ok.map((r) => r.last1_traced))}, post2 ${med(ok.map((r) => r.post2_traced))}`);
const K = W.flatMap(([l]) => ["n", "groups", "effN", "inGroups2pct", "largest", "largestSolShare", "fundedByBuyer", "fundedByCreator", "hubOrUnfunded"].map((k) => l + "_" + k));
console.log("\n== AUC runner (≥2x) vs not · and 5x+ vs not · coins with ≥70% funding traced (0.5 = no signal; >0.5 = higher value goes with runners)");
for (const k of K) console.log(`${(auc(good, k, (r) => r.reach >= 2) ?? NaN).toFixed(3)}  ${(auc(good, k, (r) => r.reach >= 5) ?? NaN).toFixed(3)}  ${k}`);
console.log("\n== does grouping add anything over the raw count? AUC of effN ÷ n (share of buyers that are independent, SOL-weighted)");
for (const [l] of W) { for (const r of good) r[l + "_effShare"] = r[l + "_n"] ? r[l + "_effN"] / r[l + "_n"] : null; console.log(`${(auc(good, l + "_effShare", (r) => r.reach >= 2) ?? NaN).toFixed(3)}  ${l}_effShare`); }
const grp = (x) => x < 1.2 ? "a dead" : x < 1.5 ? "b 1.2-1.5" : x < 2 ? "c 1.5-2" : x < 3 ? "d 2-3" : x < 5 ? "e 3-5" : "f 5x+";
console.log("\n== medians by outcome group (same depth for losers and winners)");
const MK = ["pre5_n", "pre5_effN", "pre5_inGroups2pct", "pre5_largestSolShare", "pre5_fundedByBuyer", "last1_n", "last1_effN", "post2_n", "post2_effN", "post2_inGroups2pct", "post2_largestSolShare", "post2_fundedByBuyer", "post2_fundedByCreator"];
console.log(["group", "coins", ...MK].join(" | "));
for (const gname of ["a dead", "b 1.2-1.5", "c 1.5-2", "d 2-3", "e 3-5", "f 5x+"]) { const v = good.filter((r) => grp(r.reach) === gname); console.log([gname, v.length, ...MK.map((k) => med(v.map((r) => r[k])))].join(" | ")); }
console.log("\n== coins where a later buyer was funded by an EARLIER buyer of the same coin (post2 window), by outcome");
for (const gname of ["a dead", "b 1.2-1.5", "c 1.5-2", "d 2-3", "e 3-5", "f 5x+"]) { const v = good.filter((r) => grp(r.reach) === gname); console.log(`  ${gname}: ${v.filter((r) => r.post2_fundedByBuyer > 0).length}/${v.length} coins`); }
if (CSV) { const cols = Object.keys(rows.find((r) => r.coverage === "ok") || rows[0]); console.log("\nCSV"); console.log(cols.join(",")); for (const r of rows) console.log(cols.map((c) => r[c] ?? "").join(",")); }
