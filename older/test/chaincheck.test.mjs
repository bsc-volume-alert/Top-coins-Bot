import { test } from "node:test"; import assert from "node:assert/strict";
import { chainTrades, compare, eventsOf, ledger } from "../src/flip/chaincheck.mjs";
import { bs58dec } from "../src/decoder.mjs";
const K = (n) => { const b = Buffer.alloc(32); b[0] = n; b[31] = 7; return b; }; // a fake public key
const B58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz", b58 = (buf) => { let n = BigInt("0x" + buf.toString("hex")), s = ""; while (n > 0n) { s = B58[Number(n % 58n)] + s; n /= 58n; } for (const x of buf) { if (x === 0) s = "1" + s; else break; } return s; };
const MINT = K(1), CURVE = K(2), DEV = K(3), A = K(4), Bw = K(5), FL = K(6);
const u64 = (v) => { const b = Buffer.alloc(8); b.writeBigUInt64LE(BigInt(Math.round(v))); return b; }, i64 = (v) => { const b = Buffer.alloc(8); b.writeBigInt64LE(BigInt(v)); return b; };
const trade = (user, buy, sol, tok, vS = 30, vT = 1.07e9) => "Program data: " + Buffer.concat([Buffer.from([189, 219, 127, 211, 78, 230, 97, 238]), MINT, u64(sol * 1e9), u64(tok * 1e6), Buffer.from([buy ? 1 : 0]), user, i64(1000), u64(vS * 1e9), u64(vT * 1e6), u64(0), u64(0), Buffer.alloc(32), u64(95), u64(0), DEV]).toString("base64");
const str = (s) => { const b = Buffer.from(s); const l = Buffer.alloc(4); l.writeUInt32LE(b.length); return Buffer.concat([l, b]); };
const create = () => "Program data: " + Buffer.concat([Buffer.from([27, 114, 169, 77, 222, 235, 99, 118]), str("Name"), str("SYM"), str("uri"), MINT, CURVE, DEV, DEV, i64(1000)]).toString("base64");
const PUMP = "6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P";
const tx = (sig, slot, t, logs, prog = PUMP) => ({ slot, blockTime: t, transaction: { signatures: [sig] }, meta: { err: null, logMessages: [`Program ${prog} invoke [1]`, ...logs, `Program ${prog} success`] } });
const TXS = [tx("C", 100, 1000, [create(), trade(DEV, true, 2, 6e7), trade(A, true, 0.1, 3e6)]), // a sniper inside the creation transaction
  tx("FORGED", 101, 1000, [trade(A, true, 50, 1e8)], "FakeProgram111111111111111111111111111111111"), tx("B1", 100, 1000, [trade(A, true, 0.5, 1.4e7)]),
  tx("MIX", 104, 1002, [trade(Bw, true, 3, 8e7), trade(Bw, false, 2, 5e7)]), // v1 netted this to 1 + 1
  tx("F", 106, 1003, [trade(FL, true, 0.25, 6e6)]), tx("late", 200, 1040, [trade(A, true, 1, 2e7)])];
const m = b58(MINT);
test("pump.fun's own events: every swap separately, creation found, mixed transaction NOT netted", () => {
  assert.equal(eventsOf(TXS.find((t) => t.transaction.signatures[0] === "MIX")).length, 2); const ct = chainTrades(TXS, { mint: m }); assert.ok(ct.complete); assert.equal(ct.create.sig, "C");
  const mix = ct.trades.filter((x) => x.sig === "MIX"); assert.equal(mix.length, 2); assert.equal(mix[0].sol, 3); assert.equal(mix[1].sol, 2); assert.equal(mix[1].buy, false);
});
test("compare: exact matching, no fallback, ambiguity not a wrong wallet, creation-tx sniper kept, forged event ignored", () => {
  const ct = chainTrades(TXS, { mint: m }); assert.equal(ct.trades.filter((x) => x.sig === "FORGED").length, 0, "another program's bytes are not pump.fun's");
  const pp = [{ sig: "MIX", trader: b58(Bw), buy: true, sol: 3, tok: 8e7, at: 3000 }, { sig: "MIX", trader: b58(Bw), buy: false, sol: 2, tok: 5e7, at: 3000 }, { sig: "F", trader: "SOME_PDA", buy: true, sol: 0.25, tok: 6e6, at: 21000 },
    { sig: "B1", trader: b58(A), buy: true, sol: 0.5, tok: 999, at: 500 }]; // wrong quantity: must NOT match
  const r = compare(ct, pp, { creator: b58(DEV), devTokPP: 6e7 }); assert.equal(r.chain_events, 5, "creation-tx sniper, B1, MIX×2, F"); assert.equal(r.seen, 3); assert.equal(r.missed, 2); assert.equal(r.pp_unmatched, 1);
  assert.equal(r.by.s20, 2); assert.equal(r.by.s40, 3); assert.equal(r.wrong_user, 1); assert.equal(r.facts.in_create_tx, 1); assert.equal(r.launch.dev_tok_chain, 6e7);
  assert.ok(Math.abs(r.chain.inflow - (0.1 + 0.5 + 1 + 0.25)) < 1e-9);
});
test("two equal buys by different wallets delivered in the other order: matched to their own wallets, no false wrong wallet", () => {
  const T2 = [tx("C", 100, 1000, [create(), trade(DEV, true, 2, 6e7)]), tx("EQ", 101, 1000, [trade(A, true, 0.2, 5e6), trade(Bw, true, 0.2, 5e6)])];
  const r = compare(chainTrades(T2, { mint: m }), [{ sig: "EQ", trader: b58(Bw), buy: true, sol: 0.2, tok: 5e6, at: 900 }, { sig: "EQ", trader: b58(A), buy: true, sol: 0.2, tok: 5e6, at: 900 }], { creator: b58(DEV), devTokPP: 6e7 });
  assert.equal(r.seen, 2); assert.equal(r.wrong_user, 0); assert.equal(r.ambiguous, 0);
});
test("no creation event → incomplete, left out", () => { const ct = chainTrades(TXS.slice(1), { mint: m }); assert.equal(compare(ct, [], { creator: "x" }).complete, false); });
test("ChatGPT 17:49: A,B equal buys vs PP messages B,X — B matched to B; X vs A is one definite wrong wallet, not two", () => {
  const T2 = [tx("C", 100, 1000, [create(), trade(DEV, true, 2, 6e7)]), tx("EQ", 101, 1000, [trade(A, true, 0.2, 5e6), trade(Bw, true, 0.2, 5e6)])];
  const r = compare(chainTrades(T2, { mint: m }), [{ sig: "EQ", trader: b58(Bw), buy: true, sol: 0.2, tok: 5e6, at: 900 }, { sig: "EQ", trader: "X", buy: true, sol: 0.2, tok: 5e6, at: 900 }], { creator: b58(DEV), devTokPP: 6e7 });
  assert.equal(r.seen, 2); assert.equal(r.wrong_user, 1); assert.equal(r.ambiguous, 0);
  const r2 = compare(chainTrades(T2, { mint: m }), [{ sig: "EQ", trader: "X", buy: true, sol: 0.2, tok: 5e6, at: 900 }, { sig: "EQ", trader: "Y", buy: true, sol: 0.2, tok: 5e6, at: 900 }], { creator: b58(DEV), devTokPP: 6e7 });
  assert.equal(r2.wrong_user, 0); assert.equal(r2.ambiguous, 2, "two unresolved pairs are ambiguous, not wrong");
});
test("a sale in the creation transaction is not a 'buy in the launch slot'; a missed trade records whether PumpPortal sent its signature", () => {
  const T3 = [tx("C", 100, 1000, [create(), trade(DEV, true, 2, 6e7), trade(A, false, 0.1, 3e6)]), tx("L", 120, 1005, [trade(Bw, true, 0.3, 8e6)])];
  const r = compare(chainTrades(T3, { mint: m }), [], { creator: b58(DEV), devTokPP: 6e7, rawSigs: new Set(["L"]) });
  assert.equal(r.facts.same_slot, false); assert.equal(r.facts.in_create_tx, 0); assert.equal(r.missed_raw, 1);
  assert.equal(compare(chainTrades(T3, { mint: m }), [], { creator: "x", range: { gte: 1001, lt: 1030 } }).complete, false, "window misses creation");
});
