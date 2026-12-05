// WALLET WATCH (owner 5 Dec 22:19 UK): a buy is the wallet's token balance going up while its SOL goes down.
import { test } from "node:test"; import assert from "node:assert/strict";
import { trades } from "../src/walletwatch.mjs"; import { WSOL } from "../src/jupiter.mjs";
const W = "CyaE1VxvBrahnPWkqm5VsdCvyS2QmNht2UFrKJHga54o", M = "CoinMint111111111111111111111111111111pump";
const tb = (owner, mint, amount, dec = 6) => ({ owner, mint, uiTokenAmount: { amount: String(amount), decimals: dec, uiAmount: amount / 10 ** dec } });
const tx = (pre, post, preT, postT) => ({ slot: 1, blockTime: 1, meta: { err: null, preBalances: [pre, 0], postBalances: [post, 0], preTokenBalances: preT, postTokenBalances: postT }, transaction: { message: { accountKeys: [{ pubkey: W }, { pubkey: "X" }] } } });
test("a buy: tokens up, SOL down (wrapped SOL counted); a sale; someone else's tokens ignored", () => {
  const b = trades(tx(2e9, 1.49e9, [], [tb(W, M, 5e12), tb("Other", M, 1e12)]), W); assert.equal(b.length, 1); assert.equal(b[0].side, "buy"); assert.equal(b[0].mint, M); assert.ok(Math.abs(b[0].sol - 0.51) < 1e-9);
  const w = trades(tx(2e9, 2e9 - 0.002e9, [tb(W, WSOL, 1e9, 9)], [tb(W, M, 7e12)]), W); assert.equal(w[0].side, "buy"); assert.ok(Math.abs(w[0].sol - 1.002) < 1e-9, String(w[0].sol));
  const s = trades(tx(1e9, 1.8e9, [tb(W, M, 5e12)], [tb(W, M, 0)]), W); assert.equal(s[0].side, "sell"); assert.equal(trades(tx(1e9, 0.999e9, [], []), W).length, 0);
});
test("a buy paid in USDC counts", () => { const U = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
  const b = trades(tx(1e9, 0.999e9, [tb(W, U, 500e6)], [tb(W, U, 300e6), tb(W, M, 9e12)]), W); assert.equal(b[0].side, "buy"); assert.ok(Math.abs(b[0].usd - 200) < 1e-6); });
