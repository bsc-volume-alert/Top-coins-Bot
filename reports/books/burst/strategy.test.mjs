import test from "node:test";
import assert from "node:assert/strict";
import { LiveBooks, levelCounts } from "./strategy.mjs";
import { Pool } from "./pool.mjs";

const NOW = 1_800_000_000_000;
function setup(mode = "both", capacity = 3) {
  const strategy = new LiveBooks({ mode }), logs = [], buys = [], sells = [];
  const pool = new Pool({ strategy, n: 3, capacity, onLog: l => logs.push(l),
    engineOpts: { now: () => NOW - 400_000, onBuy: p => buys.push(p.sig), onSell: (p, why) => sells.push(why) } });
  pool.ageOf = () => NOW - 3_600_000;
  pool.heartbeat(NOW - 301_000);
  for (let t = NOW - 300_500; t <= NOW; t += 500) pool.heartbeat(t);
  let i = 0;
  const trade = (overrides = {}, cb) => {
    i++;
    const { t = NOW, recv = t } = overrides;
    return pool.swap({ sig: "s" + i, idx: 0, slot: 1000 + i, index: 1, t, mint: "coin", owner: "w" + i,
      price: 100 + 2 * i, buy: true, sol: 2, change: 1, ...overrides }, recv, cb);
  };
  const establish = (count = 3) => {
    for (let i = 1; i <= count; i++) {
      for (const [mint, t] of [["A", NOW - 2000_000], ["B", NOW - 500_000]])
        strategy.wallets.observe({ owner: "w" + i, mint, t, slot: i, buy: true, sol: 1 });
    }
  };
  const burst = (n = 10, extra = {}) => { for (let j = 0; j < n; j++) trade(extra); };
  return { strategy, logs, buys, sells, pool, trade, burst, establish };
}

for (const [seconds, oldest] of [[3, 3000], [10, 3001], [30, 10001], [60, 30001]]) { /* 14 Dec: Momentum windows end at 1 minute */
  test("earliest complete rolling window " + seconds + "s, one order per mint across all slots", () => {
    const w = setup();
    w.trade({ t: NOW - oldest });
    w.burst(12);
    assert.equal(w.buys.length, 1);
    const [signal] = w.buys;
    assert.equal(signal.windowS, seconds);
    assert.equal(signal.book, "momentum");
    assert.equal(signal.net, 20);
    assert.equal(signal.buyers, 10);
    assert.equal(signal.slot, 1010);
    assert.equal(w.logs.at(-1).slot, 1010);
    assert.equal(w.logs.at(-1).engineSlot, 1);
    assert.equal(w.pool.positions().length, 1);
  });
}

test("14 Dec: Momentum no longer uses the 5-minute window — it waits for 10 buyers inside 3 s", () => {
  const w = setup();
  w.trade({ t: NOW - 300000 });
  w.burst(12);
  assert.equal(w.buys.length, 1);
  assert.equal(w.buys[0].book, "momentum");
  assert.equal(w.buys[0].windowS, 3);
  assert.equal(w.buys[0].slot, 1011);
});

test("no five-minute overflow, late or isolated prints reviving an old burst", () => {
  const w = setup();
  w.trade({ t: NOW - 300001 });
  w.burst(9);
  w.trade({ t: NOW - 2000, recv: NOW });
  w.trade({ t: NOW - 10, recv: NOW });
  w.trade({ late: true });
  assert.equal(w.buys.length, 0);
  const u = setup();
  u.burst(9, { t: NOW - 20_000 });
  u.trade();
  assert.equal(u.buys.length, 0);
});

test("same evidence qualifies both books, one Independent Growth entry, excludes future data", () => {
  const w = setup();
  w.establish();
  w.burst();
  const [sig] = w.buys;
  assert.equal(sig.book, "independent");
  assert.deepEqual(sig.matches, ["classic", "momentum", "slow", "momentum5", "independent"]);
  assert.equal(sig.evidence.establishedRetainedGroups, 3);
  assert.equal(sig.evidence.newlySeen, 7);
  assert.equal(sig.evidence.holderNet, 10);
  w.trade({ owner: "w1", buy: false, change: -1 });
  assert.equal(sig.evidence.retained, 10);
  assert.equal(w.buys.length, 1);
});

test("actual links and a dominant wallet are allowed in Momentum only", () => {
  for (const mode of ["both", "momentum", "independent"]) {
    const w = setup(mode);
    w.establish(6);
    for (let j = 1; j <= 5; j++) w.strategy.wallets.funding("source", "w" + j, NOW - 10, 1e9);
    w.burst();
    const sig = w.logs.at(-1);
    assert.equal(sig.evidence.groups, 6);
    assert.equal(sig.evidence.largestShare, 0.5);
    if (mode === "independent") {
      assert.equal(w.buys.length, 0);
      assert.equal(sig.why, "independence checks failed");
    } else assert.equal(w.buys[0].book, "momentum");
  }
});

test("unknown accounts, early exits and concentration each independently fail the stricter book", () => {
  for (const cause of ["unknown", "exit", "concentrated", "existing"]) {
    const w = setup("independent");
    w.establish();
    w.trade({ change: cause === "unknown" ? null : cause === "existing" ? 0 : 1, sol: cause === "concentrated" ? 50 : 2 });
    if (cause === "exit") w.trade({ owner: "w1", buy: false, change: -1, sol: 0.01 });
    w.burst(9);
    assert.equal(w.buys.length, 0);
    assert.equal(w.logs.at(-1).why, "independence checks failed");
  }
});

test("duplicate replay, own orders and dust never create a qualifying tenth buyer", () => {
  const w = setup();
  w.pool.traders = [{ address: "SELF" }];
  let observed = 0;
  const cb = () => observed++;
  w.burst(8);
  w.trade({ sig: "dup" }, cb);
  w.trade({ sig: "dup" }, cb);
  w.trade({ owner: "SELF" }, cb);
  w.trade({ sol: 0.049 }, cb);
  assert.equal(w.buys.length, 0);
  assert.equal(w.pool.st.dup, 1);
  assert.equal(observed, 2);
  w.trade();
  assert.equal(w.buys[0].buyers, 10);
});

test("unknown and young coins, a capped feed and invalid modes never dispatch", () => {
  for (const cr of [undefined, null, 0, NaN, NOW - 299999]) { /* owner 20 Dec: minimum age 5 minutes */
    const w = setup();
    w.pool.ageOf = () => cr;
    w.burst();
    assert.equal(w.buys.length, 0);
  }
  const bad = setup("unrecognised");
  bad.burst();
  assert.equal(bad.buys.length, 0);
  const w = setup();
  w.pool.gate = "daily data cap";
  w.burst();
  assert.equal(w.buys.length, 0);
  assert.equal(w.logs.at(-1).why, "daily data cap");
});

test("lost independent clock, transaction silence and reconnect invalidate all prior windows", () => {
  for (const action of ["clock", "gap", "reconnect"]) {
    const w = setup();
    w.burst(9);
    if (action === "clock") w.pool.heartbeat(NOW + 1, false);
    if (action === "reconnect") w.pool.recover(NOW + 1);
    if (action === "gap") w.pool.heartbeat(NOW + 1000);
    w.trade({ t: NOW + 1001 });
    for (let at = NOW + 1500; at <= NOW + 12_000; at += 500) w.pool.heartbeat(at);
    w.burst(3, { t: NOW + 12000 });
    assert.equal(w.buys.length, 0);
    w.burst(7, { t: NOW + 12000 });
    assert.equal(w.buys.length, 1);
    assert.deepEqual(w.buys[0].qualifyingWindows, [3, 10]);
  }
});

test("reduced slot count reserves extra slots for recovery, no new entries there", () => {
  const w = setup("both", 1);
  w.burst();
  w.burst(10, { mint: "second" });
  assert.equal(w.buys.length, 1);
});

test("35% trail runs through every profit milestone, ignores same-slot prints and handles a drawdown once", () => {
  const w = setup();
  w.burst();
  w.pool.engines[0].filled(100, NOW, { buySlot: 1100 });
  for (let j = 0; j < 3; j++) w.trade({ price: 1, slot: 1100 });
  assert.equal(w.pool.pos.sinceFill, 0);
  w.pool.gate = "no more entries";
  for (const price of [150, 200, 300, 400]) {
    for (let j = 0; j < 5; j++) w.trade({ price, slot: 1100 + price });
    assert.equal(w.sells.length, 0);
    assert.equal(w.pool.pos.high, price);
  }
  const counts = levelCounts([{ signal: w.buys[0], entry: 100, high: w.pool.pos.high }]);
  assert.deepEqual(counts.map(x => x.reached), [1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  for (let j = 0; j < 6; j++) w.trade({ price: 260, slot: 1600 });
  assert.deepEqual(w.sells, ["fell 35% from its high"]);
});

test("a dead feed cannot fake a quiet coin. A full quiet minute still exits", () => {
  const w = setup();
  w.burst();
  w.pool.engines[0].filled(100, NOW);
  w.pool.tick(NOW + 61_000);
  assert.equal(w.sells.length, 0);
  for (let i = 0; i <= 120; i++) w.pool.heartbeat(NOW + 61_000 + i * 500);
  w.pool.tick(NOW + 121_000);
  assert.equal(w.sells.length, 1);
});

test("recovered higher slot consumes the only remaining seat", () => {
  const w = setup("both", 1);
  w.pool.engines[1].restore({ mint: "previous", entry: 10, fillT: NOW, sig: { book: "independent" } });
  w.burst();
  assert.equal(w.buys.length, 0);
});

test("an old slot with a newer receipt time cannot trigger a false sale", () => {
  const w = setup();
  w.burst();
  w.pool.engines[0].filled(100, NOW, { buySlot: 1010 });
  w.burst(5, { slot: 1020, price: 100 });
  w.burst(3, { slot: 1019, price: 40, t: NOW + 1 });
  assert.equal(w.pool.pos.sinceFill, 5);
  assert.deepEqual(w.sells, []);
});

test("conflicting zero balance transitions cannot demonstrate holder growth", () => {
  const w = setup("independent");
  w.establish();
  w.trade();
  w.trade({ owner: "w1", sol: 0.001 });
  w.trade({ owner: "w1", sol: 0.001, change: -1, buy: false });
  w.burst(9);
  assert.equal(w.buys.length, 0);
  assert.equal(w.logs.at(-1).evidence.holderUnknown, 1);
});

test("a responding RPC frozen on one slot cannot validate feed health", async () => {
  const { Fresh } = await import("./fresh.mjs");
  const f = new Fresh();
  f.rpcHead(5, NOW);
  f.rpcHead(5, NOW + 4999);
  f.rpcHead(4, NOW + 5000);
  assert.equal(f.head(NOW + 5001), null);
});

test("UTC day rolls once across all slots and keeps fees recognized just after midnight", () => {
  const w = setup();
  const midnight = (Math.floor(NOW / 86400e3) + 1) * 86400e3;
  w.pool.engines[0].bought("X", midnight - 10);
  w.pool.dayPnl = -0.07;
  w.pool.engines[1].cost(0.0004, "receipt", midnight + 1);
  w.pool.tick(midnight + 59000);
  assert.equal(w.pool.dayPnl, -0.0004);
  assert.equal(w.pool.engines[0].perDay.size, 0);
  assert.equal(w.pool.engines[0].buys.length, 1);
});

test("Classic can buy on its own when a ten-second signal has only one recent buyer", () => {
  const w = setup("all");
  w.burst(9, { t: NOW - 6000 });
  w.trade();
  assert.equal(w.buys.length, 1);
  assert.equal(w.buys[0].book, "classic");
  assert.deepEqual(w.buys[0].matches, ["classic"]);
  assert.equal(w.buys[0].windowS, 10);
});

test("new rules take priority, keep the Classic tick, and share one holding", () => {
  for (const strict of [true, false]) {
    const w = setup("all");
    if (strict) w.establish();
    w.strategy.release = { ruleId: "rule", id: "release" };
    w.burst(12);
    assert.equal(w.buys.length, 1);
    const [sig] = w.buys;
    assert.equal(sig.book, strict ? "independent" : "momentum");
    assert.equal(sig.classicStats.buyers, 10);
    assert.ok(sig.matches.includes("classic"));
    assert.equal(sig.ruleId, "rule");
    assert.equal(sig.releaseId, "release");
  }
});

test("a longer new-only window never gets a Classic check mark (14 Dec: only 4 buyers in 3 s → not Momentum; slow climb takes it on a young coin)", () => {
  const w = setup("all");
  w.burst(6, { t: NOW - 20000 });
  w.burst(4);
  assert.equal(w.buys.length, 1);
  assert.equal(w.buys[0].book, "slow");
  assert.equal(w.buys[0].exit.stop, 0.35);
  assert.equal(w.buys[0].classicStats, null);
  assert.deepEqual(w.buys[0].matches, ["slow", "momentum5"]);
});

test("14 Dec: slow climb is for coins under 24 h — an older coin falls back to Momentum 5", () => {
  const w = setup("all");
  w.pool.ageOf = () => NOW - 30 * 3600e3;
  w.burst(6, { t: NOW - 20000 });
  w.burst(4);
  assert.equal(w.buys.length, 1);
  assert.equal(w.buys[0].book, "momentum5");
  assert.equal(w.buys[0].exit.stop, 0.35);
});
