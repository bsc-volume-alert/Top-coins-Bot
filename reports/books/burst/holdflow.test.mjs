import test from "node:test";
import assert from "node:assert/strict";
import { HoldFlow } from "./holdflow.mjs";

const M = 60e3, D = 864e5, F = 10_000_000; // our fill time
const mk = () => { const out = [], ages = new Map([["old1", F - 30 * D], ["old2", F - 8 * D], ["young", F - 2 * D]]), asked = [];
  const H = new HoldFlow({ write: (o) => out.push(o), self: "me", age: (w) => ages.get(w), want: (w) => asked.push(w) }); return { H, out, asked }; };
const tr = (H, t, o, buy, sol, ch, price = 100) => H.trade({ mint: "C", recv: t, owner: o, buy, sol, change: ch, price });

test("hold flow: 5 min before, every minute held, 30 min after sale; first-time buyers split by wallet age; our wallet left out", () => {
  const { H, out, asked } = mk();
  tr(H, F - 7 * M, "early", true, 9, 1);               // older than 5 min before the buy → not recorded
  tr(H, F - 4.5 * M, "old1", true, 2, 1);              // pre minute -5: first-time, 30-day-old wallet
  tr(H, F - 0.5 * M, "holder", true, 1, 0);            // pre minute -1: existing holder tops up
  tr(H, F, "me", true, 0.05, 1);                       // ours → ignored
  H.watch([{ mint: "C", fillT: F, entry: 100 }], F + 1000);
  tr(H, F + 10e3, "old2", true, 3, 1, 120);            // hold minute 0: first-time, 8 days old (7+)
  tr(H, F + 20e3, "young", true, 4, 1, 120);           // first-time, 2 days old
  tr(H, F + 30e3, "newbie", true, 5, 1, 120);          // first-time, age not known yet
  tr(H, F + 40e3, "seller", false, 6, 0, 110);
  tr(H, F + 50e3, "?x", true, 1, undefined, 110);      // feed could not mark it
  H.tick(F + 2 * M);                                    // minute 0 written 30 s after it ends (at 1.5 min)
  const pre = out.filter((r) => r.phase === "pre"), m0 = out.find((r) => r.min === 0);
  assert.equal(pre.length, 5); assert.equal(pre[0].min, -5); assert.equal(pre[0].f7N, 1); assert.equal(pre[0].f7Sol, 2); assert.equal(pre[4].exSol, 1);
  assert.ok(!out.some((r) => r.min < -5)); assert.ok(asked.includes("old1") && asked.includes("newbie"));
  assert.equal(m0.phase, "hold"); assert.deepEqual([m0.f7N, m0.f7Sol, m0.fyN, m0.fySol, m0.fuN, m0.fuSol, m0.sellSol, m0.ukSol], [1, 3, 1, 4, 1, 5, 6, 1]);
  assert.equal(m0.firstShare, 92); assert.ok(m0.x > 1);
  assert.ok(!out.some((r) => r.min === 1), "a minute is not written before it ends + 30 s");
  H.watch([], F + 3 * M);                               // sold at minute 3
  H.tick(F + 40 * M);
  const after = out.filter((r) => r.phase === "after");
  assert.equal(after.length, 30); assert.equal(out.filter((r) => r.phase === "hold").length, 3);
  assert.equal(H.status().watching, 0, "stops 30 min after the sale");
});

test("hold flow: each buy recorded once; a re-buy of the same coin gets its own record", () => {
  const { H, out } = mk();
  H.watch([{ mint: "C", fillT: F, entry: 100 }], F); H.watch([{ mint: "C", fillT: F, entry: 100 }], F + 1);
  H.watch([], F + M); H.tick(F + 40 * M); const n1 = out.length; assert.equal(n1, 5 + 1 + 30);
  H.watch([{ mint: "C", fillT: F + 50 * M, entry: 90, rebuy: true }], F + 50 * M); H.watch([], F + 51 * M); H.tick(F + 90 * M);
  assert.equal(out.length, 2 * n1); assert.ok(out.at(-1).rebuy);
});
