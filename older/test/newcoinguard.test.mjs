// 5 Dec 2026 — the new-coin watchdog: a look or measuring pass that never finishes is given up and its loop goes on; a measuring
// pass given up while it waited for token data never records anything when that data arrives late.
import { test } from "node:test";
import assert from "node:assert/strict";
import { NewCoins } from "../src/newcoin.mjs";
import { mkEngine, T0 } from "./helpers.mjs";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const alive = setInterval(() => {}, 1000); test.after(() => clearInterval(alive)); // the guard timer is unref()d: keep the test process up while it runs

function mk(jup) { const logs = []; const n = new NewCoins({ engine: mkEngine(), jup, quoter: null, readInfo: async () => ({}), now: () => Date.now() / 1000, log: (m) => logs.push(m) }); n.logs = logs; n.guardS = { look: 0.05, check: 0.05, discovery: 0.05 }; return n; }

test("guard: a pass that never finishes is given up after its time, counted and logged; a pass that finishes is untouched", async () => {
  const n = mk({ recent: async () => [], tokens: async () => [] });
  assert.equal(await n.guard("look", Promise.resolve(7)), 7);
  assert.equal(await n.guard("look", new Promise(() => {})), 0);
  assert.equal(n.stats.hung.look, 1); assert.equal(n.stats.last_hung.what, "look"); assert.match(n.logs.at(-1), /look pass still running after 0.05 s/);
  await assert.rejects(n.guard("check", Promise.reject(new Error("boom"))), /boom/, "an ordinary error is passed on, not counted");
  assert.equal(n.stats.hung.check, undefined);
});
test("start(): the look, measuring and discovery loops run their passes through the guard", () => {
  const src = NewCoins.prototype.start.toString();
  for (const [name, call] of [["look", "this.look()"], ["check", "this.check()"], ["discovery", "this.foundPass()"]]) assert.ok(src.includes(`this.guard("${name}", ${call})`), name);
});
test("a measuring pass given up while it waited for token data records nothing when the data comes late", async () => {
  let release; const late = new Promise((r) => (release = r)); const born = Date.now() / 1000 - 6 * 60;
  const n = mk({ recent: async () => [], tokens: () => late });
  n.young.set("M1", { mint: "M1", created: born, launchpad: null, symbol: "M1", done: {} });
  const kept = []; n.keep = (r) => kept.push(r);
  assert.equal(await n.guard("check", n.check()), 0); assert.equal(n.stats.hung.check, 1);
  release([{ mint: "M1", symbol: "M1", px: 2e-5, mcap: 20000, holders: 200, liq_usd: 9000, circ_supply: 1e9, top_holders_pct: 25 }]); await sleep(20);
  assert.equal(kept.length, 0, "nothing recorded by the given-up pass"); assert.deepEqual(n.young.get("M1").done, {}, "the coin is still due: the next pass measures it");
});
