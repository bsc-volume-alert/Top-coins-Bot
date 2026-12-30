// Offline. Run with node --test reports/books/burst/evidence.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fromRpc, swaps } from "./decode.mjs";
import { b58 } from "./jdlive.mjs";
import { holderChange, WalletEvidence } from "./evidence.mjs";

const now = 100_000_000;
const minute = 60_000;
const buys = (...owners) => new Map(owners.map(o => [o, 1]));
const observe = (e, owner, mint, slot, t, buy = true) => e.observe({ owner, mint, slot, t, buy, sol: 1 });
const pair = (e, mint, slot, t, a = "a", b = "b") => {
  observe(e, a, mint, slot, t);
  observe(e, b, mint, slot, t);
};

test("saved curve account opens and closes, AMM buy adds to a balance, AMM sale empties it", () => {
  const fixtures = readFileSync(new URL("./fixtures.jsonl", import.meta.url), "utf8")
    .trim().split("\n").map(JSON.parse);
  const expected = { "own-curve-buy": 1, "own-curve-sell": -1, "amm-buy": 0, "amm-sell": -1 };
  for (const [tag, delta] of Object.entries(expected)) {
    const n = fromRpc(fixtures.find(f => f.tag === tag));
    assert.equal(holderChange(n, swaps(n).swaps[0]), delta, tag);
  }
});

test("holder transitions sum all visible accounts using raw units, even beyond safe integer range", () => {
  const s = { owner: "a", mint: "x", buy: true };
  const row = (raw, ai = 1) => ({ owner: "a", mint: "x", raw, ai });
  const n = { preTok: [row("9007199254740992")], postTok: [row("9007199254740993")] };
  assert.equal(holderChange(n, s), 0);
  assert.equal(holderChange({ preTok: [row("0")], postTok: [row("1")] }, s), 1);
  assert.equal(holderChange({ preTok: [row("10"), row("1", 2)], postTok: [row("1", 2)] },
    { ...s, buy: false }), 0);
  assert.equal(holderChange({ preTok: [row("10")], postTok: [] }, { ...s, buy: false }), -1);
});

test("uncertain metadata, mismatched direction and bad raw amounts are never counted", () => {
  const s = { owner: "a", mint: "x", buy: true };
  const row = { owner: "a", mint: "x", raw: "5", ai: 1 };
  for (const raw of [undefined, "foo", "1.2", "-1", "18446744073709551616", 1e18]) {
    assert.equal(holderChange({ preTok: [], postTok: [{ ...row, raw }] }, s), null);
  }
  for (const n of [
    { postTok: [row] }, { preTok: [], postTok: [] }, { preTok: [row], postTok: [] },
    { preTok: [], postTok: [row, row] }, { preTok: [], postTok: [{ ...row, owner: "" }] },
    { preTok: [], postTok: [{ ...row, raw: "0", ui: 3 }] },
    { signers: ["b"], preTok: [], postTok: [row] },
  ]) assert.equal(holderChange(n, s), null);
});

test("established needs two other older mints and 30 minutes, a first observation is not proof", () => {
  const e = new WalletEvidence();
  observe(e, "a", "old1", 1, now - 30 * minute);
  observe(e, "a", "old2", 2, now - 5 * minute, false);
  observe(e, "b", "candidate", 3, now - 40 * minute);
  observe(e, "b", "old2", 4, now - 10 * minute);
  observe(e, "c", "old1", 5, now - 31 * minute);
  observe(e, "c", "old2", 6, now - 4 * minute);
  observe(e, "d", "candidate", 7, now);
  const a = e.assess(buys("a", "b", "c", "d", "missing"), now, "candidate");
  assert.equal(a.established, 1);
  assert.equal(a.establishedGroups, 1);
  assert.equal(a.newlySeen, 1);
  assert.equal(a.unknown, 3);
  assert.equal(a.linked, 0);
  assert.equal(a.largestShare, 0.2);
  assert.equal(e.assess(buys("a"), now + 7 * 60 * minute, "candidate").unknown, 1);
});

test("repeated same-slot co-buys must span two earlier distinct mints and slots", () => {
  const e = new WalletEvidence();
  pair(e, "x", 1, now - 40 * minute);
  pair(e, "x", 2, now - 35 * minute);
  pair(e, "candidate", 3, now - 25 * minute);
  observe(e, "a", "y", 4, now - 20 * minute);
  observe(e, "b", "y", 5, now - 20 * minute);
  assert.equal(e.assess(buys("a", "b"), now, "candidate").linked, 0);
  pair(e, "z", 6, now - 10 * minute);
  const assessment = e.assess(new Map([["a", 4], ["b", 3], ["c", 1]]), now, "candidate");
  assert.equal(assessment.groups, 2);
  assert.equal(assessment.established, 2);
  assert.equal(assessment.establishedGroups, 1);
  assert.equal(assessment.coBuyLinked, 2);
  assert.equal(assessment.largestShare, 7 / 8);
});

test("one mass buy, a repeated mint, or a common seller does not prove a link", () => {
  const e = new WalletEvidence();
  pair(e, "x", 1, now - 15_000);
  pair(e, "y", 1, now - 15_000);
  pair(e, "z", 2, now - 10_000);
  for (let i = 0; i < 7; i++) observe(e, "extra" + i, "z", 2, now - 10_000);
  observe(e, "a", "k", 3, now - 5_000);
  observe(e, "b", "k", 3, now - 5_000, false);
  pair(e, "m", 4, now);
  assert.equal(e.assess(buys("a", "b"), now, "candidate").linked, 0);
});

test("direct common sources join groups, invalid sources and hubs give no credit", () => {
  const e = new WalletEvidence();
  const fund = (source, owner) => e.funding(source, owner, now, 100_000_000);
  assert.equal(fund("a", "a"), false);
  assert.equal(e.funding("s", "a", now, 49_999_999), false);
  fund("s", "a"); fund("s", "b");
  assert.equal(e.assess(buys("a", "b"), now).fundingLinked, 2);
  assert.equal(e.assess(buys("a", "b"), now).establishedGroups, 0);
  fund("other", "b");
  assert.equal(e.assess(buys("a", "b"), now).linked, 0);
  for (let i = 0; i < 9; i++) fund("hub", "client" + i);
  assert.equal(e.assess(buys("client1", "client2"), now).fundingObserved, 0);
  assert.equal(e.assess(buys("a"), now + 7 * 60 * minute).fundingObserved, 0);
});

test("common funding and historical co-buys combine transitively without double-counting", () => {
  const e = new WalletEvidence();
  pair(e, "x", 1, now - 40 * minute);
  pair(e, "y", 2, now - 15 * minute);
  for (const owner of ["b", "c"]) e.funding("s", owner, now - minute, "50000000");
  const a = e.assess(buys("a", "b", "c", "d"), now, "target");
  assert.equal(a.groups, 2);
  assert.equal(a.establishedGroups, 1);
  assert.equal(a.coBuyLinked, 2);
  assert.equal(a.fundingLinked, 2);
  assert.equal(a.linked, 3);
  assert.equal(a.largestShare, 0.75);
});

test("established and retained must overlap on an individual buyer, one vote per group", () => {
  const e = new WalletEvidence();
  pair(e, "x", 1, now - 40 * minute);
  pair(e, "y", 2, now - 15 * minute);
  for (const owner of ["b", "c"]) e.funding("source", owner, now, 100_000_000n);
  const orders = buys("a", "b", "c", "d");
  const assess = retained => e.assess(orders, now, "target", retained).establishedRetainedGroups;
  assert.equal(assess(), 0);
  assert.equal(assess(new Set(["c", "d"])), 0);
  assert.equal(assess(new Set(["a", "b", "c", "d"])), 1);
  assert.equal(new WalletEvidence().assess(orders, now, "target",
    new Set(["a", "b"])).establishedRetainedGroups, 0);
});

test("bad amounts and future-dated evidence cannot pass a live check", () => {
  const e = new WalletEvidence();
  e.funding("f", "a", now + 1, 60_000_000);
  e.funding("f", "b", now + 1, 60_000_000);
  assert.equal(e.assess(buys("a", "b"), now).fundingObserved, 0);
  for (const sol of [0, -1, NaN, Infinity]) {
    const a = e.assess(new Map([["a", sol]]), now, "target", new Set(["a"]));
    assert.equal(a.truncated, true);
    assert.equal(a.establishedRetainedGroups, 0);
  }
});

test("top-level System transfer to uninitialized wallet via loaded key is usable, tips and token accounts excluded", () => {
  const e = new WalletEvidence();
  const key = Buffer.alloc(32, 7), system = Buffer.alloc(32), data = Buffer.alloc(12);
  data.writeUInt32LE(2);
  data.writeBigUInt64LE(50_000_000n, 4);
  const ix = { programIdIndex: 2, data: Uint8Array.from(data), accounts: Uint8Array.of(0, 3) };
  const message = { accountKeys: [Buffer.alloc(32, 1), Buffer.alloc(32, 2), system], instructions: [ix] };
  const meta = { loadedWritableAddresses: [key] };
  const u = { transaction: { transaction: { transaction: { message }, meta } } };
  const n = { signers: ["sender", "recipient"], pre: [1e9, 0, 1, 0], post: [9e8, 0, 1, 50_000_000], preTok: [], postTok: [] };
  assert.equal(e.observeFunding(u, { ...n, pre: [1e9, 0, 1, 1] }, now), 0);
  assert.equal(e.observeFunding(u, { ...n, postTok: [{ ai: 3 }] }, now), 0);
  assert.equal(e.observeFunding(u, n, now), 1);
  ix.accounts[1] = 1;
  assert.equal(e.observeFunding(u, n, now), 1);
  assert.equal(e.assess(buys("recipient", b58(key)), now).fundingLinked, 2);
  ix.programIdIndex = 0;
  assert.equal(e.observeFunding(u, n, now), 0);
  ix.programIdIndex = 2;
  ix.data[1] = 1;
  assert.equal(e.observeFunding(u, n, now), 0);
  ix.data[1] = 0;
  meta.err = { error: true };
  assert.equal(e.observeFunding(u, n, now), 0);
});

test("bounded caches return unknown after eviction and fail closed on excessive input", () => {
  const e = new WalletEvidence({ maxWallets: 5, maxBatches: 4, maxFunding: 3 });
  for (let i = 0; i < 10_000; i++) {
    observe(e, "a" + i, "x", i + 1, now + i);
    e.funding("s" + i, "a" + i, now + i, 50_000_000n);
  }
  assert.equal(e.wallets.size, 5);
  assert.equal(e.batches.size, 4);
  assert.equal(e.sources.size, 3);
  assert.equal(e.recipients.size, 3);
  assert.equal(e.assess(buys("a0"), now + 10_000).unknown, 1);
  assert.equal(e.assess(new Map(), now).groups, 0);
  const large = e.assess(buys(...Array.from({ length: 1025 }, (_, i) => "m" + i)), now);
  assert.equal(large.truncated, true);
  assert.equal(large.establishedGroups, 0);
  assert.equal(large.largestShare, 1);
});
