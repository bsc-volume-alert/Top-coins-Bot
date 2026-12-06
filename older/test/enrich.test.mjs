import { test } from "node:test"; import assert from "node:assert/strict";
import { Enrich } from "../src/flip/enrich.mjs";
const curveAcc = (vT, vS, complete = 0) => { const b = Buffer.alloc(49); b.writeBigUInt64LE(BigInt(vT * 1e6), 8); b.writeBigUInt64LE(BigInt(vS * 1e9), 16); b[48] = complete; return { data: [b.toString("base64"), "base64"] }; };
const mkFetch = (calls) => async (u, o) => { if (String(u).includes("pump.fun")) return { json: async () => [{ complete: true }, { complete: false }, { complete: false }] };
  const b = JSON.parse(o.body); calls.push(b.method); let result = null;
  if (b.method === "getSignaturesForAddress") result = b.params[0] === "DEV" ? [{ signature: "s2", blockTime: 9000 }, { signature: "s1", blockTime: 6400 }] : b.params[0] === "OLD" ? Array.from({ length: 50 }, (_, i) => ({ signature: "o" + i, blockTime: 100 })) : [{ signature: "f", blockTime: 9990 }];
  if (b.method === "getTransaction") result = { transaction: { message: { accountKeys: ["FUNDER", "DEV"] } }, meta: { preBalances: [5e9, 0], postBalances: [2e9, 3e9] } };
  if (b.method === "getMultipleAccounts") result = { value: [curveAcc(5e8, 60), curveAcc(1e8, 85, 1)] };
  return { json: async () => ({ result }) }; };
const wait = () => new Promise((r) => setTimeout(r, 10));
test("dev history, funding, pump.fun record, fresh early buyers — cached per wallet", async () => {
  const calls = [], out = []; const E = new Enrich({ rpcUrl: "r", fetchImpl: mkFetch(calls), write: (o) => out.push(o) }); const row = { mint: "M", creator: "DEV", t0: 10_000_000 };
  E.enrich(row, ["FRESH", "OLD"]); await wait(); assert.equal(row.dev.tx_n, 2); assert.equal(row.dev.age_h, 1); assert.equal(row.dev.fund_sol, 3); assert.equal(row.dev.fund_from, "FUNDER"); assert.equal(row.dev.created, 3); assert.equal(row.dev.migrated, 1);
  assert.deepEqual(row.early, { n: 2, fresh: 1 }); const n = calls.length; E.enrich({ mint: "M2", creator: "DEV", t0: 10_000_000 }, ["FRESH"]); await wait(); assert.equal(calls.length, n, "second coin of the same dev and buyer: no new reads");
});
test("market cap at 5/15/60 min: curve read directly; a migrated coin from Jupiter; multiple vs the 20 s price", async () => {
  let T = 0; const got = []; const E = new Enrich({ rpcUrl: "r", fetchImpl: mkFetch([]), now: () => T, solUsd: () => 100, prices: async (m) => ({ prices: new Map([["B", { px: 0.0002 }]]) }), onOutcome: (m, min, o) => got.push([m, min, o.mc]) });
  const a = { mint: "A", t0: 0 }, b = { mint: "B", t0: 0 }; E.track(a, "CA", 6e-8); E.track(b, "CB", 1e-6); T = 5 * 60000 + 1; E.tick(); await wait();
  assert.equal(a.out.m5.mc, Math.round((60 / 5e8) * 1e9 * 100)); assert.equal(a.out.m5.x, 2); assert.equal(a.out.m5.src, "curve"); assert.equal(b.out.m5.src, "jupiter"); assert.equal(b.out.m5.mc, 200000); assert.equal(b.out.m5.x, 2); assert.equal(got.length, 2);
});
