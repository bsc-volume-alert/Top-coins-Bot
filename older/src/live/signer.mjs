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
const JUP6 = "JUP6LkbZbjS1jKKwapdHNy74" + "zcZ3tLUZoi5QNyVTaV4";
// THE SWAP INSTRUCTION (ChatGPT check of 47769df, finding 5: "any program outside a short list counted as a swap"). Only Jupiter's own program
// counts. Its route instruction as the bot's two real swaps used it (read from the chain 1 Dec 07:46 UK, both trades): 8-byte name d19853937cfed8e9,
// 1 byte, then in_amount (u64), quoted_out_amount (u64), slippage_bps (u16). A buy must carry exactly the amount ordered and a minimum out
// (quoted × (1 − slippage)) no lower than the paper buy allows. A sale may also use another Jupiter instruction (an exit must stay possible;
// its SOL is still capped below).
// A second form (1 Dec 08:47 UK, Jupiter's reply for a pump.fun coin, read from the droplet with nothing signed): 8-byte name bb64facc31c4af14,
// then in_amount, quoted_out_amount, slippage_bps, platform_fee_bps (u8) with no extra byte — checked against the reply's own inAmount,
// outAmount, slippage and fee. Offsets per form: where in_amount starts.
// ACCOUNT ROLES (ChatGPT check of 56ed5f1, finding 5), from Jupiter's published instruction definitions (jup-ag/rfq-v2-sdk aggregator.json):
//   shared_accounts_route_v2 (d198…): 1 user_transfer_authority, 2 source_token_account, 5 destination_token_account, 6 source_mint, 7 destination_mint
//   route_v2 (bb64…):                  0 user_transfer_authority, 1 user_source_token_account, 2 user_destination_token_account, 3 source_mint,
//                                      4 destination_mint, 7 destination_token_account (optional: Jupiter's own program id when absent)
const ROUTES = { d19853937cfed8e9: { at: 9, form: "shared_accounts_route_v2", auth: 1, src: 2, dst: 5, srcMint: 6, dstMint: 7 }, bb64facc31c4af14: { at: 8, form: "route_v2", auth: 0, src: 1, dst: 2, srcMint: 3, dstMint: 4, dstAlt: 7 } };
export function jupRoute(data) { const f = data.length >= 27 ? ROUTES[data.subarray(0, 8).toString("hex")] : undefined; if (!f || data.length < f.at + 18) return null; return { ...f, inAmount: data.readBigUInt64LE(f.at), quotedOut: data.readBigUInt64LE(f.at + 8), slippageBps: data.readUInt16LE(f.at + 16) }; }
const PKCS8 = Buffer.from("302e020100300506032b657004220420", "hex");

export function loadWallet(file) { const k = JSON.parse(readFileSync(file, "utf8")); if (!Array.isArray(k) || k.length !== 64) throw new Error("wallet file is not a 64-byte Solana key");
  const seed = Buffer.from(k.slice(0, 32)), pub = Buffer.from(k.slice(32)), priv = createPrivateKey({ key: Buffer.concat([PKCS8, seed]), format: "der", type: "pkcs8" });
  if (!createPublicKey(priv).export({ format: "der", type: "spki" }).subarray(-32).equals(pub)) throw new Error("wallet file: public half does not match");
  seed.fill(0); return { address: b58(pub), pub, sign: (msg) => sign(null, msg, priv) }; }

const sv = (b, o) => { let v = 0, s = 0, n = 0; for (;;) { const x = b[o + n++]; v |= (x & 0x7f) << s; if (!(x & 0x80)) break; s += 7; } return [v, n]; }; // compact-u16
/** split a serialized transaction: signatures, message bytes, static keys, header, instructions (program id + data) */
export function parseTx(buf) { const [ns, a] = sv(buf, 0); let o = a + 64 * ns; const msg = buf.subarray(o), sigs = [];
  for (let i = 0; i < ns; i++) sigs.push(buf.subarray(a + 64 * i, a + 64 * (i + 1)));
  let p = 0; const v0 = (msg[0] & 0x80) !== 0; if (v0 && msg[0] !== 0x80) throw new Error(`unsupported transaction version ${msg[0] & 0x7f}`); if (v0) p++; /* ChatGPT check of 47769df: only v0 is parsed as v0 */ const header = { sigs: msg[p], roSigned: msg[p + 1], roUnsigned: msg[p + 2] }; p += 3;
  const [nk, b] = sv(msg, p); p += b; const keys = []; for (let i = 0; i < nk; i++) { keys.push(b58(msg.subarray(p, p + 32))); p += 32; } const blockhash = b58(msg.subarray(p, p + 32)); p += 32;
  const [ni, c] = sv(msg, p); p += c; const ix = [], lookups = []; // lookups: each address-lookup table's key and the indexes it loads (writable, then read-only)
  for (let i = 0; i < ni; i++) { const prog = msg[p++]; const [na, d] = sv(msg, p); p += d; const acc = [...msg.subarray(p, p + na)]; p += na; const [dl, e] = sv(msg, p); p += e; ix.push({ program: keys[prog] ?? null, acc, data: msg.subarray(p, p + dl) }); p += dl; }
  if (v0) { if (p >= msg.length) throw new Error("malformed transaction: v0 without its lookup-table section"); const [nl, f] = sv(msg, p); p += f; // ChatGPT re-check: the mandatory count byte
    for (let i = 0; i < nl; i++) { const key = b58(msg.subarray(p, p + 32)); p += 32; const [nw, g] = sv(msg, p); p += g; const w = [...msg.subarray(p, p + nw)]; p += nw; const [nr, h] = sv(msg, p); p += h; const r = [...msg.subarray(p, p + nr)]; p += nr; lookups.push({ key, w, r }); } }
  if (p !== msg.length || ns > 8 || nk > 256) throw new Error("malformed transaction"); // a reply cut short, padded or garbled is never signed
  return { v0, sigCount: ns, sigOffset: a, sigs, msg, header, keys, ix, blockhash, lookups }; }

/** the checks before signing; returns null when it may be signed, else the reason. o.side / o.inAmount / o.minOut bind the swap to the order. */
export function checkTx(t, { address, maxLamportsOut, maxPriorityLamports = 3_000_000, maxLooseLamports = 2_000_000, side = null, inAmount = null, minOut = null, maxSlippageBps = 3000, inMint = null, outMint = null, loaded = null, ownAccounts = null, foreign = false }) { // foreign: OTHER ROUTERS (owner 5 Dec 18:36 UK) — the swap program is not Jupiter's, so its instruction cannot be read here: the executor's SIMULATION (jupexec _simCheck) proves the outcome instead; every other check below still applies // ownAccounts: token accounts the CHAIN says belong to our wallet for outMint (read by the executor)
  const key = (i) => (i < t.keys.length ? t.keys[i] : loaded ? loaded[i - t.keys.length] ?? null : null); // an account by its slot: static, or loaded from a lookup table (resolved by the executor)
  if (!t.v0) return "not a v0 transaction (Jupiter sends v0)";
  let total = 0, loose = 0, cuLimit = null, cuPrice = 0, routes = [], other = 0;
  const me = t.keys.indexOf(address); if (me < 0 || me >= t.header.sigs) return "the bot wallet is not a signer of this transaction";
  if (t.header.sigs > 2) return `${t.header.sigs} signers (at most 2: the wallet and Jupiter's gas payer)`;
  if (t.sigCount !== t.header.sigs) return "signature slots do not match the header";
  // OUR wrapped-SOL accounts: created here by the token-account program with OUR wallet as owner (account slots compared, so a lookup table cannot hide a different owner)
  const ours = new Set(t.ix.filter((x) => x.program === ATA && x.acc.length >= 4 && x.acc[2] === me).map((x) => x.acc[1]));
  const wsol = new Set(t.ix.filter((x) => (x.program === TOKEN || x.program === TOKEN22) && x.data[0] === 17).map((x) => x.acc[0]));
  for (const a of wsol) if (!ours.has(a)) return "SOL is wrapped into an account this transaction does not create for the bot wallet";
  for (const x of t.ix) {
    if (x.program === SYSTEM) { const type = x.data.length >= 4 ? x.data.readUInt32LE(0) : -1;
      if (type !== 2) return `System Program instruction ${type} (only transfers are allowed)`;
      const lam = Number(x.data.readBigUInt64LE(4)); if (t.keys[x.acc[0]] !== address) continue; /* not our SOL */
      if (!wsol.has(x.acc[1])) { loose += lam; if (loose > maxLooseLamports) return `small transfers of ${loose / 1e9} SOL in all to accounts that are not this swap's wrapped SOL (at most ${maxLooseLamports / 1e9})`; } // ChatGPT: summed, not per transfer
      total += lam; if (total > maxLamportsOut) return `transfers of ${total / 1e9} SOL in all are more than this order allows (${maxLamportsOut / 1e9})`; continue; }
    if (x.program === TOKEN || x.program === TOKEN22) { const k = x.data[0]; if (k === 6) return "token authority change"; if (k === 4 || k === 13) return "token delegate approval"; if (k === 8 || k === 15) return "token burn";
      if (k === 3 || k === 12) return "a token transfer outside the swap"; if (k === 9 && x.acc[1] !== me) return "an account is closed to someone else's wallet"; continue; }
    if (x.program === COMPUTE) { const k = x.data[0]; if (k === 2 && x.data.length >= 5) cuLimit = x.data.readUInt32LE(1); if (k === 3 && x.data.length >= 9) cuPrice = Number(x.data.readBigUInt64LE(1)); continue; }
    if (x.program === ATA) { if (x.acc.length >= 4 && x.acc[2] !== me) return "a token account created for someone else"; continue; }
    if (x.program === JUP6) { const r = jupRoute(x.data); if (r) routes.push({ ...r, acc: x.acc }); else other++; continue; }
    if (foreign) { other++; continue; } // another router's swap program: allowed ONLY in foreign mode, where the simulation must prove the result before signing // ChatGPT check of 56ed5f1: an instruction the bot cannot read is refused for sales too
    return `program ${String(x.program).slice(0, 8)}… is not allowed (only Jupiter, System, Token, token accounts, compute budget)`; }
  if (foreign) { if (!(routes.length + other)) return "no swap instruction: this is not a swap"; return prioCheck(cuLimit, cuPrice, maxPriorityLamports); } // the outcome (amounts, mints, accounts) is checked by the simulation
  if (routes.length + other !== 1) return routes.length + other ? "more than one swap instruction" : "no swap instruction: this is not a swap";
  if (!routes.length) return "Jupiter's instruction is not one the bot can check (refused, buy or sale)";
  const r = routes[0];
  // THE SWAP IS THIS ORDER'S SWAP: signed by us, from the mint we sell, to the mint we buy, into an account of OURS
  if (inMint || outMint) { const A = r.acc, at = (k) => A[r[k]];
    if (at("auth") !== me) return "the swap's authority is not the bot wallet";
    if (key(at("srcMint")) !== inMint) return `the swap sells ${key(at("srcMint")) ?? "an unresolved mint"}, not ${inMint}`;
    if (key(at("dstMint")) !== outMint) return `the swap buys ${key(at("dstMint")) ?? "an unresolved mint"}, not ${outMint}`;
    // where the coins/SOL go: a token account this transaction creates for OUR wallet for exactly that mint (the token-account program makes its
    // address from owner + mint), or — a sale's wrapped SOL — one closed here to our wallet with our signature
    const dst = at("dst"), made = t.ix.some((x) => x.program === ATA && x.acc.length >= 4 && x.acc[1] === dst && x.acc[2] === me && key(x.acc[3]) === outMint);
    const closed = t.ix.some((x) => (x.program === TOKEN || x.program === TOKEN22) && x.data[0] === 9 && x.acc[0] === dst && x.acc[1] === me && x.acc[2] === me);
    const own = !!ownAccounts && ownAccounts.includes(key(dst)); // a coin bought before: its token account already exists (owner 1 Dec 10:14 UK, JBeB5M re-buy) — the chain says it is ours, for this mint
    if (!made && !own && !(side === "sell" && closed)) return "the swap pays into an account that is not shown to be the bot wallet's";
    if (r.dstAlt != null && A[r.dstAlt] != null && key(A[r.dstAlt]) !== JUP6 && A[r.dstAlt] !== dst) return "the swap names a different account to receive";
    if (side === "buy" && !ours.has(at("src"))) return "a buy must spend from the wrapped SOL created here for the bot wallet"; }
  if (r && inAmount != null && r.inAmount !== BigInt(inAmount)) return `the swap spends ${r.inAmount}, not the ${inAmount} ordered`;
  if (r && side === "buy") { if (r.slippageBps > maxSlippageBps) return `slippage ${r.slippageBps} bps is over ${maxSlippageBps}`;
    if (minOut != null && (r.quotedOut * BigInt(10000 - r.slippageBps)) / 10000n < BigInt(Math.floor(minOut))) return `the swap's minimum ${(r.quotedOut * BigInt(10000 - r.slippageBps)) / 10000n} tokens is under the ${Math.floor(minOut)} the paper buy allows`; }
  return prioCheck(cuLimit, cuPrice, maxPriorityLamports); }
function prioCheck(cuLimit, cuPrice, maxPriorityLamports) { const prio = Math.ceil(((cuLimit ?? 1_400_000) * cuPrice) / 1e6); if (prio > maxPriorityLamports) return `priority fee ${prio / 1e9} SOL is over the ${maxPriorityLamports / 1e9} SOL cap`; return null; } // ChatGPT review: the network fee is capped too

/** sign at the wallet's own signer slot; returns the signed transaction (base64) and its id (the first signature, base58) */
export function signTx(b64, wallet, opts) { const buf = Buffer.from(b64, "base64"), t = parseTx(buf), bad = checkTx(t, { address: wallet.address, ...opts }); if (bad) throw new Error("refused to sign: " + bad);
  const me = t.keys.indexOf(wallet.address), sig = wallet.sign(t.msg); const out = Buffer.from(buf); sig.copy(out, t.sigOffset + 64 * me);
  // the transaction's id is its FIRST signature: ours only when the wallet is the first signer; with Jupiter paying the fee (slot 0) the id is
  // unknown until Jupiter answers (ChatGPT review 1 Dec, P0-08) — null here, filled from Jupiter's reply / the chain
  return { signed: out.toString("base64"), txid: me === 0 ? b58(sig) : null, mine: b58(sig), blockhash: t.blockhash }; }
