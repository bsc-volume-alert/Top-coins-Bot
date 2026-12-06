// CHAIN CHECK (owner 6 Dec 2026 16:24 UK: "build the Helius chain next door to see how accurate it is — we do need accurate data").
// For each coin the FLIP books watch, ~40 s after launch, ONE Helius call (getTransactionsForAddress on the coin's bonding-curve account,
// full transactions, oldest first, failed excluded) gives every transaction that touched the curve — whatever program sent it (FLASHX,
// Jupiter, Axiom…) — with its slot and position in the slot. From the balances in each transaction:
//   SOL in/out of the curve = the curve account's lamport change (exact; fees to other accounts excluded);
//   who got / gave the tokens = the OWNER of every token account of this mint whose balance changed (the curve's own account excluded);
//   who paid = the fee payer (kept separately: a router's payer is not always the buyer).
// The same features the books use are rebuilt from the chain for the first 20 s and compared with what PumpPortal gave us.
// Labels are facts, not guesses: same_tx (in the creation transaction), same_slot, early_2_slots. Read-only: nothing is sent.

export const WIN_S = 20;
const owners = (tx, mint, curve) => { const m = new Map(), add = (b, sign) => { if (b.mint !== mint || !b.owner || b.owner === curve) return; m.set(b.owner, (m.get(b.owner) || 0) + sign * Number(b.uiTokenAmount?.uiAmount ?? 0)); };
  for (const b of tx.meta?.preTokenBalances || []) add(b, -1); for (const b of tx.meta?.postTokenBalances || []) add(b, 1); return m; };
const keysOf = (tx) => (tx.transaction?.message?.accountKeys || []).map((k) => (typeof k === "string" ? k : k.pubkey));

/** chain trades of one coin from Helius transactions (oldest first) */
export function chainTrades(txs, { mint, curve }) {
  const out = []; let createSlot = null, createTime = null, createSig = null;
  for (const tx of txs) { if (tx.meta?.err) continue; const keys = keysOf(tx), ci = keys.indexOf(curve); if (ci < 0) continue;
    const sig = tx.transaction?.signatures?.[0] ?? tx.signature, solCurve = ((tx.meta.postBalances?.[ci] ?? 0) - (tx.meta.preBalances?.[ci] ?? 0)) / 1e9;
    const created = (tx.meta.preBalances?.[ci] ?? 0) === 0; if (created && createSlot == null) { createSlot = tx.slot; createTime = tx.blockTime; createSig = sig; }
    const cur = (tx.meta.postTokenBalances || []).find((b) => b.mint === mint && b.owner === curve); const curveTok = cur ? Number(cur.uiTokenAmount?.uiAmount ?? 0) : null;
    const om = owners(tx, mint, curve), payer = keys[0];
    for (const [w, d] of om) { if (Math.abs(d) < 1e-6) continue; const share = [...om.values()].filter((x) => Math.sign(x) === Math.sign(d)).reduce((s, x) => s + Math.abs(x), 0);
      out.push({ sig, slot: tx.slot, idx: tx.transactionIndex ?? null, t: tx.blockTime, owner: w, payer, buy: d > 0, tok: Math.abs(d), sol: share > 0 ? Math.abs(solCurve) * Math.abs(d) / share : 0, created, curveTok, routed: payer !== w }); } }
  return { trades: out, createSlot, createTime, createSig };
}

/** the books' features rebuilt from chain trades in the first WIN_S seconds (blockTime seconds — 1 s resolution) */
export function chainFeatures(ct, { creator }) {
  const W = ct.trades.filter((x) => ct.createTime == null || x.t <= ct.createTime + WIN_S), bal = new Map(), sol = new Map(); let vol = 0;
  for (const x of W) { bal.set(x.owner, (bal.get(x.owner) || 0) + (x.buy ? x.tok : -x.tok)); if (x.owner !== creator) sol.set(x.owner, (sol.get(x.owner) || 0) + (x.buy ? x.sol : -x.sol)); if (!x.created) vol += x.sol; }
  let buyers = 0, inflow = 0, holders = 0; const bals = [];
  for (const [w, b] of bal) { if (b > 1e-6) { holders++; bals.push(b); } if (w === creator) continue; const s = sol.get(w) || 0; inflow += s; if (s >= 0.05 && b > 1e-6) buyers++; }
  bals.sort((a, b) => b - a); const nc = W.filter((x) => x.buy && x.owner !== creator);
  return { trades: W.length, buyers, inflow: +inflow.toFixed(4), holders, top10: +(bals.slice(0, 10).reduce((s, x) => s + x, 0) / 1e9).toFixed(4),
    same_tx: nc.some((x) => x.created), same_slot: nc.some((x) => x.slot === ct.createSlot), early_2_slots: nc.some((x) => ct.createSlot != null && x.slot - ct.createSlot <= 2),
    routed: W.filter((x) => x.routed).length, fees: +(vol * 0.0125).toFixed(4) };
}

/** compare what PumpPortal gave us (pp: [{sig, trader, buy, sol, tok, at_ms}] in the first 20 s) with the chain */
export function compare(ct, pp, { creator, ppFeat }) {
  const cf = chainFeatures(ct, { creator }), W = new Set(ct.trades.filter((x) => ct.createTime == null || x.t <= ct.createTime + WIN_S).map((x) => x.sig));
  const ppSigs = new Set(pp.map((x) => x.sig)), missed = [...W].filter((s) => s !== ct.createSig && !ppSigs.has(s));
  const firstMissed = ct.trades.filter((x) => missed.includes(x.sig) && (x.created || x.slot === ct.createSlot)).length;
  const bySig = new Map(ct.trades.map((x) => [x.sig + "|" + (x.buy ? 1 : 0), x])); let wrongTrader = 0;
  for (const p of pp) { const c = bySig.get(p.sig + "|" + (p.buy ? 1 : 0)); if (c && c.owner !== p.trader) wrongTrader++; }
  // the trades both saw: does PumpPortal give the same direction and SOL as the chain? (sums per transaction and wallet)
  let matched = 0, sideWrong = 0, solGap = 0; const ppBy = new Map(); for (const p of pp) { const k = p.sig + "|" + p.trader; const o = ppBy.get(k) || { sol: 0 }; o.sol += p.buy ? p.sol : -p.sol; ppBy.set(k, o); }
  const chBy = new Map(); for (const x of ct.trades) { const k = x.sig + "|" + x.owner; const o = chBy.get(k) || { sol: 0 }; o.sol += x.buy ? x.sol : -x.sol; chBy.set(k, o); }
  for (const [k, o] of ppBy) { const c = chBy.get(k); if (!c) continue; matched++; if (Math.sign(o.sol) !== Math.sign(c.sol) && Math.abs(o.sol) > 1e-6) sideWrong++; solGap += Math.abs(o.sol - c.sol); }
  const late = ct.createTime == null ? null : { s0_1: 0, s1_3: 0, s3_10: 0, s10_20: 0 }; if (late) for (const sg of missed) { const x = ct.trades.find((y) => y.sig === sg); const d = x.t - ct.createTime; late[d <= 1 ? "s0_1" : d <= 3 ? "s1_3" : d <= 10 ? "s3_10" : "s10_20"]++; }
  return { matched, side_wrong: sideWrong, sol_gap: +solGap.toFixed(4), missed_when: late, chain_trades: W.size - (W.has(ct.createSig) ? 1 : 0), pp_trades: pp.length, missed: missed.length, first_slot_missed: firstMissed, wrong_trader: wrongTrader, chain: cf, pp: ppFeat,
    diff: ppFeat ? { buyers: ppFeat.buyers - cf.buyers, inflow: +(ppFeat.inflow - cf.inflow).toFixed(4), holders: ppFeat.holders - cf.holders, top10: +(ppFeat.top10 - cf.top10).toFixed(4) } : null };
}
