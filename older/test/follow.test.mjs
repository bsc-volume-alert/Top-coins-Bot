// THE FOLLOW-UP BOOKS (spec CONFIRM, WAIT_UP; owner 27 Nov 2026 12:37 and 14:15 UK), the 16% top-10 floor (14:15 UK) and the
// page's views (page.mjs VIEWS). Paper only. A look that passes buys for its own book as before and STARTS the follow-up books:
//   CONFIRM-15 / -20 / -30  buy when the look's own buy is worth 1.15× / 1.20× / 1.30× its cost — never after a 20% fall from its high
//   WAIT5-UP                buys five minutes after the look if the provider's price is higher than at the look
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs"; import { tmpdir } from "node:os"; import { join } from "node:path";
import { mkEngine, T0 } from "./helpers.mjs";
import { Poller } from "../src/polled.mjs";
import { NewCoins, isFarm } from "../src/newcoin.mjs";
import { booksApi, followRow, VIEW_NAMES, VIEWS } from "../src/page.mjs";
import { SPL_TOKEN, TOKEN_2022 } from "../src/risk.mjs";
import { COST } from "../src/book.mjs";
import * as S from "../src/spec.mjs";

const POOL = ["VOL100K", "VOL300K"];
// a synthetic provider (as in newcoin.test.mjs): the test sets each coin's figures and price; the clock is manual
function world({ file = null, books = [...POOL, ...S.FOLLOW_BOOKS], notes = [], evidence = false } = {}) {
  const w = { t: T0, coins: new Map(), px: new Map(), list: [], reqs: { search: 0, gmgn: 0 }, searchFail: false, info: new Map(), notes };
  w.add = (mint, born, f = {}) => { w.coins.set(mint, { born, mc: 20_000, holders: 200, vol: 60_000, top: 25, program: SPL_TOKEN, ...f }); w.px.set(mint, (f.mc ?? 20_000) / 1e9); w.list.push(mint); };
  const row = (mint) => { const c = w.coins.get(mint); return { mint, symbol: mint.slice(0, 4), decimals: 6, token_program: c.program, px: w.px.get(mint), mcap: w.px.get(mint) * 1e9, holders: c.holders, liq_usd: 9000, circ_supply: 1e9, total_supply: 1e9, launchpad: "pump.fun", first_pool: { id: mint, created: c.born },
    mint_authority_disabled: true, freeze_authority_disabled: true, top_holders_pct: c.top, is_sus: false, stats5m: { buyVolume: c.vol * 0.6, sellVolume: c.vol * 0.4, numBuys: 60, numSells: 50, numTraders: 90 }, stats1h: { buyVolume: c.vol * 0.6, sellVolume: c.vol * 0.4, numBuys: 60, numSells: 50, numTraders: 120 }, curve_pct: 40 }; };
  w.jup = { recent: async () => w.list.slice(-30).map(row),
    tokens: async (ms) => { w.reqs.search++; if (w.searchFail) throw new Error("HTTP 500"); return ms.filter((m) => w.coins.has(m)).map(row); },
    quote: async (mint, side, raw) => { const req = w.t; w.t += 0.3; const px = w.px.get(mint) / 100;
      return side === "buy" ? { ok: true, req, t: w.t, in: raw, out: ((raw / 1e9) * 0.99 / px) * 1e6, route: ["Dynamic Bonding Curve"], router: "metis", feeBps: 0 } : { ok: true, req, t: w.t, in: raw, out: (raw / 1e6) * px * 0.99 * 1e9, route: ["Dynamic Bonding Curve"], router: "metis" }; } };
  const GOOD = (mint) => ({ total_fee: 8, stat: { top_10_holder_rate: 0.24, top_bundler_trader_percentage: 0.1, top_rat_trader_percentage: 0.02, top70_sniper_hold_rate: 0.01 }, creation_timestamp: w.coins.get(mint).born, holder_count: 210, launchpad: "Pump.fun" });
  w.readInfo = async (mint) => { w.reqs.gmgn++; return { ...GOOD(mint), ...(w.info.get(mint) || {}) }; };
  w.readRisk = async () => ({ status: "clean", program: TOKEN_2022, extensions: [], blocking: [], warnings: [], fee_bps: 0, src: "rpc mint account" });
  w.eng = mkEngine({ tokens: null }); w.eng.setBooks([...S.booksOf(books.join(",")), ...S.NEW_BOOKS]); w.eng.feedUp(T0);
  w.quoter = new Poller({ engine: w.eng, jup: w.jup, now: () => w.t, runnerEvery: Infinity });
  w.nc = new NewCoins({ engine: w.eng, jup: w.jup, quoter: w.quoter, readInfo: w.readInfo, readRisk: w.readRisk, store: { saveNote: (mint, n) => notes.push({ mint, ...n }), saveEntry() {}, saveCoin() {}, saveDecision() {} }, now: () => w.t, file, readEvidence: evidence ? async (mint) => { w.reqs.ev = (w.reqs.ev || 0) + 1; return { ...GOOD(mint), ...(w.info.get(mint) || {}) }; } : null });
  w.pass = async () => { await w.nc.look(); const n = await w.nc.check(); await w.nc.idle(); return n; };
  w.price = async (dt = 0) => { w.t += dt; w.eng.tick(w.t); await w.quoter.quotes(); w.eng.tick(w.t); };
  w.setMc = (mint, mc) => w.px.set(mint, mc / 1e9);
  w.of = (fam) => [...w.eng.entries.values()].filter((e) => e.families.includes(fam));
  /** the coin passes its 5-minute look and the look's own buy is priced */
  w.look5 = async (mint, f = {}) => { w.add(mint, w.t, f); const born = w.t; w.t = born + 20; await w.pass(); w.t = born + 301; await w.pass(); await w.price(1.1); const [e] = w.of("NEW-5M").filter((x) => x.mint === mint); return e; };
  return w;
}
const A = "FollowAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAApump", B = "FollowBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBpump";
const F = (w, f) => w.nc.stats.follow?.[f] || {};

test("the four follow-up books exist, are off unless a run lists them, live in the under-8h group only — and a group word stands for its books in a list", () => {
  assert.deepEqual(S.FOLLOW_BOOKS, ["CONFIRM-15", "CONFIRM-20", "CONFIRM-30", "WAIT5-UP", "NEW5M-FEE"]); assert.deepEqual(S.CONFIRM.map((x) => x[1]), [1.15, 1.2, 1.3]); assert.equal(S.CONFIRM_STOP, 0.2); assert.deepEqual(S.WAIT_UP, [["WAIT5-UP", 300]]);
  for (const f of S.FOLLOW_BOOKS) { assert.ok(S.FAMILIES.includes(f)); assert.ok(!S.booksOf("").includes(f)); assert.ok(!S.booksOf("older-11").includes(f)); assert.deepEqual(S.agesOf(f).map((a) => a[0]), ["A0"]); }
  assert.deepEqual(S.booksOf("VOL100K,FOLLOW"), ["VOL100K", ...S.FOLLOW_BOOKS]); assert.deepEqual(S.booksOf("HIT"), S.HIT_BOOKS);
  assert.deepEqual(S.editBooks("VOL100K,HIT", "+FOLLOW"), ["VOL100K", ...S.HIT_BOOKS, ...S.FOLLOW_BOOKS]); assert.deepEqual(S.editBooks("VOL100K,HIT,FOLLOW", "-HIT"), ["VOL100K", ...S.FOLLOW_BOOKS]);
  assert.deepEqual(S.editBooks("VOL100K", "VOL300K,RUG450"), ["VOL300K", "RUG450"], "no sign: the whole list, as before"); assert.throws(() => S.editBooks("", "+FOLLOW"), /no book list of its own/); assert.throws(() => S.editBooks("VOL100K", "+NOPE"), /unknown book/);
});

test("the top-10 floor is 16% (owner 27 Nov 2026 14:15 UK): 17% is bought, 15.9% is not — and the page shows the buys under the old 20% floor as their own view", async () => {
  for (const r of S.NEW_COIN) assert.deepEqual(r.top10, [0.16, 0.3]); assert.equal(S.TOP10_OLD_FLOOR, 0.2);
  const w = world({ books: POOL }); w.info.set(A, { stat: { top_10_holder_rate: 0.17 } }); w.info.set(B, { stat: { top_10_holder_rate: 0.159 } });
  w.add(A, T0); w.add(B, T0); const C = "FollowCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCpump"; w.add(C, T0);
  w.t = T0 + 20; await w.pass(); w.t = T0 + 301; await w.pass(); await w.price(1.1);
  const got = w.of("NEW-5M").map((e) => e.mint).sort(); assert.deepEqual(got, [A, C].sort()); assert.match(w.nc.stats.checks["NEW-5M"].recent.find((x) => x.mint === B).out, /top 10 holders 15\.9% \(needs 16–30%\)/);
  const j = booksApi([...w.eng.entries.values()], { stop: 0.25, run: { books: w.eng.books, newcoins: true }, now: w.t });
  assert.deepEqual(j.books["TOP10-16-20"].map((r) => r.mint), [A], "only the buy the old floor would have refused"); assert.equal(j.books["TOP10-16-20"][0].by_book, "NEW-5M"); assert.match(j.rules["TOP10-16-20"], /NOT a separate book/);
  assert.ok(j.order.indexOf("TOP10-16-20") > j.order.indexOf("NEW-20M")); assert.ok(!j.order.includes("CONFIRM-15-FEE1"), "a view is shown only when the books it looks at are");
  assert.equal(booksApi([...w.eng.entries.values()], { stop: 0.25, run: { books: w.eng.books } }).books["TOP10-16-20"], undefined, "no views without the new-coin books");
});

test("CONFIRM: nothing is bought at the look; each book buys when the look's own buy is worth its multiple — on its own routed quote, with the look's figures and what it paid against the look's buy on record", async () => {
  const w = world(), par = await w.look5(A); assert.equal(par.status, "filled"); assert.equal(w.nc.pending.size, 1); for (const f of S.FOLLOW_BOOKS) assert.equal(F(w, f).started, 1);
  assert.equal(await w.nc.followPass(), 0); for (const f of S.FOLLOW_BOOKS) assert.equal(w.of(f).length, 0, "no buy at the look");
  w.setMc(A, 22_000); await w.price(11); assert.equal(await w.nc.followPass(), 0, "up 10%: not yet");
  w.setMc(A, 25_000); await w.price(11); const v = par.versions.find((x) => x.policy === "trail" && x.stop === 0.2); assert.ok(v.lastX >= 1.2 && v.lastX < 1.3, "the look's own buy is worth " + v.lastX);
  assert.equal(await w.nc.followPass(), 2); const [c15] = w.of("CONFIRM-15"), [c20] = w.of("CONFIRM-20"); assert.ok(c15 && c20); assert.equal(w.of("CONFIRM-30").length, 0);
  assert.equal(c15.status, "pending"); assert.equal(c15.pop, "new-coins"); assert.equal(c15.exec, "routed-quote"); assert.equal(c15.ag, "A0"); assert.match(c15.valuation, /^ESTIMATED/);
  const d = c15.cands[0].detail; assert.equal(d.look.book, "NEW-5M"); assert.equal(d.look.entry, par.id); assert.equal(d.rise, 1.15); assert.equal(d.x_seen, +v.lastX.toFixed(4)); assert.equal(d.look.fees_sol, 8); assert.equal(d.look.top10, 0.24); assert.equal(d.look_px_sol, par.fill.px_sol);
  assert.equal(c15.gate.reading.fees_sol, 8); assert.match(c15.gate.kind, /taken at the look/); assert.equal(c15.gate.by["CONFIRM-15"].pass, true); assert.equal(w.reqs.gmgn, 1, "GMGN is not asked again");
  await w.price(1.1); assert.equal(c15.status, "filled"); assert.ok(c15.fill.quote.req_t >= c15.schedT, "priced by a quote asked for after the trigger");
  const fr = followRow(c15).look; assert.ok(Math.abs(fr.paid - 1.25) < 0.001, "it paid 25% more per token than the look's own buy: " + fr.paid); assert.equal(fr.fv, +((1e4 * 8) / 60_000).toFixed(3)); assert.deepEqual(followRow(par), {});
  // one buy per book and coin; the 1.30 book is still waiting, and buys when its own multiple is reached
  assert.equal(await w.nc.followPass(), 0); assert.equal(w.nc.pending.size, 1);
  w.setMc(A, 28_000); await w.price(11); assert.equal(await w.nc.followPass(), 1); assert.equal(w.of("CONFIRM-30").length, 1); assert.equal(F(w, "CONFIRM-30").bought, 1);
  assert.equal(w.nc.pending.size, 1, "WAIT5-UP is still inside its five minutes"); assert.deepEqual([...w.nc.pending.values()][0].left, new Set(["WAIT5-UP"]));
  // the page: the buy in its own book, the look named on the row, and the fee split as a view
  const j = booksApi([...w.eng.entries.values()], { stop: 0.25, run: { books: w.eng.books, newcoins: true }, now: w.t }); assert.equal(j.books["CONFIRM-15"].length, 1); assert.equal(j.books["CONFIRM-15"][0].by_book, "NEW-5M"); assert.match(j.rules["CONFIRM-15"], /NO buy at the look/);
  assert.equal(j.books["CONFIRM-15-FEE1"].length, 1, "8 SOL of fees on $60K traded = 1.33 per $10K"); for (const n of VIEW_NAMES.filter((x) => !x.startsWith("HIT") && !S.VOLG.cards[x] && !S.FASTX.cards[x])) assert.ok(j.order.includes(n), n); /* the volume-test cards need all three volume books in the run (volgroup.test.mjs) */ assert.ok(!j.order.includes("HIT50-NOW-FEE2"), "the HIT views need the HIT books in the run");
});

test("CONFIRM never buys a coin that falls 20% from its high before rising that far — the buys that went straight down are the ones it is there to avoid", async () => {
  const notes = [], w = world({ notes }), par = await w.look5(A);
  w.setMc(A, 21_000); await w.price(11); assert.equal(await w.nc.followPass(), 0);
  w.setMc(A, 15_000); await w.price(11); const v = par.versions.find((x) => x.policy === "trail" && x.stop === 0.2); assert.notEqual(v.status, "open");
  assert.equal(await w.nc.followPass(), 0); for (const [f] of S.CONFIRM) { assert.equal(F(w, f).fell_first, 1); assert.equal(w.of(f).length, 0); }
  assert.equal(notes.filter((n) => /fell 20% from its high before/.test(n.reason)).length, 3); assert.equal(notes[0].ag, "A0"); assert.equal(notes[0].detail.look_entry, par.id);
  w.setMc(A, 40_000); await w.price(11); assert.equal(await w.nc.followPass(), 0, "a later rise changes nothing: that look is finished"); for (const [f] of S.CONFIRM) assert.equal(w.of(f).length, 0);
});

test("WAIT5-UP: judged once, five minutes after the look, on the provider's price — higher: bought at the provider's own figures; the same or lower: never", async () => {
  const notes = [], w = world({ notes, books: [...POOL, "WAIT5-UP"] }); const pa = await w.look5(A, { mc: 20_000 }); w.t = T0 + 400; const pb = await w.look5(B, { mc: 30_000 });
  assert.equal(w.nc.pending.size, 2); assert.equal(F(w, "CONFIRM-15").started, undefined, "a book that is not in the run is not started");
  w.setMc(A, 26_000); w.setMc(B, 30_000); const n0 = w.reqs.search;
  w.t = pa.decisionT + 299; assert.equal(await w.nc.followPass(), 0); assert.equal(w.reqs.search, n0, "nothing is asked before the wait is over");
  w.t = pa.decisionT + 300.5; assert.equal(await w.nc.followPass(), 1); assert.equal(w.reqs.search, n0 + 1);
  const [e] = w.of("WAIT5-UP"); assert.equal(e.mint, A); assert.equal(Math.round(e.signalMc), 26_000); assert.equal(e.valuation, "provider market cap at the measurement");
  const d = e.cands[0].detail; assert.equal(d.wait_s, 300); assert.equal(d.ratio, 1.3); assert.equal(d.at.mc, 26_000); assert.equal(d.look.entry, pa.id); assert.ok(d.late_s < 1);
  await w.price(1.1); assert.equal(e.status, "filled"); assert.equal(followRow(e).look.ratio, 1.3);
  w.t = pb.decisionT + 301; assert.equal(await w.nc.followPass(), 0, "the same price is not higher"); assert.equal(F(w, "WAIT5-UP").not_up, 1); assert.equal(w.nc.pending.size, 0);
  assert.match(notes.find((n) => n.mint === B).reason, /price not above the look's price 5 minutes later/); assert.equal(w.of("WAIT5-UP").length, 1);
});

test("WAIT5-UP is never judged on a late price: a failed request is asked again inside the window, and after it the look is counted 'too late'", async () => {
  const w = world({ books: [...POOL, "WAIT5-UP"] }), par = await w.look5(A); w.setMc(A, 30_000);
  w.searchFail = true; w.t = par.decisionT + 301; assert.equal(await w.nc.followPass(), 0); assert.equal(w.nc.pending.size, 1, "kept: asked again");
  w.t = par.decisionT + 300 + S.NEW_CHECK_LATE_S + 5; w.searchFail = false; assert.equal(await w.nc.followPass(), 0); assert.equal(F(w, "WAIT5-UP").too_late, 1); assert.equal(w.nc.pending.size, 0); assert.equal(w.of("WAIT5-UP").length, 0);
});

test("one buy per follow-up book and coin, whichever look led to it; a look still being followed survives a restart", async () => {
  const dir = mkdtempSync(join(tmpdir(), "older-fol-")), file = join(dir, "newcoins-t.json"); const w = world({ file }), par = await w.look5(A, { vol: 120_000, holders: 300 });
  w.setMc(A, 25_000); await w.price(11); assert.equal(await w.nc.followPass(), 2);
  // the 10-minute look passes too: it starts only the books that have not bought this coin
  w.t = T0 + 601; await w.pass(); await w.price(1.1); assert.equal(w.of("NEW-10M").length, 1); const p2 = [...w.nc.pending.values()].find((p) => p.look.book === "NEW-10M"); assert.ok(p2); assert.deepEqual([...p2.left].sort(), ["CONFIRM-30", "WAIT5-UP"]);
  assert.equal(F(w, "CONFIRM-15").started, 1); assert.equal(F(w, "CONFIRM-30").started, 2);
  w.nc.dirty = true; w.nc.save();
  const again = new NewCoins({ engine: w.eng, jup: w.jup, quoter: w.quoter, readInfo: w.readInfo, readRisk: w.readRisk, now: () => w.t, file });
  assert.equal(again.pending.size, w.nc.pending.size); const r2 = again.pending.get(p2.id); assert.deepEqual([...r2.left].sort(), ["CONFIRM-30", "WAIT5-UP"]); assert.equal(r2.look.entry, p2.id); assert.equal(r2.reading.fees_sol, 8);
  w.setMc(A, 40_000); await w.price(11); assert.ok(await again.followPass() >= 1); assert.equal(w.of("CONFIRM-30").length, 1, "bought once, although two looks were being followed");
  assert.equal(await again.followPass(), 0); assert.equal(w.of("CONFIRM-30").length, 1); assert.equal(par.status, "filled");
});

test("without the follow-up books in the run nothing is started and nothing changes for the new-coin books", async () => {
  const w = world({ books: POOL }), par = await w.look5(A); assert.equal(par.status, "filled"); assert.equal(w.nc.pending.size, 0); assert.equal(w.nc.stats.follow, undefined);
  w.setMc(A, 40_000); await w.price(11); assert.equal(await w.nc.followPass(), 0); assert.equal(w.eng.entries.size, 1); assert.deepEqual(w.nc.status().follow_books, []);
});

// ───────── FARM-90K (spec FARM; owner 27 Nov 2026 14:36 and 16:18 UK) and the HIT fee views ─────────
const FARMC = { holders: 2000, vol: 15_000, mc: 30_000 }, trailRows = (e) => e.versions.filter((v) => v.policy === "trail");
test("FARM-90K exists, is off unless a run lists it, and its rule is the holder pattern inside $10K–$45K", () => {
  assert.deepEqual(S.FARM, { family: "FARM-90K", holders: [1800, 2800], vol_max_usd: 40_000, mc: [10_000, 45_000], target_usd: 90_000 }); assert.ok(S.FAMILIES.includes("FARM-90K")); assert.ok(!S.booksOf("").includes("FARM-90K")); assert.ok(!S.booksOf("older-11").includes("FARM-90K"));
  assert.deepEqual(S.agesOf("FARM-90K").map((a) => a[0]), ["A0"]); assert.deepEqual(S.editBooks("VOL100K", "+FARM-90K"), ["VOL100K", "FARM-90K"]); assert.deepEqual(S.booksOf("FARM"), ["FARM-90K", "FARM-21K"]);
  const m = { holders: 2000, vol: 15_000, mc: 30_000 }; assert.equal(isFarm(m), true); assert.equal(isFarm({ ...m, holders: 1800 }), true); assert.equal(isFarm({ ...m, holders: 2800 }), true);
  for (const bad of [{ holders: 1799 }, { holders: 2801 }, { vol: 40_000 }, { mc: 10_000 }, { mc: 45_000 }, { holders: null }, { vol: null }, { mc: null }]) assert.equal(isFarm({ ...m, ...bad }), false, JSON.stringify(bad));
});

test("FARM-90K buys the first look that shows the pattern — a coin the look's own book refuses — once per coin, with the target on the buy and the look's GMGN reading put on it for the record", async () => {
  const notes = [], w = world({ books: [...POOL, "FARM-90K"], notes, evidence: true }); w.info.set(A, { total_fee: 0.4, stat: { top_10_holder_rate: 0.43, top_bundler_trader_percentage: 0.35, top70_sniper_hold_rate: 0.4 } });
  w.add(A, T0, FARMC); w.t = T0 + 20; await w.pass(); w.t = T0 + 301; await w.pass();
  assert.equal(w.of("NEW-5M").length, 0, "the 5-minute book refuses it: volume under $30K"); const [e] = w.of("FARM-90K"); assert.ok(e); assert.equal(e.status, "pending"); assert.equal(e.pop, "new-coins"); assert.equal(e.exec, "routed-quote");
  assert.equal(e.tp, 3, "a $90K sale from $30K"); const d = e.cands[0].detail; assert.equal(d.look, "NEW-5M"); assert.equal(d.target_x, 3); assert.equal(d.jupiter.holders, 2000); assert.equal(d.rule.target_usd, 90_000);
  assert.equal(e.gate.reading.fees_sol, 0.4, "the reading the look took for the record is on the buy"); assert.equal(e.gate.reading.top10, 0.43); assert.equal(e.gate.after_buy, true); assert.match(e.gate.kind, /for the record/);
  assert.deepEqual({ started: w.nc.stats.farm.started, bought: w.nc.stats.farm.bought, not_opened: w.nc.stats.farm.not_opened }, { started: 1, bought: 1, not_opened: 0 });
  await w.price(1.1); assert.equal(e.status, "filled");
  w.t = T0 + 601; await w.pass(); assert.equal(w.of("FARM-90K").length, 1, "the 10-minute look shows the pattern too: not bought again"); assert.equal(w.nc.stats.farm.started, 1);
  const j = booksApi([...w.eng.entries.values()], { stop: 0.25, run: { books: w.eng.books, newcoins: true }, now: w.t }); assert.equal(j.books["FARM-90K"].length, 1); assert.match(j.rules["FARM-90K"], /holder pattern/); assert.equal(j.books["FARM-90K"][0].gate.fees, 0.4);
});

test("FARM-90K sells every row at the target — the whole position worth (90K ÷ the cap at the buy) × its cost — priced by a real quote; below it the ordinary stops decide", async () => {
  const w = world({ books: [...POOL, "FARM-90K"] }); w.add(A, T0, FARMC); w.add(B, T0, FARMC); w.t = T0 + 20; await w.pass(); w.t = T0 + 301; await w.pass(); await w.price(1.1);
  const [ea] = w.of("FARM-90K").filter((x) => x.mint === A), [eb] = w.of("FARM-90K").filter((x) => x.mint === B); assert.equal(ea.status, "filled"); assert.equal(eb.status, "filled");
  w.setMc(A, 85_000); w.setMc(B, 21_000); await w.price(11); assert.ok(trailRows(ea).every((v) => v.status === "open"), "2.8×: under the target"); // B: −30%
  const b20 = trailRows(eb).find((v) => v.stop === 0.2), b40 = trailRows(eb).find((v) => v.stop === 0.4); assert.equal(b20.reason, "trail"); assert.equal(b40.status, "open", "a coin that does not get there is left to its stops");
  w.setMc(A, 95_000); await w.price(11); for (const v of ea.versions.filter((x) => x.policy !== "scale")) { assert.equal(v.reason, "target", v.policy + " " + v.stop); assert.ok(v.status === "selling" || v.status === "closed"); }
  await w.price(1); await w.price(1); const a25 = trailRows(ea).find((v) => v.stop === 0.25); assert.equal(a25.status, "closed"); assert.ok(a25.exit.ret > 1.9 && a25.exit.ret < 2.2, "about 3× its cost: " + a25.exit.ret); assert.ok(a25.trig.level > 0);
  assert.ok(ea.versions.filter((x) => x.policy === "buy").every((v) => v.reason === "target"), "the buy-price rows too");
  // a buy of any other book has no target: nothing is sold on the way up
  const w2 = world({ books: POOL }), p = await w2.look5(A); assert.equal(p.tp, undefined); w2.setMc(A, 200_000); await w2.price(11); assert.ok(trailRows(p).every((v) => v.status === "open"));
});

test("FARM-90K does not buy outside its rule (cap at $45K or more, too few holders, real volume), and nothing at all when the run does not list it", async () => {
  const w = world({ books: [...POOL, "FARM-90K"] }); w.add(A, T0, { ...FARMC, mc: 50_000 }); w.add(B, T0, { ...FARMC, holders: 900 }); const C = "FollowCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCpump"; w.add(C, T0, { ...FARMC, vol: 60_000 });
  w.t = T0 + 20; await w.pass(); w.t = T0 + 301; await w.pass(); assert.equal(w.of("FARM-90K").length, 0); assert.equal(w.nc.stats.farm, undefined);
  const off = world({ books: POOL }); off.add(A, T0, FARMC); off.t = T0 + 20; await off.pass(); off.t = T0 + 301; await off.pass(); assert.equal(off.eng.entries.size, 0); assert.equal(off.nc.stats.farm, undefined);
});

test("the HIT fee views pick the HIT buys of coins that had paid 2 SOL or more in fees", () => {
  const v = VIEWS.find((x) => x.name === "HIT50-NOW-FEE2"), all = VIEWS.find((x) => x.name === "HIT-ALL-FEE2"); assert.deepEqual(v.of, ["HIT50-NOW"]); assert.deepEqual(all.of, S.HIT_BOOKS);
  assert.equal(v.test({ gate: { fees: 2 } }), true); assert.equal(v.test({ gate: { fees: 1.99 } }), false); assert.equal(v.test({ gate: {} }), false); assert.equal(v.test({}), false); assert.equal(all.test({ gate: { fees: 13.6 } }), true);
});

// NEW5M-FEE (spec FEE_PER_10K, owner 30 Nov 2026 00:44 UK): after a NEW-5M buy, waits for Jupiter's 1-hour statistics and buys only at 1.07+ SOL of fees per $10K
test("NEW5M-FEE buys a NEW-5M coin once its 1-hour volume is in, only at 1.07+ SOL of fees per $10K; never after its wait; never from another look", async () => {
  const snap = (e, vol) => { e.snap = { ok: true, req: e.decisionT + 0.2, t: e.decisionT + 0.5, delay_s: 0.2, mcap: 20_000, stats1h: { buyVolume: vol * 0.6, sellVolume: vol * 0.4 } }; };
  { const w = world(); const e = await w.look5(A); assert.ok(e, "NEW-5M bought"); assert.equal(w.of("NEW5M-FEE").length, 0, "nothing before the reading");
    await w.nc.followPass(); assert.equal(w.of("NEW5M-FEE").length, 0, "still waiting for the 1-hour statistics");
    snap(e, 60_000); await w.nc.followPass(); const [b] = w.of("NEW5M-FEE"); assert.ok(b, "8 SOL on $60K = 1.33 per $10K: bought"); const d = b.cands[0].detail; assert.equal(d.ratio, 1.333); assert.equal(d.vol_1h, 60_000); assert.ok(d.snap_resp != null && d.since_look_s != null); }
  { const w = world(); w.info.set(A, { total_fee: 5 }); const e = await w.look5(A); snap(e, 60_000); await w.nc.followPass(); assert.equal(w.of("NEW5M-FEE").length, 0, "5 SOL on $60K = 0.83: not bought"); assert.equal(F(w, "NEW5M-FEE").low_ratio, 1); }
  { const w = world(); const e = await w.look5(A); w.t += 31; await w.nc.followPass(); assert.equal(w.of("NEW5M-FEE").length, 0); assert.equal(F(w, "NEW5M-FEE").too_late, 1, "no statistics within 30 s: not bought"); }
  assert.ok(!S.MODES.safe_off.includes("NEW5M-FEE"), "not a SLEEP-off book"); assert.ok(S.PAUSED.books.includes("NEW5M-FEE") && S.REMOVED.cards.includes("NEW5M-FEE"), "removed 30 Nov 12:10 UK (owner)"); assert.ok(!S.NEW_BOOKS.includes("NEW5M-FEE"), "not a NEW book: BACK never starts from it");
});
test("REMOVED (owner 30 Nov 12:09 UK): with the live run's switch on, the follow-up books and their views have no card; the rows stay", async () => {
  const P = await import("../src/page.mjs"); const run = { books: [...S.booksOf("FOLLOW"), ...S.NEW_BOOKS], newcoins: true };
  const on = P.booksApi([], { stop: 0.25, run }); assert.ok(on.order.includes("CONFIRM-15"));
  P.PAGE_OPTS.removed = true; try { const off = P.booksApi([], { stop: 0.25, run }); for (const k of S.REMOVED.cards) assert.ok(!off.order.includes(k), k); assert.ok(off.order.includes("NEW-5M") && off.order.includes("5M-H300")); } finally { P.PAGE_OPTS.removed = false; }
});

test("FARM-21K (owner 30 Nov 2026): the holder pattern only at $10K–21K, bought only in TRENCH (12:49 UK), every row sold at $85K, the wallet row keeps only a 70% stop under the buy price (no trail, no half at 2×) whatever the mode later", async () => {
  const { BOOK_MODE } = await import("../src/book.mjs");
  assert.deepEqual(S.FARM_LOW, { family: "FARM-21K", holders: [1800, 2800], vol_max_usd: 40_000, mc: [10_000, 21_000], target_usd: 85_000, safety_stop: 0.7 }); assert.deepEqual(S.TRENCH_ONLY, []); assert.deepEqual(S.PAPER_ONLY, ["FARM-21K", "COMEBACK"]); /* owner 2 Dec 14:30 UK */ assert.ok(S.REMOVED.cards.includes("FARM-90K"));
  assert.equal(isFarm({ holders: 2000, vol: 15_000, mc: 15_000 }, S.FARM_LOW), true); assert.equal(isFarm({ holders: 2000, vol: 15_000, mc: 25_000 }, S.FARM_LOW), false); assert.equal(isFarm({ holders: 2000, vol: 15_000, mc: 21_000 }, S.FARM_LOW), false);
  const C = { holders: 2000, vol: 15_000, mc: 17_000 };
  for (const mode of ["sleep", "surf"]) { const w = world({ books: [...POOL, "FARM-21K"] }); w.eng.setMode(mode); w.add(A, T0, C); w.t = T0 + 20; await w.pass(); w.t = T0 + 301; await w.pass(); assert.equal(w.of("FARM-21K").length, 1, mode + ": bought in every mode since 2 Dec 14:30 UK"); assert.ok(w.of("FARM-21K")[0].research, mode + ": paper only"); }
  for (const later of ["trench", "sleep", "surf"]) {
    BOOK_MODE.row = true; const w = world({ books: [...POOL, "FARM-90K", "FARM-21K"] }); w.eng.setMode("trench");
    w.add(A, T0, C); w.add(B, T0, { ...C, mc: 30_000 }); w.t = T0 + 20; await w.pass(); w.t = T0 + 301; await w.pass(); await w.price(1.1); BOOK_MODE.row = false; w.eng.setMode(later);
    const [e] = w.of("FARM-21K"); assert.ok(e, later); assert.equal(e.mint, A); assert.equal(w.of("FARM-21K").length, 1, "the $30K coin is not FARM-21K's"); assert.equal(e.status, "filled");
    assert.ok(Math.abs(e.tp - 85 / 17) < 1e-9, "target $85K from $17K"); assert.equal(w.nc.stats.farms["FARM-21K"].bought, 1);
    const row = () => e.versions.find((v) => v.policy === "mode"); assert.ok(row(), "the wallet row");
    w.setMc(A, 50_000); await w.price(11); assert.equal(row().status, "open", later + ": nearly 3×, no half"); assert.ok(!row().half);
    w.setMc(A, 20_000); await w.price(11); assert.equal(row().status, "open", later + ": −60% from the high, no trail");
    w.setMc(A, 4_000); await w.price(11); if (later === "trench") assert.equal(row().status, "open", "TRENCH (owner 2 Dec 14:01 UK): nothing automatic, not even the safety stop"); else assert.equal(row().reason, "buy-stop", later + ": the 70% safety stop");
  }
  BOOK_MODE.row = true; const w = world({ books: [...POOL, "FARM-21K"] }); w.eng.setMode("trench"); w.add(A, T0, C); w.t = T0 + 20; await w.pass(); w.t = T0 + 301; await w.pass(); await w.price(1.1); BOOK_MODE.row = false;
  const [e] = w.of("FARM-21K"); w.setMc(A, 90_000); await w.price(11); assert.equal(e.versions.find((v) => v.policy === "mode").status, "open", "TRENCH (owner 2 Dec 14:01 UK): the wallet row has no target sale — he sells"); assert.ok(e.versions.some((v) => v.policy !== "mode" && v.reason === "target"), "the other rows are sold at $85K");
});

test("NEW-FOUND (owner 30 Nov 2026 17:10 UK, after the missed SLOP): a coin the newest-coins list never showed — handed in by the pool feed (any quote token) or found on Jupiter's top lists — is measured at the same looks and bought by NEW-FOUND only; a coin the list showed is only counted", async () => {
  const { anyQuoteCanonical } = await import("../src/feed.mjs"), D = await import("../src/decoder.mjs");
  const SLOP = "DKo57oeA89eD1YLZv6R8Cfee8CP17XnoL8kAC9AUpump", HIGGS = "Pre2ce4UVGe12icCHmg8Q1DLg2pYoQ6688ewYB1dnFZ", auth = D.pumpPoolAuthority(SLOP);
  assert.equal(anyQuoteCanonical("GqC6zJsiivoLzpQEmebz9D1w3Fadvokpvc3NTuLfGSTb", { mint: SLOP, quote: HIGGS, creator: auth }), true, "SLOP's own pool, quoted in HIGGSFIELD");
  assert.equal(anyQuoteCanonical("GqC6zJsiivoLzpQEmebz9D1w3Fadvokpvc3NTuLfGSTb", { mint: SLOP, quote: HIGGS, creator: HIGGS }), false, "another creator");
  assert.equal(anyQuoteCanonical(D.canonicalPool(SLOP), { mint: SLOP, quote: D.WSOL, creator: auth }), false, "SOL pools are the feed's own business");
  assert.equal(anyQuoteCanonical("6x8g4Hz3Dqped6ktiM9Cd6T3DcWZ4dZdrP7ZfQfUHJiA", { mint: SLOP, quote: HIGGS, creator: auth }), false, "not the pool for that quote");
  assert.equal(S.NEW_LOOK_S, 5); assert.deepEqual(S.booksOf("FOUND"), ["NEW-FOUND"]); assert.ok(S.FAMILIES.includes("NEW-FOUND"));
  const w = world({ books: [...POOL, "NEW-FOUND"] });
  w.add(B, T0); w.list.pop(); // B: a good coin the newest-coins list never shows
  w.add(A, T0); w.t = T0 + 20; await w.pass(); // A: on the list
  w.nc.discover(A, "feed", { quote: "HIGGS" }); w.nc.discover(B, "feed", { quote: "HIGGS" }); await w.nc.foundPass();
  const D2 = w.nc.stats.disc; assert.equal(D2.feed, 2); assert.equal(D2.feed_known, 1); assert.equal(D2.feed_new, 1); assert.equal(w.nc.young.get(B).src, "feed"); assert.equal(D2.misses.at(-1).mint, B);
  w.t = T0 + 301; await w.pass(); await w.price(1.1);
  assert.equal(w.of("NEW-FOUND").length, 1); assert.equal(w.of("NEW-FOUND")[0].mint, B, "the found coin is bought by NEW-FOUND");
  assert.ok(!w.of("NEW-5M").some((e) => e.mint === B), "never by the NEW books"); assert.ok(w.of("NEW-5M").some((e) => e.mint === A), "the listed coin as before");
  w.t = T0 + 601; await w.pass(); assert.equal(w.of("NEW-FOUND").length, 1, "one buy per coin: the 10-minute look does not buy it again");
  // the reconciliation: a young coin on Jupiter's top list that we have not seen is admitted; one we have seen is counted as known
  const C = "CccCccCccCccCccCccCccCccCccCccCccCccCccpump"; w.add(C, w.t); w.list.pop(); const rowsC = await w.jup.tokens([C, A]); w.jup.category = async () => rowsC;
  await w.nc.reconcile(); assert.equal(w.nc.young.get(C)?.src, "rec:toptraded"); assert.equal(w.nc.stats.disc.rec_new, 1); assert.equal(w.nc.stats.disc.rec_known, 1);
});

test("NEW-FOUND after a restart: the coins the list showed in the last 3 hours are remembered, so the reconciliation does not report them as misses", async () => {
  const file = join(mkdtempSync(join(tmpdir(), "found-")), "nc.json"), w = world({ file }); w.add(A, T0); w.t = T0 + 20; await w.pass(); w.nc.dirty = true; w.nc.save();
  const w2 = world({ file }); w2.t = T0 + 40; assert.ok(w2.nc.seenAt.has(A), "remembered over the restart");
  w2.add(A, T0); w2.list.pop(); const rows = await w2.jup.tokens([A]); w2.jup.category = async () => rows; await w2.nc.reconcile();
  assert.equal(w2.nc.stats.disc.rec_known, 1); assert.equal(w2.nc.stats.disc.rec_new, 0); assert.equal(w2.nc.stats.disc.misses.length, 0);
});
