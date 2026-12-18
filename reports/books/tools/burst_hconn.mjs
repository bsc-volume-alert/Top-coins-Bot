// CONNECTED WALLETS v3 (18 Dec 2026 07:20, research only — never touches the bot). Corrections after ChatGPT review 3 (all reproduced):
//  1 funder fan-out / hub status counted AS OF each buy (burst_hlib funding()); "retro" arg gives the whole-dataset version separately;
//  2 funding classes kept apart: private (wallet funder, fan-out ≤ HUB) | hub (wallet funder with fan-out > HUB — exchange, service or
//    distributor, ambiguous) | program-only (only inflows from pool/program accounts = swap proceeds etc., not funding) | unknown (lookup
//    done, no inflow before the buy) | failed/not looked up. Traced = private + hub. Unknown wallets are NEVER counted as independent;
//  3 pools by owning program, creator = verified pump.fun create fee payer, end coverage proven (burst_hlib);
//  4 PUMP TYPES on the initiators (buyers −5 min → our fill) and the follow-on (0 → +2 min): D developer-linked initiators;
//    B connected initiators followed by ≥5 independent newcomers; C connected initiators without that; A independent initiators;
//    "low coverage" when <50% of initiators are traced. Connected = shares a private funder with another buyer of the coin in −5…+2 min
//    (one hop, union of first and latest funder) or was funded by an earlier buyer of the coin.
// Limitations still open: latest funder is as of the wallet's earliest observed buy (re-query per buy pending); one hop; no co-buy graph.
// usage: burst_hconn.mjs DB [hub20|hub50|hub100] [retro] [csv]
import { readFileSync } from "node:fs"; const LIB = await (async () => { const { existsSync: ex } = await import("node:fs"); for (const u of ["./burst_hlib.mjs", "../../reports/books/tools/burst_hlib.mjs", "../reports/books/tools/burst_hlib.mjs", "/root/older-review/reports/books/tools/burst_hlib.mjs"]) { const f = u.startsWith("/") ? u : new URL(u, import.meta.url).pathname; if (ex(f)) return import(f); } throw new Error("burst_hlib.mjs not found"); })();
const { ME, med, auc, fisher, trades, loadCoin, funding, SF } = LIB;
const HUB = Number((process.argv.find((a) => /^hub\d+$/.test(a)) || "hub50").slice(3)), RETRO = process.argv.includes("retro"), CSV = process.argv.includes("csv");
const FU = JSON.parse(readFileSync("/root/burst-holders-full/funders2.json", "utf8")), cls = funding(FU, HUB, RETRO), fb = trades();
console.log(`CONNECTED WALLETS v3 · hub = fan-out > ${HUB} ${RETRO ? "(RETROSPECTIVE, whole dataset)" : "(as of each buy)"} · funding lookups ${Object.keys(FU).length}`);
const rows = [], grp = (x) => x < 1.2 ? "a dead" : x < 1.5 ? "b 1.2-1.5" : x < 2 ? "c 1.5-2" : x < 3 ? "d 2-3" : x < 5 ? "e 3-5" : "f 5x+", G = ["a dead", "b 1.2-1.5", "c 1.5-2", "d 2-3", "e 3-5", "f 5x+"];
for (const mint of Object.keys(SF)) { const t = fb.get(mint); if (!t) continue; const c = await loadCoin(mint, t); const row = { sym: t.sym, mint6: mint.slice(0, 6), coverage: c.coverage, fillUTC: new Date(t.fillT).toISOString().slice(0, 16), book: t.signal?.book ?? "", pnl: +t.pnl.toFixed(4) };
  if (!c.R) { rows.push(row); continue; } const { R, fill, pool, creator } = c; row.reach = c.reach ? +c.reach.toFixed(2) : null; row.creatorVerified = c.creatorVerified ? 1 : 0;
  if (c.tPeak) { row.minToPeak = +((c.tPeak - fill) / 60e3).toFixed(1); const pre = c.path.filter(([dt]) => dt <= c.tPeak - fill).map(([, x]) => x); row.lowBeforePeak = pre.length ? +Math.min(...pre).toFixed(2) : null; }
  const seen = new Set(), E = []; for (const r of R) for (const [o, pre, post, sol, sg] of r.ev) { if (pool(o) || o === ME) continue; if (pre === 0 && post > 0 && sg && !seen.has(o) && -(sol || 0) >= 0.05) { seen.add(o); E.push({ o, t: r.t, sol: -(sol || 0) }); } }
  const firstT = new Map(E.map((e) => [e.o, e.t])), S = E.filter((e) => e.t >= fill - 300e3 && e.t < fill + 120e3);
  for (const e of S) { e.f = cls(e.o, e.t); const v = FU[e.o]; e.raw = v ? [[v.fr, v.tr], [v.f0, v.t0]].filter(([f, ft]) => f && ft && ft <= e.t).map(([f]) => f) : [];
    e.byBuyer = e.raw.some((f) => firstT.has(f) && firstT.get(f) < e.t); e.dev = !!creator && (e.o === creator || e.raw.includes(creator)); }
  // union-find over private funders + earlier-buyer funding, across the whole −5…+2 min set
  const par = new Map(), find = (x) => { while (par.get(x) !== x) { par.set(x, par.get(par.get(x))); x = par.get(x); } return x; }, uni = (a, b) => { for (const x of [a, b]) if (!par.has(x)) par.set(x, x); par.set(find(a), find(b)); };
  for (const e of S) { if (!par.has(e.o)) par.set(e.o, e.o); for (const k of e.f.keys) uni(e.o, "f:" + k); for (const f of e.raw) if (firstT.has(f) && firstT.get(f) < e.t && par.has(f)) uni(e.o, f); }
  const setSize = new Map(); for (const e of S) { const r = find(e.o); setSize.set(r, (setSize.get(r) || 0) + 1); }
  for (const e of S) e.conn = (e.f.cls === "private" && setSize.get(find(e.o)) >= 2) || e.byBuyer;
  const win = (a, b) => S.filter((e) => e.t >= fill + a * 1000 && e.t < fill + b * 1000);
  for (const [lab, a, b] of [["pre5", -300, 0], ["last1", -60, 0], ["post2", 0, 120]]) { const W = win(a, b), K = W.filter((e) => e.f.cls === "private" || e.f.cls === "hub"), cnt = (k) => W.filter((e) => e.f.cls === k).length;
    const gs = new Map(); for (const e of K) { const k = e.f.cls === "private" ? find(e.o) : "solo:" + e.o; gs.set(k, (gs.get(k) || 0) + e.sol); } const tot = [...gs.values()].reduce((s, x) => s + x, 0), sh = [...gs.values()].map((s) => s / (tot || 1));
    Object.assign(row, { [lab + "_n"]: W.length, [lab + "_traced"]: W.length ? +(K.length / W.length).toFixed(2) : null, [lab + "_private"]: cnt("private"), [lab + "_hub"]: cnt("hub"), [lab + "_programOnly"]: cnt("program-only"), [lab + "_unknown"]: cnt("unknown"), [lab + "_failed"]: cnt("failed"),
      [lab + "_groups"]: gs.size, [lab + "_effN"]: tot ? +(1 / sh.reduce((s, x) => s + x * x, 0)).toFixed(1) : 0, [lab + "_connected"]: K.filter((e) => e.conn).length, [lab + "_connShare"]: K.length ? +(K.filter((e) => e.conn).length / K.length).toFixed(2) : null,
      [lab + "_largestSolShare"]: sh.length ? +Math.max(...sh).toFixed(2) : null, [lab + "_fundedByBuyer"]: W.filter((e) => e.byBuyer).length, [lab + "_devLinked"]: creator ? W.filter((e) => e.dev).length : null, [lab + "_indepTraced"]: K.filter((e) => !e.conn && !e.dev).length }); }
  // pump type: initiators = pre5 buyers; follow-on independents = post2 traced, not connected, not in an initiator's set, not dev-linked
  const I = win(-300, 0), IK = I.filter((e) => e.f.cls === "private" || e.f.cls === "hub"), iSets = new Set(I.map((e) => find(e.o)));
  const follow = win(0, 120).filter((e) => (e.f.cls === "private" || e.f.cls === "hub") && !e.dev && !e.byBuyer && !(e.f.cls === "private" && iSets.has(find(e.o))) && !(e.f.cls === "private" && setSize.get(find(e.o)) >= 2)).length;
  const iConn = IK.filter((e) => e.conn).length; row.followIndep = follow; row.initConn = iConn; row.initTraced = IK.length;
  row.type = I.length && IK.length / I.length < 0.5 ? "low coverage" : I.some((e) => e.dev) ? "D dev-linked" : iConn >= 2 && iConn / IK.length >= 0.3 ? (follow >= 5 ? "B connected→independent" : "C connected only") : "A independent";
  let crSold10 = 0; if (creator) for (const r of R) { if (r.t < fill || r.t >= fill + 600e3) continue; for (const [o, pre, post, sol] of r.ev) if (o === creator && post < pre) crSold10 += Math.max(0, sol || 0); } row.creatorSoldSol10 = creator ? +crSold10.toFixed(2) : null;
  rows.push(row); }
const cov = {}; for (const r of rows) cov[r.coverage] = (cov[r.coverage] || 0) + 1; const ok = rows.filter((r) => r.coverage === "ok"), good = ok.filter((r) => (r.pre5_traced ?? 0) >= 0.7 && (r.post2_traced ?? 0) >= 0.7);
console.log(`coins ${rows.length} · coverage ${JSON.stringify(cov)} · scored ${ok.length} (≥2x ${ok.filter((r) => r.reach >= 2).length}, 5x+ ${ok.filter((r) => r.reach >= 5).length}) · ≥70% usable funding in pre5 and post2: ${good.length}`);
const sum = (k) => ok.reduce((s, r) => s + (r[k] || 0), 0); console.log(`buyers −5…0 min: ${sum("pre5_n")} → private ${sum("pre5_private")}, hub ${sum("pre5_hub")}, program-only (swap proceeds) ${sum("pre5_programOnly")}, unknown ${sum("pre5_unknown")}, failed/not yet looked up ${sum("pre5_failed")}`);
console.log(`buyers 0…+2 min: ${sum("post2_n")} → private ${sum("post2_private")}, hub ${sum("post2_hub")}, program-only ${sum("post2_programOnly")}, unknown ${sum("post2_unknown")}, failed/not yet ${sum("post2_failed")}`);
const K = ["pre5", "last1", "post2"].flatMap((l) => ["n", "traced", "private", "hub", "programOnly", "unknown", "groups", "effN", "connected", "connShare", "largestSolShare", "fundedByBuyer", "devLinked", "indepTraced"].map((k) => l + "_" + k));
console.log(`\n== AUC ≥2x vs not | 5x+ vs not — coins with ≥70% usable funding (${good.length}); 0.5 = no signal`); for (const k of K) console.log(`${(auc(good, k, (r) => r.reach >= 2) ?? NaN).toFixed(3)}  ${(auc(good, k, (r) => r.reach >= 5) ?? NaN).toFixed(3)}  ${k}`);
console.log("\n== earlier buyer funded a later buyer (post2), all scored coins, by outcome"); const fbx = {}; for (const g of G) { const v = ok.filter((r) => grp(r.reach) === g); fbx[g] = [v.filter((r) => r.post2_fundedByBuyer > 0).length, v.length]; console.log(`  ${g}: ${fbx[g][0]}/${fbx[g][1]} (${(100 * fbx[g][0] / Math.max(1, fbx[g][1])).toFixed(1)}%)`); }
{ const [a, n1] = fbx["f 5x+"], [c, n2] = fbx["a dead"]; console.log(`  5x+ vs dead: Fisher exact two-sided p = ${fisher(a, n1 - a, c, n2 - c).toFixed(3)}`);
  const run = ok.filter((r) => r.reach >= 2), non = ok.filter((r) => r.reach < 2), x = run.filter((r) => r.post2_fundedByBuyer > 0).length, y = non.filter((r) => r.post2_fundedByBuyer > 0).length; console.log(`  ≥2x ${x}/${run.length} vs <2x ${y}/${non.length}: p = ${fisher(x, run.length - x, y, non.length - y).toFixed(3)}`); }
console.log("\n== PUMP TYPES (initiators −5 min → fill; follow-on 0 → +2 min) — outcomes, all scored coins");
console.log("type | coins | ≥2x | 5x+ | median reach | median min to peak | median low before peak | our P&L sum | median P&L | creator sold SOL 0–10 min (median) | median initiators traced | median independent follow-on");
for (const ty of ["A independent", "B connected→independent", "C connected only", "D dev-linked", "low coverage"]) { const v = ok.filter((r) => r.type === ty);
  console.log([ty, v.length, v.filter((r) => r.reach >= 2).length, v.filter((r) => r.reach >= 5).length, med(v.map((r) => r.reach)), med(v.map((r) => r.minToPeak)), med(v.map((r) => r.lowBeforePeak)), v.reduce((s, r) => s + r.pnl, 0).toFixed(3), med(v.map((r) => r.pnl)), med(v.map((r) => r.creatorSoldSol10)), med(v.map((r) => r.initTraced)), med(v.map((r) => r.followIndep))].join(" | ")); }
console.log("\n== medians by outcome group (identical depth for losers and winners)"); const MK = ["pre5_n", "pre5_traced", "pre5_effN", "pre5_connShare", "pre5_devLinked", "last1_n", "post2_n", "post2_traced", "post2_effN", "post2_connShare", "post2_indepTraced", "post2_hub", "post2_programOnly", "creatorSoldSol10"];
console.log(["group", "coins", ...MK].join(" | ")); for (const g of G) { const v = ok.filter((r) => grp(r.reach) === g); console.log([g, v.length, ...MK.map((k) => med(v.map((r) => r[k])))].join(" | ")); }
if (CSV) { const cols = Object.keys(ok[0] || rows[0]); console.log("\nCSV"); console.log(cols.join(",")); for (const r of rows) console.log(cols.map((c) => r[c] ?? "").join(",")); }
