import { test } from "node:test"; import assert from "node:assert/strict"; import { mkdtempSync } from "node:fs"; import { tmpdir } from "node:os";
import { LiveController, MockExecutor } from "../src/live/controller.mjs"; import { FlipLive } from "../src/flip/live.mjs";
const mk = async (path = ":memory:") => { let T = 1000; const ex = new MockExecutor({ tokPerSol: 1e12 /* raw units: 1e6 tokens per SOL at 6 decimals */ }); const lc = new LiveController({ path, executor: ex, limits: { stake_sol: 0.05, max_positions: 99, max_open_sol: 9, daily_loss_sol: null, books: ["*"], modes: ["sleep"], reserve_sol: 0 }, clock: () => T });
  await lc.reconcile(); const fl = new FlipLive({ lc, balNow: () => 1.2, clock: () => T }); return { lc, ex, fl, adv: (s) => { T += s; }, now: () => T }; };
const PX = 0.01 / 1e4; // SOL per token at the mock fill: 0.01 SOL → 1e4 tokens
test("OFF by default; armed for one buy: 0.01 SOL, counted before sending, one position at a time, no re-entry, throttle", async () => {
  const { lc, fl, adv } = await mk(); assert.equal((await fl.onSignal({ mint: "A", book: "EARLY-FLOW" })).why, "live off");
  fl.arm({ left: 2, book: "EARLY-FLOW" }); assert.equal((await fl.onSignal({ mint: "A", book: "DEV-ONLY" })).why, "not the live book");
  const r = await fl.onSignal({ mint: "A", book: "EARLY-FLOW" }); assert.ok(r.ok); assert.equal(lc.orders("A")[0].sol_in, 0.01); assert.equal(fl.armed().left, 1);
  assert.match((await fl.onSignal({ mint: "B", book: "EARLY-FLOW" })).why, /one position/);
  await lc.sell({ mint: "A", frac: 1, by: "t" }); assert.match((await fl.onSignal({ mint: "B", book: "EARLY-FLOW" })).why, /60 s/); adv(61);
  assert.match((await fl.onSignal({ mint: "A", book: "EARLY-FLOW" })).why, /re-entry/); assert.ok((await fl.onSignal({ mint: "B", book: "EARLY-FLOW" })).ok); assert.equal(fl.armed().left, 0);
  await lc.sell({ mint: "B", frac: 1, by: "t" }); adv(61); assert.equal((await fl.onSignal({ mint: "C", book: "EARLY-FLOW" })).why, "live off");
});
test("exits: half exactly once at 1.5×, then the 30% trail; floor sells all; 180 s rule", async () => {
  const { lc, fl, adv } = await mk(); fl.arm({ auto: true }); await fl.onSignal({ mint: "A", book: "EARLY-FLOW" }); const val = (px) => (tok) => tok * px;
  await fl.manage("A", val(PX), PX); assert.equal(lc.orders("A").length, 1, "flat: nothing");
  await fl.manage("A", val(PX * 1.6), PX * 1.6); await fl.manage("A", val(PX * 1.7), PX * 1.7); const sells = lc.orders("A").filter((o) => o.side === "sell"); assert.equal(sells.length, 1); assert.equal(sells[0].by, "flip-half"); assert.equal(lc.inventory("A").tok, 5e9);
  await fl.manage("A", val(PX * 1.3), PX * 1.3); assert.equal(lc.orders("A").filter((o) => o.side === "sell").length, 1, "above the trail");
  await fl.manage("A", val(PX * 1.15), PX * 1.15); assert.equal(lc.orders("A").at(-1).by, "flip-trail"); assert.equal(lc.inventory("A").tok, 0);
  adv(61); await fl.onSignal({ mint: "B", book: "EARLY-FLOW" }); await fl.manage("B", val(PX * 0.5), PX * 0.5); assert.equal(lc.orders("B").at(-1).by, "flip-floor");
  adv(61); await fl.onSignal({ mint: "C", book: "EARLY-FLOW" }); adv(100); await fl.manage("C", val(PX), PX); assert.equal(lc.orders("C").length, 1); adv(90); await fl.manage("C", val(PX), PX); assert.equal(lc.orders("C").at(-1).by, "flip-180s");
});
test("feed break while a buy is still pending: the emergency sell-all intent is kept and carried out once the buy resolves", async () => {
  const { lc, ex, fl } = await mk(); fl.arm({ auto: true }); ex.next("throw", { land: false }); const r = await fl.onSignal({ mint: "A", book: "EARLY-FLOW" }); assert.equal(r.state, "unknown");
  fl.emergency("A", "feed break"); await fl.tick(); assert.equal(lc.orders("A").length, 1, "buy unresolved: no sale yet");
  ex.settle(lc.orders("A")[0].id, "ok"); await lc.step(); assert.ok(lc.inventory("A").tok > 0); await fl.tick(); assert.equal(lc.orders("A").at(-1).by, "flip-emergency"); assert.equal(lc.inventory("A").tok, 0); await fl.tick();
  assert.equal(lc.db.prepare("SELECT emergency FROM flip_pos WHERE mint='A'").get().emergency, null);
});
test("restart while holding: limits and intents survive — the position is sold as an emergency, the armed count is not reset, a failed sale is retried", async () => {
  const dir = mkdtempSync(tmpdir() + "/fl-"); let T = 1000; const ex = new MockExecutor({ tokPerSol: 1e12 }); const L = { stake_sol: 0.05, max_positions: 99, max_open_sol: 9, daily_loss_sol: null, books: ["*"], modes: ["sleep"], reserve_sol: 0 };
  const lc1 = new LiveController({ path: dir + "/l.db", executor: ex, limits: L, clock: () => T }); await lc1.reconcile(); const f1 = new FlipLive({ lc: lc1, balNow: () => 1, clock: () => T }); f1.arm({ left: 1, book: "EARLY-FLOW" }); await f1.onSignal({ mint: "A", book: "EARLY-FLOW" }); lc1.close();
  const lc2 = new LiveController({ path: dir + "/l.db", executor: ex, limits: L, clock: () => T }); await lc2.reconcile(); const f2 = new FlipLive({ lc: lc2, balNow: () => 1, clock: () => T }); assert.equal(f2.armed().left, 0);
  ex.next("fail"); await f2.tick(); assert.equal(lc2.orders("A").at(-1).state, "failed"); await f2.tick(); assert.ok(lc2.inventory("A").tok > 0, "back-off: not hammered"); T += 10; await f2.tick(); assert.equal(lc2.inventory("A").tok, 0);
});
test("three failed orders in a row switch live off", async () => {
  const { lc, ex, fl, adv } = await mk(); fl.arm({ auto: true }); for (const m of ["A", "B", "C"]) { ex.next("fail"); await fl.onSignal({ mint: m, book: "EARLY-FLOW" }); adv(61); }
  assert.match((await fl.onSignal({ mint: "D", book: "EARLY-FLOW" })).why, /3 failed/); assert.equal(fl.armed().left, 0); assert.ok(!fl.armed().auto);
});

test("pilot lock at the controller: an old-path buy or add is refused; a supervised test's own time limit sells all", async () => {
  let T = 1000; const ex = new MockExecutor({ tokPerSol: 1e12 }); const lc = new LiveController({ executor: ex, limits: { flip_only: true, stake_sol: 0.01, max_positions: 1, max_open_sol: 0.011, daily_loss_sol: null, books: ["*"], modes: ["sleep"], reserve_sol: 0 }, clock: () => T }); await lc.reconcile();
  assert.match((await lc.buy({ mint: "X", book: "HIT50-NOW", mode: "sleep" })).why, /only the FLIP book/); const fl = new FlipLive({ lc, balNow: () => 1, clock: () => T }); fl.arm({ left: 1, book: "DEV-ONLY", max_hold_s: 15 });
  assert.ok((await fl.onSignal({ mint: "A", book: "DEV-ONLY", minTok: 1 })).ok); assert.match((await lc.buy({ mint: "A", book: "x", mode: "sleep", add: 0.2 })).why, /only the FLIP book/);
  await fl.manage("A", (t) => t * 1e-6, 1e-6); assert.equal(lc.orders("A").length, 1); T += 16; await fl.manage("A", (t) => t * 1e-6, 1e-6); assert.equal(lc.orders("A").at(-1).by, "flip-test-time"); assert.equal(lc.inventory("A").tok, 0);
});
