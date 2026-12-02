// THE REAL EXECUTOR'S PIECES WITHOUT THE NETWORK: the signer's checks and signature, and the Jupiter executor against a fake
// Jupiter (no key file from the droplet, no request leaves the machine).
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { generateKeyPairSync, verify, createPublicKey } from "node:crypto";
import { loadWallet, parseTx, checkTx, signTx } from "../src/live/signer.mjs";
import { JupiterExecutor } from "../src/live/jupexec.mjs";
import { LiveController } from "../src/live/controller.mjs";
import { SPL_TOKEN } from "../src/risk.mjs";
import { WSOL } from "../src/jupiter.mjs";
const B58 = "123456789" + "ABCDEFGHJKLMNPQRSTUVWXYZ" + "abcdefghijkmnopqrstuvwxyz", d58 = (s) => { let n = 0n; for (const c of s) n = n * 58n + BigInt(B58.indexOf(c)); return Buffer.from(n.toString(16).padStart(64, "0"), "hex"); };
const wfile = () => { const { publicKey, privateKey } = generateKeyPairSync("ed25519"); const f = join(mkdtempSync(join(tmpdir(), "w-")), "w.json");
  writeFileSync(f, JSON.stringify([...privateKey.export({ format: "der", type: "pkcs8" }).subarray(-32), ...publicKey.export({ format: "der", type: "spki" }).subarray(-32)]), { mode: 0o600 }); return f; };
const SYS = "11111111111111111111111111111111";
/** a v0 transaction: signers first, then other keys; ix = [{ prog, acc, data }] */
function tx(signers, others, ix) { const keys = [...signers, ...others], msg = [0x80, signers.length, 0, 1, keys.length]; for (const k of keys) msg.push(...d58(k)); msg.push(...Buffer.alloc(32), ix.length);
  for (const x of ix) { msg.push(keys.indexOf(x.prog), x.acc.length, ...x.acc, x.data.length, ...x.data); } msg.push(0); return Buffer.concat([Buffer.from([signers.length]), Buffer.alloc(64 * signers.length), Buffer.from(msg)]).toString("base64"); }
const transfer = (lam) => { const b = Buffer.alloc(12); b.writeUInt32LE(2, 0); b.writeBigUInt64LE(BigInt(lam), 4); return [...b]; };
const OTHER = loadWallet(wfile()).address, GAS = loadWallet(wfile()).address, DST = loadWallet(wfile()).address; // any other addresses; GAS stands in for Jupiter's gas payer (a second signer); DST = the account the swap pays into
const CB = "ComputeBudget" + "111111111111111111111111111111";
const DEX = "JUP6LkbZbjS1jKKwapdHNy74" + "zcZ3tLUZoi5QNyVTaV4"; // Jupiter's program (the only swap program the signer accepts)
const ATAP = "ATokenGPvbdGVxr1b2hvZbsiqW5" + "xWH25efTNsLJA8knL";
/** Jupiter's route instruction as the bot's real swaps carry it: name, 1 byte, in_amount, quoted_out_amount, slippage_bps, then the route */
const route = (inAmount, quoted = 123456, slip = 50) => { const b = Buffer.alloc(40); Buffer.from("d19853937cfed8e9", "hex").copy(b, 0); b[8] = 9; b.writeBigUInt64LE(BigInt(inAmount), 9); b.writeBigUInt64LE(BigInt(quoted), 17); b.writeUInt16LE(slip, 25); return [...b]; };
const MINT = loadWallet(wfile()).address; // a real-format address stands in for the coin
/** a swap like the real ones (shared_accounts_route_v2 roles): a BUY — our wrapped-SOL account created for us, our SOL wrapped into it, the coin's
 *  token account created for us, Jupiter's route from the one to the other, the wrapped SOL closed back to us; a SALE — our wrapped-SOL account
 *  created for us, the route from our coin account into it, closed to us */
const swapTx = (signers, lam, extra = [], { inAmount = lam, quoted = 123456, slip = 50, sell = false, mint = MINT } = {}) => { const me = signers.findIndex((k) => k !== GAS);
  const keys = [OTHER, DST, SYS, SPL_TOKEN, DEX, CB, ATAP, WSOL, mint], at = (k) => signers.length + keys.indexOf(k);
  const roles = (src, dst, sm, dm) => [at(DEX), me, src, src, dst, dst, at(sm), at(dm), at(SPL_TOKEN), at(SPL_TOKEN), at(DEX), at(DEX)];
  if (sell) return tx(signers, keys, [{ prog: ATAP, acc: [me, at(DST), me, at(WSOL), at(SYS), at(SPL_TOKEN)], data: [1] }, { prog: DEX, acc: roles(at(OTHER), at(DST), mint, WSOL), data: route(inAmount, quoted, slip) }, { prog: SPL_TOKEN, acc: [at(DST), me, me], data: [9] }, ...extra]);
  return tx(signers, keys, [{ prog: ATAP, acc: [me, at(OTHER), me, at(WSOL), at(SYS), at(SPL_TOKEN)], data: [1] }, { prog: SYS, acc: [me, at(OTHER)], data: transfer(lam) }, { prog: SPL_TOKEN, acc: [at(OTHER)], data: [17] },
    { prog: ATAP, acc: [me, at(DST), me, at(mint), at(SYS), at(SPL_TOKEN)], data: [1] }, { prog: DEX, acc: roles(at(OTHER), at(DST), WSOL, mint), data: route(inAmount, quoted, slip) }, { prog: SPL_TOKEN, acc: [at(OTHER), me, me], data: [9] }, ...extra]); };

test("the wallet file loads, its address matches, and the private half is never exposed", () => {
  const w = loadWallet(wfile()); assert.equal(w.address.length >= 43, true); assert.deepEqual(Object.keys(w).sort(), ["address", "pub", "sign"]);
});
test("signs at the wallet's own slot; the signature verifies; a gas payer's slot is left alone", () => {
  const w = loadWallet(wfile()), b = swapTx([GAS, w.address], 20_000_000);
  const s = signTx(b, w, { maxLamportsOut: 25_000_000 }), t = parseTx(Buffer.from(s.signed, "base64"));
  assert.ok(t.sigs[0].equals(Buffer.alloc(64)), "slot 0 (gas payer) untouched"); assert.ok(verify(null, t.msg, createPublicKey({ key: Buffer.concat([Buffer.from("302a300506032b6570032100", "hex"), w.pub]), format: "der", type: "spki" }), t.sigs[1]));
});
test("refuses: not a signer, too many signers, a transfer over the order, a non-transfer System instruction, a token authority change or approval", () => {
  const w = loadWallet(wfile()), opt = { maxLamportsOut: 25_000_000 };
  assert.throws(() => signTx(tx([OTHER], [w.address, SYS], []), w, opt), /not a signer/);
  assert.throws(() => signTx(tx([w.address, OTHER, GAS], [SYS], []), w, opt), /3 signers/);
  assert.throws(() => signTx(tx([w.address], [OTHER, SYS], [{ prog: SYS, acc: [0, 1], data: transfer(1_000_000_000) }]), w, opt), /more than this order allows|wrapped SOL/);
  assert.throws(() => signTx(tx([w.address], [OTHER, SYS], [{ prog: SYS, acc: [0, 1], data: [1, 0, 0, 0, ...Buffer.alloc(32)] }]), w, opt), /only transfers/);
  assert.throws(() => signTx(tx([w.address], [OTHER, SPL_TOKEN], [{ prog: SPL_TOKEN, acc: [1, 0], data: [6, 2, 1, ...Buffer.alloc(32)] }]), w, opt), /authority change/);
  assert.throws(() => signTx(tx([w.address], [OTHER, SPL_TOKEN], [{ prog: SPL_TOKEN, acc: [1, 1, 0], data: [4, 1, 0, 0, 0, 0, 0, 0, 0] }]), w, opt), /delegate approval/);
});

const fakeJup = (w, { exec = [{ status: "Success", signature: "S".padEnd(88, "x"), inputAmountResult: "20000000", outputAmountResult: "123456" }], order = {} } = {}) => { const calls = [];
  const f = async (url, init) => { calls.push([url, init?.method]); const u = new URL(url);
    if (u.pathname.endsWith("/order")) { const buy = u.searchParams.get("inputMint") === WSOL, amt = u.searchParams.get("amount");
      const body = { inputMint: u.searchParams.get("inputMint"), outputMint: u.searchParams.get("outputMint"), inAmount: amt, outAmount: "123456", feeBps: 50, priceImpactPct: "-0.001", requestId: "R1", taker: u.searchParams.get("taker"),
        transaction: swapTx([w.address], buy ? Number(amt) : 1_000_000, [], { inAmount: amt, sell: !buy, mint: buy ? u.searchParams.get("outputMint") : u.searchParams.get("inputMint") }), ...order };
      return { ok: true, status: 200, text: async () => JSON.stringify(body) }; }
    const r = exec.length > 1 ? exec.shift() : exec[0]; if (r instanceof Error) throw r; return { ok: true, status: 200, text: async () => JSON.stringify(r) }; };
  return { f, calls }; };


test("a real-path buy and sale through the controller: order → check → sign → journal → execute; tokens and SOL from Jupiter's reply", async () => {
  const w = loadWallet(wfile()), { f, calls } = fakeJup(w, { exec: [{ status: "Success", signature: "S1".padEnd(88, "x"), inputAmountResult: "20000000", outputAmountResult: "123456" }, { status: "Success", signature: "S2".padEnd(88, "x"), inputAmountResult: "123456", outputAmountResult: "21000000" }] });
  const lc = new LiveController({ executor: new JupiterExecutor({ wallet: w, fetchImpl: f }), clock: () => 1.8e9 }); await lc.reconcile();
  const b = await lc.buy({ mint: MINT, book: "HIT50-NOW", mode: "sleep" }); assert.equal(b.ok, true, b.why); assert.equal(lc.inventory(MINT).tok, 123456);
  assert.ok(lc.orders(MINT)[0].payload.includes("signedTransaction"), "the signed transaction is in the journal");
  const s = await lc.sell({ mint: MINT, by: "hand" }); assert.equal(s.ok, true, s.why); assert.equal(lc.inventory(MINT).tok, 0); assert.equal(lc.orders(MINT)[1].sol_out, 0.021);
  assert.ok(calls.some(([u]) => /taker=/.test(u)), "the order names the bot wallet as taker");
});
test("a reply that does not match the request is never signed or sent (and is a clean failure)", async () => {
  const w = loadWallet(wfile());
  for (const order of [{ inAmount: "999" }, { outputMint: "Other" }, { feeBps: 300 }, { transaction: undefined }]) { const { f, calls } = fakeJup(w, { order });
    const lc = new LiveController({ executor: new JupiterExecutor({ wallet: w, fetchImpl: f }), clock: () => 1.8e9 }); await lc.reconcile();
    const b = await lc.buy({ mint: MINT, book: "HIT50-NOW", mode: "sleep" }); assert.equal(b.state, "failed", JSON.stringify(order)); assert.equal(calls.filter(([u]) => /execute/.test(u)).length, 0, "nothing executed"); }
});
test("execute times out: unknown; asking again with the SAME signed transaction resolves it — no new order is made", async () => {
  const w = loadWallet(wfile()), { f, calls } = fakeJup(w, { exec: [new Error("timeout"), { status: "Success", signature: "S1".padEnd(88, "x"), inputAmountResult: "20000000", outputAmountResult: "500" }] });
  const lc = new LiveController({ executor: new JupiterExecutor({ wallet: w, fetchImpl: f }), clock: () => 1.8e9 }); await lc.reconcile();
  const b = await lc.buy({ mint: MINT, book: "HIT50-NOW", mode: "sleep" }); assert.equal(b.state, "unknown");
  assert.equal(await lc.resolve(b.id), "confirmed"); assert.equal(lc.inventory(MINT).tok, 500); assert.equal(calls.filter(([u]) => /\/order/.test(u)).length, 1, "one order only");
});
test("restart: an order journalled but never signed is closed as never sent; buys resume", async () => {
  const w = loadWallet(wfile()), path = join(mkdtempSync(join(tmpdir(), "lr-")), "l.db"), { f } = fakeJup(w);
  let lc = new LiveController({ path, executor: new JupiterExecutor({ wallet: w, fetchImpl: f }), clock: () => 1.8e9 }); lc.db.prepare("INSERT INTO orders (mint, side, by, book, sol_in, state, t) VALUES (?,?,?,?,?, 'planned', ?)").run(MINT, "buy", "rule", "HIT50-NOW", 0.02, 1.8e9); lc.close();
  lc = new LiveController({ path, executor: new JupiterExecutor({ wallet: w, fetchImpl: f }), clock: () => 1.8e9 + 5 }); assert.equal((await lc.reconcile()).ready, true); assert.match(lc.orders(MINT)[0].why, /never sent/);
});
test("a whole-process restart after a send that timed out: a NEW executor resolves it from the journal's signed transaction alone", async () => {
  const w = loadWallet(wfile()), path = join(mkdtempSync(join(tmpdir(), "lr2-")), "l.db");
  const a = fakeJup(w, { exec: [new Error("timeout")] }); let lc = new LiveController({ path, executor: new JupiterExecutor({ wallet: w, fetchImpl: a.f }), clock: () => 1.8e9 }); await lc.reconcile();
  const b = await lc.buy({ mint: MINT, book: "HIT50-NOW", mode: "sleep" }); assert.equal(b.state, "unknown"); lc.close();
  const z = fakeJup(w, { exec: [{ status: "Success", signature: "S9".padEnd(88, "x"), inputAmountResult: "20000000", outputAmountResult: "777" }] }); // a fresh process: nothing in memory
  lc = new LiveController({ path, executor: new JupiterExecutor({ wallet: w, fetchImpl: z.f }), clock: () => 1.8e9 + 60 }); const rc = await lc.reconcile();
  assert.equal(rc.ready, true); assert.equal(lc.inventory(MINT).tok, 777); assert.equal(z.calls.filter(([u]) => /\/order/.test(u)).length, 0, "no new order: only the same signed transaction asked about");
});

// ChatGPT final review (1 Dec 2026): each signer / executor point as a test
const cu = (k, v) => { const b = Buffer.alloc(k === 2 ? 5 : 9); b[0] = k; if (k === 2) b.writeUInt32LE(v, 1); else b.writeBigUInt64LE(BigInt(v), 1); return [...b]; };
test("signer: the SUM of System transfers is capped, the priority fee is capped, burns refused, a malformed transaction refused", () => {
  const w = loadWallet(wfile()), opt = { maxLamportsOut: 25_000_000 };
  assert.throws(() => signTx(swapTx([w.address], 15_000_000, [{ prog: SYS, acc: [0, 1], data: transfer(15_000_000) }]), w, { ...opt, maxLooseLamports: 20_000_000 }), /in all are more/);
  assert.throws(() => signTx(tx([w.address], [OTHER, SYS], [{ prog: SYS, acc: [0, 1], data: transfer(50_000_000) }]), w, { maxLamportsOut: 55_000_000 }), /wrapped SOL|not a swap/, "ChatGPT's case: an unrelated 0.05 SOL transfer inside the allowance is refused");
  assert.throws(() => signTx(tx([w.address], [OTHER], []), w, opt), /not a swap/);
  { const b = Buffer.from(tx([w.address], [OTHER], []), "base64"); assert.throws(() => signTx(b.subarray(0, b.length - 1).toString("base64"), w, opt), /malformed/, "v0 without its lookup-table count byte"); }
  assert.throws(() => signTx(swapTx([w.address], 1_000_000, [{ prog: CB, acc: [], data: cu(2, 1_400_000) }, { prog: CB, acc: [], data: cu(3, 5_000_000) }]), w, opt), /priority fee/);
  assert.doesNotThrow(() => signTx(swapTx([w.address], 1_000_000, [{ prog: CB, acc: [], data: cu(2, 300_000) }, { prog: CB, acc: [], data: cu(3, 100_000) }]), w, opt));
  assert.throws(() => signTx(tx([w.address], [OTHER, SPL_TOKEN], [{ prog: SPL_TOKEN, acc: [1, 1, 0], data: [8, 1, 0, 0, 0, 0, 0, 0, 0] }]), w, opt), /burn/);
  assert.throws(() => signTx(Buffer.from(tx([w.address], [OTHER], [])).subarray(0, 60).toString("base64"), w, opt));
});
test("signer: the transaction id is ours only when the wallet signs first; with Jupiter's gas payer first it is left for Jupiter's answer", () => {
  const w = loadWallet(wfile()); assert.ok(signTx(swapTx([w.address], 1000), w, { maxLamportsOut: 5000 }).txid); assert.equal(signTx(swapTx([GAS, w.address], 1000), w, { maxLamportsOut: 5000 }).txid, null);
});
const RPC = "https://rpc.test/";
const fakeAll = (w, { exec, chain = {}, order = {} } = {}) => { const j = fakeJup(w, { exec, order }); const calls = j.calls;
  const f = async (url, init) => { if (url === RPC) { const b = JSON.parse(init.body); calls.push(["rpc:" + b.method]); const r = b.method in chain ? chain[b.method] : b.method === "getTokenAccountsByOwner" ? { value: [] } /* a successful empty reply (2 Dec: a failed read now refuses) */ : undefined; const out = typeof r === "function" ? r(b.params) : r ?? null; return { ok: true, status: 200, text: async () => JSON.stringify({ result: out }) }; } return j.f(url, init); };
  return { f, calls }; };
const txMeta = (w, { solDelta, tokDelta, fee = 5000, err = null, mint = MINT }) => ({ meta: { err, fee, preBalances: [1e9], postBalances: [1e9 + solDelta * 1e9], preTokenBalances: [{ owner: w.address, mint, uiTokenAmount: { amount: "0" } }], postTokenBalances: [{ owner: w.address, mint, uiTokenAmount: { amount: String(tokDelta) } }] }, transaction: { message: { accountKeys: [{ pubkey: w.address }] } } });
test("executor: a success is read back from the chain — real tokens, real SOL spent (fees + deposit), real fee; the journal keeps Jupiter's real tx id", async () => {
  const w = loadWallet(wfile()), sig = "Q".repeat(88), { f } = fakeAll(w, { exec: [{ status: "Success", signature: sig, inputAmountResult: "20000000", outputAmountResult: "123456" }], chain: { getTransaction: () => txMeta(w, { solDelta: -0.0222, tokDelta: 123000 }) } });
  const lc = new LiveController({ executor: new JupiterExecutor({ wallet: w, fetchImpl: f, rpc: RPC, chainWaitMs: 0 }), clock: () => 1.8e9 }); await lc.reconcile();
  const b = await lc.buy({ mint: MINT, book: "HIT50-NOW", mode: "sleep" }); assert.equal(b.ok, true, b.why); const o = lc.orders(MINT)[0];
  assert.equal(lc.inventory(MINT).tok, 123000, "the tokens that arrived"); assert.ok(Math.abs(lc.inventory(MINT).cost - 0.0222) < 1e-12, "what really left the wallet"); assert.equal(o.sig, sig); assert.equal(o.chain, 1);
});
test("executor: Jupiter says success but the chain says it failed → failed, with the fee", async () => {
  const w = loadWallet(wfile()), { f } = fakeAll(w, { exec: [{ status: "Success", signature: "Z".repeat(88), outputAmountResult: "5" }], chain: { getTransaction: () => txMeta(w, { solDelta: -0.000005, tokDelta: 0, err: { InstructionError: [2, "x"] } }) } });
  const lc = new LiveController({ executor: new JupiterExecutor({ wallet: w, fetchImpl: f, rpc: RPC, chainWaitMs: 0 }), clock: () => 1.8e9 }); await lc.reconcile();
  const b = await lc.buy({ mint: MINT, book: "HIT50-NOW", mode: "sleep" }); assert.equal(b.state, "failed"); assert.equal(lc.inventory(MINT), null); assert.ok(lc.orders(MINT)[0].fee_sol > 0);
});
test("executor: an unknown order whose blockhash expired and that is nowhere on the chain becomes final → expired; nothing new is sent", async () => {
  const w = loadWallet(wfile()), { f, calls } = fakeAll(w, { exec: [new Error("timeout")], chain: { getSignatureStatuses: { value: [null] }, isBlockhashValid: { value: false }, getSignaturesForAddress: [] } });
  const lc = new LiveController({ executor: new JupiterExecutor({ wallet: w, fetchImpl: f, rpc: RPC, chainWaitMs: 0 }), clock: () => 1.8e9 + 200 }); await lc.reconcile();
  const b = await lc.buy({ mint: MINT, book: "HIT50-NOW", mode: "sleep" }); assert.equal(b.state, "unknown"); assert.equal(await lc.resolve(b.id), "expired");
  assert.equal(calls.filter(([u]) => /\/order/.test(u)).length, 1);
});
test("executor: refuses a reply missing a field, a buy with price impact over 10%, and a buy far worse than the paper price", async () => {
  const w = loadWallet(wfile());
  for (const [order, extra] of [[{ inputMint: undefined }, {}], [{ requestId: undefined }, {}], [{ priceImpactPct: "0.25" }, {}], [{}, { min_tok: 200000 }]]) { const { f, calls } = fakeJup(w, { order });
    const lc = new LiveController({ executor: new JupiterExecutor({ wallet: w, fetchImpl: f, maxImpactPct: 10 }), clock: () => 1.8e9 }); await lc.reconcile();
    const b = await lc.buy({ mint: MINT, book: "HIT50-NOW", mode: "sleep", ...extra }); assert.equal(b.state, "failed", JSON.stringify(order) + JSON.stringify(extra)); assert.equal(calls.filter(([u]) => /execute/.test(u)).length, 0); }
});
test("ChatGPT re-check: Jupiter 'Success' but the chain receipt can't be read → stays OPEN (never a confirmed fill on Jupiter's word alone)", async () => {
  const w = loadWallet(wfile()), { f } = fakeAll(w, { exec: [{ status: "Success", signature: "Y".repeat(88), outputAmountResult: "500" }], chain: { getTransaction: null } });
  const lc = new LiveController({ executor: new JupiterExecutor({ wallet: w, fetchImpl: f, rpc: RPC, chainWaitMs: 0 }), clock: () => 1.8e9 }); await lc.reconcile();
  const b = await lc.buy({ mint: MINT, book: "HIT50-NOW", mode: "sleep" }); assert.notEqual(lc.orders(MINT)[0].state, "confirmed"); assert.equal(lc.inventory(MINT), null); assert.ok(lc.orders(MINT)[0].sig, "its id is kept");
});
test("ChatGPT re-check: a chain receipt with NO tokens received → the buy is failed (its SOL counted lost), not a 0-token position", async () => {
  const w = loadWallet(wfile()), { f } = fakeAll(w, { exec: [{ status: "Success", signature: "X".repeat(88), outputAmountResult: "500" }], chain: { getTransaction: () => txMeta(w, { solDelta: -0.05, tokDelta: 0 }) } });
  const lc = new LiveController({ executor: new JupiterExecutor({ wallet: w, fetchImpl: f, rpc: RPC, chainWaitMs: 0 }), clock: () => 1.8e9 }); await lc.reconcile();
  const b = await lc.buy({ mint: MINT, book: "HIT50-NOW", mode: "sleep" }); assert.equal(b.state, "failed"); assert.equal(lc.inventory(MINT), null); assert.ok(lc.orders(MINT)[0].fee_sol >= 0.05);
});
test("ChatGPT re-check: blockhash dead, our signature found in the wallet's history but its receipt unreadable → NOT expired", async () => {
  const w = loadWallet(wfile()); let mine = null;
  const { f } = fakeAll(w, { order: { transaction: swapTx([GAS, w.address], 20_000_000) } /* Jupiter pays the fee: our id is unknown */, exec: [new Error("timeout")], chain: { getSignatureStatuses: { value: [null] }, isBlockhashValid: { value: false }, getSignaturesForAddress: () => [{ signature: "W".repeat(88), blockTime: null }], getTransaction: (p) => (p[1].encoding === "json" ? { transaction: { signatures: ["W".repeat(88), mine] } } : null) } });
  const ex = new JupiterExecutor({ wallet: w, fetchImpl: f, rpc: RPC, chainWaitMs: 0 }); const prep = ex.prepare.bind(ex); ex.prepare = async (o) => { const r = await prep(o); mine = JSON.parse(r.payload).mine; return r; };
  const lc = new LiveController({ executor: ex, clock: () => 1.8e9 + 200 }); await lc.reconcile(); const b = await lc.buy({ mint: MINT, book: "HIT50-NOW", mode: "sleep" });
  assert.notEqual(await lc.resolve(b.id), "expired"); assert.ok(["unknown", "submitted"].includes(lc.orders(MINT)[0].state));
});
test("every order asks Jupiter for its own router only (DFlow / OKX / JupiterZ excluded: transactions the signer cannot check)", async () => {
  const w = loadWallet(wfile()), { f, calls } = fakeJup(w); const lc = new LiveController({ executor: new JupiterExecutor({ wallet: w, fetchImpl: f }), clock: () => 1.8e9 }); await lc.reconcile();
  await lc.buy({ mint: MINT, book: "HIT50-NOW", mode: "sleep" }); const u = calls.find(([x]) => /\/order/.test(x))[0]; assert.match(u, /excludeRouters=jupiterz,dflow,okx/);
});
test("price impact is read by FIELD NAME (ChatGPT check of b691c0b): priceImpact −0.149 = 0.149% passes; priceImpactPct −0.149 = 14.9% refused; priceImpactPct −1 = 100% refused; none = refused", async () => {
  const w = loadWallet(wfile());
  for (const [order, ok] of [[{ priceImpact: -0.149 }, true], [{ priceImpactPct: "-0.149" }, false], [{ priceImpactPct: "-1" }, false], [{ priceImpactPct: "-0.0112" }, true], [{ priceImpactPct: "" }, true /* owner 1 Dec 17:26: an unreadable impact no longer refuses */]]) {
    const { f } = fakeJup(w, { order }); const lc = new LiveController({ executor: new JupiterExecutor({ wallet: w, fetchImpl: f, maxImpactPct: 10 }), clock: () => 1.8e9 }); await lc.reconcile();
    const b = await lc.buy({ mint: MINT, book: "HIT50-NOW", mode: "sleep" }); assert.equal(b.state !== "failed", ok, JSON.stringify(order) + " " + (b.why || "")); }
});
test("owner 1 Dec 17:26: by default a buy is refused only over 40% price impact — 20.7% or unreadable still buys; 90% refused; a buy far under the paper price is still refused", async () => {
  const w = loadWallet(wfile());
  for (const [order, extra, ok] of [[{ priceImpact: -20.727 }, {}, true], [{ priceImpactPct: "" }, {}, true], [{ priceImpactPct: "-0.9" }, {}, false], [{ priceImpact: -39.9 }, {}, true], [{}, { min_tok: 200000 }, false]]) {
    const { f } = fakeJup(w, { order }); const lc = new LiveController({ executor: new JupiterExecutor({ wallet: w, fetchImpl: f }), clock: () => 1.8e9 }); await lc.reconcile();
    const b = await lc.buy({ mint: MINT, book: "HIT50-NOW", mode: "sleep", ...extra }); assert.equal(b.state !== "failed", ok, JSON.stringify(order) + " " + (b.why || "")); }
});
test("ChatGPT review 1 Dec: a failed quote is asked once more (read-only) — a second failure gives up; nothing is executed twice", async () => {
  const w = loadWallet(wfile());
  for (const [fails, ok, asks] of [[1, true, 2], [2, false, 2]]) { const { f: f0 } = fakeJup(w); let n = 0, asked = 0, execs = 0;
    const f = async (u, i) => { if (/\/order/.test(u)) { asked++; if (n++ < fails) return new Response(JSON.stringify({ error: "Failed to get quotes" }), { status: 400 }); } if (/execute/.test(u)) execs++; return f0(u, i); };
    const lc = new LiveController({ executor: new JupiterExecutor({ wallet: w, fetchImpl: f, retryMs: 0 }), clock: () => 1.8e9 }); await lc.reconcile();
    const b = await lc.buy({ mint: MINT, book: "HIT50-NOW", mode: "sleep" }); assert.equal(b.state !== "failed", ok, b.why || ""); assert.equal(asked, asks); assert.ok(execs <= 1); }
});
test("2 Dec stage 1: once the 10 s preparation budget is spent nothing is signed or sent (the quote's own retry included)", async () => {
  const w = loadWallet(wfile()), { f, calls } = fakeAll(w, {}); const lc = new LiveController({ executor: new JupiterExecutor({ wallet: w, fetchImpl: f, rpc: RPC, prepMs: 0, chainWaitMs: 0 }), clock: () => 1.8e9 }); await lc.reconcile();
  const b = await lc.buy({ mint: MINT, book: "HIT50-NOW", mode: "sleep" }); assert.equal(b.state, "failed"); assert.match(b.why || "", /deadline/); assert.equal(calls.filter(([u]) => /execute/.test(u)).length, 0);
});
