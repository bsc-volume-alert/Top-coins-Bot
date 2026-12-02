// HIT50-ALL, THE RESEARCH SHADOW (spec HIT_ALL; owner's go 30 Nov 2026 20:36 UK): every HIT50-NOW signal is bought on paper; what the screen
// refuses is a research buy that is never the wallet's position, never in its totals, never BACK's "first buy", and can still be sold by hand.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkEngine, swap, T0 } from "./helpers.mjs";
import * as S from "../src/spec.mjs";
import { booksApi, walletOf, HRA_NAMES } from "../src/page.mjs";
const M = "MintAAApump", tick = () => new Promise((r) => setImmediate(r));
const info = (sells, top10, holders) => ({ ath_price: 0.0001, total_supply: "1000000000", total_fee: "20", holder_count: holders, link: { twitter_username: "x" }, price: { sells_1h: sells }, stat: { top_10_holder_rate: String(top10), top_bundler_trader_percentage: "0.2" } });
const mk = (reading, on = true) => { const e = mkEngine(); e.feedUp(T0 - 60); e.rebuy = false; e.setBooks(on ? [...S.HIT_BOOKS, S.HIT_ALL.family] : S.HIT_BOOKS); e.setMode("sleep");
  e.gates = S.GATES_11; e.gateMode = "label"; let now = T0; e.clock = () => now; e.at = async (t) => { now = t; await tick(); }; e.readGate = () => Promise.resolve(reading);
  e.coin(M, { pool: "PoolA" }); e.historyFrom(M, T0); e.migrated(M, T0); return e; };
const run = async (e) => { swap(e, T0 + 2, 30_000); swap(e, T0 + 10, 42_000); swap(e, T0 + 20, 61_000, { sol: 50 }); await e.at(T0 + 20.3); swap(e, T0 + 22, 61_000); swap(e, T0 + 23, 61_000); return [...e.entries.values()]; };

test("HIT50-ALL: a coin the SLEEP screen refuses (top 10 under 14%) is bought as a RESEARCH buy only — not the wallet's, evidence frozen, sellable by hand", async () => {
  const e = mk(info(1200, 0.12, 600)), L = await run(e), r = L.find((x) => x.status === "filled");
  assert.ok(r, "the research buy is filled"); assert.deepEqual(r.families, ["HIT50-ALL"]); assert.ok(r.research && /top 10/.test(r.research.why));
  assert.equal(r.hit_all.screen, "fail"); assert.equal(r.hit_all.timely, true); assert.equal(r.hit_all.top10, 0.12); assert.equal(r.hit_all.sells, 1200);
  assert.equal(walletOf([{ id: r.id, mint: r.mint, status: "filled", research: 1 }]).size, 0, "never the wallet's position");
  const j = booksApi(L, { stop: 0.2, sellable: true }); assert.ok(j.held.some((h) => h.id === r.id && h.rs === 1), "in Held now with its RESEARCH mark");
  assert.ok(j.books["HIT50-ALL"].every((x) => x.w === 0), "not in the wallet totals");
  assert.equal(e.manualSell(r.id, 1, T0 + 30).ok, true, "he can sell it by hand");
  assert.equal(e._backFrom(M), null, "BACK never takes a research buy as the coin's first buy");
});

test("HIT50-ALL: a coin the screen passes is HIT50-NOW's wallet buy with HIT50-ALL beside it; with HIT50-ALL off nothing changes", async () => {
  const L = await run(mk(info(1200, 0.2, 600))), r = L.find((x) => x.status === "filled");
  assert.deepEqual(r.families, ["HIT50-NOW", "HIT50-ALL"]); assert.ok(!r.research); assert.equal(r.hit_all.screen, "pass");
  assert.equal(walletOf([{ id: r.id, mint: r.mint, status: "filled", research: 0 }]).get(M).id, r.id);
  const off = await run(mk(info(1200, 0.12, 600), false)); assert.equal(off.filter((x) => x.status === "filled").length, 0, "HIT50-ALL off: refused as before");
  assert.ok(off.every((x) => !x.research && !x.hit_all));
});

test("HIT50-ALL research cards: WIDE-EXTRA takes what WIDE adds over the SLEEP screen; a missing reading is UNKNOWN, never a pass or a fail", async () => {
  const L = await run(mk(info(1200, 0.12, 600))), run2 = { books: [...S.HIT_BOOKS, S.HIT_ALL.family, ...S.NEW_BOOKS], newcoins: true };
  const j = booksApi(L, { stop: 0.2, run: run2 }); for (const n of HRA_NAMES) assert.ok(j.order.includes(n), n);
  assert.equal(j.books["HIT50-REFUSED"].length, 1); assert.equal(j.books["HIT50-WIDE"].length, 1); assert.equal(j.books["HIT50-WIDE-EXTRA"].length, 1); assert.equal(j.books["HIT50-UNKNOWN"].length, 0);
  const u = await run(mk(Promise.reject(new Error("no answer")))), ju = booksApi(u, { stop: 0.2, run: run2 });
  assert.equal(ju.books["HIT50-UNKNOWN"].length, u.filter((x) => x.status === "filled").length); assert.equal(ju.books["HIT50-WIDE-EXTRA"].length, 0);
});

test("HIT50-ALL review fixes (ChatGPT 30 Nov 21:39): the wallet counts a passed buy once (HIT50-ALL's copy is never w=1); fixed h20 / t20 on every HIT50-ALL row; a missing reading is 'unknown', gives the book's mark back and adds no late retry", async () => {
  const L = await run(mk(info(1200, 0.2, 600))), j = booksApi(L, { stop: 0.3, sellable: true }), id = L.find((x) => x.status === "filled").id;
  assert.equal(j.books["HIT50-NOW"].find((r) => r.id === id).w, 1); assert.equal(j.books["HIT50-ALL"].find((r) => r.id === id).w, 0, "the copy is not the wallet's");
  const fx = j.books["HIT50-ALL"].find((r) => r.id === id).fx; assert.ok(fx && "h20" in fx && "t20" in fx, "fixed exits whatever the stop chosen");
  const calls = async (on) => { const e = mk(Promise.reject(new Error("no answer")), on); let n = 0; e.readGateLate = () => { n++; return Promise.reject(new Error("x")); }; const u = await run(e); await new Promise((r) => setTimeout(r, 20)); return { n, u }; };
  const off = await calls(false), on = await calls(true), r = on.u.find((x) => x.research);
  assert.equal(on.n, off.n, "the same provider calls with the research book on and off");
  if (r) { assert.equal(r.hit_all.screen, "unknown"); assert.equal(r.attempt_returned, true, "HIT50-NOW's one buy is given back as before"); }
});
