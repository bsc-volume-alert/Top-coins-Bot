import { test } from "node:test"; import assert from "node:assert/strict";
import { chainTrades, chainFeatures, compare } from "../src/flip/chaincheck.mjs";
const MINT = "Mint1", CURVE = "Curve1";
const tb = (owner, ui) => ({ mint: MINT, owner, uiTokenAmount: { uiAmount: ui } });
const tx = (sig, slot, t, payer, curveLam0, curveLam1, pre, post, idx = 0) => ({ slot, blockTime: t, transactionIndex: idx, transaction: { signatures: [sig], message: { accountKeys: [payer, CURVE] } }, meta: { err: null, preBalances: [0, curveLam0], postBalances: [0, curveLam1], preTokenBalances: pre, postTokenBalances: post } });
const TXS = [
  tx("C", 100, 1000, "DEV", 0, 2e9 + 1.5e6, [], [tb(CURVE, 9.3e8), tb("DEV", 7e7)]),                          // create + dev buy 2 SOL
  tx("B1", 100, 1000, "S1", 2e9 + 1.5e6, 2.5e9 + 1.5e6, [tb(CURVE, 9.3e8)], [tb(CURVE, 9.15e8), tb("S1", 1.5e7)], 3), // same-slot sniper 0.5 SOL
  tx("B2", 104, 1002, "ROUTER", 2.5e9 + 1.5e6, 3.5e9 + 1.5e6, [tb(CURVE, 9.15e8)], [tb(CURVE, 8.9e8), tb("FLIP", 2.5e7)]), // routed: payer ≠ receiver
  tx("S1x", 110, 1005, "S1", 3.5e9 + 1.5e6, 3.0e9 + 1.5e6, [tb(CURVE, 8.9e8), tb("S1", 1.5e7)], [tb(CURVE, 9.05e8), tb("S1", 0)]), // sniper sells all
  tx("late", 200, 1040, "X", 3.0e9 + 1.5e6, 4.0e9 + 1.5e6, [tb(CURVE, 9.05e8)], [tb(CURVE, 8.8e8), tb("X", 2.5e7)]),           // after 20 s
];
test("chain trades: curve SOL, owners not payers, same slot, routed", () => {
  const ct = chainTrades(TXS, { mint: MINT, curve: CURVE }); assert.equal(ct.createSig, "C"); assert.equal(ct.createSlot, 100);
  const b2 = ct.trades.find((x) => x.sig === "B2"); assert.equal(b2.owner, "FLIP"); assert.equal(b2.payer, "ROUTER"); assert.ok(b2.routed); assert.ok(Math.abs(b2.sol - 1) < 1e-9);
  const f = chainFeatures(ct, { creator: "DEV" }); assert.equal(f.same_slot, true); assert.equal(f.holders, 2); assert.equal(f.trades, 4); assert.ok(Math.abs(f.inflow - 1) < 1e-9, "S1 in 0.5 out 0.5, FLIP in 1");
});
test("compare: a trade PumpPortal never sent and a wrong wallet are counted", () => {
  const ct = chainTrades(TXS, { mint: MINT, curve: CURVE });
  const pp = [{ sig: "B2", trader: "ROUTER_PDA", buy: true, sol: 1, tok: 2.5e7 }, { sig: "S1x", trader: "S1", buy: false, sol: 0.5, tok: 1.5e7 }];
  const r = compare(ct, pp, { creator: "DEV", ppFeat: { buyers: 1, inflow: 0.5, holders: 2, top10: 0.095 } });
  assert.equal(r.missed, 1); assert.equal(r.first_slot_missed, 1); assert.equal(r.wrong_trader, 1); assert.equal(r.chain_trades, 3);
});
