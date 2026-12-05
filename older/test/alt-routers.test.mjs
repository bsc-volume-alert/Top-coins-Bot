// OTHER ROUTERS WHEN JUPITER'S OWN HAS NO ROUTE (owner 5 Dec 18:36 UK): asked only after Jupiter's own route failed twice; another router's
// swap program is signed only when a simulation proves the result (SOL spent within the order, tokens at least the paper buy's minimum,
// no wallet token account moved, emptied or delegated).
import { test } from "node:test"; import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto"; import { mkdtempSync, writeFileSync } from "node:fs"; import { join } from "node:path"; import { tmpdir } from "node:os";
import { loadWallet } from "../src/live/signer.mjs"; import { JupiterExecutor } from "../src/live/jupexec.mjs"; import { SPL_TOKEN } from "../src/risk.mjs"; import { WSOL } from "../src/jupiter.mjs";
const B58 = "123456789" + "ABCDEFGHJKLMNPQRSTUVWXYZ" + "abcdefghijkmnopqrstuvwxyz", d58 = (s) => { let n = 0n; for (const c of s) n = n * 58n + BigInt(B58.indexOf(c)); return Buffer.from(n.toString(16).padStart(64, "0"), "hex"); };
const wfile = () => { const { publicKey, privateKey } = generateKeyPairSync("ed25519"); const f = join(mkdtempSync(join(tmpdir(), "w-")), "w.json");
  writeFileSync(f, JSON.stringify([...privateKey.export({ format: "der", type: "pkcs8" }).subarray(-32), ...publicKey.export({ format: "der", type: "spki" }).subarray(-32)]), { mode: 0o600 }); return f; };
const addr = () => loadWallet(wfile()).address, SYS = "11111111111111111111111111111111", ATAP = "ATokenGPvbdGVxr1b2hvZbsiqW5" + "xWH25efTNsLJA8knL";
const WS = addr(), DST = addr(), OKX = addr(), MINT = addr(), STRANGER = addr();
function tx(signers, others, ix) { const keys = [...signers, ...others], msg = [0x80, signers.length, 0, 1, keys.length]; for (const k of keys) msg.push(...d58(k)); msg.push(...Buffer.alloc(32), ix.length);
  for (const x of ix) msg.push(keys.indexOf(x.prog), x.acc.length, ...x.acc, x.data.length, ...x.data); msg.push(0); return Buffer.concat([Buffer.from([signers.length]), Buffer.alloc(64 * signers.length), Buffer.from(msg)]).toString("base64"); }
const transfer = (lam) => { const b = Buffer.alloc(12); b.writeUInt32LE(2, 0); b.writeBigUInt64LE(BigInt(lam), 4); return [...b]; };
const okxTx = (w) => { const others = [WS, DST, SYS, SPL_TOKEN, OKX, ATAP, WSOL, MINT], at = (k) => 1 + others.indexOf(k);
  return tx([w.address], others, [{ prog: ATAP, acc: [0, at(WS), 0, at(WSOL), at(SYS), at(SPL_TOKEN)], data: [1] }, { prog: SYS, acc: [0, at(WS)], data: transfer(50_000_000) }, { prog: SPL_TOKEN, acc: [at(WS)], data: [17] },
    { prog: ATAP, acc: [0, at(DST), 0, at(MINT), at(SYS), at(SPL_TOKEN)], data: [1] }, { prog: OKX, acc: [0, at(WS), at(DST), at(WSOL), at(MINT)], data: [7, 7, 7] }, { prog: SPL_TOKEN, acc: [at(WS), 0, 0], data: [9] }]); };
const tokAcc = (owner, mint, amount, delegate = null) => ({ lamports: 2039280, owner: SPL_TOKEN, data: { parsed: { type: "account", info: { owner, mint, tokenAmount: { amount: String(amount) }, ...(delegate ? { delegate } : {}) } } } });
function fake(w, { spend = 52_000_000, tokens = 900_000, owner = null, simErr = null, jupFails = true } = {}) { const calls = { order: 0, sim: 0 };
  const f = async (url, init) => { const u = String(url);
    if (/\/order/.test(u)) { calls.order++; if (jupFails && /excludeRouters/.test(u)) return new Response(JSON.stringify({ error: "Failed to get quotes" }), { status: 400 });
      const q = new URL(u).searchParams; return new Response(JSON.stringify({ inputMint: q.get("inputMint"), outputMint: q.get("outputMint"), inAmount: q.get("amount"), outAmount: "1000000", feeBps: 50, priceImpact: "0.01", requestId: "R", taker: q.get("taker"), router: "okx", transaction: okxTx(w) })); }
    const b = JSON.parse(init.body); let result;
    if (b.method === "getTokenAccountsByOwner") result = { value: [] };
    if (b.method === "getMultipleAccounts") result = { value: b.params[0].map((k) => (k === w.address ? { lamports: 1_000_000_000, owner: SYS, data: ["", "base64"] } : null)) };
    if (b.method === "simulateTransaction") { calls.sim++; result = { value: { err: simErr, accounts: b.params[1].accounts.addresses.map((k) => (k === w.address ? { lamports: 1_000_000_000 - spend, owner: SYS, data: ["", "base64"] } : k === DST ? tokAcc(owner ?? w.address, MINT, tokens) : null)) } }; }
    return new Response(JSON.stringify({ jsonrpc: "2.0", id: 1, result })); };
  return { f, calls }; }
const ex = (w, f, alt = true) => new JupiterExecutor({ wallet: w, fetchImpl: f, altRouters: alt, rpc: "http://rpc.test", readRpc: "http://rpc.test", retryMs: 0 });
const order = { side: "buy", mint: MINT, sol_in: 0.05, min_tok: 800_000 };
test("Jupiter has no route → OKX is asked, simulated, and signed when the result is right", async () => {
  const w = loadWallet(wfile()), { f, calls } = fake(w); const d = await ex(w, f).prepare({ ...order, dry: true });
  assert.equal(d.alt, true); assert.equal(d.foreign, true); assert.equal(d.check, null); assert.equal(d.sim.tokens, "900000"); assert.equal(calls.order, 3); assert.equal(calls.sim, 1);
  const s = await ex(w, f).prepare(order); assert.ok(JSON.parse(s.payload).quote.alt);
});
test("off (the default) → no other router is asked; the old refusal stands", async () => {
  const w = loadWallet(wfile()), { f, calls } = fake(w); await assert.rejects(ex(w, f, false).prepare(order), /Failed to get quotes/); assert.equal(calls.order, 2); assert.equal(calls.sim, 0);
});
test("refused: the simulation spends too much, brings too few tokens, pays someone else, or fails", async () => {
  const w = loadWallet(wfile());
  await assert.rejects(ex(w, fake(w, { spend: 80_000_000 }).f).prepare(order), /spends .* more than/);
  await assert.rejects(ex(w, fake(w, { tokens: 500_000 }).f).prepare(order), /no fewer than 800000/);
  await assert.rejects(ex(w, fake(w, { owner: STRANGER }).f).prepare(order), /no tokens/);
  await assert.rejects(ex(w, fake(w, { simErr: { InstructionError: [4, "Custom"] } }).f).prepare(order), /simulation failed/);
});
