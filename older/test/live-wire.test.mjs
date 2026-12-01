// LIVE WIRING (src/live/wire.mjs) with a mock executor: the paper wallet's buy and its wallet row drive the real orders.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { startLive } from "../src/live/wire.mjs";
import { MockExecutor } from "../src/live/controller.mjs";
const M = "MintAAApump", nap = () => new Promise((r) => setTimeout(r, 5));
const paper = (id, o = {}) => ({ id, mint: M, families: ["HIT50-NOW"], fill: { t: 1 }, versions: [{ policy: "mode", status: "open", half: false, lastX: 1 }], ...o });
const mk = (dir = mkdtempSync(join(tmpdir(), "lw-")), ex = new MockExecutor()) => { const engine = { entries: new Map(), mode: "sleep" }; const L = startLive({ engine, dir, makeExecutor: () => ex }); L.stop(); L.start(true); return { engine, L, ex, dir }; };

test("a paper HIT50-NOW wallet buy in SLEEP is bought for real; research, other books and TRENCH are not", async () => {
  const { engine, L, ex } = mk(); const e = paper(1); engine.entries.set(1, e); await L.onFill(e); assert.equal(L.lc.positions().length, 1);
  await L.onFill(paper(2, { mint: "B", research: { why: "x" } })); await L.onFill(paper(3, { mint: "C", families: ["NEW-5M"] })); engine.mode = "trench"; await L.onFill(paper(4, { mint: "D" }));
  assert.equal(ex.sent.length, 1, "only the first was sent");
});
test("the wallet row drives the sales: half at 2× sells half once; the row's sale sells the rest; a restart does not sell the half again", async () => {
  const { engine, L, ex, dir } = mk(); L.start(true); const e = paper(1); engine.entries.set(1, e); await L.onFill(e); const tok = L.lc.inventory(M).tok;
  e.versions[0].half = true; await L.tick(); await L.tick(); assert.ok(Math.abs(L.lc.inventory(M).tok - tok / 2) < 1e-6, "half sold once");
  L.lc.close(); const L2 = startLive({ engine, dir, makeExecutor: () => ex }); L2.stop(); await L2.tick(); assert.ok(Math.abs(L2.lc.inventory(M).tok - tok / 2) < 1e-6, "not again after restart");
  e.versions[0].status = "closed"; await L2.tick(); assert.equal(L2.lc.inventory(M).tok, 0); assert.equal(ex.sent.filter((o) => o.side === "sell").length, 2);
});
test("his hand sale of that paper buy sells the same share for real; a hand sale of another buy does nothing real", async () => {
  const { engine, L } = mk(); const e = paper(1); engine.entries.set(1, e); engine.entries.set(9, paper(9)); await L.onFill(e); const tok = L.lc.inventory(M).tok;
  assert.equal(await L.onHand(9, 1), null); await L.onHand(1, 0.25); assert.ok(Math.abs(L.lc.inventory(M).tok - tok * 0.75) < 1e-6);
});
test("pause stops new buys; sell everything empties the wallet", async () => {
  const { engine, L } = mk(); const e = paper(1); engine.entries.set(1, e); await L.onFill(e); L.pause(true); await L.onFill(paper(2, { mint: "B" }));
  assert.equal(L.lc.positions().length, 1); assert.equal((await L.liquidate()).ok, true); assert.equal(L.lc.positions().length, 0); assert.equal(L.view().paused?.why, "sell everything");
});
test("STANDBY: with the wallet loaded nothing is bought until Start is pressed; Stop goes back to standby; sales always work", async () => {
  const engine = { entries: new Map(), mode: "sleep" }, dir = mkdtempSync(join(tmpdir(), "lw-")), ex = new MockExecutor(); const L = startLive({ engine, dir, makeExecutor: () => ex }); L.stop();
  const e = paper(1); engine.entries.set(1, e); await L.onFill(e); assert.equal(ex.sent.length, 0); assert.equal(L.view().started, null); assert.ok(Object.keys(L.view().stats.refused).some((w) => /not started/.test(w)));
  L.start(true); await L.onFill(paper(2, { mint: "B" })); assert.equal(ex.sent.length, 1); L.start(false); await L.onFill(paper(3, { mint: "C" })); assert.equal(ex.sent.length, 1);
  assert.equal((await L.lc.sell({ mint: "B" })).ok, true, "a sale works in standby");
});
test("the wallet badge's result counts from the first Start: SOL in and out of real orders, fees, coins held at their value", async () => {
  const engine = { entries: new Map(), mode: "sleep" }, dir = mkdtempSync(join(tmpdir(), "lw-")), ex = new MockExecutor(); const L = startLive({ engine, dir, makeExecutor: () => ex }); L.stop();
  assert.deepEqual(L.view().result, { sol: 0, trades: 0, since: null }, "nothing before Start");
  L.start(true); const e = paper(1); engine.entries.set(1, e); await L.onFill(e); let r = L.view().result; assert.equal(r.trades, 1); assert.ok(Math.abs(r.sol + L.lc.L.stake_sol + 0.00001) < 1e-9, "no price known for the real tokens: held at 0 (conservative)");
  await L.lc.sell({ mint: M }); r = L.view().result; assert.equal(r.trades, 2); assert.ok(r.sol < 0 && r.sol > -0.001, "only the fees lost at an unchanged price");
});
test("the LIVE view's ledger: one line per coin since the first Start, SOL in/back/fees/result, and a real hand sale from it", async () => {
  const engine = { entries: new Map(), mode: "sleep" }, dir = mkdtempSync(join(tmpdir(), "lw-")), ex = new MockExecutor(); const L = startLive({ engine, dir, makeExecutor: () => ex }); L.stop();
  assert.deepEqual(L.view().trades, []); L.start(true); const e = paper(1); engine.entries.set(1, e); await L.onFill(e);
  let t = L.view().trades; assert.equal(t.length, 1); assert.equal(t[0].held, true); assert.equal(t[0].sol_in, L.lc.L.stake_sol);
  assert.equal((await L.sell(M, 1)).ok, true); t = L.view().trades[0]; assert.equal(t.held, false); assert.ok(t.sol_out > L.lc.L.stake_sol * 0.99); assert.equal(t.orders.length, 2); assert.ok(t.result < 0 && t.result > -0.001);
});

test("the real value of a held coin = REAL tokens × the paper position's price per token (not the paper multiple × stake)", async () => {
  const { COST } = await import("../src/book.mjs"); const engine = { entries: new Map(), mode: "sleep" }, dir = mkdtempSync(join(tmpdir(), "lw-")), ex = new MockExecutor(); const L = startLive({ engine, dir, makeExecutor: () => ex }); L.stop(); L.start(true);
  const e = paper(1, { versions: [{ policy: "mode", status: "open", half: false, lastX: 1.5 }, { policy: "trail", status: "open", half: false, tok: COST * 1e6, lastX: 1.5 }] }); engine.entries.set(1, e); await L.onFill(e);
  const t = L.view().trades[0]; assert.ok(Math.abs(t.value - L.lc.inventory(M).tok * 1.5 / 1e6) < 1e-9, "tokens × price per token");
});
test("the half at 2× is sold ONCE per position even if its first sale timed out and confirmed later; a re-buy of the coin gets its own half", async () => {
  const { engine, L, ex } = mk(); const e = paper(1); engine.entries.set(1, e); await L.onFill(e); const tok = L.lc.inventory(M).tok;
  e.versions[0].half = true; ex.next("unknown"); await L.tick(); const o = L.lc.orders(M).at(-1); assert.equal(o.by, "rule-half paper 1"); ex.settle(o.id, "ok");
  await L.tick(); await L.tick(); await L.tick(); assert.equal(ex.sent.filter((x) => x.side === "sell").length, 1, "one half-sale"); assert.ok(Math.abs(L.lc.inventory(M).tok - tok / 2) <= 1);
  e.versions[0].status = "closed"; await L.tick(); assert.equal(L.lc.inventory(M).tok, 0);
  const e2 = paper(2); engine.entries.set(2, e2); await L.onFill(e2); e2.versions[0].half = true; await L.tick(); assert.equal(L.lc.orders(M).at(-1).by, "rule-half paper 2", "the new position has its own half");
});
test("a buy that timed out and confirmed later still gets its automatic exits (linked from the journal)", async () => {
  const { engine, L, ex } = mk(); const e = paper(1); engine.entries.set(1, e); ex.next("unknown"); const r0 = await L.onFill(e); const b = L.lc.orders(M)[0]; assert.notEqual(b.state, "confirmed");
  ex.settle(b.id, "ok"); await L.tick(); assert.ok(L.lc.inventory(M).tok > 0); e.versions[0].status = "closed"; await L.tick(); assert.equal(L.lc.inventory(M).tok, 0, "sold by the rule although the buy confirmed late");
});
test("a hand sale while another order of the coin is open is queued and sent when it can", async () => {
  const { engine, L, ex } = mk(); const e = paper(1); engine.entries.set(1, e); await L.onFill(e); const tok = L.lc.inventory(M).tok;
  ex.next("unknown"); const h1 = await L.onHand(1, 0.5); const open = L.lc.orders(M).at(-1); const h2 = await L.onHand(1, 0.5); assert.equal(h2.queued, true);
  ex.settle(open.id, "ok"); await L.tick(); await L.tick(); assert.ok(L.lc.inventory(M).tok <= Math.ceil(tok / 4) + 1, "both halves of the remaining sold"); assert.deepEqual(L.view().hand_queue, []);
});
test("a failed automatic sale waits before trying again (no retry every second)", async () => {
  const { engine, L, ex } = mk(); const e = paper(1); engine.entries.set(1, e); await L.onFill(e); e.versions[0].status = "closed";
  ex.next("fail"); await L.tick(); await L.tick(); await L.tick(); assert.equal(ex.sent.filter((x) => x.side === "sell").length, 1, "one try, then a wait");
});
test("readiness comes back by itself once old orders are resolved after a restart", async () => {
  const dir = mkdtempSync(join(tmpdir(), "lw-")), ex = new MockExecutor(), engine = { entries: new Map(), mode: "sleep" }; let L = startLive({ engine, dir, makeExecutor: () => ex }); L.stop(); L.start(true);
  ex.next("unknown"); await L.onFill(paper(1)); L.lc.close(); L = startLive({ engine, dir, makeExecutor: () => ex }); L.stop(); await L.tick(); assert.equal(L.lc.ready, false);
  ex.settle(L.lc.unresolved()[0].id, "ok"); await L.tick(); assert.equal(L.lc.ready, true);
});
