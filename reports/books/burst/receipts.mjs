// Settlement for a shared wallet. Only a confirmed transaction for a journalled
// signature can contribute lamports. An error means keep the position journal,
// block new entries and reconcile again. A missing receipt is never a sale.
import { AMM, CURVE, fromRpc, own } from "./decode.mjs";

const slot = n => Number.isSafeInteger(n) && n > 0;
const amount = n => Number.isSafeInteger(n) && n >= 0;
const text = s => typeof s === "string" && s.length > 0;
const confirmedTx = (call, sig) => call("getTransaction", [sig, { commitment: "confirmed", encoding: "jsonParsed", maxSupportedTransactionVersion: 1 }]);
function check(ok, reason) { if (!ok) throw new Error(reason); }

// A finalized bank can also reject a blockhash that is too NEW. Require it
// to be past submission and the normal hash lifetime, then search history
// again at a sufficiently recent head. A failed RPC is not a null status.
export async function expired(call, sig, hash, sentSlot) { /* exported 18 Dec: Book C uses the same proof for an unresolved 25% sale */
  check(text(hash) && slot(sentSlot), "missing submission slot or blockhash");
  const floor = sentSlot + 160;
  const h = await call("isBlockhashValid", [hash, { commitment: "finalized", minContextSlot: floor }]);
  check(h?.value === false && slot(h.context?.slot) && h.context.slot >= floor, "expiry not established");
  const start = await call("getFirstAvailableBlock", []);
  check(amount(start) && start <= sentSlot, "history unavailable at submission");
  check(await confirmedTx(call, sig) === null, "expiry contradicted by transaction history");
  const r = await call("getSignatureStatuses", [[sig], { searchTransactionHistory: true }]);
  check(slot(r?.context?.slot) && r.context.slot >= h.context.slot && r.value?.[0] === null, "expiry history unresolved");
}

function tokenLeg(meta, address, mint) {
  let decimals = null;
  const others = new Map();
  const sum = (rows, sign) => {
    check(Array.isArray(rows), "missing token balances");
    let total = 0n;
    for (const row of rows) {
      if (row.mint === mint) check(text(row.owner), "unknown owner for target mint");
      if (row.owner !== address) continue;
      const q = row.uiTokenAmount ?? row;
      check(text(row.mint) && text(q.amount) && /^\d{1,20}$/.test(q.amount) && amount(q.decimals) && q.decimals <= 255, "invalid token amount");
      if (row.mint !== mint) {
        others.set(row.mint, (others.get(row.mint) ?? 0n) + sign * BigInt(q.amount));
        continue;
      }
      decimals ??= q.decimals;
      check(decimals === q.decimals, "inconsistent decimals");
      total += BigInt(q.amount);
    }
    return total;
  };
  const before = sum(meta.preTokenBalances, -1n), after = sum(meta.postTokenBalances, 1n);
  check([...others.values()].every(n => n === 0n), "unrelated wallet token movement");
  check(decimals != null, "no wallet token leg for this mint");
  return { before, after, decimals };
}

async function read(call, p, address, sig, status) {
  const buy = sig === p.buySig;
  const hash = buy ? p.blockhash : p.sellHashes?.[sig];
  if (status === null) {
    await expired(call, sig, hash, buy ? p.sentSlot : p.sellSlots?.[sig]);
    return { sig, expired: true, lamports: 0 };
  }
  check(["confirmed", "finalized"].includes(status?.confirmationStatus) && slot(status.slot), "signature not confirmed");
  const tx = await confirmedTx(call, sig);
  const msg = tx?.transaction?.message, keys = msg?.accountKeys, m = tx?.meta;
  check(m && tx.slot === status.slot && tx.transaction?.signatures?.length === 1 && tx.transaction.signatures[0] === sig, "missing or inconsistent transaction");
  check(keys?.[0]?.pubkey === address && keys[0].signer === true && keys.some(k => k.pubkey === p.mint)
    && keys.some(k => k.pubkey === AMM || k.pubkey === CURVE), "wrong payer, mint or venue");
  check(!hash || msg.recentBlockhash === hash, "transaction blockhash mismatch");
  const before = m.preBalances?.[0], after = m.postBalances?.[0];
  check(amount(before) && amount(after) && amount(m.fee), "invalid wallet lamports or fee");
  check((m.err === null && status.err === null) || (m.err && status.err), "inconsistent result");
  const row = { sig, slot: tx.slot, lamports: after - before, time: slot(tx.blockTime) ? tx.blockTime * 1000 : null };
  if (m.err !== null) {
    check(m.fee > 0 && row.lamports === -m.fee, "failed transaction has unexplained balance change");
    return { ...row, failed: true };
  }
  const leg = tokenLeg(m, address, p.mint);
  check(buy ? leg.after > leg.before && row.lamports < 0 : leg.after < leg.before, "unexpected token direction");
  // The sale can return less SOL than its costs. Preserve even negative proceeds.
  const price = own(fromRpc(tx), address, p.mint)?.price;
  return { ...row, ...leg, price: Number.isFinite(price) ? price : null };
}

async function collect(p, address, rpc, failedBuy) {
  check(text(address) && text(p?.mint) && text(p.buySig), "missing order identity");
  check(failedBuy === true ? !p.sellSigs?.length && !p.partSigs?.length : (Array.isArray(p.sellSigs) && p.sellSigs.length > 0) || (Array.isArray(p.partSigs) && p.partSigs.length > 0), "invalid sell journal");
  // 15 Dec (ChatGPT review): half sales (SELL 50%) are journalled in partSigs — settlement must count them, or a half-then-full exit never settles.
  const sells = [...new Set([...(p.partSigs ?? []), ...(p.sellSigs ?? [])])], signatures = [p.buySig, ...sells];
  check(sells.every(s => text(s) && s !== p.buySig) && signatures.length <= 128, "invalid or oversized signature journal");
  const statuses = await rpc("getSignatureStatuses", [signatures, { searchTransactionHistory: true }]);
  check(Array.isArray(statuses?.value) && statuses.value.length === signatures.length, "signature history unavailable");
  const rows = [];
  for (let i = 0; i < signatures.length; i += 4) {
    rows.push(...await Promise.all(signatures.slice(i, i + 4).map((s, j) => read(rpc, p, address, s, statuses.value[i + j]))));
  }
  const [buy, ...attempts] = rows;
  if (failedBuy === true) {
    check(buy.failed || buy.expired, "buy actually filled");
    return { cost: buy.expired ? 0 : -buy.lamports / 1e9, expired: !!buy.expired };
  }
  check(!buy.failed && !buy.expired, "no confirmed purchase");
  const fills = attempts.filter(r => !r.failed && !r.expired)
    .sort((a, b) => a.slot - b.slot || (a.before === b.before ? 0 : a.before > b.before ? -1 : 1));
  check(fills.length > 0, "no confirmed sale");
  let held = buy.after, gap = false;
  for (const fill of fills) {
    check(fill.slot >= buy.slot && fill.decimals === buy.decimals, "incomplete token history");
    if (fill.before !== held) gap = true; /* 16 Dec 13:07 (TwEp1d stuck 30 min, all buys blocked): a sale retried after a partial landing can leave a gap in the chain — accepted ONLY when the last confirmed sale leaves the wallet flat (checked below); profit still comes from the confirmed transactions' own lamports */
    held = fill.after;
  }
  // Same 0.001-token ceiling as Trader.flatProof, checked in raw units.
  const unit = 10n ** BigInt(buy.decimals);
  check(failedBuy === "lenient" || (buy.before * 1000n <= unit && held * 1000n <= unit), "unexplained starting or remaining inventory"); /* lenient: only used by the trader AFTER it has proved on-chain that the wallet holds none of the coin */
  const last = fills.at(-1);
  const pnlLamports = rows.reduce((sum, r) => sum + BigInt(r.lamports), 0n);
  const failedFees = attempts.filter(r => r.failed).reduce((sum, r) => sum - BigInt(r.lamports), 0n);
  check(Number.isSafeInteger(Number(pnlLamports)) && amount(Number(failedFees)), "lamport total out of range");
  return {
    pnl: Number(pnlLamports) / 1e9, pnlLamports: Number(pnlLamports), tokenChainGap: gap, failedFeesLamports: Number(failedFees),
    spent: -buy.lamports / 1e9, buySlot: buy.slot, sellSig: last.sig, sellSlot: last.slot, sellPrice: last.price,
    sellTime: last.time, expiredSigs: attempts.filter(r => r.expired).map(r => r.sig)
  };
}

// Bound each reconciliation pass, even if an RPC never resolves. Do not
// schedule further reads in the background after the caller gets an error.
async function bounded(p, address, rpc, failedBuy) {
  let timer, done = false;
  const call = (method, args) => { check(!done, "receipt check ended"); return rpc(method, args); };
  try {
    const timeout = new Promise(resolve => { timer = setTimeout(() => resolve({ error: "receipt check timed out" }), 15000); });
    return await Promise.race([collect(p, address, call, failedBuy), timeout]);
  } catch (e) { return { error: String(e?.message || "receipt check failed").slice(0, 140) }; }
  finally { done = true; clearTimeout(timer); }
}

export const receipts = (p, address, rpc) => bounded(p, address, rpc, false);
export const receiptsFlat = (p, address, rpc) => bounded(p, address, rpc, "lenient"); /* 16 Dec: settlement when the wallet is proved flat but the token history has a gap or leftover dust from an earlier buy */
export const failedBuyReceipt = (p, address, rpc) => bounded(p, address, rpc, true);
