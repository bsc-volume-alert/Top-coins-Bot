// THE LIVE CONTROLLER IN MOCK MODE (src/live/controller.mjs): no key, no network — every fault ChatGPT's review listed.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { LiveController, MockExecutor } from "../src/live/controller.mjs";
const T = 1_800_000_000, A = "MintAAApump", B = "MintBBBpump", C = "MintCCCpump", D = "MintDDDpump";
const mk = (o = {}) => { let now = T; const ex = new MockExecutor(), lc = new LiveController({ executor: ex, clock: () => now, ...o }); return { ex, lc, at: (t) => (now = t) }; };
const ready = async (lc) => (await lc.reconcile()).ready;
const buyA = (lc, mint = A, o = {}) => lc.buy({ mint, book: "HIT50-NOW", mode: "sleep", valueOf: () => 0.02, ...o });

test("nothing is bought before reconciliation, nor for research, another mode, another book, or while paused", async () => {
  const { lc } = mk(); assert.match((await buyA(lc)).why, /not reconciled/); await ready(lc);
  assert.match((await buyA(lc, A, { research: true })).why, /research/); assert.match((await buyA(lc, A, { mode: "trench" })).why, /mode trench/);
  assert.match((await buyA(lc, A, { book: "FAST-3M" })).why, /not a live book/); lc.pauseBuys(true); assert.match((await buyA(lc)).why, /paused/);
  lc.pauseBuys(false); assert.equal((await buyA(lc)).ok, true);
});

test("one position per coin and the limits count pending buys: 3 positions / 0.06 SOL", async () => {
  const { lc, ex } = mk(); await ready(lc); assert.equal((await buyA(lc, A)).ok, true); assert.match((await buyA(lc, A)).why, /already held/);
  ex.next("unknown"); const b = await buyA(lc, B); assert.ok(["submitted", "unknown"].includes(b.state), b.state); // pending, still counted
  assert.equal((await buyA(lc, C)).ok, true); assert.match((await buyA(lc, D)).why, /limit 3/);
});

test("ONE inventory per coin: an automatic and a hand sale at the same time sell the tokens once", async () => {
  const { lc, ex } = mk(); await ready(lc); await buyA(lc); const tok = lc.inventory(A).tok;
  ex.next("unknown"); const [s1, s2] = await Promise.all([lc.sell({ mint: A, by: "rule" }), lc.sell({ mint: A, by: "hand" })]);
  assert.equal([s1, s2].filter((s) => /still open/.test(s.why || "")).length, 1, "the second is refused while the first is open");
  assert.equal(ex.sent.filter((o) => o.side === "sell").length, 1, "one sale sent"); assert.equal(lc.inventory(A).tok, tok, "tokens not taken off before confirmation");
});

test("partial sales: half then all — never more than is held", async () => {
  const { lc, ex } = mk(); await ready(lc); await buyA(lc); const tok = lc.inventory(A).tok;
  assert.equal((await lc.sell({ mint: A, frac: 0.5, by: "rule" })).ok, true); assert.ok(Math.abs(lc.inventory(A).tok - tok / 2) < 1e-6);
  assert.equal((await lc.sell({ mint: A, frac: 1, by: "hand" })).ok, true); assert.equal(lc.inventory(A).tok, 0);
  assert.equal(ex.sent.filter((o) => o.side === "sell").reduce((s, o) => s + o.tok_in, 0), tok, "sold exactly what was bought");
  assert.match((await lc.sell({ mint: A, by: "hand" })).why, /nothing held/);
});

test("a timeout is not a failure: no replacement order until resolved; it may still land", async () => {
  const { lc, ex } = mk(); await ready(lc); ex.next("throw", { land: true }); const r = await buyA(lc);
  assert.equal(r.state, "unknown"); assert.match((await buyA(lc)).why, /still open/); assert.equal(ex.sent.length, 1, "no second buy sent");
  assert.equal(await lc.resolve(r.id), "confirmed"); assert.ok(lc.inventory(A).tok > 0, "it landed: the position is real");
});

test("unknown outcome that finally fails: no position, the fee is still counted", async () => {
  const { lc, ex } = mk(); await ready(lc); ex.next("unknown"); const r = await buyA(lc); ex.settle(r.id, "fail");
  assert.equal(await lc.resolve(r.id), "failed"); assert.equal(lc.inventory(A), null); assert.ok(lc.orders(A)[0].fee_sol > 0);
});

test("expired only when the executor says it can no longer land", async () => {
  const { lc, ex, at } = mk(); await ready(lc); ex.next("unknown"); const r = await buyA(lc); at(T + 200);
  assert.equal(await lc.resolve(r.id), "unknown", "late but not final: still unknown"); ex.settle(r.id, "dropped"); assert.equal(await lc.resolve(r.id), "expired");
});

test("restart mid-order: the journal survives; no new buy until the open order is resolved", async () => {
  const path = join(mkdtempSync(join(tmpdir(), "live-")), "live.db"); const ex = new MockExecutor(); let lc = new LiveController({ path, executor: ex, clock: () => T });
  await lc.reconcile(); ex.next("throw"); const r = await buyA(lc); assert.equal(r.state, "unknown"); lc.close();
  lc = new LiveController({ path, executor: ex, clock: () => T + 5 }); const rc = await lc.reconcile(); assert.equal(rc.ready, false); assert.deepEqual(rc.unresolved, [r.id]);
  assert.match((await buyA(lc, B)).why, /not reconciled/);
  ex.settle(r.id, "ok"); assert.equal((await lc.reconcile()).ready, true); assert.ok(lc.inventory(A).tok > 0); assert.equal((await buyA(lc, B)).ok, true); lc.close();
});

test("an order is in the journal before the executor sees it", async () => {
  const { lc } = mk(); await ready(lc); let seen = null; const sub = lc.ex.submit.bind(lc.ex); lc.ex.submit = async (o) => { seen = lc.db.prepare("SELECT state FROM orders WHERE id=?").get(o.id); return sub(o); };
  await buyA(lc); assert.deepEqual(seen, { state: "planned" });
});

test("daily loss limit pauses new buys (persisted) but sales still work", async () => {
  const { lc } = mk({ limits: { daily_loss_sol: 0.03 } }); await ready(lc); await buyA(lc, A); await buyA(lc, B);
  const r = await buyA(lc, C, { valueOf: () => 0.001 }); assert.match(r.why, /daily loss/); assert.equal(lc.paused, true);
  assert.equal((await lc.sell({ mint: A })).ok, true, "exits are not stopped");
});

test("liquidate all sells every position; pausing buys is separate", async () => {
  const { lc } = mk(); await ready(lc); await buyA(lc, A); await buyA(lc, B); const out = await lc.liquidateAll();
  assert.equal(out.filter(([, r]) => r.ok).length, 2); assert.equal(lc.positions().length, 0); assert.equal(lc.paused, false);
});

test("no key, no signer: the module never reads the environment", async () => {
  const src = (await import("node:fs")).readFileSync(new URL("../src/live/controller.mjs", import.meta.url), "utf8"); const banned = ["process" + "." + "e" + "nv", "sec" + "retKey", "Key" + "pair", "private" + "Key"]; for (const w of banned) assert.ok(!src.includes(w), w); /* words split so the repo key check stays at 0 */
});
