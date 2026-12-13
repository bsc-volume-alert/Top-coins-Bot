import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { analyze } from "./burst_levels.mjs";

const T = Date.parse("2026-12-13T10:00:00Z");
const trade = (id, extra = {}) => ({
  id, buySig: id, mint: "mint1", signal: { book: "momentum", matches: ["momentum", "independent"] },
  fillT: T, entry: 100, buySlot: 10, exitDecidedMs: 1000, exitT: T + 1500, sellPrice: 80, pnl: -0.01, ...extra
});
const print = (id, dt, price, extra = {}) => ({
  id, mint: "mint1", t: T + dt, ev: T + dt, slot: 11 + Math.floor(dt / 100),
  sig: "tx" + id + dt, idx: 0, buy: true, sol: 0.05, price, ...extra
});
const sequence = (id, prices) => prices.map((p, i) => print(id, 100 * (i + 1), p));
const sell = (id, dt, price, extra) => print(id, dt, price, { buy: false, ...extra });

function fixture(t, trades, paths, orders, releases) {
  const dir = mkdtempSync(join(tmpdir(), "burst-levels-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  for (const [file, rows] of [["trades", trades], ["path", paths], ["orders", orders], ["releases", releases]]) {
    if (rows) writeFileSync(join(dir, file + ".jsonl"), rows.map(r =>
      typeof r === "string" ? r : JSON.stringify(r)).join("\n"));
  }
  return dir;
}

test("book totals include losses, retain non-hits and never backfill a hypothetical target price", async t => {
  const dir = fixture(t, [
    trade("a", { high: 200, sellPrice: 120, pnl: 0.005 }), trade("b", { high: 100 }),
    trade("c", { signal: { book: "independent" }, pnl: 0 }), trade("legacy", { signal: {} }),
    trade("old", { signal: { book: "baseline" } }), trade("paper", { paper: true, pnl: 100 })
  ], [
    ...sequence("a", [200, 10, 200]), ...sequence("b", [100, 100, 500]),
    sell("a", 599, 190), print("a", 600, 200), sell("a", 610, 160), sell("a", 700, 60)
  ]);
  const r = await analyze({ dir });
  assert.equal(r.input.trades.paper, 1);
  assert.deepEqual(r.books.map(b => [b.book, b.actual.closed]), [
    ["momentum", 2], ["independent", 1], ["baseline", 1], ["unlabelled", 1]
  ]);
  const [m, i] = r.books;
  assert.equal(i.actual.flat, 1);
  assert.equal(m.actual.pnlSol, -0.005);
  assert.equal(m.actual.losses, 1);
  assert.deepEqual(m.levels.map(l => l.x), [1.5, 2, 3, 4]);
  assert.deepEqual(m.levels.map(l => l.changed), [1, 1, 0, 0]);
  assert.deepEqual(m.levels.map(l => Math.round(l.deltaPp)), [20, 20, 0, 0]);
  assert.equal(m.levels[1].paired, 2);
  assert.equal(m.levels[1].actualGrossPct, 0);
  assert.equal(m.levels[1].recordedHits, 1);
});

test("upper median for four and strict post-fill filters", async t => {
  const dir = fixture(t, [trade("a", { high: 400, exitDecidedMs: 600 })], [
    print("a", 2, 999, { ev: T - 1 }), print("a", 3, 999, { slot: 10 }),
    print("a", 4, 999, { sol: 0.049 }), print("a", 5, 999, { late: true }),
    print("a", 6, 999, { sig: "a" }),
    ...sequence("a", [90, 100, 400, 400, 80, 400]),
    sell("a", 710, 130), sell("a", 900, 80), sell("a", 1501, 1)
  ]);
  const r = await analyze({ dir });
  const m = r.books[0];
  assert.equal(r.input.paths.filtered, 5);
  assert.equal(r.input.paths.afterExit, 1);
  assert.equal(m.paths.replayed, 1);
  assert.equal(m.levels[3].replayHits, 1);
  assert.equal(Math.round(m.levels[3].proxyGrossPct), 30);
});

test("a rolling five includes the decision print and drops older prices", async t => {
  const dir = fixture(t, [trade("a", { high: 200, exitDecidedMs: 700 })], [
    ...sequence("a", [100, 100, 100, 100, 200, 200, 200]), sell("a", 1000, 175)
  ]);
  const m = (await analyze({ dir })).books[0];
  assert.equal(m.levels[1].changed, 1);
  assert.equal(m.levels[1].proxyGrossPct, 75);
});

test("a recorded high just below a rounded threshold prevents a false paired exit", async t => {
  const dir = fixture(t, [trade("a", { high: 149.9998 })], [
    ...sequence("a", [150, 150, 150]), sell("a", 600, 160)
  ]);
  const l = (await analyze({ dir })).books[0].levels[0];
  assert.equal(l.recordedHits, 0);
  assert.equal(l.replayHits, 1);
  assert.equal(l.crossingMismatch, 1);
  assert.equal(l.paired, 0);
});

test("prints after decision cannot trigger, including late arrivals with earlier event times", async t => {
  const dir = fixture(t, [trade("a", { exitDecidedMs: 300, high: 100 })], [
    ...sequence("a", [100, 90, 500]), print("a", 400, 500, { ev: T + 250 }),
    print("a", 500, 500), sell("a", 900, 400)
  ]);
  const m = (await analyze({ dir })).books[0];
  assert.equal(m.paths.replayed, 1);
  assert.equal(m.levels[0].replayHits, 0);
  assert.equal(m.levels[0].deltaPp, 0);
});

test("only subsequent sell observations in range qualify as a proxy", async t => {
  const dir = fixture(t, [trade("a", { high: 300, exitDecidedMs: 300, exitT: T + 5000 })], [
    ...sequence("a", [300, 300, 300]), sell("a", 599, 299), print("a", 600, 290),
    sell("a", 601, 280, { ev: T + 599 }), sell("a", 650, 270, { slot: 14 }),
    sell("a", 2601, 100), sell("a", 5001, 400)
  ]);
  const l = (await analyze({ dir })).books[0].levels[2];
  assert.equal(l.replayHits, 1);
  assert.equal(l.missingProxy, 1);
  assert.equal(l.paired, 0);
  assert.equal(l.proxyGrossPct, null);
  assert.equal(l.deltaPp, null);
  const delayed = (await analyze({ dir, lagMs: 400 })).books[0].levels[2];
  assert.equal(delayed.changed, 1);
  assert.equal(delayed.proxyGrossPct, 0);
});

test("missing path file, missing sale timing, synthetic entry, missing P&L and wrong high remain explicit", async t => {
  const trades = [
    trade("a", { high: 150 }), trade("b", { exitDecidedMs: null, pnl: null }),
    trade("c", { entryFromPrint: false, pnlFrom: "wallet" }), trade("d", { high: 210, sellPrice: null })
  ];
  const missing = await analyze({ dir: fixture(t, trades) });
  assert.equal(missing.input.paths.missingFile, true);
  assert.equal(missing.input.orders.missingFile, true);
  assert.equal(missing.books[0].adjusted, null);
  assert.equal(missing.unattributed, null);
  const m = missing.books[0];
  assert.equal(m.withHigh, 2);
  assert.equal(m.levels[0].recordedHits, 2);
  assert.equal(m.levels[0].unmatched, 4);
  assert.equal(m.paths.missingEntryOrTiming, 2);
  assert.equal(m.actual.pnlSol, -0.03);
  assert.equal(m.actual.walletBased, 1);
  assert.equal(m.actual.missingPnl, 1);
  const dir = fixture(t, trades, [...sequence("a", [300, 300, 300]), ...sequence("d", [210, 210, 210])]);
  const replay = (await analyze({ dir })).books[0];
  assert.equal(replay.paths.highMismatch, 1);
  assert.equal(replay.levels[3].paired, 0);
});

test("a truncated line, duplicate signatures, bad joins and out-of-order paths cannot manufacture hits", async t => {
  const a = trade("a"), duplicate = print("a", 100, 500);
  const dir = fixture(t, [a, a, trade("b"), trade("b", { pnl: 1 }), trade("c"), trade("d"), "null", "{"], [
    duplicate, duplicate, print("a", 200, 500), print("a", 300, 500, { mint: "mint2" }),
    print("unknown", 500, 200), ...sequence("c", [200, 200, 200]), print("c", 150, 100),
    ...sequence("d", [200, 200, 200]), print("d", 200, 700), "{"
  ]);
  const r = await analyze({ dir });
  assert.equal(r.input.trades.invalid, 2);
  assert.equal(r.input.trades.duplicates, 1);
  assert.equal(r.input.trades.conflictingIds, 1);
  assert.equal(r.input.paths.conflicts, 1);
  assert.equal(r.input.paths.unmatched, 1);
  assert.equal(r.input.paths.outOfOrder, 1);
  assert.equal(r.input.paths.invalid, 2);
  assert.equal(r.books[0].paths.tooFewPrints, 1);
  assert.equal(r.books[0].paths.invalidPath, 2);
  assert.equal(r.books[0].levels[0].paired, 0);
});

test("CLI selects actual UTC exits in a half-open interval and separates daily cohorts", async t => {
  const day = 86400000;
  const dir = fixture(t, [
    trade("a", { exitT: T }), trade("b", { exitT: T + day }), trade("c", { exitT: T + 2 * day })
  ], []);
  const cli = fileURLToPath(new URL("./burst_levels.mjs", import.meta.url));
  const r = JSON.parse(execFileSync(process.execPath, [
    cli, "--dir", dir, "--since", new Date(T).toISOString(), "--until", "2026-12-15T10:00:00Z", "--daily", "--json"
  ], { encoding: "utf8" }));
  assert.equal(r.input.trades.outside, 1);
  assert.deepEqual(r.daily.map(d => d.day), ["2026-12-13", "2026-12-14"]);
  assert.equal(r.books[0].actual.closed, 2);
  await assert.rejects(analyze({ dir, since: "2026-02-30" }), /UTC/);
  await assert.rejects(analyze({ dir, since: "2026-12-13T10:00" }), /UTC/);
  await assert.rejects(analyze({ dir, since: "2026-12-14", until: "2026-12-13" }), /later/);
  await assert.rejects(analyze({ dir, lagMs: 0 }), /positive/);
  await assert.rejects(analyze({ dir: join(dir, "missing") }), { code: "ENOENT" });
});

test("conflicting exit days for one signature are excluded before date selection", async t => {
  const dir = fixture(t, [
    trade("a"), trade("a", { exitT: T + 86400000 }), trade("b", { id: undefined })
  ]);
  const r = await analyze({ dir, until: "2026-12-14" });
  assert.equal(r.input.trades.conflictingIds, 1);
  assert.equal(r.books[0].actual.closed, 1);
  assert.equal(r.books[0].actual.pnlSol, -0.01);
});

const failed = (sig, extra = {}) => ({
  action: "buy", result: "buy failed on-chain: example", t: T, sig, mint: "mint1",
  book: "momentum", cost: 0.000505, ...extra
});

test("one fee per signature, separate historical fees, and one largest win removed", async t => {
  const dir = fixture(t, [
    trade("a", { pnl: 0.02 }), trade("b", { pnl: 0.01 }), trade("c", { pnl: -0.021 }),
    trade("d", { signal: { book: "independent" }, pnl: -0.01 })
  ], [], [
    failed("x"), failed("x", { t: T + 10 }), failed("y", { book: "independent" }),
    failed("old", { book: undefined }), failed("old", { book: undefined }), failed("a"),
    failed("sold", { action: "sell" }), failed("sent", { result: "submitted" }),
    failed("test", { paper: true }), failed("uncertain"), failed("uncertain", { cost: 0.1 }), "{"
  ]);
  const r = await analyze({ dir, daily: true });
  const [m, i] = r.books;
  assert.equal(r.input.orders.duplicates, 2);
  assert.equal(r.input.orders.conflictingIds, 1);
  assert.equal(r.input.orders.invalid, 1);
  assert.equal(r.input.orders.alsoClosed, 1);
  assert.deepEqual(r.unattributed, { failedBuys: 1, costSol: 0.000505 });
  assert.deepEqual(r.daily[0].unattributed, r.unattributed);
  assert.equal(m.actual.pnlSol.toFixed(6), "0.009000");
  assert.equal(m.win.biggestWinSol, 0.02);
  assert.equal(m.win.shareOfWinsPct.toFixed(2), "66.67");
  assert.equal(m.win.tradePnlWithoutBiggestWinSol.toFixed(6), "-0.011000");
  assert.equal(m.adjusted.failedBuys, 1);
  assert.equal(m.adjusted.pnlSol.toFixed(6), "0.008495");
  assert.equal(m.adjusted.withoutBiggestWinSol.toFixed(6), "-0.011505");
  assert.ok(m.adjusted.biggestWinShareOfNetPct > 200);
  assert.equal(i.win.biggestWinSol, null);
  assert.equal(i.adjusted.biggestWinShareOfNetPct, null);
  assert.equal(i.adjusted.withoutBiggestWinSol.toFixed(6), "-0.010505");
  assert.deepEqual(r.daily[0].books, r.books);
});

test("UTC days with fees alone and ties between biggest wins stay visible", async t => {
  const t2 = T + 86400000;
  const dir = fixture(t, [trade("a", { pnl: 0.01 }), trade("b", { pnl: 0.01 })], [], [
    failed("y", { t: t2 }), failed("x", { t: T - 1 }), failed("z", { t: t2 + 1 })
  ]);
  const r = await analyze({ dir, daily: true, since: new Date(T).toISOString(), until: new Date(t2 + 1).toISOString() });
  assert.equal(r.books[0].adjusted.failedBuys, 1);
  assert.equal(r.daily[0].books[0].adjusted.withoutBiggestWinSol, 0.01);
  const feesOnly = r.daily[1].books[0];
  assert.equal(feesOnly.actual.pnlSol, null);
  assert.equal(feesOnly.adjusted.pnlSol, -0.000505);
  assert.equal(feesOnly.adjusted.withoutBiggestWinSol, -0.000505);
  const text = execFileSync(process.execPath, [fileURLToPath(new URL("./burst_levels.mjs", import.meta.url)), "--dir", dir, "--daily"], { encoding: "utf8" });
  assert.match(text, /Adjusted P&L/);
  assert.match(text, /Without largest win/);
});

const tags = (ruleId, releaseId, book = "momentum") => ({ ruleId, releaseId, book });
const release = (id, ruleId, at) => ({ id, ruleId, at, usd: 95, usdAt: at - 1000, sha: "test" });

test("Classic is assigned once, independent of overlapping matches and historical records", async t => {
  const classic = tags("r1", "d1", "classic");
  const dir = fixture(t, [
    trade("c", { signal: classic, pnl: 0.025 }),
    trade("m", { signal: { ...tags("r1", "d1"), matches: ["momentum", "classic"] } }),
    trade("i", { signal: { ...tags("r1", "d1", "independent"), matches: ["independent", "momentum", "classic"] } }),
    trade("old", { signal: { book: "baseline" } }), trade("archive", { signal: { matches: ["classic"] } })
  ], [], [failed("cost", classic), failed("later", { ...classic, t: T + 86400000 })]);
  const r = await analyze({ dir, daily: true });
  assert.deepEqual(r.books.map(b => [b.book, b.actual.closed]), [
    ["momentum", 1], ["independent", 1], ["classic", 1], ["baseline", 1], ["unlabelled", 1]
  ]);
  const c = r.rules.find(g => g.ruleId === "r1").books.find(b => b.book === "classic");
  assert.equal(c.adjusted.pnlSol.toFixed(6), "0.023990");
  assert.equal(c.adjusted.failedBuys, 2);
  assert.equal(r.unattributed.failedBuys, 0);
  assert.equal(r.daily[1].books.find(b => b.book === "classic").adjusted.pnlSol, -0.000505);
  assert.equal(r.input.releases.missingFile, true);
  assert.deepEqual(r.releases, []);
});

test("rule totals split releases, keep untagged rows separate and preserve pre-period deployment dates", async t => {
  const a = tags("r1", "v1"), b = tags("r1", "v2"), c = tags("r2", "v3");
  const d = release("v1", "r1", T - 10000);
  const dir = fixture(t, [
    trade("a", { t: T - 100, signal: a, pnl: 0.04 }),
    trade("b", { t: T + 2000, fillT: T + 2100, exitT: T + 4000, signal: b, pnl: -0.015 }),
    trade("c", { signal: c }), trade("old", { pnl: 5 })
  ], [], [failed("x", a), failed("y", b), failed("z", c), failed("oldcost")], [
    release("v3", "r2", T + 1000), d, d, release("v2", "r1", T + 500), "{"
  ]);
  const r = await analyze({ dir, daily: true });
  assert.equal(r.books[0].actual.closed, 4);
  assert.deepEqual(r.rules.map(g => g.ruleId), ["r1", "r2", null]);
  assert.deepEqual(r.rules[0].releaseIds, ["v1", "v2"]);
  assert.equal(r.rules[0].books[0].adjusted.pnlSol.toFixed(6), "0.023990");
  assert.deepEqual(r.daily[0].rules, r.rules);
  assert.equal(r.input.releases.duplicates, 1);
  assert.equal(r.input.releases.invalid, 1);
  const selected = await analyze({ dir, rule: "r1", since: new Date(T).toISOString() });
  assert.equal(selected.books[0].actual.closed, 2);
  assert.equal(selected.books[0].adjusted.failedBuys, 2);
  assert.deepEqual(selected.releases.map(x => x.id), ["v1", "v2"]);
  assert.equal(selected.releases[0].deployedUtc, new Date(d.at).toISOString());
  const times = selected.books[0].times;
  assert.equal(times.starts.first, new Date(T - 100).toISOString());
  assert.equal(times.fills.first, new Date(T).toISOString());
  assert.equal(times.exits.last, new Date(T + 4000).toISOString());
  const cli = fileURLToPath(new URL("./burst_levels.mjs", import.meta.url));
  const args = [cli, "--dir", dir, "--rule", "r1", "--release", "v2", "--daily"];
  const only = JSON.parse(execFileSync(process.execPath, [...args, "--json"], { encoding: "utf8" }));
  assert.equal(only.books[0].actual.pnlSol, -0.015);
  assert.equal(only.books[0].adjusted.failedBuys, 1);
  assert.equal(only.daily[0].rules[0].releaseIds[0], "v2");
  assert.equal(only.input.orders.versionExcluded, 3);
  assert.equal(only.input.trades.versionExcluded, 3);
  const text = execFileSync(process.execPath, args, { encoding: "utf8" });
  assert.match(text, /Deployed 2026-12-13T10:00:00.500Z/);
  assert.match(text, /UTC starts 2026-12-13T10:00:02.000Z/);
  const none = await analyze({ dir, rule: "r2", release: "v1" });
  assert.deepEqual(none.rules, []);
  assert.deepEqual(none.releases, []);
  assert.equal(none.books[0].adjusted.failedBuys, 0);
});

test("version selection cannot rescue conflicting signatures or invent a deployment", async t => {
  const a = tags("r1", "v1"), b = tags("r2", "v2");
  const dir = fixture(t, [
    trade("a", { signal: a }), trade("a", { signal: b }), trade("c", { signal: b }),
    trade("untagged", { ruleId: "r1", releaseId: "v1" })
  ], [], [
    failed("same", a), failed("same", b), failed("c", a), failed("fee", a)
  ], [release("v1", "r1", T), release("v1", "r1", T + 1)]);
  const r = await analyze({ dir, release: "v1" });
  assert.equal(r.books[0].actual.closed, 0);
  assert.equal(r.books[0].adjusted.failedBuys, 1);
  assert.equal(r.input.orders.conflictingIds, 1);
  assert.equal(r.input.orders.alsoClosed, 1);
  assert.equal(r.input.trades.conflictingIds, 1);
  assert.equal(r.input.releases.conflictingIds, 1);
  assert.deepEqual(r.releases, []);
  await assert.rejects(analyze({ dir, release: " " }), /--release/);
  await assert.rejects(analyze({ dir, rule: "" }), /--rule/);
});
