import { test } from "node:test"; import assert from "node:assert/strict"; import { EventEmitter } from "node:events";
import { Ledger } from "../src/flip/ledger.mjs";
const K = (n) => { const b = Buffer.alloc(32); b[0] = n; b[31] = 7; return b; };
const B58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz", b58 = (buf) => { let n = BigInt("0x" + buf.toString("hex")), s = ""; while (n > 0n) { s = B58[Number(n % 58n)] + s; n /= 58n; } for (const x of buf) { if (x === 0) s = "1" + s; else break; } return s; };
const MINT = K(1), CURVE = K(2), DEV = K(3), A = K(4), PUMP = "6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P";
const u64 = (v) => { const b = Buffer.alloc(8); b.writeBigUInt64LE(BigInt(Math.round(v))); return b; }, i64 = (v) => { const b = Buffer.alloc(8); b.writeBigInt64LE(BigInt(v)); return b; };
const trade = (user, buy, sol, tok) => "Program data: " + Buffer.concat([Buffer.from([189, 219, 127, 211, 78, 230, 97, 238]), MINT, u64(sol * 1e9), u64(tok * 1e6), Buffer.from([buy ? 1 : 0]), user, i64(1000), u64(31e9), u64(1.04e15), u64(0), u64(0), Buffer.alloc(32), u64(95), u64(0), DEV]).toString("base64");
const str = (s) => { const b = Buffer.from(s); const l = Buffer.alloc(4); l.writeUInt32LE(b.length); return Buffer.concat([l, b]); };
const create = "Program data: " + Buffer.concat([Buffer.from([27, 114, 169, 77, 222, 235, 99, 118]), str("N"), str("S"), str("u"), MINT, CURVE, DEV, DEV, i64(1000)]).toString("base64");
const tx = (sig, slot, logs) => ({ slot, blockTime: 1000, transaction: { signatures: [sig], message: { accountKeys: [] } }, meta: { err: null, logMessages: [`Program ${PUMP} invoke [1]`, ...logs, `Program ${PUMP} success`] } });
const TX = { C: tx("C", 100, [create, trade(DEV, true, 2, 6e7)]), P1: tx("P1", 101, [trade(A, true, 0.5, 1e7)]), S1: tx("S1", 105, [trade(A, false, 0.2, 4e6)]) };
class FakeWS extends EventEmitter { constructor() { super(); this.readyState = 1; this.sent = []; FakeWS.last = this; setImmediate(() => this.emit("open")); } send(m) { this.sent.push(JSON.parse(m)); } close() { this.readyState = 3; this.emit("close"); } }
const rpcFetch = (sigs) => async (u, o) => { const b = JSON.parse(o.body); let result = null;
  if (b.method === "getSlot") result = 102; if (b.method === "getSignaturesForAddress") result = sigs.map((s) => ({ signature: s, slot: TX[s].slot, err: null }));
  if (b.method === "getTransaction") result = TX[b.params[0]]; return { text: async () => JSON.stringify({ result }) }; };
const tick = () => new Promise((r) => setTimeout(r, 5));
test("prefix + stream merged in chain order, each transaction once, ready only after the creation is decoded", async () => {
  const evs = [], ready = []; const L = new Ledger({ WS: FakeWS, atlasUrl: "x", rpcUrl: "r", fetchImpl: rpcFetch(["S1", "P1", "C"].filter((s) => TX[s].slot <= 102)), onEvent: (m, e) => evs.push(e.sig + (e.buy ? "+" : "-")), onReady: (m, i) => ready.push(i) });
  L.start(); await tick(); L.watch({ mint: b58(MINT), curve: b58(CURVE), createSig: "C", t0: Date.now() }); const sub = FakeWS.last.sent[0]; assert.equal(sub.method, "transactionSubscribe");
  FakeWS.last.emit("message", JSON.stringify({ jsonrpc: "2.0", id: sub.id, result: 77 }));
  FakeWS.last.emit("message", JSON.stringify({ method: "transactionNotification", params: { subscription: 77, result: { signature: "S1", slot: 105, transaction: TX.S1 } } })); // streamed before the prefix is done → buffered
  FakeWS.last.emit("message", JSON.stringify({ method: "transactionNotification", params: { subscription: 77, result: { signature: "P1", slot: 101, transaction: TX.P1 } } })); // also in the prefix → once
  for (let i = 0; i < 20 && !ready.length; i++) await tick();
  assert.equal(ready.length, 1); assert.deepEqual(evs, ["C+", "P1+", "S1-"]); assert.equal(L.view().ready, 1);
});
test("a socket break before the prefix is done: never ready (not decidable)", async () => {
  const ready = []; const L = new Ledger({ WS: FakeWS, atlasUrl: "x", rpcUrl: "r", fetchImpl: rpcFetch(["C"]), onReady: () => ready.push(1) }); L.start(); await tick();
  L.watch({ mint: b58(MINT), curve: b58(CURVE), createSig: "C", t0: Date.now() }); const ws = FakeWS.last; ws.close(); ws.emit("message", JSON.stringify({ jsonrpc: "2.0", id: ws.sent[0].id, result: 9 }));
  for (let i = 0; i < 10; i++) await tick(); assert.equal(ready.length, 0); assert.equal(L.view().breaks, 1);
});
test("the launch missing from the index: retries, then not ready", async () => {
  const L = new Ledger({ WS: FakeWS, atlasUrl: "x", rpcUrl: "r", fetchImpl: rpcFetch([]) }); L.start(); await tick(); L.watch({ mint: b58(MINT), curve: b58(CURVE), createSig: "C", t0: Date.now() });
  const c = L.coins.get(b58(MINT)); c.broken = true; FakeWS.last.emit("message", JSON.stringify({ jsonrpc: "2.0", id: FakeWS.last.sent[0].id, result: 5 })); for (let i = 0; i < 10; i++) await tick(); assert.equal(c.ready, false);
});
test("barrier after the creation even when the launch was announced early; later trades from the stream", async () => {
  const evs = [], ready = []; const f = async (u, o) => { const b = JSON.parse(o.body); let result = null; if (b.method === "getSlot") result = 100; if (b.method === "getTransaction") result = TX[b.params[0]]; if (b.method === "getSignaturesForAddress") result = [{ signature: "C", slot: 100, err: null }]; return { text: async () => JSON.stringify({ result }) }; };
  const L = new Ledger({ WS: FakeWS, atlasUrl: "x", rpcUrl: "r", fetchImpl: f, onEvent: (m, e) => evs.push(e.sig), onReady: (m, i) => ready.push(i) }); L.start(); await tick();
  L.watch({ mint: b58(MINT), curve: b58(CURVE), createSig: "C", t0: Date.now() }); const ws = FakeWS.last; ws.emit("message", JSON.stringify({ jsonrpc: "2.0", id: ws.sent[0].id, result: 3 }));
  for (let i = 0; i < 20 && !ready.length; i++) await tick(); assert.equal(ready.length, 1); assert.equal(ready[0].barrier, 100);
  ws.emit("message", JSON.stringify({ method: "transactionNotification", params: { subscription: 3, result: { signature: "P1", slot: 101, transactionIndex: 9, transaction: TX.P1 } } })); await tick();
  assert.deepEqual(evs, ["C", "P1"]);
});
test("same-slot prefix returned newest-first is released in chain order (C, A, B)", async () => {
  const TA = tx("TA", 100, [trade(A, true, 0.1, 1e6)]), TB = tx("TB", 100, [trade(A, true, 0.2, 2e6)]); const all = { C: TX.C, TA, TB };
  const evs = [], ready = []; const f = async (u, o) => { const b = JSON.parse(o.body); let result = null; if (b.method === "getSlot") result = 100; if (b.method === "getTransaction") result = all[b.params[0]]; if (b.method === "getSignaturesForAddress") result = ["TB", "TA", "C"].map((s) => ({ signature: s, slot: 100, err: null })); return { text: async () => JSON.stringify({ result }) }; };
  const L = new Ledger({ WS: FakeWS, atlasUrl: "x", rpcUrl: "r", fetchImpl: f, onEvent: (m, e) => evs.push(e.sig), onReady: () => ready.push(1) }); L.start(); await tick();
  L.watch({ mint: b58(MINT), curve: b58(CURVE), createSig: "C", t0: Date.now() }); FakeWS.last.emit("message", JSON.stringify({ jsonrpc: "2.0", id: FakeWS.last.sent[0].id, result: 4 }));
  for (let i = 0; i < 20 && !ready.length; i++) await tick(); assert.deepEqual(evs, ["C", "TA", "TB"]);
});
test("a truncated transaction after readiness breaks the coin and tells the books", async () => {
  const breaks = [], ready = []; const f = async (u, o) => { const b = JSON.parse(o.body); let result = null; if (b.method === "getSlot") result = 100; if (b.method === "getTransaction") result = TX[b.params[0]]; if (b.method === "getSignaturesForAddress") result = [{ signature: "C", slot: 100, err: null }]; return { text: async () => JSON.stringify({ result }) }; };
  const L = new Ledger({ WS: FakeWS, atlasUrl: "x", rpcUrl: "r", fetchImpl: f, onReady: () => ready.push(1), onBreak: (m, w) => breaks.push(w) }); L.start(); await tick();
  L.watch({ mint: b58(MINT), curve: b58(CURVE), createSig: "C", t0: Date.now() }); const ws = FakeWS.last; ws.emit("message", JSON.stringify({ jsonrpc: "2.0", id: ws.sent[0].id, result: 6 })); for (let i = 0; i < 20 && !ready.length; i++) await tick();
  const T = tx("TR", 103, []); T.meta.logMessages.push("Log truncated"); ws.emit("message", JSON.stringify({ method: "transactionNotification", params: { subscription: 6, result: { signature: "TR", slot: 103, transaction: T } } }));
  assert.equal(breaks.length, 1); assert.equal(L.coins.get(b58(MINT)).broken, true);
});
