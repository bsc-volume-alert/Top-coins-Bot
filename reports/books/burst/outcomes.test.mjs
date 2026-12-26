import assert from "node:assert/strict";
import { appendFileSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { Outcomes } from "./outcomes.mjs";

const fillT = 1_800_000_000_000;
const fill = { id: "buy", mint: "coin", entry: 100, fillT, buySlot: 100, entryFromPrint: true };
const end = fillT + 302_000;
const rule = "v1";
function closed(buySig = fill.id, matches = ["momentum"], extra = {}) {
  return { buySig, mint: fill.mint, exitT: fillT + 1000, pnl: 0.1, signal: { ruleId: rule, matches }, ...extra };
}

function setup(t) {
  const dir = mkdtempSync(join(tmpdir(), "burst-outcomes-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, "collapses.jsonl");
  const tracker = new Outcomes({ dir });
  let count = 0;
  const trade = (ms, price = 100, extra = {}) => {
    count++;
    tracker.trade({ mint: fill.mint, slot: 100 + count, index: count, sig: "s" + count,
      idx: 0, sol: 0.05, price, t: fillT + ms, recv: fillT + ms, ...extra });
  };
  const status = (id = fill.id, source = tracker) => source.report([closed(id)], rule).outcomes[id];
  const cover = (omit = -1) => {
    for (let m = 0; m < 5; m++) for (let n = 0; n < (m === omit ? 2 : 3); n++) trade(m * 60_000 + 100 + n);
  };
  return { dir, file, tracker, trade, status, cover };
}

test("a purchase closed after one second still records a confirmed 80% drop later", t => {
  const { tracker, trade, status, file, dir } = setup(t);
  tracker.start(fill);
  tracker.start({ ...fill, entry: 200 });
  trade(2000, 20);
  trade(3000, 20);
  assert.equal(status(), "pending");
  trade(4000, 150);
  assert.equal(status(), "crash");
  tracker.gap(fillT + 5000);
  tracker.tick(end);
  const restart = new Outcomes({ dir });
  restart.start(fill);
  assert.equal(status(fill.id, restart), "crash");
  const journal = readFileSync(file, "utf8").trim().split("\n").map(JSON.parse);
  assert.deepEqual(journal.map(x => x.outcome), ["pending", "crash"]);
  assert.equal(journal[1].median, 20);
  assert.equal(journal[1].t, fillT + 4000);
});

test("five rolling prices reject a single low print and need a majority at the boundary", t => {
  const { tracker, trade, status } = setup(t);
  tracker.start(fill);
  for (const price of [100, 20, 100, 20, 100, 101, 102, 20, 20]) trade(1000, price);
  assert.equal(status(), "pending");
  trade(2000, 20);
  assert.equal(status(), "crash");
});

test("dust, replay, regressed, pre-fill, same-slot, late and unrelated prints cannot create a crash", t => {
  const { tracker, trade, status } = setup(t);
  tracker.start(fill);
  trade(-1, 10);
  trade(0, 10, { slot: fill.buySlot });
  for (const extra of [{ sol: 0.0499 }, { mint: "other" }, { sig: fill.id }, { late: true },
    { recv: fillT + 3000 }, { slot: 0 }, { index: -1 }, { sig: "" }]) trade(1000, 10, extra);
  trade(1000, 10, { sig: "first", slot: 150, index: 2 });
  trade(1000, 10, { slot: 150, index: 1 });
  trade(1001, 10, { slot: 149 });
  trade(1002, 10, { sig: "first", slot: 151 });
  trade(1002, 10, { slot: 152 });
  assert.equal(status(), "pending");
  trade(1003, 10, { slot: 153 });
  assert.equal(status(), "crash");
});

test("five sufficiently sampled minutes can clear once the last valid prints have arrived", t => {
  const { tracker, trade, cover, status, dir } = setup(t);
  tracker.start(fill);
  cover();
  tracker.tick(fillT + 300_000);
  assert.equal(status(), "pending");
  for (let i = 1; i <= 3; i++) trade(300_000 + i, 1);
  tracker.tick(end);
  assert.equal(status(), "clear");
  assert.equal(status(fill.id, new Outcomes({ dir })), "clear");
});

test("a print executed at five minutes counts even if received during the freshness allowance", t => {
  const { tracker, trade, cover, status } = setup(t);
  tracker.start(fill);
  cover();
  trade(299_998, 1);
  trade(299_999, 2);
  tracker.tick(fillT + 300_000);
  trade(300_000, 3, { recv: end - 1 });
  tracker.tick(end);
  assert.equal(status(), "crash");
});

test("low activity in any one minute cannot be offset by many trades later", t => {
  const { tracker, trade, cover, status } = setup(t);
  tracker.start(fill);
  cover(1);
  for (let i = 0; i < 50; i++) trade(270_000);
  tracker.tick(end);
  assert.equal(status(), "unknown");
});

test("gaps, uncertain fills and recovered positions cannot clear", t => {
  const { tracker, cover, status } = setup(t);
  tracker.start(fill);
  tracker.gap(fillT + 1);
  tracker.start(fill);
  tracker.start({ ...fill, id: "missed" });
  const cases = [{ entryFromPrint: false }, { entryFromPrint: undefined }, { entry: 0 },
    { entry: NaN }, { buySlot: null }, { restored: true }, { fillSeenLate: true }];
  cases.forEach((x, i) => tracker.start({ ...fill, fillT: fillT + 2, id: "b" + i, ...x }));
  tracker.start({ ...fill, id: "after", fillT: fillT + 2 });
  cover();
  tracker.tick(end + 2);
  assert.equal(status(), "unknown");
  assert.equal(status("missed"), "unknown");
  assert.equal(status("after"), "clear");
  cases.forEach((x, i) => assert.equal(status("b" + i), "unknown"));
});

test("a restart with partial history cannot manufacture clear coverage or duplicate a result", t => {
  const { tracker, cover, status, file, dir } = setup(t);
  tracker.start(fill);
  cover();
  appendFileSync(file, '{"id":"buy","outcome":"cle');
  const restart = new Outcomes({ dir });
  restart.start(fill);
  restart.tick(end);
  assert.equal(status(fill.id, restart), "unknown");
  const size = readFileSync(file, "utf8").length;
  const again = new Outcomes({ dir });
  assert.equal(status(fill.id, again), "unknown");
  assert.equal(readFileSync(file, "utf8").length, size);
});

test("current rule only, overlapping matches, deduplication, distinct coins and realized P&L", t => {
  const { tracker, trade, cover } = setup(t);
  tracker.start(fill);
  cover();
  tracker.tick(end);
  tracker.start({ ...fill, id: "b" });
  for (let i = 1; i <= 3; i++) trade(i, 10);
  tracker.start({ ...fill, id: "c" });
  const both = closed("buy", ["momentum", "independent", "classic"]);
  const rows = [both, { ...both }, closed("b", ["classic"], { pnl: -0.2 }),
    closed("c", ["independent"], { pnl: 0 }), closed("d", ["momentum"], { mint: "other", pnl: 0.2 }),
    closed("no receipt", ["classic"], { pnl: null }), closed("paper", ["classic"], { paper: true }),
    closed("old", [], { signal: { ruleId: "old", matches: ["momentum"] } }),
    closed("unversioned", [], { signal: { matches: ["classic"] } }), closed("no match", []),
    closed("open", ["classic"], { exitT: null })];
  const { outcomes, comparison } = tracker.report(rows, rule);
  assert.deepEqual(outcomes, { buy: "clear", b: "crash", c: "pending", d: "unknown" });
  assert.deepEqual(comparison, [
    { key: "new", n: 3, coins: 2, wins: 2, pnl: 0.3, crashes: 0, clear: 1, pending: 1, unknown: 1 },
    { key: "classic", n: 2, coins: 1, wins: 1, pnl: -0.1, crashes: 1, clear: 1, pending: 0, unknown: 0 },
    { key: "shared", n: 1, coins: 1, wins: 1, pnl: 0.1, crashes: 0, clear: 1, pending: 0, unknown: 0 },
    { key: "newOnly", n: 2, coins: 2, wins: 1, pnl: 0.2, crashes: 0, clear: 0, pending: 1, unknown: 1 },
    { key: "classicOnly", n: 1, coins: 1, wins: 0, pnl: -0.2, crashes: 1, clear: 0, pending: 0, unknown: 0 }
  ]);
  assert.ok(tracker.report(rows, null).comparison.every(g => g.n === 0));
});
