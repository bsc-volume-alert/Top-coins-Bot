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

test("sell everything sells every position and pauses buys; pausing alone sells nothing", async () => {
  const { lc } = mk(); await ready(lc); await buyA(lc, A); await buyA(lc, B); const out = await lc.liquidateAll();
  assert.equal(out.filter(([, r]) => r.ok).length, 2); assert.equal(lc.positions().length, 0); assert.equal(lc.paused, true, "sell everything also pauses new buys until he resumes them"); assert.equal(lc._meta("flat"), null, "flat: the instruction has cleared");
});

test("no key, no signer: the module never reads the environment", async () => {
  const src = (await import("node:fs")).readFileSync(new URL("../src/live/controller.mjs", import.meta.url), "utf8"); const banned = ["process" + "." + "e" + "nv", "sec" + "retKey", "Key" + "pair", "private" + "Key"]; for (const w of banned) assert.ok(!src.includes(w), w); /* words split so the repo key check stays at 0 */
});

// ChatGPT's review (30 Nov 2026, of 407f08b): each reproduced defect, now a test
test("a confirmation is applied once, even when two resolve() calls race", async () => {
  const { lc, ex } = mk(); await ready(lc); ex.next("unknown"); const r = await buyA(lc); ex.settle(r.id, "ok");
  await Promise.all([lc.resolve(r.id), lc.resolve(r.id), lc.resolve(r.id)]); const inv = lc.inventory(A);
  assert.equal(inv.tok, 20000); assert.ok(Math.abs(inv.prin - 0.02) < 1e-12, "principal counted once");
});
test("fees of failed transactions count in the day's loss", async () => {
  const { lc, ex } = mk({ limits: { daily_loss_sol: 0.00002 } }); await ready(lc);
  for (const m of [A, B, C]) { ex.next("fail"); await buyA(lc, m); } assert.ok(lc.dayLoss() >= 0.00002 - 1e-12, "two failed fees counted"); assert.match((await buyA(lc, D)).why, /daily loss|paused/, "the limit is reached by fees alone"); assert.equal(lc._meta("paused").why, "daily loss limit");
});
test("a buy from yesterday sold today counts its cost, not its proceeds, as today's result", async () => {
  const { lc, at } = mk(); await ready(lc); await buyA(lc); at(T + 86400); lc.ex.next("ok", { px: 0.05 }); await lc.sell({ mint: A });
  assert.ok(lc.dayLoss() > 0.018, "about 0.019 SOL lost today, not a profit");
});
test("sell everything finishes: a pending part-sale, then the rest, then a late buy — until flat", async () => {
  const { lc, ex } = mk(); await ready(lc); await buyA(lc, A); ex.next("unknown"); const half = await lc.sell({ mint: A, frac: 0.5 }); ex.next("unknown"); const late = await buyA(lc, B);
  await lc.liquidateAll(); assert.ok(lc._meta("flat")); ex.settle(half.id, "ok"); ex.settle(late.id, "ok");
  await lc.step(); await lc.step(); assert.equal(lc.positions().length, 0, "nothing left"); assert.equal(lc._meta("flat"), null);
});
test("one real buy per signal: replaying an old paper signal buys nothing", async () => {
  const { lc } = mk(); await ready(lc); assert.equal((await buyA(lc, A, { signal: "paper 7" })).ok, true); await lc.sell({ mint: A });
  assert.match((await buyA(lc, A, { signal: "paper 7" })).why, /already used/);
});
test("the wallet reserve: no buy that would leave less than 0.03 SOL; no buy before the balance is read", async () => {
  const { lc } = mk(); await ready(lc); assert.match((await buyA(lc, A, { walletSol: 0.045 })).why, /reserve/); assert.match((await buyA(lc, A, { walletSol: null })).why, /not read yet/);
  assert.equal((await buyA(lc, A, { walletSol: 0.3 })).ok, true);
});
test("token amounts are whole raw units: a 25% sale of an odd quantity sells a whole number", async () => {
  const { lc, ex } = mk(); ex.tokPerSol = 1e6 + 1.5; await ready(lc); await buyA(lc); const tok = lc.inventory(A).tok; assert.ok(Number.isInteger(tok));
  await lc.sell({ mint: A, frac: 0.25 }); assert.ok(Number.isInteger(lc.inventory(A).tok)); assert.equal(ex.sent.at(-1).tok_in, Math.floor(tok * 0.25));
});
test("owner 1 Dec 17:05: daily_loss_sol null = no daily limit, and an old daily-loss pause lifts itself", async () => {
  const { lc } = mk({ limits: { daily_loss_sol: 0.03 } }); await ready(lc); await buyA(lc, A); await buyA(lc, B);
  assert.match((await buyA(lc, C, { valueOf: () => 0.001 })).why, /daily loss/); assert.equal(lc.paused, true);
  lc.L.daily_loss_sol = null; const r = await buyA(lc, C, { valueOf: () => 0.001 }); assert.ok(!/daily loss|paused/.test(r.why || ""), r.why); assert.equal(lc.paused, false);
  lc.pauseBuys(true, "page"); assert.match((await buyA(lc, D, { valueOf: () => 0.001 })).why, /paused/, "a pause from the page is never lifted");
});

test("ADD TO A HELD COIN (owner 5 Dec 18:49 UK): only a held coin, only 0.1 / 0.2, one at a time — 30 s after the ask and 10 s after it lands; the stop record is blended", async () => {
  const { lc, at } = mk({ limits: { max_open_sol: 10, max_positions: 100, daily_loss_sol: null } }); await ready(lc);
  assert.match((await buyA(lc, A, { add: 0.1 })).why, /not held/);
  assert.equal((await buyA(lc, A)).ok, true); const tok0 = lc.inventory(A).tok;
  lc.db.exec("CREATE TABLE IF NOT EXISTS cstop (mint TEXT PRIMARY KEY, card INTEGER, trail REAL, half INTEGER, p_buy REAL, peak REAL, t REAL, sol0 REAL, tok0 REAL, kind TEXT)");
  lc.db.prepare("INSERT INTO cstop (mint, trail, half, p_buy, peak, t, sol0, tok0) VALUES (?,?,?,?,?,?,?,?)").run(A, 0.7, 0, 1, 1.5, T, 0.02, tok0);
  assert.match((await buyA(lc, A, { add: 0.3 })).why, /0.1 or 0.2/);
  const a = await buyA(lc, A, { add: 0.1 }); assert.equal(a.ok, true, a.why); assert.ok(lc.inventory(A).tok > tok0 * 5, "tokens added");
  const c = lc.db.prepare("SELECT * FROM cstop WHERE mint=?").get(A); assert.ok(Math.abs(c.sol0 - 0.12) < 0.001, String(c.sol0)); assert.equal(c.tok0, lc.inventory(A).tok); assert.ok(Math.abs(c.p_buy - 1) < 0.01, "same price paid → same average"); assert.ok(Math.abs(c.peak - 1) < 0.01, "peak restarts at the add");
  at(T + 20); assert.match((await buyA(lc, A, { add: 0.2 })).why, /wait \d+ s/);
  at(T + 31); assert.equal((await buyA(lc, A, { add: 0.2 })).ok, true);
  assert.match((await buyA(lc, A)).why, /already held/, "an ordinary buy of a held coin is still refused");
});

test("SPEND TO THE END (owner 6 Dec 03:05 UK): with too little for a full stake, the last buy uses what is left after its fee allowance (≥ 0.01 SOL)", async () => {
  const { lc } = mk({ limits: { stake_sol: 0.05, reserve_sol: 0, spend_to_end: true, min_last_sol: 0.01, max_open_sol: 10, daily_loss_sol: null } }); await ready(lc);
  const r = await buyA(lc, A, { walletSol: 0.0572 }); assert.equal(r.ok, true, r.why); assert.equal(lc.db.prepare("SELECT sol_in FROM orders").get().sol_in, 0.0497);
  assert.match((await buyA(lc, "MintBBBpump", { walletSol: 0.015 })).why, /reserve/, "under 0.01 left after fees: no buy");
});
