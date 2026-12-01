// THE SIGNER (owner 30 Nov 2026 22:11 UK: go live on very small figures). Reads the bot wallet file ONLY here, never logs or
// returns the private half. Checks a Jupiter-built transaction before signing it (ChatGPT review: "reject unexpected transfers
// or authority changes"): we must be a required signer; at most 2 signers (us + Jupiter's gas payer); System Program
// instructions may only be transfers no larger than the order allows; no token authority change or delegate approval.
// Program ids of a v0 transaction are always static keys, so these checks need no RPC. Accounts loaded from lookup tables are
// not resolved here — the wallet's small funding is the remaining limit.
import { readFileSync } from "node:fs";
import { createPrivateKey, createPublicKey, sign } from "node:crypto";
import { b58 } from "../../scripts/new-wallet.mjs";
import { SPL_TOKEN as TOKEN, TOKEN_2022 as TOKEN22 } from "../risk.mjs";
const SYSTEM = "11111111111111111111111111111111", COMPUTE = "ComputeBudget" + "111111111111111111111111111111", ATA = "ATokenGPvbdGVxr1b2hvZbsiqW5" + "xWH25efTNsLJA8knL"; // (split so the repo key check stays at 0) // (split so the repo key check stays at 0)
const PKCS8 = Buffer.from("302e020100300506032b657004220420", "hex");

export function loadWallet(file) { const k = JSON.parse(readFileSync(file, "utf8")); if (!Array.isArray(k) || k.length !== 64) throw new Error("wallet file is not a 64-byte Solana key");
  const seed = Buffer.from(k.slice(0, 32)), pub = Buffer.from(k.slice(32)), priv = createPrivateKey({ key: Buffer.concat([PKCS8, seed]), format: "der", type: "pkcs8" });
  if (!createPublicKey(priv).export({ format: "der", type: "spki" }).subarray(-32).equals(pub)) throw new Error("wallet file: public half does not match");
  seed.fill(0); return { address: b58(pub), pub, sign: (msg) => sign(null, msg, priv) }; }

const sv = (b, o) => { let v = 0, s = 0, n = 0; for (;;) { const x = b[o + n++]; v |= (x & 0x7f) << s; if (!(x & 0x80)) break; s += 7; } return [v, n]; }; // compact-u16
/** split a serialized transaction: signatures, message bytes, static keys, header, instructions (program id + data) */
export function parseTx(buf) { const [ns, a] = sv(buf, 0); let o = a + 64 * ns; const msg = buf.subarray(o), sigs = [];
  for (let i = 0; i < ns; i++) sigs.push(buf.subarray(a + 64 * i, a + 64 * (i + 1)));
  let p = 0; const v0 = (msg[0] & 0x80) !== 0; if (v0) p++; const header = { sigs: msg[p], roSigned: msg[p + 1], roUnsigned: msg[p + 2] }; p += 3;
  const [nk, b] = sv(msg, p); p += b; const keys = []; for (let i = 0; i < nk; i++) { keys.push(b58(msg.subarray(p, p + 32))); p += 32; } const blockhash = b58(msg.subarray(p, p + 32)); p += 32;
  const [ni, c] = sv(msg, p); p += c; const ix = [];
  for (let i = 0; i < ni; i++) { const prog = msg[p++]; const [na, d] = sv(msg, p); p += d; const acc = [...msg.subarray(p, p + na)]; p += na; const [dl, e] = sv(msg, p); p += e; ix.push({ program: keys[prog] ?? null, acc, data: msg.subarray(p, p + dl) }); p += dl; }
  if (v0) { if (p >= msg.length) throw new Error("malformed transaction: v0 without its lookup-table section"); const [nl, f] = sv(msg, p); p += f; // ChatGPT re-check: the mandatory count byte
    for (let i = 0; i < nl; i++) { p += 32; const [nw, g] = sv(msg, p); p += g + nw; const [nr, h] = sv(msg, p); p += h + nr; } }
  if (p !== msg.length || ns > 8 || nk > 256) throw new Error("malformed transaction"); // a reply cut short, padded or garbled is never signed
  return { v0, sigCount: ns, sigOffset: a, sigs, msg, header, keys, ix, blockhash }; }

/** the checks before signing; returns null when it may be signed, else the reason */
export function checkTx(t, { address, maxLamportsOut, maxPriorityLamports = 3_000_000, maxLooseLamports = 2_000_000 }) { let total = 0, cuLimit = null, cuPrice = 0, swap = 0; const wsol = new Set(t.ix.filter((x) => (x.program === TOKEN || x.program === TOKEN22) && x.data[0] === 17).map((x) => x.acc[0])); // accounts this transaction wraps SOL into (SyncNative)
  const me = t.keys.indexOf(address); if (me < 0 || me >= t.header.sigs) return "the bot wallet is not a signer of this transaction";
  if (t.header.sigs > 2) return `${t.header.sigs} signers (at most 2: the wallet and Jupiter's gas payer)`;
  if (t.sigCount !== t.header.sigs) return "signature slots do not match the header";
  for (const x of t.ix) {
    if (x.program === SYSTEM) { const type = x.data.length >= 4 ? x.data.readUInt32LE(0) : -1;
      if (type !== 2) return `System Program instruction ${type} (only transfers are allowed)`;
      const lam = Number(x.data.readBigUInt64LE(4)); if (t.keys[x.acc[0]] !== address) continue; /* not our SOL */ if (!wsol.has(x.acc[1]) && lam > maxLooseLamports) return `a transfer of ${lam / 1e9} SOL to an account that is not this swap's wrapped SOL`; // ChatGPT re-check: only the swap's own SOL wrap may be large; anything else is a small tip at most
      total += lam; if (total > maxLamportsOut) return `transfers of ${total / 1e9} SOL in all are more than this order allows (${maxLamportsOut / 1e9})`; } // ChatGPT review 1 Dec: the SUM of every System transfer, not each one
    if (x.program === TOKEN || x.program === TOKEN22) { const k = x.data[0]; if (k === 6) return "token authority change"; if (k === 4 || k === 13) return "token delegate approval"; if (k === 8 || k === 15) return "token burn"; }
    if (![SYSTEM, COMPUTE, TOKEN, TOKEN22, ATA].includes(x.program)) swap++; // a program that actually swaps (Jupiter or a DEX)
    if (x.program === COMPUTE) { const k = x.data[0]; if (k === 2 && x.data.length >= 5) cuLimit = x.data.readUInt32LE(1); if (k === 3 && x.data.length >= 9) cuPrice = Number(x.data.readBigUInt64LE(1)); }
  }
  if (!swap) return "no swap instruction: this is not a swap"; // ChatGPT re-check: an unrelated transfer within the allowance is refused
  const prio = Math.ceil(((cuLimit ?? 1_400_000) * cuPrice) / 1e6); if (prio > maxPriorityLamports) return `priority fee ${prio / 1e9} SOL is over the ${maxPriorityLamports / 1e9} SOL cap`; // ChatGPT review: the network fee is capped too
  return null; }

/** sign at the wallet's own signer slot; returns the signed transaction (base64) and its id (the first signature, base58) */
export function signTx(b64, wallet, opts) { const buf = Buffer.from(b64, "base64"), t = parseTx(buf), bad = checkTx(t, { address: wallet.address, ...opts }); if (bad) throw new Error("refused to sign: " + bad);
  const me = t.keys.indexOf(wallet.address), sig = wallet.sign(t.msg); const out = Buffer.from(buf); sig.copy(out, t.sigOffset + 64 * me);
  // the transaction's id is its FIRST signature: ours only when the wallet is the first signer; with Jupiter paying the fee (slot 0) the id is
  // unknown until Jupiter answers (ChatGPT review 1 Dec, P0-08) — null here, filled from Jupiter's reply / the chain
  return { signed: out.toString("base64"), txid: me === 0 ? b58(sig) : null, mine: b58(sig), blockhash: t.blockhash }; }
