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
const tx = (sig, slot, t, logs) => ({ slot, blockTime: t, transaction: { signatures: [sig] }, meta: { err: null, logMessages: logs } });
const TXS = [tx("C", 100, 1000, [create(), trade(DEV, true, 2, 6e7)]), tx("B1", 100, 1000, [trade(A, true, 0.5, 1.4e7)]),
  tx("MIX", 104, 1002, [trade(Bw, true, 3, 8e7), trade(Bw, false, 2, 5e7)]), // v1 netted this to 1 + 1
  tx("F", 106, 1003, [trade(FL, true, 0.25, 6e6)]), tx("late", 200, 1040, [trade(A, true, 1, 2e7)])];
const m = b58(MINT);
test("pump.fun's own events: every swap separately, creation found, mixed transaction NOT netted", () => {
  assert.equal(eventsOf(TXS[2]).length, 2); const ct = chainTrades(TXS, { mint: m }); assert.ok(ct.complete); assert.equal(ct.create.sig, "C");
  const mix = ct.trades.filter((x) => x.sig === "MIX"); assert.equal(mix.length, 2); assert.equal(mix[0].sol, 3); assert.equal(mix[1].sol, 2); assert.equal(mix[1].buy, false);
});
test("compare: event-by-event matching, two buyers in one transaction are not a wrong wallet, missed/late counted, same ledger function both sides", () => {
  const ct = chainTrades(TXS, { mint: m });
  const pp = [{ sig: "MIX", trader: b58(Bw), buy: true, sol: 3, tok: 8e7, at: 3000 }, { sig: "MIX", trader: b58(Bw), buy: false, sol: 2, tok: 5e7, at: 3000 }, { sig: "F", trader: "SOME_PDA", buy: true, sol: 0.25, tok: 6e6, at: 21000 }];
  const r = compare(ct, pp, { creator: b58(DEV) }); assert.equal(r.chain_events, 4); assert.equal(r.seen, 3); assert.equal(r.missed, 1); assert.equal(r.missed_when.s0_1, 1);
  assert.equal(r.timely, 2); assert.equal(r.wrong_user, 1); assert.equal(r.facts.same_slot, true); assert.ok(Math.abs(r.chain.inflow - (0.5 + 1 + 0.25)) < 1e-9);
});
test("no creation event → incomplete, left out", () => { const ct = chainTrades(TXS.slice(1), { mint: m }); assert.equal(compare(ct, [], { creator: "x" }).complete, false); });
