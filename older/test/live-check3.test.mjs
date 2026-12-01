// ChatGPT's check of 47769df (1 Dec 2026, NO-GO): each reproduction as a test, with mocks and throwaway keys only.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { generateKeyPairSync } from "node:crypto";
import { startLive, bootLive, cashSince } from "../src/live/wire.mjs";
import { MockExecutor, LiveController } from "../src/live/controller.mjs";
import { JupiterExecutor } from "../src/live/jupexec.mjs";
const M = "MintAAApump";
const paper = (id, o = {}) => ({ id, mint: M, families: ["HIT50-NOW"], fill: { t: 1 }, versions: [{ policy: "mode", status: "open", half: false, lastX: 1 }], ...o });
function mk() { const ex = new MockExecutor(), engine = { entries: new Map(), mode: "sleep" }, clk = { now: 1.8e9 };
  const L = startLive({ engine, dir: mkdtempSync(join(tmpdir(), "c3-")), makeExecutor: () => ex, clock: () => clk.now }); L.stop(); L.start(true); return { ex, engine, L, clk }; }

test("finding 2: one hand half-sale is ONE sale even when it confirms while its submit is still pending (was: 75% sold)", async () => {
  const { ex, engine, L } = mk(); const e = paper(1); engine.entries.set(1, e); await L.onFill(e); const tok = L.lc.inventory(M).tok;
  let release; const gate = new Promise((r) => (release = r)); const sub = ex.submit.bind(ex);
  ex.submit = async (order) => { const p = sub(order); await gate; return p; }; // the submit response is held back
  const pending = L.sell(M, 0.5); await new Promise((r) => setTimeout(r, 5));
  const o = L.lc.orders(M).at(-1); assert.equal(o.side, "sell"); ex.settle(o.id, "ok");
  const t1 = L.tick(); await new Promise((r) => setTimeout(r, 5)); // the sale confirms on the chain while the submit has not answered (the tick does not wait on that coin)
  release(); await pending; await t1; await L.tick(); await L.tick();
  assert.equal(ex.sent.filter((x) => x.side === "sell").length, 1, "one sale for one request"); assert.ok(Math.abs(L.lc.inventory(M).tok - tok / 2) <= 1, "half left");
  assert.equal(L.lc.db.prepare("SELECT state FROM hand").get().state, "done");
});
test("finding 3: a hand sale whose order fails LATER goes back to waiting and is sent again after the wait; gives up after 8 tries", async () => {
  const { ex, engine, L, clk } = mk(); const e = paper(1); engine.entries.set(1, e); await L.onFill(e); const tok = L.lc.inventory(M).tok;
  ex.next("unknown"); const r = await L.sell(M, 0.5); assert.equal(r.state, "sent");
  ex.settle(L.lc.orders(M).at(-1).id, "fail"); await L.tick(); assert.equal(L.lc.db.prepare("SELECT state FROM hand").get().state, "waiting", "back to waiting");
  await L.tick(); assert.equal(ex.sent.filter((x) => x.side === "sell").length, 1, "not straight away");
  clk.now += 6; await L.tick(); assert.equal(ex.sent.filter((x) => x.side === "sell").length, 2, "sent again after the wait");
  assert.ok(Math.abs(L.lc.inventory(M).tok - tok / 2) <= 1, "the request carried out once"); assert.equal(L.lc.db.prepare("SELECT state FROM hand").get().state, "done");
  // a coin that cannot be sold: tried 8 times, then given up (shown), never forever
  const { ex: x2, engine: g2, L: L2, clk: c2 } = mk(); const e2 = paper(1); g2.entries.set(1, e2); await L2.onFill(e2);
  for (let k = 0; k < 12; k++) x2.next("fail"); await L2.sell(M, 1); for (let k = 0; k < 12; k++) { c2.now += 130; await L2.tick(); }
  assert.equal(x2.sent.filter((x) => x.side === "sell").length, 8); assert.equal(L2.lc.db.prepare("SELECT state FROM hand").get().state, "dropped"); assert.ok(L2.lc.inventory(M).tok > 0);
});
test("point 7: GO LIVE (or PAPER) on the page is KEPT over a restart unless spec.start says otherwise", async () => {
  const dir = mkdtempSync(join(tmpdir(), "c3b-")), { publicKey, privateKey } = generateKeyPairSync("ed25519");
  writeFileSync(dir + "/bot-wallet.json", JSON.stringify([...privateKey.export({ format: "der", type: "pkcs8" }).subarray(-32), ...publicKey.export({ format: "der", type: "spki" }).subarray(-32)]));
  const engine = { entries: new Map(), mode: "sleep" }, spec = { on: true, rpc: "http://127.0.0.1:9/", start: null };
  let L = await bootLive({ engine, env: { LIVE_DIR: dir }, spec }); L.stop(); assert.equal(L.lc.standby, true); L.start(true); L.lc.close();
  L = await bootLive({ engine, env: { LIVE_DIR: dir }, spec }); L.stop(); assert.equal(L.lc.standby, false, "still live after the restart"); L.start(false); L.lc.close();
  L = await bootLive({ engine, env: { LIVE_DIR: dir }, spec }); L.stop(); assert.equal(L.lc.standby, true, "still paper after the restart"); L.lc.close();
});
test("finding 6: the balance counts only trades AFTER its chain slot (ChatGPT's case: an earlier-slot read cannot make room for a second buy)", () => {
  const lc = new LiveController({ executor: new MockExecutor(), clock: () => 1.8e9 }); const ins = lc.db.prepare("INSERT INTO orders (mint, side, by, state, t, done_t, sol_in, sol_spent, sol_out, slot, fee_sol) VALUES (?,?,?,?,?,?,?,?,?,?,0)");
  ins.run("A", "buy", "rule", "confirmed", 1.8e9 - 50, 1.8e9 - 40, 0.05, 0.05, null, 100); // landed at slot 100
  ins.run("A", "sell", "rule", "confirmed", 1.8e9 - 30, 1.8e9 - 20, null, null, 0.025, 200); // landed at slot 200
  assert.ok(Math.abs(cashSince(lc, 1.8e9 - 60, 150) - 0.025) < 1e-9, "read at slot 150: the buy is inside it, the sale is not");
  assert.ok(Math.abs(cashSince(lc, 1.8e9 - 10, 90) - -0.025) < 1e-9, "read at slot 90 (an older figure arriving late): BOTH trades are added, whatever the local clock says");
  assert.equal(cashSince(lc, 1.8e9 - 60, 250), 0, "read at slot 250: both inside it");
  ins.run("B", "buy", "rule", "confirmed", 1.8e9 - 5, 1.8e9 - 4, 0.05, 0.05, null, null); // no slot (no receipt): taken as not yet in the balance
  assert.ok(Math.abs(cashSince(lc, 1.8e9 - 60, 250) - -0.05) < 1e-9);
});

// ── the executor's expiry (finding 4) ──
const RPC = "https://rpc.test/";
const wfile = () => { const { publicKey, privateKey } = generateKeyPairSync("ed25519"); const f = join(mkdtempSync(join(tmpdir(), "w-")), "w.json");
  writeFileSync(f, JSON.stringify([...privateKey.export({ format: "der", type: "pkcs8" }).subarray(-32), ...publicKey.export({ format: "der", type: "spki" }).subarray(-32)])); return f; };
const { loadWallet } = await import("../src/live/signer.mjs");
function ex({ statuses, execute, valid = false, history = [], txs = {} }) { const calls = [], w = loadWallet(wfile());
  const f = async (url, init) => { if (url === RPC) { const b = JSON.parse(init.body); calls.push(b.method); const h = { getSignatureStatuses: statuses, isBlockhashValid: () => ({ value: valid }), getSignaturesForAddress: (p) => (typeof history === "function" ? history(p) : history), getTransaction: (p) => txs[p[0]] ?? null }[b.method];
      const out = typeof h === "function" ? h(b.params) : h; if (out instanceof Error) return { ok: true, status: 200, text: async () => JSON.stringify({ error: { message: out.message } }) }; return { ok: true, status: 200, text: async () => JSON.stringify({ result: out ?? null }) }; }
    calls.push("execute"); const r = typeof execute === "function" ? execute() : execute; if (r instanceof Error) throw r; return { ok: true, status: 200, text: async () => JSON.stringify(r) }; };
  return { e: new JupiterExecutor({ wallet: w, fetchImpl: f, rpc: RPC, chainWaitMs: 0 }), calls, w }; }
const PAY = (o = {}) => JSON.stringify({ t: 1.8e9, signedTransaction: "AA==", requestId: "R", blockhash: "H", mine: "MINE", mint: M, side: "buy", ...o });
test("finding 4: chain status read fails + Jupiter unavailable + blockhash dead → NOT final (it may already have landed)", async () => {
  const { e } = ex({ statuses: new Error("rpc down"), execute: new Error("unavailable") });
  const s = await e.status("S".repeat(88), 1, PAY()); assert.equal(s.final, false, JSON.stringify(s));
});
test("finding 4: known id, blockhash dead, the chain read AFTER expiry has nothing → final; the read failing → not final", async () => {
  const a = ex({ statuses: { value: [null] }, execute: new Error("unavailable") }); assert.equal((await a.e.status("S".repeat(88), 1, PAY())).final, true);
  let n = 0; const b = ex({ statuses: () => (++n === 1 ? { value: [null] } : new Error("rpc down")), execute: new Error("unavailable") }); assert.equal((await b.e.status("S".repeat(88), 1, PAY())).final, false);
});
test("finding 4: an id learnt from Jupiter's retry is KEPT even when its receipt cannot be read", async () => {
  const { e } = ex({ statuses: { value: [null] }, execute: { status: "Success", signature: "J".repeat(88), outputAmountResult: "5" }, valid: true });
  const s = await e.status(null, 1, PAY()); assert.equal(s.state, "unknown"); assert.equal(s.sig, "J".repeat(88));
});
test("finding 4: id unknown — the wallet history search must reach back past the order to call it final; stopping short (5 full pages) is not final", async () => {
  const full = Array.from({ length: 1000 }, (_, i) => ({ signature: "H" + i, blockTime: 1.8e9 + 10 })); const txs = {}; for (const x of full) txs[x.signature] = { transaction: { signatures: [x.signature, "OTHER"] } };
  const a = ex({ statuses: { value: [null] }, execute: new Error("unavailable"), history: () => full, txs }); const s = await a.e.status(null, 1, PAY()); assert.equal(s.final, false, s.why);
  const b = ex({ statuses: { value: [null] }, execute: new Error("unavailable"), history: [{ signature: "Old", blockTime: 1.8e9 - 500 }] }); assert.equal((await b.e.status(null, 1, PAY())).final, true, "past the order's time: complete");
  const c = ex({ statuses: { value: [null] }, execute: new Error("unavailable"), history: new Error("rpc down") }); assert.equal((await c.e.status(null, 1, PAY())).final, false);
});

// ── the signer (finding 5) ──
const { signTx, parseTx, jupRoute, checkTx: checkTxF } = await import("../src/live/signer.mjs");
const B58 = "123456789" + "ABCDEFGHJKLMNPQRSTUVWXYZ" + "abcdefghijkmnopqrstuvwxyz", d58 = (s) => { let n = 0n; for (const c of s) n = n * 58n + BigInt(B58.indexOf(c)); return Buffer.from(n.toString(16).padStart(64, "0"), "hex"); };
const SYS = "11111111111111111111111111111111", TOK = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss" + "623VQ5DA", ATAP = "ATokenGPvbdGVxr1b2hvZbsiqW5" + "xWH25efTNsLJA8knL", JUP = "JUP6LkbZbjS1jKKwapdHNy74" + "zcZ3tLUZoi5QNyVTaV4", MEMO = "MemoSq4gqABAXKb96qnH8Tys" + "NcWxMyWCqXgDLGmfcHr", CB = "ComputeBudget" + "111111111111111111111111111111";
function tx(signers, others, ix, ver = 0x80) { const keys = [...signers, ...others], msg = [ver, signers.length, 0, 1, keys.length]; for (const k of keys) msg.push(...d58(k)); msg.push(...Buffer.alloc(32), ix.length);
  for (const x of ix) { msg.push(keys.indexOf(x.prog), x.acc.length, ...x.acc, x.data.length, ...x.data); } msg.push(0); return Buffer.concat([Buffer.from([signers.length]), Buffer.alloc(64 * signers.length), Buffer.from(msg)]).toString("base64"); }
const transfer = (lam) => { const b = Buffer.alloc(12); b.writeUInt32LE(2, 0); b.writeBigUInt64LE(BigInt(lam), 4); return [...b]; };
const route = (inAmount, quoted, slip = 50) => { const b = Buffer.alloc(59); Buffer.from("d19853937cfed8e90f", "hex").copy(b, 0); b.writeBigUInt64LE(BigInt(inAmount), 9); b.writeBigUInt64LE(BigInt(quoted), 17); b.writeUInt16LE(slip, 25); return [...b]; };
const OTHER = loadWallet(wfile()).address;
/** the bot's real buy of 30 Nov 22:33 UK, instruction for instruction (accounts 42/44 come from lookup tables, as on the chain) */
const realBuy = (me, { lam = 10_000_000, inAmount = lam, quoted = 2_895_819, slip = 50, extra = [], wsolOwner = 0, closeTo = 0 } = {}) => tx([me], [OTHER, SYS, ATAP, CB, JUP, TOK], [
  { prog: CB, acc: [], data: [2, 0x56, 0xe5, 3, 0] }, { prog: CB, acc: [], data: [3, 0xc8, 0x30, 1, 0, 0, 0, 0, 0] },
  { prog: ATAP, acc: [0, 1, wsolOwner, 42, 2, 6], data: [1] }, { prog: SYS, acc: [0, 1], data: transfer(lam) }, { prog: TOK, acc: [1], data: [17] },
  { prog: ATAP, acc: [0, 4, 0, 44, 2, 6], data: [1] }, { prog: JUP, acc: [0, 1, 4], data: route(inAmount, quoted, slip) }, { prog: TOK, acc: [1, closeTo, 0], data: [9] }, ...extra]);
test("finding 5: the real buy's shape is signed; the route's amounts are read as on the chain", () => {
  const w = loadWallet(wfile()), b = realBuy(w.address); assert.doesNotThrow(() => signTx(b, w, { maxLamportsOut: 15_000_000, side: "buy", inAmount: 10_000_000n, minOut: 2_800_000 }));
  const r = jupRoute(Buffer.from(route(10_000_000, 2_895_819))); assert.equal(r.inAmount, 10_000_000n); assert.equal(r.quotedOut, 2_895_819n); assert.equal(r.slippageBps, 50);
  // the real sale's route bytes, copied from the chain (30 Nov 22:33:57 UK): 2,895,835 tokens in, 9,983,984 lamports quoted, 50 bps
  const sale = jupRoute(Buffer.from("d19853937cfed8e909db2f2c0000000000" + "f05798000000000032000a00000002000000" + "cfb0d4235ecdf29ccbbd3c00000c000100" + "102700011a10270102", "hex")); assert.equal(sale.inAmount, 2_895_835n); assert.equal(sale.quotedOut, 9_983_984n); assert.equal(sale.slippageBps, 50);
});
test("finding 5: ChatGPT's transaction (25 transfers of 0.002 SOL + a Memo, no swap) is refused; so is an unsupported version, a Memo beside a real swap, and a swap that is not this order", () => {
  const w = loadWallet(wfile()), opt = { maxLamportsOut: 55_000_000, side: "buy", inAmount: 10_000_000n };
  const many = Array.from({ length: 25 }, () => ({ prog: SYS, acc: [0, 1], data: transfer(2_000_000) }));
  assert.throws(() => signTx(tx([w.address], [OTHER, SYS, MEMO], [...many, { prog: MEMO, acc: [], data: [104, 105] }]), w, opt), /refused to sign/);
  assert.throws(() => signTx(tx([w.address], [OTHER, SYS, JUP], [...many.slice(0, 2), { prog: JUP, acc: [0], data: route(10_000_000, 1) }]), w, opt), /small transfers of 0.004 SOL in all/, "loose transfers are summed");
  { const b = Buffer.from(realBuy(w.address), "base64"); b[1 + 64] = 0x81; assert.throws(() => signTx(b.toString("base64"), w, opt), /unsupported transaction version/); }
  assert.throws(() => signTx(realBuy(w.address, { extra: [{ prog: MEMO, acc: [], data: [1] }] }), w, opt), /not allowed/);
  assert.throws(() => signTx(realBuy(w.address, { inAmount: 20_000_000 }), w, opt), /not the 10000000 ordered/);
  assert.throws(() => signTx(realBuy(w.address, { quoted: 1000 }), w, { ...opt, minOut: 2_800_000 }), /minimum .* under/);
  assert.throws(() => signTx(realBuy(w.address, { slip: 5000 }), w, opt), /slippage/);
  assert.throws(() => signTx(realBuy(w.address, { wsolOwner: 1 }), w, opt), /does not create for the bot wallet|someone else/);
  assert.throws(() => signTx(realBuy(w.address, { closeTo: 1 }), w, opt), /closed to someone else/);
  assert.throws(() => signTx(realBuy(w.address, { extra: [{ prog: TOK, acc: [1, 1, 0], data: [3, 1, 0, 0, 0, 0, 0, 0, 0] }] }), w, opt), /token transfer outside the swap/);
  assert.throws(() => signTx(realBuy(w.address, { extra: [{ prog: JUP, acc: [0], data: route(10_000_000, 1) }] }), w, opt), /more than one swap/);
});

test("LIVE = PAPER (owner 1 Dec 08:26 UK): with books '*' every paper WALLET buy in any mode is bought for real; research and a buy with no wallet row are not; one position per coin", async () => {
  const ex = new MockExecutor(), engine = { entries: new Map(), mode: "trench" };
  const L = startLive({ engine, dir: mkdtempSync(join(tmpdir(), "c3p-")), makeExecutor: () => ex, limits: { books: ["*"], modes: ["sleep", "surf", "trench"], stake_sol: 0.05, max_positions: 20, max_open_sol: 1, daily_loss_sol: 0.3 } }); L.stop(); L.start(true);
  await L.onFill(paper(1, { mint: "A", families: ["NEW-5M"] })); engine.mode = "surf"; await L.onFill(paper(2, { mint: "B", families: ["HIT100-NOW"] })); engine.mode = "sleep"; await L.onFill(paper(3, { mint: "C", families: ["BACK50"] }));
  await L.onFill(paper(4, { mint: "D", research: { why: "x" } })); await L.onFill(paper(5, { mint: "E", versions: [{ policy: "trail", status: "open" }] })); await L.onFill(paper(6, { mint: "A", families: ["NEW-10M"] }));
  assert.deepEqual(L.lc.positions().map((p) => p.mint).sort(), ["A", "B", "C"]); assert.equal(ex.sent.length, 3);
});
test("TRANSACTION SPEED (owner 1 Dec 08:31 UK): every confirmed order in the live ledger carries how long it took (order made → confirmed)", async () => {
  const { engine, L, clk } = mk(); L.lc._meta("first_start", { t: 1 }); const e = paper(1); engine.entries.set(1, e); await L.onFill(e); await L.sell(M, 1);
  const t = L.view().trades[0]; assert.equal(t.orders.length, 2); for (const o of t.orders) assert.equal(typeof o.secs, "number");
});
test("the signer reads Jupiter's second route form (bb64facc31c4af14, a real reply of 1 Dec 08:47 UK): amounts match the reply", () => {
  const d = Buffer.from("bb64facc31c4af14" + "80f0fa0200000000" + "d9fd132f2e000000" + "39070a00000001000000c10110270001", "hex"), r = jupRoute(d);
  assert.equal(r.inAmount, 50_000_000n); assert.equal(r.quotedOut, 198_358_334_937n); assert.equal(r.slippageBps, 1849);
  const d2 = Buffer.from("bb64facc31c4af14" + "002d310100000000" + "f8d92d0613000000" + "39070a00000001000000c10110270001", "hex"); assert.equal(jupRoute(d2).inAmount, 20_000_000n); assert.equal(jupRoute(d2).quotedOut, 81_708_046_840n);
  assert.equal(jupRoute(Buffer.from("aa64facc31c4af14" + "00".repeat(32), "hex")), null, "an unknown form is not read as a route");
});

// ── ChatGPT's check of 56ed5f1 ──
test("56ed5f1 finding 2: the reserve holds with many buys in flight (ChatGPT's case: 0.3489 SOL, buys pending, each costing up to 0.0535)", async () => {
  const ex = new MockExecutor(), lc = new LiveController({ executor: ex, clock: () => 1.8e9, limits: { stake_sol: 0.05, max_positions: 20, max_open_sol: 1, daily_loss_sol: 1, standby: false } }); lc.ready = true;
  let n = 0; for (let k = 0; k < 10; k++) { ex.next("unknown"); const r = await lc.buy({ mint: "M" + k, book: "HIT50-NOW", mode: "sleep", walletSol: 0.3489, valueOf: () => 0.05 }); if (["unknown", "submitted"].includes(r.state)) n++; }
  assert.ok(0.3489 - n * 0.0535 >= 0.03, `${n} buys in flight would leave ${(0.3489 - n * 0.0535).toFixed(4)} SOL`); assert.equal(n, 5);
});
test("56ed5f1 finding 3: one coin's slow recovery does not hold up another coin's exit", async () => {
  const { ex, engine, L } = mk(); const a = paper(1, { mint: "A" }), b = paper(2, { mint: "B" }); engine.entries.set(1, a); engine.entries.set(2, b);
  await L.onFill(a); ex.next("unknown"); await L.onFill(b); const bo = L.lc.orders("B")[0];
  const st = ex.status.bind(ex); let hang; const gate = new Promise((r) => (hang = r)); ex.status = async (sig, id) => { if (id === bo.id) await gate; return st(sig, id); };
  a.versions[0].status = "closed"; const t = L.tick(); await new Promise((r) => setTimeout(r, 20));
  assert.equal(L.lc.inventory("A").tok, 0, "A sold while B's recovery is still waiting"); hang(); await t;
});
test("56ed5f1 finding 4: a failed trade whose receipt is not readable yet is counted at the fee cap, then corrected from the chain — never a silent 0", async () => {
  const ex = new MockExecutor(); let readable = false; ex.receipt = async () => (readable ? { fee_sol: 0.001, slot: 9 } : null);
  const lc = new LiveController({ executor: ex, clock: () => 1.8e9, limits: { standby: false } }); lc.ready = true;
  ex.next("unknown"); const r = await lc.buy({ mint: M, book: "HIT50-NOW", mode: "sleep", valueOf: () => 0.02 }); lc.db.prepare("UPDATE orders SET sig='S1' WHERE id=?").run(r.id);
  lc._settle(r.id, { state: "failed", sig: "S1", fee_sol: null, why: "failed on chain" }); let o = lc.orders(M)[0]; assert.equal(o.fee_pending, 1); assert.equal(o.fee_sol, 0.003); assert.ok(lc.dayLoss() >= 0.003);
  await lc.backfillFees(); assert.equal(lc.orders(M)[0].fee_pending, 1, "still unreadable: still pending"); readable = true; await lc.backfillFees(); o = lc.orders(M)[0]; assert.equal(o.fee_pending, 0); assert.equal(o.fee_sol, 0.001);
});
test("56ed5f1 finding 6: a hand sale given up after 8 tries is an ALERT on the LIVE page until he presses seen", async () => {
  const { ex, engine, L, clk } = mk(); const e = paper(1); engine.entries.set(1, e); await L.onFill(e);
  for (let k = 0; k < 12; k++) ex.next("fail"); await L.sell(M, 1); for (let k = 0; k < 12; k++) { clk.now += 130; await L.tick(); }
  const al = L.view().alerts; assert.equal(al.length, 1); assert.match(al[0].why, /given up/); L.ack("hand", al[0].id); assert.equal(L.view().alerts.length, 0);
});

// ── 56ed5f1 finding 5: the REAL Jupiter transaction, and ChatGPT's two changes to it ──
import { readFileSync } from "node:fs";
test("56ed5f1 finding 5: Jupiter's real buy (route_v2, lookup tables resolved) passes; the same transaction paying into another account, or buying another mint, is refused", () => {
  const fx = JSON.parse(readFileSync(new URL("./fixtures/jup-buy-route-v2.json", import.meta.url), "utf8")), J = (a) => a.join("");
  const mint = J(fx.mint), wallet = J(fx.wallet), tx = Buffer.from(J(fx.tx), "base64"), loaded = fx.loaded.map(J), WS = "So111111111111111111" + "11111111111111111111112";
  const t = parseTx(tx), opt = { address: wallet, maxLamportsOut: 55_000_000, side: "buy", inAmount: 50_000_000n, inMint: WS, outMint: mint, loaded };
  assert.equal(checkTxF(t, opt), null, "the real transaction passes every check");
  assert.match(checkTxF(t, { ...opt, loaded: null }), /unresolved mint/, "lookup tables not read: refused");
  assert.match(checkTxF(t, { ...opt, outMint: WS.replace("2", "3") }), /buys/, "another mint expected: refused");
  const route = t.ix.find((x) => jupRoute(Buffer.from(x.data))), pos = tx.indexOf(Buffer.from(route.acc));
  { const b = Buffer.from(tx); b[pos + 2] = route.acc[1]; assert.match(checkTxF(parseTx(b), opt), /not shown to be the bot wallet's/, "destination account changed"); }
  { const b = Buffer.from(tx); b[pos + 4] = route.acc[3]; assert.match(checkTxF(parseTx(b), opt), /buys .*not/, "output mint changed"); }
  { const b = Buffer.from(tx); b[pos + 0] = route.acc[1]; assert.match(checkTxF(parseTx(b), opt), /authority/, "authority changed"); }
});
test("the bot's two REAL swaps of 30 Nov (shared_accounts_route_v2) pass the new checks: the buy as a buy of JUP, the sale as a sale of JUP into wrapped SOL", () => {
  const fx = JSON.parse(readFileSync(new URL("./fixtures/real-swaps-30nov.json", import.meta.url), "utf8")), J = (a) => a.join(""), WS = "So111111111111111111" + "11111111111111111111112", jup = J(fx.jup), wallet = J(fx.wallet);
  const b = parseTx(Buffer.from(J(fx.buy.raw), "base64")), s = parseTx(Buffer.from(J(fx.sell.raw), "base64"));
  assert.equal(checkTxF(b, { address: wallet, maxLamportsOut: 15_000_000, side: "buy", inAmount: 10_000_000n, inMint: WS, outMint: jup, loaded: fx.buy.loaded.map(J) }), null);
  assert.equal(checkTxF(s, { address: wallet, maxLamportsOut: 5_000_000, side: "sell", inAmount: 2_895_835n, inMint: jup, outMint: WS, loaded: fx.sell.loaded.map(J) }), null);
  assert.match(checkTxF(s, { address: wallet, maxLamportsOut: 5_000_000, side: "sell", inAmount: 2_895_835n, inMint: WS, outMint: jup, loaded: fx.sell.loaded.map(J) }), /sells/, "the sale is not a buy");
});
test("a re-buy into the coin's token account that already exists (no create in the transaction) is signed only when the chain says that account is the wallet's, for that mint", () => {
  const fx = JSON.parse(readFileSync(new URL("./fixtures/jup-buy-route-v2.json", import.meta.url), "utf8")), J = (a) => a.join("");
  const mint = J(fx.mint), wallet = J(fx.wallet), loaded = fx.loaded.map(J), WS = "So111111111111111111" + "11111111111111111111112";
  const t = parseTx(Buffer.from(J(fx.tx), "base64")); const route = t.ix.find((x) => jupRoute(Buffer.from(x.data))), dst = route.acc[2];
  t.ix = t.ix.filter((x) => !(x.program === "ATokenGPvbdGVxr1b2hvZbsiqW5" + "xWH25efTNsLJA8knL" && x.acc[1] === dst)); // as Jupiter sends it when the account exists
  const opt = { address: wallet, maxLamportsOut: 55_000_000, side: "buy", inAmount: 50_000_000n, inMint: WS, outMint: mint, loaded };
  assert.match(checkTxF(t, opt), /not shown to be the bot wallet's/);
  assert.equal(checkTxF(t, { ...opt, ownAccounts: [t.keys[dst]] }), null);
  assert.match(checkTxF(t, { ...opt, ownAccounts: ["SomeoneElse"] }), /not shown/);
});
test("LIVE = THE PAPER WALLET: only a coin's FIRST buy (or a BACK buy) is bought for real — NEW-10M / 15M / 20M buying the same coin later are not", async () => {
  const ex = new MockExecutor(), engine = { entries: new Map(), mode: "sleep" };
  const L = startLive({ engine, dir: mkdtempSync(join(tmpdir(), "c3w-")), makeExecutor: () => ex, limits: { books: ["*"], modes: ["sleep", "surf", "trench"], stake_sol: 0.05, max_positions: 20, max_open_sol: 1, daily_loss_sol: 1 } }); L.stop(); L.start(true);
  const a = paper(1, { mint: "J", families: ["NEW-5M"] }); engine.entries.set(1, a); await L.onFill(a); a.versions[0].status = "closed"; await L.tick(); assert.equal(L.lc.inventory("J").tok, 0);
  const b = paper(2, { mint: "J", families: ["NEW-10M"] }); engine.entries.set(2, b); await L.onFill(b); assert.equal(ex.sent.filter((x) => x.side === "buy").length, 1, "NEW-10M's later buy of the same coin: not the wallet's");
  const c = paper(3, { mint: "J", families: ["BACK50"] }); engine.entries.set(3, c); await L.onFill(c); assert.equal(ex.sent.filter((x) => x.side === "buy").length, 2, "a BACK buy is the wallet's");
});
test("wallet check (1 Dec 13:10 UK): a coin traded in the last minute is not compared, a difference must show on two reads, and a pause it made lifts itself once they agree", async () => {
  const realFetch = globalThis.fetch; let tok = 0, sol = 0.3;
  globalThis.fetch = async (u, init) => { const b = JSON.parse(init.body); const r = b.method === "getBalance" ? { context: { slot: 1 }, value: sol * 1e9 } : { value: tok && String(b.params?.[1]?.programId).startsWith("Tokenkeg") ? [{ account: { data: { parsed: { info: { mint: "A", tokenAmount: { amount: String(tok) } } } } } }] : [] }; return { json: async () => ({ result: r }) }; };
  try { const ex = new MockExecutor(), engine = { entries: new Map(), mode: "sleep" };
    const L = startLive({ engine, dir: mkdtempSync(join(tmpdir(), "c3m-")), makeExecutor: () => ex, rpc: "http://rpc.test/", address: "W" }); L.stop(); L.start(true); await new Promise((r) => setTimeout(r, 20));
    const e = paper(1, { mint: "A" }); engine.entries.set(1, e); await L.onFill(e); await new Promise((r) => setTimeout(r, 20));
    assert.equal(L.lc.paused, false, "the read straight after the buy (wallet 0) does not pause");
    L.lc.db.prepare("UPDATE orders SET done_t = done_t - 120").run(); // a minute later, still 0 in the wallet
    await L.balanceNow(); assert.equal(L.lc.paused, false, "one read is not enough"); await L.balanceNow(); assert.equal(L.lc.paused, true, "two reads in a row: paused");
    tok = L.lc.inventory("A").tok; await L.balanceNow(); assert.equal(L.lc.paused, false, "they agree again: resumed by itself");
    L.pause(true); tok = 0; await L.balanceNow(); await L.balanceNow(); tok = L.lc.inventory("A").tok; await L.balanceNow(); assert.equal(L.lc.paused, true, "his own pause is never lifted");
  } finally { globalThis.fetch = realFetch; }
});
test("market cap bought → sold (owner 1 Dec 14:06 UK): the paper buy's market cap moved by the real price change", async () => {
  const { ex, engine, L } = mk(); L.lc._meta("first_start", { t: 1 }); const e = paper(1, { signalMc: 40000 }); engine.entries.set(1, e); await L.onFill(e);
  ex.next("ok", { px: 1.2 }); await L.sell(M, 1); const t = L.view().trades[0];
  assert.equal(t.mc_buy, 40000); assert.ok(Math.abs(t.mc_pct - 20) < 0.2, String(t.mc_pct)); assert.ok(Math.abs(t.mc_sold - 48000) < 100, String(t.mc_sold));
});
test("5ec2826 finding 1: a queued hand sale of a position sold out meanwhile is closed — it never sells the NEXT position in the same coin", async () => {
  const ex = new MockExecutor(), engine = { entries: new Map(), mode: "sleep" };
  const L = startLive({ engine, dir: mkdtempSync(join(tmpdir(), "c3h-")), makeExecutor: () => ex, limits: { books: ["*"], modes: ["sleep"], stake_sol: 0.05, max_positions: 20, max_open_sol: 1, daily_loss_sol: 1 } }); L.stop(); L.start(true);
  const a = paper(1, { families: ["HIT50-NOW"] }); engine.entries.set(1, a); await L.onFill(a);
  a.versions[0].status = "closed"; ex.next("unknown"); await L.tick(); const sale = L.lc.orders(M).at(-1); assert.equal(sale.side, "sell");
  const q = await L.onHand(1, 0.5); assert.equal(q.queued, true, "queued behind the open sale");
  ex.settle(sale.id, "ok"); await L.tick(); assert.equal(L.lc.inventory(M).tok, 0);
  const b = paper(2, { families: ["BACK50"] }); engine.entries.set(2, b); await L.onFill(b); const tok = L.lc.inventory(M).tok; assert.ok(tok > 0, "the new position");
  await L.tick(); await L.tick(); assert.equal(L.lc.inventory(M).tok, tok, "the new position is untouched"); assert.equal(L.lc.db.prepare("SELECT state FROM hand").get().state, "dropped");
});
test("5ec2826 finding 2: the reserve covers everything the signer lets a buy cost (stake + 0.0075)", async () => {
  const ex = new MockExecutor(), lc = new LiveController({ executor: ex, clock: () => 1.8e9, limits: { stake_sol: 0.05, max_positions: 20, max_open_sol: 1, daily_loss_sol: 1, standby: false } }); lc.ready = true;
  assert.match((await lc.buy({ mint: "Z", book: "HIT50-NOW", mode: "sleep", walletSol: 0.0861, valueOf: () => 0.05 })).why || "", /reserve/, "ChatGPT's 0.0861 case is refused (0.0861 − 0.0575 < 0.03)");
  let n = 0; for (let k = 0; k < 10; k++) { ex.next("unknown"); const r = await lc.buy({ mint: "N" + k, book: "HIT50-NOW", mode: "sleep", walletSol: 0.3489, valueOf: () => 0.05 }); if (["unknown", "submitted"].includes(r.state)) n++; }
  assert.ok(0.3489 - n * 0.0571 >= 0.03, `${n} buys at the most each may cost leave ${(0.3489 - n * 0.0571).toFixed(4)}`);
});
test("the 85% floor is OFF unless limits.floor is true (owner 1 Dec 15:17 UK: just buy it)", async () => {
  const { ex, engine, L } = mk(); const e = paper(1, { fill: { t: 1, tok: 100, exec: "reconstructed-pool-state" } }); engine.entries.set(1, e); await L.onFill(e);
  assert.equal(ex.sent[0].min_tok, null);
});
test("wallet check (1 Dec 23:17 UK): dust of a token the bot never traded (USDC 159 raw) is listed as foreign and never pauses buying; a traded coin left over still does", async () => {
  const realFetch = globalThis.fetch; let held = [];
  globalThis.fetch = async (u, init) => { const b = JSON.parse(init.body); const r = b.method === "getBalance" ? { context: { slot: 1 }, value: 0.3e9 } : { value: String(b.params?.[1]?.programId).startsWith("Tokenkeg") ? held.map(([mint, amount]) => ({ account: { data: { parsed: { info: { mint, tokenAmount: { amount: String(amount) } } } } } })) : [] }; return { json: async () => ({ result: r }) }; };
  try { const ex = new MockExecutor(), engine = { entries: new Map(), mode: "sleep" };
    const L = startLive({ engine, dir: mkdtempSync(join(tmpdir(), "c3f-")), makeExecutor: () => ex, rpc: "http://rpc.test/", address: "W" }); L.stop(); L.start(true); await new Promise((r) => setTimeout(r, 20));
    held = [["EPjFWdUSDC", 159]]; await L.balanceNow(); await L.balanceNow(); await L.balanceNow(); assert.equal(L.lc.paused, false, "foreign dust: not paused");
    const e = paper(1, { mint: "B" }); engine.entries.set(1, e); await L.onFill(e); e.versions[0].status = "closed"; await L.tick(); assert.equal(L.lc.inventory("B").tok, 0);
    L.lc.db.prepare("UPDATE orders SET done_t = done_t - 120").run(); held = [["EPjFWdUSDC", 159], ["B", 7]];
    await L.balanceNow(); await L.balanceNow(); assert.equal(L.lc.paused, true, "a coin the bot traded, still in the wallet after its sale: paused");
  } finally { globalThis.fetch = realFetch; }
});
