// HIT50-ALL, THE RESEARCH SHADOW (spec HIT_ALL; owner's go 30 Nov 2026 20:36 UK): every HIT50-NOW signal is bought on paper.
// A screen pass is the wallet's ordinary HIT50-NOW buy with HIT50-ALL beside it; a refusal (or no reading in time) is a RESEARCH buy:
// never the wallet's position, never in its totals, never what BACK50/100 look at, sellable by hand, and still isolated after a restart.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { mkEngine, swap, T0 } from "./helpers.mjs";
import * as S from "../src/spec.mjs";
import { Store } from "../src/store.mjs";
import { walletOf, booksApi } from "../src/page.mjs";
const M = "MintAAApump", tick = () => new Promise((r) => setImmediate(r));
const info = (sells, top10, extra = {}) => ({ ath_price: 0.0001, total_supply: "1000000000", total_fee: "20", holder_count: 300, link: { twitter_username: "x" }, price: { sells_1h: sells }, stat: { top_10_holder_rate: String(top10), top_bundler_trader_percentage: "0.2", ...extra } });
const mk = (reading, mode, store = null) => { const e = mkEngine(store ? { store } : {}); e.feedUp(T0 - 60); e.rebuy = false; e.setBooks([...S.HIT_BOOKS, ...S.BACK_BOOKS, S.HIT_ALL.family]); e.pause(["FARM-90K"]); e.setMode(mode);
  e.gates = S.GATES_11; e.gateMode = "label"; let now = T0; e.clock = () => now; e.at = async (t) => { now = t; await tick(); }; e.readGate = () => Promise.resolve(reading);
  if (store) store.saveCoin(M, { pool: "PoolA", createTs: T0, info: {} }); e.coin(M, { pool: "PoolA" }); e.historyFrom(M, T0); e.migrated(M, T0); return e; };
const run = async (e) => { swap(e, T0 + 2, 30_000); swap(e, T0 + 10, 42_000); swap(e, T0 + 20, 61_000, { sol: 50 }); await e.at(T0 + 20.3); swap(e, T0 + 22, 61_000); swap(e, T0 + 23, 61_000);
  return [...e.entries.values()]; };

test("HIT50-ALL isolation: a coin the screen PASSES is the wallet's HIT50-NOW buy, with HIT50-ALL beside it (no research flag)", async () => {
  const [en, ...more] = await run(mk(info(1200, 0.22), "sleep")); assert.equal(more.length, 0, "one buy");
  assert.equal(en.status, "filled", en.flags.join("; ")); assert.ok(en.families.includes("HIT50-NOW") && en.families.includes("HIT50-ALL"));
  assert.ok(!en.research); assert.equal(en.hit_all.screen, "pass"); assert.equal(en.hit_all.mode, "sleep"); assert.equal(en.hit_all.top10, 0.22); assert.equal(en.hit_all.sells, 1200); assert.equal(en.hit_all.timely, true);
  assert.equal(walletOf([{ id: en.id, mint: en.mint, status: en.status, research: 0 }]).get(M)?.id, en.id, "it is the wallet's position");
});

test("HIT50-ALL isolation: a coin the screen REFUSES is still bought — as a RESEARCH buy of HIT50-ALL alone, never the wallet's", async () => {
  for (const [mode, s, t] of [["sleep", 1200, 0.10], ["sleep", 3000, 0.22], ["surf", 1200, 0.10], ["trench", 6000, 0.2]]) {
    const e = mk(info(s, t), mode), all = await run(e), en = all.find((x) => x.status === "filled"); assert.ok(en, `${mode} ${s}/${t}: bought on paper`);
    assert.deepEqual(en.families, ["HIT50-ALL"]); assert.ok(en.research, "flagged research"); assert.equal(en.hit_all.screen, "fail"); assert.match(en.hit_all.why, /screen: HIT50-NOW not bought/);
    assert.ok(en.flags.some((f) => /RESEARCH ONLY/.test(f))); assert.equal(e.stats.hit_all.research, 1);
    assert.equal(walletOf([{ id: en.id, mint: en.mint, status: en.status, research: 1 }]).size, 0, "not the wallet's position");
    const r = booksApi([en], { stop: 0.2, run: { books: [S.HIT_ALL.family], newcoins: true } }).books["HIT50-ALL"][0]; assert.equal(r.rs, 1); assert.equal(r.w, 0, "not in the wallet totals");
    assert.ok(booksApi([en], { stop: 0.2, run: { books: [S.HIT_ALL.family], newcoins: true } }).books["HIT50-REFUSED"].some((x) => x.id === en.id), "on the HIT50-REFUSED card"); }
});

test("HIT50-ALL isolation: no GMGN reading in time is a research buy too, and lands on HIT50-UNKNOWN (never a pass or a fail)", async () => {
  const e = mk(null, "sleep"); e.readGate = () => new Promise(() => {}); await run(e); swap(e, T0 + 37, 61_000); swap(e, T0 + 38, 61_000); swap(e, T0 + 39, 61_000); // 5 Dec: asked again once, buy 15 s later
  const en = [...e.entries.values()].find((x) => x.status === "filled"); assert.ok(en && en.research, "still no reading after the retry: a research buy"); assert.ok(en.hitRetry, "the reading was asked again");
  assert.equal(en.hit_all.timely, false); assert.equal(en.hit_all.sells, null);
  const j = booksApi([en], { stop: 0.2, run: { books: [S.HIT_ALL.family], newcoins: true } }); assert.ok(j.books["HIT50-UNKNOWN"].some((x) => x.id === en.id));
  for (const c of ["HIT50-WIDE", "HIT50-WIDE-EXTRA", "HIT50-WIDE-DROPPED", "HIT50-FRESH15", "HIT50-FRESH-CTRL"]) assert.equal(j.books[c].length, 0, c);
});

test("HIT50-ALL isolation: BACK50/100 never treat a research buy as the wallet's (it neither starts a BACK nor blocks one)", async () => {
  const e = mk(info(1200, 0.10), "sleep"), en = (await run(e)).find((x) => x.research); assert.ok(en);
  assert.equal(e._backFrom(M), null, "a research buy alone gives BACK nothing to buy back");
  // a NEW-book buy of the same coin, sold by the rule: BACK may buy back even though the research buy is still held
  const nb = JSON.parse(JSON.stringify(en)); nb.id = en.id + 1; nb.research = undefined; nb.families = ["NEW-5M"]; nb.fill.t = en.fill.t - 60; nb.versions = [{ policy: "mode", stop: 0.2, status: "closed" }];
  e.entries.set(nb.id, nb); const b = e._backFrom(M); assert.ok(b && b.id === nb.id, "the held research buy does not block BACK");
});

test("HIT50-ALL isolation: a research buy can be sold by hand, like any held buy", async () => {
  const e = mk(info(1200, 0.10), "sleep"), en = (await run(e)).find((x) => x.research); assert.ok(en);
  const r = e.manualSell(en.id, 1, T0 + 30); assert.equal(r.ok, true, r.why); assert.ok(en.manual, "the hand sale is on the buy, beside the rule rows");
});

test("HIT50-ALL isolation: after a restart the research buy is still research (database column and the buy itself)", async () => {
  const db = join(mkdtempSync(join(tmpdir(), "older-")), "hitall.db"); let st = new Store(db); const e = mk(info(1200, 0.10), "sleep", st), en = (await run(e)).find((x) => x.research); assert.ok(en);
  st.saveEntry(en); e.flush?.(); st = new Store(db);
  const f = st.entryFlags().find((x) => x.id === en.id); assert.equal(f.research, 1, "entries.research = 1");
  assert.equal(walletOf(st.entryFlags()).size, 0, "the wallet built from the database leaves it out");
  const back = st.allEntries().find((x) => x.id === en.id); assert.ok(back.research); assert.deepEqual(back.families, ["HIT50-ALL"]); assert.equal(back.hit_all.screen, "fail");
});

test("the screen / HIT50-ALL / BACK / hand-sale counters are published from the start (0 = none since this start, never missing)", () => {
  const e = mkEngine(); assert.deepEqual(e.stats.screen, { skipped: 0, by: {} }); assert.deepEqual(e.stats.hit_all, { signals: 0, research: 0, beside: 0 });
  assert.deepEqual(e.stats.back, { blocked_held: 0 }); assert.deepEqual(e.stats.manual, { asked: 0, refused: 0 });
});
