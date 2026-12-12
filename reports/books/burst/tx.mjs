// NEWS-BURST ORDER CHECKS: what a PumpPortal-built transaction must look like before OUR wallet signs it. Two venues, two rule sets.
//  BONDING CURVE (coin not graduated): the Jack Duval check, unchanged (jdlive.checkTx) — one signer = the wallet, only known programs, exactly one
//    trade instruction, loose SOL transfers ≤ 0.002 SOL, the coin present — plus the priority-fee cap below.
//  PUMPSWAP (graduated coin), layout recorded from PumpPortal on 12 Dec 2026 (tools/burst_txshape.mjs):
//    buy : create WSOL account · transfer wallet→that account · sync · create coin account · AMM buy · close WSOL account to wallet · fee transfer
//    sell: create WSOL account · AMM sell · close WSOL account to wallet · fee transfer
//   Rules: one signer = the wallet; programs only System, ComputeBudget, Associated-Token, Token, Token-2022 and the PumpSwap AMM; exactly ONE AMM
//   instruction whose first 8 bytes say buy (for a buy) or sell (for a sell), whose user is the wallet, whose coin is OUR coin and whose other side
//   is wrapped SOL; on a buy its "most SOL I will pay" ≤ stake × (1 + slippage); System instructions are plain transfers FROM the wallet only; the
//   one large transfer allowed on a buy must go to the wallet's own WSOL account named in the AMM instruction, be no larger than the AMM limit, and
//   that account must be closed back to the wallet in the same transaction; every other transfer together ≤ the loose cap (PumpPortal's 0.5% fee);
//   token instructions only "close account" (to the wallet, by the wallet) and "sync"; account creations only for accounts the wallet owns.
//   On a sell the coin amount written in the instruction must be EXACTLY the raw amount we hold and asked to sell, and it must ask for some SOL back.
//   (The bonding-curve route goes through PumpPortal's own router program, whose instruction cannot be read here: its amounts are NOT checked by
//   these rules — the simulation's spend check is the guard there. Known gap, see NEWSBURST.md.)
//  BOTH: priority fee (compute limit × price) ≤ the cap. After these checks the transaction is still SIMULATED and the wallet's SOL change checked
//  (trader.mjs) — that spend check is never skipped.
import { parseTx, checkTx } from "./jdlive.mjs";
export const AMM = "pAMMBay6oceH9fJKBRHGP5D4bD4sWpmSwMn52FMfXEA", WSOL = "So11111111111111111111111111111111111111112";
const SYSTEM = "1".repeat(32), COMPUTE = "ComputeBudget" + "1".repeat(30), ATAP = "ATokenGPvbdGVxr1b2hvZbsiqW5" + "xWH25efTNsLJA8knL", TOKEN = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA", TOKEN22 = "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb";
const BUY = "66063d1201daebea", SELL = "33e685a4017f83ad";
export function prioLamports(t) { let limit = 200000, price = 0; for (const x of t.ix) if (x.program === COMPUTE) { if (x.data[0] === 2 && x.data.length >= 5) limit = x.data.readUInt32LE(1); else if (x.data[0] === 3 && x.data.length >= 9) price = Number(x.data.readBigUInt64LE(1)); else if (x.data[0] !== 4) return Infinity; } return (limit * price) / 1e6; }
export function checkAmm(t, { address, mint, action, maxQuoteLamports, looseCap = 2_000_000, expectRaw = null }) { if (t.header.sigs !== 1 || t.sigCount !== 1) return `${t.header.sigs} signers (only the wallet may sign)`; if (t.keys[0] !== address) return "the wallet is not the signer";
  const ok = new Set([SYSTEM, COMPUTE, ATAP, TOKEN, TOKEN22, AMM]), amm = t.ix.filter((x) => x.program === AMM); for (const x of t.ix) { if (!x.program) return "a program loaded from a table"; if (!ok.has(x.program)) return "unexpected program " + x.program; }
  if (amm.length !== 1) return amm.length + " PumpSwap instructions (exactly 1 expected)"; const a = amm[0], disc = a.data.subarray(0, 8).toString("hex"); if (disc !== (action === "buy" ? BUY : SELL)) return `PumpSwap instruction is not a ${action}`; if (a.data.length < 24) return "PumpSwap instruction too short";
  if (a.acc[1] !== 0) return "the PumpSwap user is not the wallet"; if (t.keys[a.acc[3]] !== mint) return "the PumpSwap coin is not our coin"; if (t.keys[a.acc[4]] !== WSOL) return "the PumpSwap pool is not priced in SOL"; const wsolAcc = a.acc[6], amount = a.data.readBigUInt64LE(8), limit = a.data.readBigUInt64LE(16); if (amount <= 0n) return "PumpSwap amount is zero"; if (action === "sell" && expectRaw != null && amount !== BigInt(expectRaw)) return `PumpSwap sell is for ${amount} raw coins, not the ${expectRaw} we hold and asked to sell`; if (action === "sell" && limit <= 0n) return "PumpSwap sell accepts zero SOL back";
  if (action === "buy" && limit > BigInt(Math.round(maxQuoteLamports))) return `PumpSwap buy may spend ${Number(limit) / 1e9} SOL (over the ${maxQuoteLamports / 1e9} allowed)`;
  let loose = 0, wraps = 0, closed = false; for (const x of t.ix) {
    if (x.program === SYSTEM) { const ty = x.data.length >= 4 ? x.data.readUInt32LE(0) : -1; if (ty !== 2 || x.data.length < 12) return "System instruction other than a plain transfer (" + ty + ")"; if (x.acc[0] !== 0) return "a SOL transfer not from the wallet"; const lam = Number(x.data.readBigUInt64LE(4)); if (action === "buy" && x.acc[1] === wsolAcc) { wraps++; if (BigInt(lam) > limit) return "the wrapped amount is larger than the PumpSwap limit"; } else loose += lam; }
    if (x.program === TOKEN || x.program === TOKEN22) { const ty = x.data[0]; if (ty === 9) { if (x.acc[1] !== 0 || x.acc[2] !== 0) return "an account closed to someone other than the wallet"; if (x.acc[0] === wsolAcc) closed = true; } else if (ty !== 17) return "token instruction " + ty + " not allowed"; }
    if (x.program === ATAP) { if (x.data.length > 1 || (x.data.length === 1 && x.data[0] > 1)) return "unexpected Associated-Token instruction"; if (x.acc[0] !== 0 || x.acc[2] !== 0) return "an account created for someone other than the wallet"; } }
  if (action === "buy" && wraps !== 1) return wraps + " transfers into the WSOL account (exactly 1 expected)"; if (action === "sell" && wraps) return "a sell must not wrap SOL"; if (!closed) return "the WSOL account is not closed back to the wallet"; if (loose > looseCap) return `plain SOL transfers of ${loose} lamports (over the ${looseCap} allowed for the API fee)`; if (!t.keys.includes(mint)) return "the coin is not in the transaction"; return null; }
/** parse + pick the venue's rule set; returns { t, venue, bad } — bad = null means it may be signed */
export function checkOrder(buf, { address, mint, action, stake, slip, looseCap, maxPrio, expectRaw = null }) { let t; try { t = parseTx(buf); } catch (e) { return { t: null, venue: null, bad: "could not parse the transaction" }; } const venue = t.ix.some((x) => x.program === AMM) ? "amm" : "curve";
  let bad = venue === "amm" ? checkAmm(t, { address, mint, action, maxQuoteLamports: stake * (1 + slip / 100) * 1e9 + 1000, looseCap, expectRaw }) : checkTx(t, { address, mint, maxLooseLamports: looseCap ?? 2_000_000 });
  if (!bad) { const p = prioLamports(t); if (!(p <= maxPrio)) bad = `priority fee ${p / 1e9} SOL (over the ${maxPrio / 1e9} allowed)`; } return { t, venue, bad }; }
/** the recent blockhash a built transaction carries (base58) — used to ask the chain whether the transaction can still land */
export function blockhashOf(t) { let p = t.v0 ? 1 : 0; p += 3; let n = t.keys.length, lenBytes = 1; while (n >= 0x80) { n >>= 7; lenBytes++; } p += lenBytes + 32 * t.keys.length; return t.msg.subarray(p, p + 32); }
