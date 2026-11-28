// THE RUNNERS WATCHER (runwatch.mjs) and the Jupiter floor lane — owner's go 28 Nov 2026 21:31 UK, after two second-opinion reviews.
// Recording only: coins the pool feed cannot see are read once a minute for six hours; a missing price is unknown, never zero.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs"; import { tmpdir } from "node:os"; import { join } from "node:path";
import { RunWatch, RW } from "../src/runwatch.mjs";
import { laneOf, sendOrder, yieldsTo } from "../src/jupiter.mjs";
import { Store } from "../src/store.mjs";
import { mkEngine, swap, T0 } from "./helpers.mjs";
import * as S from "../src/spec.mjs";

const M1 = "WatchAAAA", M2 = "WatchBBBB";
const mk = (o = {}) => { const w = { t: 1000, hits: [], asked: [], answer: () => ({ t: w.t, prices: new Map(), omitted: [] }) };
  w.rw = new RunWatch({ engine: o.engine ?? { poolCovers: () => false }, store: o.store ?? null, now: () => w.t, prices: async (m, opts) => { w.asked.push([m, opts]); return w.answer(m); }, onHit: (...a) => w.hits.push(a) }); return w; };
const settle = () => new Promise((r) => setImmediate(r));

test("the frozen numbers, and who is watched", () => {
  assert.deepEqual(RW, { slot_s: 60, cap_per_min: 24, per_tick: 2, expire_ms: 45000, cover_min: 0.95, gap_max_s: 180, liquid_usd: 10000, prio: 3 });
  const w = mk(); assert.equal(w.rw.add({ mint: M1, created: 1000 - S.RUN_WINDOW_S - 1, t: 1000, circ: 1e9 }), null, "a coin past its six hours is not watched");
  const r = w.rw.add({ mint: M1, created: 700, lp: "met-dbc", t: 1000, circ: 1e9 }); assert.equal(r.end, 700 + S.RUN_WINDOW_S); assert.equal(r.basis, "circulating"); assert.equal(r.supply, 1e9);
});

test("SUPPLY: circulating first, then the same record's cap ÷ price ('implied'); total supply is never used; no basis = no market cap, never a hit", () => {
  const w = mk(); const a = w.rw.add({ mint: M1, created: 700, t: 1000, mc: 50_000, px: 0.0001 }); assert.equal(a.basis, "implied (cap ÷ price)"); assert.equal(a.supply, 5e8);
  w.rw.add({ mint: M1, created: 700, t: 1100, circ: 9e8 }); assert.equal(a.basis, "circulating", "a circulating figure replaces an implied one");
  w.rw.add({ mint: M1, created: 700, t: 1200, mc: 50_000, px: 0.0001 }); assert.equal(a.basis, "circulating", "and is never replaced by one");
  const b = w.rw.add({ mint: M2, created: 700, t: 1000, total: 1e10 }); assert.equal(b.supply, null, "total supply alone gives no circulating market cap");
  w.rw.reading(b, { px: 1, liqUsd: 1e6, blockId: 5 }, 1300); assert.equal(b.hit, null); assert.equal(b.miss, 1); assert.equal(w.hits.length, 0, "a $10B 'fully diluted' figure cannot make a runner");
});

test("A HIT: the first reading at or over the line inside the six hours; persisted only with a strictly NEWER block; a reading after the six hours is not backdated", () => {
  const w = mk(), r = w.rw.add({ mint: M1, created: 700, t: 1000, circ: 1e9 });
  w.rw.reading(r, { px: 0.00005, liqUsd: 8000, blockId: 10 }, 1060); assert.equal(r.last_below_t, 1060); assert.equal(r.hit, null);
  w.rw.reading(r, { px: 0.0001, liqUsd: 12000, blockId: 11 }, 1120); assert.deepEqual({ ...r.hit }, { t: 1120, mc: 100_000, block: 11, liq: 12000, basis: "circulating", below_before: true, persisted: false, liquid: true }, "exactly at the line counts");
  assert.equal(w.hits.length, 1); assert.deepEqual(w.hits[0].slice(0, 4), [M1, 100_000, 1120, true]);
  w.rw.reading(r, { px: 0.0002, blockId: 11 }, 1180); assert.equal(r.hit.persisted, false, "the same block again is no confirmation");
  w.rw.reading(r, { px: 0.0002, blockId: 9 }, 1240); assert.equal(r.hit.persisted, false, "nor an older block");
  w.rw.reading(r, { px: 0.0002, blockId: 12 }, 1300); assert.equal(r.hit.persisted, true); assert.equal(w.hits.length, 2); assert.equal(w.hits[1][4].update, true); assert.equal(r.high, 200_000, "highest observed");
  const q = w.rw.add({ mint: M2, created: 700, t: 1000, circ: 1e9 }); w.rw.reading(q, { px: 0.001, blockId: 50 }, q.end + 1); assert.equal(q.hit, null, "received after the six hours: not a hit"); assert.equal(q.ok, 0);
  const f = mk(), z = f.rw.add({ mint: M1, created: 700, t: 1000, circ: 1e9 }); f.rw.reading(z, { px: 0.0003, blockId: 3 }, 1060); assert.equal(z.hit.below_before, false, "never seen under the line: 'first observed above'");
});

test("COVERAGE: scheduled minutes, not answered requests — one answer at the end after hours of nothing is 'coverage incomplete'; full minutes and no long gap is 'not observed to reach'", () => {
  const w = mk(), r = w.rw.add({ mint: M1, created: 1, t: 1, circ: 1e9 }); r.start = 1; w.rw.reading(r, { px: 0.00001, blockId: 1 }, r.end - 30); w.rw.finish(r);
  assert.equal(r.outcome, "coverage incomplete"); assert.ok(r.cover < 0.01); assert.ok(r.gap_max > 20000);
  const v = mk(), g = v.rw.add({ mint: M2, created: 1, t: 1, circ: 1e9 }); g.start = 1; for (let t = 50; t < g.end; t += 60) v.rw.reading(g, { px: 0.00001, blockId: t }, t); v.rw.finish(g);
  assert.equal(g.outcome, "not observed to reach"); assert.ok(g.cover >= 0.95); assert.ok(g.gap_max <= 180);
  const h = mk(), x = h.rw.add({ mint: M1, created: 1, t: 1, circ: 1e9 }); x.start = 1; for (let t = 50; t < x.end; t += 60) if (t < 5000 || t > 5400) h.rw.reading(x, { px: 0.00001, blockId: t }, t); h.rw.finish(x);
  assert.ok(x.cover >= 0.95, "98% of the minutes"); assert.equal(x.outcome, "coverage incomplete", "but one stretch of seven minutes with nothing");
  assert.deepEqual(h.rw.done, { unknown: { reached: 0, not_observed: 0, incomplete: 1 } });
});

test("THE MINUTE: a pool-covered coin is not asked; the others go in batches of ≤ 50, longest-asked first, in the floor lane; the budget is a rolling cap; a minute that could not be served is counted as skipped; an omitted coin stays unknown", async () => {
  let covered = new Set([M2]); const w = mk({ engine: { poolCovers: (m) => covered.has(m) } });
  w.rw.add({ mint: M1, created: 900, t: 1000, circ: 1e9 }); w.rw.add({ mint: M2, created: 900, t: 1000, circ: 1e9 });
  w.rw.tick(); await settle(); assert.equal(w.asked.length, 1); assert.deepEqual(w.asked[0][0], [M1], "the pool feed covers M2: not asked"); assert.deepEqual(w.asked[0][1], { prio: 3, floor: true, expireMs: 45000 });
  const b = w.rw.w.get(M2); assert.equal(b.pool, 1); assert.equal(b.ok, 1); const a = w.rw.w.get(M1); assert.equal(a.miss, 1, "Jupiter omitted it: unknown, counted as missing"); assert.equal(a.ok, 0);
  w.t += 30; w.rw.tick(); await settle(); assert.equal(w.asked.length, 1, "not due again before its minute");
  // 3,000 coins due at once: two requests of 50 per tick, 24 a minute at most, and coins left over a full minute are skipped
  const big = mk(); for (let i = 0; i < 3000; i++) big.rw.add({ mint: "C" + i, created: 900, t: 1000, circ: 1e9 }); big.rw.tick(); await settle(); assert.equal(big.asked.length, 2); assert.equal(big.asked[0][0].length, 50);
  for (let k = 0; k < 11; k++) { big.t += 5; big.rw.tick(); await settle(); } assert.equal(big.asked.length, 24, "24 requests in the first minute");
  big.t += 4; big.rw.tick(); await settle(); assert.equal(big.asked.length, 24, "the rolling cap: nothing more until the first ones are a minute old");
  const r0 = big.rw.w.get("C0"); assert.equal(r0.att, 1); const never = [...big.rw.w.values()].filter((r) => r.att === 0).length; assert.ok(never > 0); big.t += 2; big.rw.tick(); await settle(); const nxt = big.asked.slice(24).flatMap((x) => x[0]); assert.ok(nxt.length > 0); assert.ok(nxt.every((m) => big.rw.w.get(m).att === 1 && !big.asked.slice(0, 24).some((x) => x[0].includes(m))), "coins never asked go before coins asked a minute ago"); assert.ok(big.rw.st.skipped > 0, "minutes that could not be served within the budget are counted");
  // a dropped (expired) request and an error are counted, and the coin is free to be asked again
  const e = mk(); e.answer = () => { const x = new Error("dropped"); x.expired = true; throw x; }; e.rw.add({ mint: M1, created: 900, t: 1000, circ: 1e9 }); e.rw.tick(); await settle(); assert.equal(e.rw.st.expired, 1); assert.equal(e.rw.w.get(M1).exp, 1); assert.equal(e.rw.busy.size, 0);
});

test("RESTART: the watch rows are read back (open ones followed on, finished ones counted); the downtime is a gap", async () => {
  const dir = mkdtempSync(join(tmpdir(), "rw-")), st = new Store(join(dir, "t.db")); const w = mk({ store: st }); w.t = 100_000;
  w.rw.add({ mint: M1, created: 99_900, lp: "met-dbc", t: 100_000, circ: 1e9 }); const z = w.rw.add({ mint: M2, created: 100_000 - S.RUN_WINDOW_S + 100, t: 100_000, circ: 1e9 }); w.rw.reading(w.rw.w.get(M1), { px: 0.00002, blockId: 1 }, 100_000);
  w.t = z.end + 1; w.rw.tick(); await settle(); assert.ok(!w.rw.w.has(M2)); assert.equal(st.watchDone().length, 1);
  const w2 = mk({ store: st }); w2.t = 100_500; assert.ok(w2.rw.w.has(M1)); assert.equal(w2.rw.w.get(M1).ok >= 1, true); assert.equal(w2.rw.w.get(M1).last_ok >= 100_000, true); assert.deepEqual(w2.rw.done, { unknown: { reached: 0, not_observed: 0, incomplete: 1 } });
  { const r1 = w2.rw.w.get(M1), lo = r1.last_ok; w2.rw.reading(r1, { px: 0.00002, blockId: 2 }, lo + 900); assert.ok(r1.gap_max >= 900, "the time the bot was down is a gap"); } st.db.close();
});

test("THE FLOOR LANE (jupiter.mjs): never promoted — a floor job waiting 25 s stays behind a position price; it gives way to something urgent that arrived during its credit wait; other jobs keep their old promotion", () => {
  const fl = { kind: "price", prio: 3, floor: true, seq: 1, at: 0 }, pos = { kind: "price", prio: 1, seq: 2, at: 25000 }, bg = { kind: "search", prio: 3, seq: 0, at: 0 }, ord = { kind: "order", prio: 0, seq: 3, at: 25000 };
  assert.equal(laneOf(fl, 25000), 3); assert.equal(laneOf(bg, 25000), 1, "an ordinary background job still rises a lane per 10 s"); assert.equal(laneOf(ord, 99999), 0);
  assert.deepEqual(sendOrder([fl, pos, bg, ord], 25000).map((x) => x.seq), [3, 0, 2, 1]);
  assert.equal(yieldsTo(fl, [pos], 25000), true); assert.equal(yieldsTo(fl, [{ ...fl, seq: 9 }], 25000), false); assert.equal(yieldsTo(bg, [ord], 25000), false, "only floor jobs give way (the existing callers are unchanged)");
});

test("POOL COVERAGE (engine.poolCovers): a quiet pool on a live stream is covered; a feed outage is not, until a new state arrives; trade inactivity is not the test", () => {
  const e = mkEngine(); e.feedUp(T0); e.coin("MintAAApump", { pool: "PoolA", createTs: T0 - 3600 }); swap(e, T0 + 10, 50_000);
  e.tick(T0 + 300); assert.equal(e.poolCovers("MintAAApump", T0 + 300), true, "no trade on this pool for 290 s: still covered");
  assert.equal(e.poolCovers("NoSuchMintpump", T0 + 300), false);
  e.feedDown(T0 + 310, "test"); assert.equal(e.poolCovers("MintAAApump", T0 + 311), false, "the feed is down");
  e.feedUp(T0 + 320); e.tick(T0 + 330); assert.equal(e.poolCovers("MintAAApump", T0 + 330), false, "the state is from before the outage");
  swap(e, T0 + 340, 52_000); e.tick(T0 + 341); assert.equal(e.poolCovers("MintAAApump", T0 + 341), true);
});
