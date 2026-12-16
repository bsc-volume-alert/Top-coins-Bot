// node --test reports/books/burst/receipts.test.mjs
// No signer, network or disk state. Wrap the two saved curve receipts as RPC results.
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import test from "node:test";
import { failedBuyReceipt, receipts } from "./receipts.mjs";

const fixtures = readFileSync(new URL("./fixtures.jsonl", import.meta.url), "utf8").trim().split("\n").map(JSON.parse);
function transaction(tag, sig) {
  const { slot, blockTime, keys, meta } = structuredClone(fixtures.find(x => x.tag === tag));
  for (const row of [...meta.preTokenBalances, ...meta.postTokenBalances]) {
    row.uiTokenAmount = { amount: row.amount, uiAmount: row.uiAmount, decimals: row.decimals };
  }
  return { slot, blockTime, meta, transaction: { signatures: [sig], message: { accountKeys: keys, recentBlockhash: sig + "-hash" } } };
}

function world() {
  const buy = transaction("own-curve-buy", "buy"), sell = transaction("own-curve-sell", "sell");
  const address = buy.transaction.message.accountKeys[0].pubkey;
  const mint = buy.meta.postTokenBalances.find(t => t.owner === address).mint;
  const p = { mint, buySig: "buy", blockhash: "buy-hash", sentSlot: buy.slot - 1,
    sellSigs: ["sell"], sellHashes: { sell: "sell-hash" }, sellSlots: { sell: sell.slot - 1 } };
  const w = { address, p, txs: { buy, sell }, head: sell.slot + 500, calls: [], status: {}, valid: false };
  w.rpc = async (method, args) => {
    w.calls.push([method, args]);
    if (method === "getSignatureStatuses") {
      assert.equal(args[1].searchTransactionHistory, true);
      return { context: { slot: w.head }, value: args[0].map(sig => {
        const t = w.txs[sig];
        return t ? { confirmationStatus: w.status[sig] || "confirmed", slot: t.slot, err: t.meta.err } : null;
      }) };
    }
    if (method === "getTransaction") {
      assert.equal(args[1].commitment, "confirmed");
      assert.equal(args[1].encoding, "jsonParsed");
      return w.txs[args[0]] ?? null;
    }
    if (method === "isBlockhashValid") {
      assert.equal(args[1].commitment, "finalized");
      return { context: { slot: w.head }, value: w.valid };
    }
    if (method === "getFirstAvailableBlock") return 1;
    throw Error("unexpected method " + method);
  };
  w.read = () => receipts(w.p, address, w.rpc);
  return w;
}

function fail(tx, fee) {
  tx.meta.err = { InstructionError: [0, "Custom"] };
  tx.meta.fee = fee;
  tx.meta.postBalances[0] = tx.meta.preBalances[0] - fee;
  return tx;
}

test("saved real receipts, de-duplication, restart and unrelated wallet activity", async () => {
  const w = world(), { sell } = w.txs;
  w.p.sellSigs.push("sell");
  w.p.balBefore = 777;
  w.p.spent = 321;
  w.p.got = 1;
  sell.meta.preBalances[0] += 900000000;
  sell.meta.postBalances[0] += 900000000;
  const r = await w.read();
  assert.equal(r.pnlLamports, 21310216);
  assert.equal(r.spent, 0.054257187);
  assert.equal(r.sellSig, "sell");
  assert.equal(w.calls.filter(([m]) => m === "getTransaction").length, 2);
  assert.deepEqual(await receipts(JSON.parse(JSON.stringify(w.p)), w.address, w.rpc), r);
});

test("processed-only sale, rolled-back sale and lost history cannot be booked", async () => {
  const w = world();
  w.status.sell = "processed";
  assert.match((await w.read()).error, /not confirmed/);
  delete w.txs.sell;
  assert.match((await w.read()).error, /no confirmed sale/);
  assert.ok((await receipts(w.p, w.address, async () => null)).error);
  assert.ok((await receipts(w.p, w.address, async () => { throw Error("offline"); })).error);
});

test("a replacement may close only once the absent earlier attempt has expired", async () => {
  const w = world();
  w.p.sellSigs.unshift("missing");
  assert.ok((await w.read()).error);
  w.p.sellHashes.missing = "missing-hash";
  w.p.sellSlots.missing = w.txs.sell.slot - 5;
  w.valid = true;
  assert.ok((await w.read()).error);
  w.valid = false;
  w.head = w.txs.sell.slot;
  assert.ok((await w.read()).error);
  w.head += 500;
  const r = await w.read();
  assert.equal(r.pnlLamports, 21310216);
  assert.deepEqual(r.expiredSigs, ["missing"]);
  const lost = async (m, args) => m === "getSignatureStatuses" && args[0].length === 1 ? null : w.rpc(m, args);
  assert.ok((await receipts(w.p, w.address, lost)).error);
  const conflict = async (m, args) => m === "getTransaction" && args[0] === "missing" ? w.txs.sell : w.rpc(m, args);
  assert.ok((await receipts(w.p, w.address, conflict)).error);
  const pruned = async (m, args) => m === "getFirstAvailableBlock" ? w.head : w.rpc(m, args);
  assert.ok((await receipts(w.p, w.address, pruned)).error);
});

test("actual failed fees, partial fills and retries count once per signature", async () => {
  const w = world(), { sell } = w.txs;
  const part = transaction("own-curve-sell", "part");
  part.slot--;
  part.meta.postBalances[0] = part.meta.preBalances[0] + 8000000;
  const left = structuredClone(part.meta.preTokenBalances.find(r => r.owner === w.address));
  left.uiTokenAmount = { amount: "450000000000", decimals: 6, uiAmount: 450000 };
  part.meta.postTokenBalances.push(left);
  sell.meta.preTokenBalances = sell.meta.preTokenBalances.map(r => r.owner === w.address ? left : r);
  w.txs.part = part;
  w.txs.fail = fail(transaction("own-curve-sell", "fail"), 627000);
  w.p.sellSigs = ["fail", "sell", "part", "fail", "part"];
  const r = await w.read();
  assert.equal(r.sellSig, "sell");
  assert.equal(r.failedFeesLamports, 627000);
  assert.equal(r.pnlLamports, 21310216 + 8000000 - 627000);
  w.p.sellSigs = ["part"];
  assert.ok((await w.read()).error);
  w.p.sellSigs = ["sell"];
  { const r2 = await w.read(); assert.ok(!r2.error && r2.tokenChainGap === true, "16 Dec: a gap in the sale chain is accepted only because the last confirmed sale leaves the wallet flat — and it is flagged"); }
});

test("a costly liquidation may legitimately have negative net proceeds", async () => {
  const w = world(), { meta } = w.txs.sell;
  meta.postBalances[0] = meta.preBalances[0] - 120000;
  assert.equal((await w.read()).pnlLamports, -54257187 - 120000);
});

test("unrelated or malformed receipts cannot be assigned to this position", async () => {
  for (const edit of [
    w => { w.txs.sell.transaction.signatures[0] = "another"; },
    w => { w.txs.buy.transaction.message.accountKeys[0].pubkey = "other-wallet"; },
    w => { w.p.mint = "other-mint"; },
    w => { w.txs.sell.transaction.message.recentBlockhash = "other-hash"; },
    w => { w.txs.sell.meta.preTokenBalances = []; },
    w => { w.txs.sell.meta.postTokenBalances.push({ owner: w.address, mint: "other", amount: "50", decimals: 6 }); },
    w => { w.txs.buy.meta.preBalances[0] = null; },
    w => { w.p.sellSigs = ["buy", "sell"]; }
  ]) {
    const w = world();
    edit(w);
    const r = await w.read();
    assert.ok(r.error);
    assert.equal(r.pnl, undefined);
  }
});

test("failed entry uses actual fees, valid and missing evidence stays unresolved", async () => {
  const w = world();
  w.p.sellSigs = [];
  const read = () => failedBuyReceipt(w.p, w.address, w.rpc);
  assert.ok((await read()).error);
  fail(w.txs.buy, 105000);
  assert.deepEqual(await read(), { cost: 0.000105, expired: false });
  w.status.buy = "processed";
  assert.ok((await read()).error);
  delete w.txs.buy;
  w.valid = true;
  assert.ok((await read()).error);
  w.valid = false;
  assert.deepEqual(await read(), { cost: 0, expired: true });
});

test("proof uses raw token units for the allowed dust even if UI amount is zero", async () => {
  const w = world();
  const residue = { owner: w.address, mint: w.p.mint, uiTokenAmount: { amount: "1001", decimals: 6, uiAmount: 0 } };
  w.txs.sell.meta.postTokenBalances.push(residue);
  assert.ok((await w.read()).error);
  residue.uiTokenAmount.amount = "1";
  assert.equal((await w.read()).pnlLamports, 21310216);
});

test("the receipt check bounds RPC traffic for abnormal sell journals", async () => {
  const w = world();
  w.p.sellSigs = Array.from({ length: 128 }, (_, i) => "sig" + i);
  assert.ok((await w.read()).error);
  assert.equal(w.calls.length, 0);
});
