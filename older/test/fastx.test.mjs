// THE FAST EXPERIMENTS (spec FASTX; second opinion 28 Nov 2026 16:02 UK, owner's go 16:25 UK: "Why don't we do all four?… Let's go for it").
// Four fixed rules over the FAST books' buys — cards, not books: nothing new is bought. One buy per coin (its first qualifying buy); only figures
// in hand by the buy; a figure missing or late is unknown (never zero); each card on its own exit; fitted buys apart from the new ones.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkEngine, swap, path, H, T0 } from "./helpers.mjs";
import * as S from "../src/spec.mjs";
import { booksApi, fastClass, VIEWS, VIEW_NAMES, ABOUT, BOOKS_PAGE } from "../src/page.mjs";

// what the classifier reads: provider reading (in time or not), the family's seconds to the doubling, own-feed buyers, Jupiter's snapshot (answered when)
const ent = (o = {}) => ({ fill: { t: 1001 }, features: { w1: { buyers: o.b1 === undefined ? 50 : o.b1 }, w5: { buyers: o.b5 === undefined ? 200 : o.b5 } },
  cands: [{ family: "FAST-3M", detail: { move_s: o.move === undefined ? 100 : o.move } }, { family: "FAST-5M", detail: { move_s: 290 } }],
  gate: o.noGate ? null : { timely: !o.late, late: !!o.late, reading: { bundlers: 0.05, top10: 0.2, fees_sol: 10, ...o.rd } },
  snap: o.noSnap ? null : { ok: true, t: o.snapT === undefined ? 1000.5 : o.snapT, stats5m: { holderChange: o.hc5 === undefined ? 2 : o.hc5, buyVolume: o.v5 === undefined ? 6000 : o.v5, sellVolume: 0 }, stats1h: o.no1h ? undefined : { buyVolume: o.v1h === undefined ? 50_000 : o.v1h, sellVolume: 0 } } });
const c = (o, fam = "FAST-3M") => fastClass(ent(o), fam);

test("the frozen numbers: the four rules, their exits, the books they read, the fit cut", () => {
  const X = S.FASTX; assert.equal(new Date(X.fit_t * 1000).toISOString(), "2026-11-28T09:40:00.000Z"); assert.deepEqual(X.books, ["FAST-1M", "FAST-3M", "FAST-5M"]);
  assert.deepEqual(X.flow, { bund_max: 0.1, move_max_s: 240, b1_share_max: 0.6 }); assert.deepEqual(X.speed, { bund_max: 0.1, top10_max: 0.26, move_max_s: 240 });
  assert.deepEqual(X.active, { bund_max: 0.1, top10_max: 0.35, v5_share_min: 0.1 }); assert.deepEqual(X.quiet, { fees_max: 35, hc5_max: 5, vol1h_max: 100000 });
  assert.deepEqual(X.cards, { "FAST-FLOW": "t30", "FAST-SPEED": "t30", "FAST-ACTIVE": "t30", "FAST-QUIET": "t20" }); assert.deepEqual(X.exits, { t20: ["trail", 0.2], t30: ["trail", 0.3] });
  for (const k of Object.keys(X.cards)) { assert.ok(VIEW_NAMES.includes(k)); const v = VIEWS.find((x) => x.name === k); assert.equal(v.group, "fast"); assert.equal(v.first, true, "one buy per coin"); assert.equal(v.exit, X.cards[k]); assert.deepEqual(v.of, X.books); assert.ok(ABOUT[k].mind.includes("NEW to the rule")); assert.ok(!S.FAMILIES.includes(k), "a card, not a book"); }
  assert.ok(S.FASTX.exits.t30 && S.FAST.slice(0, 3).every(([f]) => X.books.includes(f)));
});

test("the boundaries: every limit is strict ('under' means under, 'at least' includes the line)", () => {
  assert.deepEqual([c().flow, c().speed, c().active, c().quiet], [true, true, true, true]);
  assert.equal(c({ rd: { bundlers: 0.1 } }).flow, false, "bundlers 10% is not under 10%"); assert.equal(c({ rd: { bundlers: 0.0999 } }).flow, true);
  assert.equal(c({ move: 240 }).flow, false); assert.equal(c({ move: 239.9 }).speed, true); assert.equal(c({}, "FAST-5M").speed, false, "the row's own book: FAST-5M doubled in 290 s");
  assert.equal(c({ b1: 120, b5: 200 }).flow, false, "60% of the 5-minute buyers in the last minute is not under 60%"); assert.equal(c({ b1: 119 }).flow, true); assert.equal(c({ b5: 0, b1: 0 }).flow, false, "no buyers in 5 minutes");
  assert.equal(c({ rd: { top10: 0.26 } }).speed, false); assert.equal(c({ rd: { top10: 0.2599 } }).speed, true); assert.equal(c({ rd: { top10: 0.35 } }).active, false); assert.equal(c({ rd: { top10: 0.3499 } }).active, true);
  assert.equal(c({ v5: 5000 }).active, true, "5-minute volume exactly 10% of the hour counts"); assert.equal(c({ v5: 4999 }).active, false); assert.equal(c({ v1h: 0, v5: 0 }).active, false, "no volume in the hour");
  assert.equal(c({ rd: { fees_sol: 35 } }).quiet, false); assert.equal(c({ hc5: 5 }).quiet, false); assert.equal(c({ hc5: -3 }).quiet, true, "holders falling is under 5%"); assert.equal(c({ v1h: 100_000 }).quiet, false); assert.equal(c({ v1h: 99_999, v5: 10_000 }).quiet, true);
});

test("missing or late figures are UNKNOWN, never zero — and a known failing figure still decides", () => {
  const n = (o) => { const x = c(o); return [x.flow, x.speed, x.active, x.quiet]; };
  assert.deepEqual(n({ late: true }), [null, null, null, null], "a reading that came after the buy is not used: bundlers, top 10 and fees unknown"); assert.equal(c({ late: true }).in.reading, "late");
  assert.deepEqual(n({ noGate: true }), [null, null, null, null]); assert.deepEqual(n({ rd: { bundlers: null } }).slice(0, 3), [null, null, null]); assert.equal(c({ rd: { bundlers: null } }).quiet, true, "QUIET does not read bundlers");
  assert.deepEqual(n({ snapT: 1001.2 }), [true, true, null, null], "Jupiter answered 0.2 s after the fill: too late for ACTIVE and QUIET, and FLOW / SPEED do not need it"); assert.equal(c({ snapT: 1001.2 }).in.snap, "late"); assert.equal(c({ snapT: 1001 }).active, true, "answered at the fill itself counts");
  assert.deepEqual(n({ noSnap: true }).slice(2), [null, null]); assert.equal(c({ snapT: null }).active, null); assert.equal(c({ no1h: true }).active, null, "no 1-hour figures: unknown"); assert.equal(c({ no1h: true }).quiet, null);
  assert.equal(c({ b1: null }).flow, null); assert.equal(c({ move: null }).speed, null); assert.equal(c({ hc5: null }).quiet, null);
  assert.equal(c({ late: true, move: 400 }).flow, false, "known to fail on speed: no need to know bundlers"); assert.equal(c({ noSnap: true, rd: { top10: 0.5 } }).active, false); assert.equal(c({ noSnap: true, rd: { fees_sol: 80 } }).quiet, false);
  assert.equal(c({ v5: NaN }).active, null, "not a number is unknown");
});

// the engine: one coin doubling inside a minute = one buy shared by the three FAST books
const setup = () => { const e = mkEngine(); e.feedUp(T0); e.coin("MintAAApump", { pool: "PoolA", createTs: T0 - 9 * H }); e.coin("MintBBBpump", { pool: "PoolB", createTs: T0 - 9 * H }); e.setBooks(S.booksOf("older-11")); return e; };
const dbl = (e, pool, t0) => { path(e, t0, t0 + 600, () => 100_000, 10, { pool }); swap(e, t0 + 605, 150_000, { pool }); swap(e, t0 + 610, 205_000, { pool }); for (let k = 1; k <= 5; k++) swap(e, t0 + 610 + k, 206_000, { pool }); };
const fasts = (e) => [...e.entries.values()].filter((x) => x.status === "filled" && x.families.some((f) => S.FASTX.books.includes(f)));
const good = (x) => Object.assign(x, { gate: { timely: true, late: false, reading: { bundlers: 0.05, top10: 0.2, fees_sol: 10 } }, features: { ...x.features, w1: { buyers: 50 }, w5: { buyers: 200 } },
  snap: { ok: true, t: x.fill.t - 0.2, stats5m: { holderChange: 2, buyVolume: 6000, sellVolume: 0 }, stats1h: { buyVolume: 50_000, sellVolume: 0 } } });

test("the cards: each coin's FIRST qualifying buy only, its own exits whatever stop is shown, fitted buys apart from new ones, the same answer after a restart", () => {
  const e = setup(); dbl(e, "PoolA", T0); const [a] = fasts(e); assert.ok(a, "a FAST buy"); good(a);
  const run = { name: "t", books: S.booksOf("older-11"), newcoins: true }, api = (o = {}) => booksApi([...e.entries.values()], { stop: 0.25, now: T0 + 700, run, ...o });
  let j = api(); assert.deepEqual(Object.keys(j.group.fastx.cards), Object.keys(S.FASTX.cards)); assert.equal(j.group.fastx.fit_t, S.FASTX.fit_t);
  for (const k of Object.keys(S.FASTX.cards)) { assert.ok(j.order.includes(k), k); assert.equal(j.books[k].length, 1, k + ": the shared buy is ONE row"); assert.equal(j.fresh[k], "28 Nov"); assert.ok(j.rules[k].includes("FAST EXPERIMENTS")); }
  const r = j.books["FAST-FLOW"][0]; assert.equal(r.id, a.id); assert.deepEqual(Object.keys(r.xr), ["t20", "t30"]);
  for (const k of Object.keys(r.xr)) { const [policy, stop] = S.FASTX.exits[k], v = a.versions.find((x) => x.policy === policy && x.stop === stop && !x.stall); assert.deepEqual(r.xr[k], v.exit ? { c: 1, r: v.exit.ret } : { c: 0, x: v.lastX ?? null }); }
  assert.deepEqual(api({ stop: 0.6, policy: "scale" }).books["FAST-FLOW"][0].xr, r.xr, "the card's exits do not follow the stop chosen");
  for (const f of S.FASTX.books) assert.ok(j.order.includes(f), f + " stays a card of its own: the control"); assert.ok(j.books["FAST-1M"].every((x) => x.fx), "the books' rows carry the verdicts");
  // A LATER BUY OF THE SAME COIN IS NEVER COUNTED, even when the first one failed nothing later: the second double of coin A
  dbl(e, "PoolA", T0 + 1200); const second = fasts(e).find((x) => x.id !== a.id && x.mint === a.mint); assert.ok(second, "a second FAST buy of the same coin"); good(second);
  j = booksApi([...e.entries.values()], { stop: 0.25, now: T0 + 1900, run }); for (const k of Object.keys(S.FASTX.cards)) assert.deepEqual(j.books[k].map((x) => x.id), [a.id], k);
  // …but if the first buy did NOT qualify, the second (the first that does) is the coin's one buy
  a.gate.reading.bundlers = 0.5; j = booksApi([...e.entries.values()], { stop: 0.25, now: T0 + 1900, run }); assert.deepEqual(j.books["FAST-FLOW"].map((x) => x.id), [second.id]); assert.deepEqual(j.books["FAST-QUIET"].map((x) => x.id), [a.id], "QUIET does not read bundlers");
  // a coin whose figures were not in time is on no card
  a.gate.reading.bundlers = 0.05; second.gate = null; a.snap.t = a.fill.t + 3; j = booksApi([...e.entries.values()], { stop: 0.25, now: T0 + 1900, run });
  assert.deepEqual(j.books["FAST-ACTIVE"].map((x) => x.id), [], "A: Jupiter late; second: no reading"); assert.deepEqual(j.books["FAST-FLOW"].map((x) => x.id), [a.id]);
  assert.equal(j.books["FAST-3M"].find((x) => x.id === second.id).fx.active, null, "counted as not known in time on the page");
  // RESTART: the cards are worked out from the stored buys alone — the same buys read back give the same cards
  const back = JSON.parse(JSON.stringify([...e.entries.values()])), k2 = booksApi(back, { stop: 0.25, now: T0 + 1900, run });
  for (const k of Object.keys(S.FASTX.cards)) assert.deepEqual(k2.books[k].map((x) => [x.id, x.xr]), j.books[k].map((x) => [x.id, x.xr]), k);
  // the page splits the card: the buys the rule was found on, the buys it has never seen, and the coins it could not judge
  for (const s of ["FXG=(j.group&&j.group.fastx)||null", "'fitted · buys up to '", "'NEW to the rule · since '", "not known in time", "t.fx[rl]===null", "t30:'30% trailing stop'"]) assert.ok(BOOKS_PAGE.includes(s), s);
  // a run without the three FAST books shows no FAST card
  const j3 = booksApi([...e.entries.values()], { stop: 0.25, now: T0 + 1900, run: { name: "t", books: S.booksOf("older-11").filter((f) => f !== "FAST-1M"), newcoins: true } });
  for (const k of Object.keys(S.FASTX.cards)) assert.ok(!j3.order.includes(k)); assert.equal(j3.group?.fastx, undefined);
});

test("HELD NOW names each buy's own book: a follow-up buy (CONFIRM / WAIT5-UP) is listed under its own name, not the look it followed (owner 28 Nov 20:48 UK: KLM showed 6 buys under two books)", () => {
  assert.ok(BOOKS_PAGE.includes("var bk=t.fb||t.by_book||k,"), "the row's own book first");
  const e = setup(); dbl(e, "PoolA", T0); const run = { name: "t", books: S.booksOf("older-11"), newcoins: true }, j = booksApi([...e.entries.values()], { stop: 0.25, now: T0 + 700, run });
  for (const f of S.FASTX.books) for (const r of j.books[f]) assert.equal(r.fb, f, "every row carries its own book"); for (const r of j.books["FAST-FLOW"]) assert.ok(S.FASTX.books.includes(r.fb), "a view's row keeps the book that bought it");
});
