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
const OTHER = loadWallet(wfile()).address, GAS = WSOL; // any other address; the gas payer stands in as a second signer

test("the wallet file loads, its address matches, and the private half is never exposed", () => {
  const w = loadWallet(wfile()); assert.equal(w.address.length >= 43, true); assert.deepEqual(Object.keys(w).sort(), ["address", "pub", "sign"]);
});
test("signs at the wallet's own slot; the signature verifies; a gas payer's slot is left alone", () => {
  const w = loadWallet(wfile()), b = tx([GAS, w.address], [OTHER, SYS], [{ prog: SYS, acc: [1, 2], data: transfer(20_000_000) }]);
  const s = signTx(b, w, { maxLamportsOut: 25_000_000 }), t = parseTx(Buffer.from(s.signed, "base64"));
  assert.ok(t.sigs[0].equals(Buffer.alloc(64)), "slot 0 (gas payer) untouched"); assert.ok(verify(null, t.msg, createPublicKey({ key: Buffer.concat([Buffer.from("302a300506032b6570032100", "hex"), w.pub]), format: "der", type: "spki" }), t.sigs[1]));
});
test("refuses: not a signer, too many signers, a transfer over the order, a non-transfer System instruction, a token authority change or approval", () => {
  const w = loadWallet(wfile()), opt = { maxLamportsOut: 25_000_000 };
  assert.throws(() => signTx(tx([OTHER], [w.address, SYS], []), w, opt), /not a signer/);
  assert.throws(() => signTx(tx([w.address, OTHER, GAS], [SYS], []), w, opt), /3 signers/);
  assert.throws(() => signTx(tx([w.address], [OTHER, SYS], [{ prog: SYS, acc: [0, 1], data: transfer(1_000_000_000) }]), w, opt), /more than this order allows/);
  assert.throws(() => signTx(tx([w.address], [OTHER, SYS], [{ prog: SYS, acc: [0, 1], data: [1, 0, 0, 0, ...Buffer.alloc(32)] }]), w, opt), /only transfers/);
  assert.throws(() => signTx(tx([w.address], [OTHER, SPL_TOKEN], [{ prog: SPL_TOKEN, acc: [1, 0], data: [6, 2, 1, ...Buffer.alloc(32)] }]), w, opt), /authority change/);
  assert.throws(() => signTx(tx([w.address], [OTHER, SPL_TOKEN], [{ prog: SPL_TOKEN, acc: [1, 1, 0], data: [4, 1, 0, 0, 0, 0, 0, 0, 0] }]), w, opt), /delegate approval/);
});

const fakeJup = (w, { exec = [{ status: "Success", signature: "S", inputAmountResult: "20000000", outputAmountResult: "123456" }], order = {} } = {}) => { const calls = [];
  const f = async (url, init) => { calls.push([url, init?.method]); const u = new URL(url);
    if (u.pathname.endsWith("/order")) { const buy = u.searchParams.get("inputMint") === WSOL, amt = u.searchParams.get("amount");
      const body = { inputMint: u.searchParams.get("inputMint"), outputMint: u.searchParams.get("outputMint"), inAmount: amt, outAmount: "123456", feeBps: 50, requestId: "R1", taker: u.searchParams.get("taker"),
        transaction: tx([w.address], [OTHER, SYS], [{ prog: SYS, acc: [0, 1], data: transfer(buy ? Number(amt) : 2_039_280) }]), ...order };
      return { ok: true, status: 200, text: async () => JSON.stringify(body) }; }
    const r = exec.length > 1 ? exec.shift() : exec[0]; if (r instanceof Error) throw r; return { ok: true, status: 200, text: async () => JSON.stringify(r) }; };
  return { f, calls }; };
const MINT = "MintAAApump";

test("a real-path buy and sale through the controller: order → check → sign → journal → execute; tokens and SOL from Jupiter's reply", async () => {
  const w = loadWallet(wfile()), { f, calls } = fakeJup(w, { exec: [{ status: "Success", signature: "S1", inputAmountResult: "20000000", outputAmountResult: "123456" }, { status: "Success", signature: "S2", inputAmountResult: "123456", outputAmountResult: "21000000" }] });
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
  const w = loadWallet(wfile()), { f, calls } = fakeJup(w, { exec: [new Error("timeout"), { status: "Success", signature: "S1", inputAmountResult: "20000000", outputAmountResult: "500" }] });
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
  const z = fakeJup(w, { exec: [{ status: "Success", signature: "S9", inputAmountResult: "20000000", outputAmountResult: "777" }] }); // a fresh process: nothing in memory
  lc = new LiveController({ path, executor: new JupiterExecutor({ wallet: w, fetchImpl: z.f }), clock: () => 1.8e9 + 60 }); const rc = await lc.reconcile();
  assert.equal(rc.ready, true); assert.equal(lc.inventory(MINT).tok, 777); assert.equal(z.calls.filter(([u]) => /\/order/.test(u)).length, 0, "no new order: only the same signed transaction asked about");
});
