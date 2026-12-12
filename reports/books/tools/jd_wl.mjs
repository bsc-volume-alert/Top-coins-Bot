// READ-ONLY, NO NETWORK: WINNERS AGAINST LOSERS on the Jack Duval real book. Joins live.jsonl (real trades; its profit figure is double the truth,
// halved here) to trades.jsonl (paper twin, same book+coin) and the launch log (creates-*.jsonl: creator's opening buy). Prints one CSV row per real
// trade, then the same for every paper book-B signal (bigger sample, includes coins the wallet could not buy), then simple splits.
// NOTE: "outsiders" and "txs" are counted when the PAPER trade closed, so a 16 s timeout has had longer to collect them — not known at buy time.
// usage: node jd_wl.mjs <db (unused)> <since ms>
import { readFileSync, readdirSync } from "node:fs";
const SINCE = Number(process.argv[3] || 0), D = "/root/jd/data/";
const rdf = (fn) => { try { return readFileSync(D + fn, "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean); } catch { return []; } };
const live = rdf("live.jsonl").filter((r) => r.t >= SINCE), paper = rdf("trades.jsonl").filter((r) => r.t >= SINCE);
const cre = new Map(); for (const fn of readdirSync(D).filter((f) => /^creates-\d{4}-\d\d-\d\d\.jsonl$/.test(f)).sort().slice(-3)) for (const r of rdf(fn)) if (r.mint) cre.set(r.mint, r);
const P = new Map(); for (const r of paper) P.set(r.book + "|" + r.mint, r);
const symOf = (m) => paper.find((r) => r.mint === m && r.sym)?.sym || cre.get(m)?.sym || m.slice(0, 6);
const hm = (t) => new Date(t).toISOString().slice(11, 19), f = (x, d = 1) => (x == null || !isFinite(x) ? "" : Number(x).toFixed(d)), avg = (v) => (v.length ? v.reduce((s, x) => s + x, 0) / v.length : null);
// team launches in order (one per coin, from paper rows of any book) → gap since the previous team launch and position in a run
const launches = [...new Map(paper.map((r) => [r.mint, r])).values()].map((r) => ({ mint: r.mint, t: r.t - (r.entryMs || 0) })).sort((a, b) => a.t - b.t);
const gapOf = new Map(); launches.forEach((l, i) => gapOf.set(l.mint, i ? (l.t - launches[i - 1].t) / 60000 : null));
const refused = new Set(live.filter((r) => /6063/.test(r.why || "")).map((r) => r.mint));
const feat = (mint, book) => { const p = P.get(book + "|" + mint), pb = P.get("B|" + mint) || P.get("A|" + mint) || p, c = cre.get(mint); return { p, creator: (pb?.creator || c?.cr || "").slice(0, 6), dev: c?.sol ?? null, entryV: p?.entryV ?? null, clusterMs: pb?.clusterMs ?? null, clusterN: pb?.clusterN ?? null, jackMs: (P.get("D|" + mint) || pb)?.jackMs ?? null, outs: pb?.outsiders ?? null, txs: pb?.txs ?? null, gap: gapOf.get(mint) ?? null, hour: new Date((pb?.t ?? 0)).getUTCHours() }; };
const done = live.filter((r) => r.buySig && r.sellSig).map((r) => ({ r, pct: (100 * (r.pnl / 2)) / 0.05, pnl: r.pnl / 2, ...feat(r.mint, r.book) }));
console.log(`WINNERS vs LOSERS since ${new Date(SINCE).toISOString().slice(0, 16)} UTC · real round trips ${done.length} · paper rows ${paper.length} · launch-log coins ${cre.size}`);
console.log(`\nREAL TRADES CSV`);
console.log(`time,book,coin,real_pct,real_sol,how_ended,buy_blocks_after_launch,buy_ms_after_signal,hold_s,creator,dev_open_buy_sol,paper_entry_curve_sol,paper_pct,paper_how_ended,team_wave_ms,team_wave_wallets,jack_buy_ms,outsiders_at_close,txs_at_close,mins_since_prev_team_launch`);
for (const x of done) console.log([hm(x.r.t), x.r.book, symOf(x.r.mint), f(x.pct, 0), f(x.pnl, 4), x.r.why, x.r.buySlots, x.r.buyMs, f(x.r.holdMs / 1000), x.creator, f(x.dev, 2), f(x.entryV, 1), x.p && !x.p.skip ? f(x.p.pct, 0) : "", x.p?.why || "", x.clusterMs ?? "", x.clusterN ?? "", x.jackMs ?? "", x.outs ?? "", x.txs ?? "", f(x.gap, 1)].join(","));
console.log(`\nPAPER BOOK B CSV (every signal, 0.1 SOL paper; buyable=no means the wallet was refused: not priced in SOL)`);
console.log(`time,coin,paper_pct,how_ended,buyable,creator,dev_open_buy_sol,entry_curve_sol,team_wave_ms,team_wave_wallets,jack_buy_ms,outsiders_at_close,txs_at_close,mins_since_prev_team_launch`);
const pB = paper.filter((r) => r.book === "B" && !r.skip).map((r) => ({ r, pct: r.pct, ...feat(r.mint, "B") }));
for (const x of pB) console.log([hm(x.r.t), symOf(x.r.mint), f(x.pct, 0), x.r.why, refused.has(x.r.mint) ? "no" : "yes", x.creator, f(x.dev, 2), f(x.entryV, 1), x.clusterMs ?? "", x.clusterN ?? "", x.jackMs ?? "", x.outs ?? "", x.txs ?? "", f(x.gap, 1)].join(","));
const split = (rows, name, key) => { const g = new Map(); for (const x of rows) { const k = key(x); if (k == null) continue; g.set(k, [...(g.get(k) || []), x.pct]); } console.log(`  ${name}: ` + [...g].sort((a, b) => String(a[0]).localeCompare(String(b[0]), undefined, { numeric: true })).map(([k, v]) => `${k} → ${v.length} trades, ${v.filter((p) => p > 0).length} up, avg ${f(avg(v), 0)}%`).join(" · ")); };
const bucket = (x, cuts) => { if (x == null || !isFinite(x)) return null; for (const c of cuts) if (x < c) return "<" + c; return ">=" + cuts[cuts.length - 1]; };
for (const [label, rows] of [["REAL TRADES (all books)", done], ["REAL book B only", done.filter((x) => x.r.book === "B")], ["PAPER book B, every signal", pB]]) {
  console.log(`\nSPLITS — ${label}: ${rows.length} trades, ${rows.filter((x) => x.pct > 0).length} up, avg ${f(avg(rows.map((x) => x.pct)), 0)}%`);
  split(rows, "how it ended", (x) => x.r.why); split(rows, "creator", (x) => x.creator || "?"); split(rows, "creator's opening buy SOL", (x) => bucket(x.dev, [0.5, 1, 2, 3, 5]));
  split(rows, "curve SOL at paper entry", (x) => bucket(x.entryV, [32, 34, 36, 38, 40, 45])); split(rows, "minutes since previous team launch", (x) => bucket(x.gap, [1, 2, 5, 10, 30]));
  split(rows, "hour (UK)", (x) => String(x.hour).padStart(2, "0")); if (rows[0]?.r.buySlots !== undefined) split(rows, "real buy landed, blocks after launch", (x) => x.r.buySlots);
  split(rows, "team wave wallets", (x) => (x.clusterN == null ? "no wave" : x.clusterN)); split(rows, "team wave arrived (ms after launch)", (x) => (x.clusterMs == null ? "no wave" : bucket(x.clusterMs, [1500, 2000, 2500, 3000, 4000])));
  split(rows, "buyable", (x) => (refused.has(x.r.mint) ? "not priced in SOL" : "SOL")); }
// after a win / after a loss (real book B, in order)
const b = done.filter((x) => x.r.book === "B"); const aft = { win: [], loss: [] }; for (let i = 1; i < b.length; i++) (b[i - 1].pct > 0 ? aft.win : aft.loss).push(b[i].pct);
console.log(`\nreal book B, next trade after a win: ${aft.win.length} trades, ${aft.win.filter((p) => p > 0).length} up, avg ${f(avg(aft.win), 0)}% · after a loss: ${aft.loss.length} trades, ${aft.loss.filter((p) => p > 0).length} up, avg ${f(avg(aft.loss), 0)}%`);
