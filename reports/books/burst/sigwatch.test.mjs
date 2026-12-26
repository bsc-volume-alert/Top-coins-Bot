import test from "node:test"; import assert from "node:assert/strict";
import { SigWatch, watchable } from "./sigwatch.mjs";
test("records buyable signals with each wallet, skips too-young coins, never changes the signal", () => {
  const out = []; const W = new SigWatch({ write: (f, o) => out.push([f, o]), now: () => 1000 });
  const ev = { buyers: 2, newlySeen: 1 }; Object.defineProperty(ev, "members", { enumerable: false, value: [{ w: "A", sol: 0.2, first: 1 }, { w: "B", sol: 1.5, first: 0 }] });
  const l = { kind: "signal-skipped", why: "wallet paused", mint: "M", recv: 1000, price: 1000, evidence: ev }; const before = JSON.stringify(l);
  assert.equal(W.signal(l), true); assert.equal(JSON.stringify(l), before);
  assert.equal(out[0][0], "buyers.jsonl"); assert.deepEqual(out[0][1].buyers.map((b) => b.w), ["B", "A"]); assert.equal(JSON.stringify(out[0][1].ev).includes("members"), false);
  assert.equal(W.signal({ kind: "signal-skipped", why: "coin under 30 min old", mint: "Y", recv: 1000 }), false); assert.equal(watchable("coin's age not known yet"), false);
});
test("price path: confirmed (median of last 5) high per minute, dropped after 6 h", () => {
  const out = []; let now = 0; const W = new SigWatch({ write: (f, o) => out.push([f, o]), now: () => now });
  W.signal({ kind: "signal", mint: "M", recv: 0, evidence: { buyers: 0 } });
  for (const p of [10, 11, 12, 500, 13, 14]) W.trade({ mint: "M", price: p }); W.trade({ mint: "X", price: 9 });
  W.tick(60e3); const row = out.find((x) => x[0] === "sigpath.jsonl")[1];
  assert.equal(row.raw, 500); assert.ok(row.hi < 500 && row.hi >= 12); assert.equal(row.n, 6);
  W.tick(6 * 3600e3 + 1); assert.equal(W.status().watching, 0);
});
test("money split: new buyers vs repeat, old holders selling vs in-and-out", () => {
  const out = []; const W = new SigWatch({ write: (f, o) => out.push([f, o]), now: () => 0 });
  const ev = { buyers: 1 }; Object.defineProperty(ev, "members", { enumerable: false, value: [{ w: "B1", sol: 1 }] });
  W.signal({ kind: "signal-skipped", why: "wallet paused", mint: "M", recv: 0, evidence: ev });
  W.trade({ mint: "M", price: 10, owner: "N1", buy: true, sol: 2 }); W.trade({ mint: "M", price: 10, owner: "B1", buy: true, sol: 1 });
  W.trade({ mint: "M", price: 10, owner: "OLD", buy: false, sol: 3 }); W.trade({ mint: "M", price: 10, owner: "N1", buy: false, sol: 0.5 });
  W.tick(60e3); const r = out.find((x) => x[0] === "sigpath.jsonl")[1];
  assert.deepEqual([r.bNew, r.bAgain, r.sOld, r.sRound, r.nNew, r.nAgain, r.nOld], [2, 1, 3, 0.5, 1, 1, 1]);
});
