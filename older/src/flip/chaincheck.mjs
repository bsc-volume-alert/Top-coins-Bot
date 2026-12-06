// CHAIN CHECK v2 (owner 6 Dec 2026 16:24 UK; rebuilt 17:20 after ChatGPT's review of v1).
// The reference is pump.fun's OWN TradeEvent / CreateEvent records inside each transaction (IDL pump-public-docs, events TradeEvent
// [189,219,127,211,78,230,97,238] and CreateEvent [27,114,169,77,222,235,99,118]) — one record per swap, in order, with its SOL, tokens,
// direction, the pump.fun "user", and the curve's reserves after it. Read from "Program data:" logs and from self-CPI inner instructions.
// No netting, no allocation by token share (v1's lamport-change method turned a 3-SOL buy + 2-SOL sale into 1 + 1).
// Creation = the CreateEvent of this mint; without one the comparison is INCOMPLETE and left out. Read-only.
import { bs58dec } from "../decoder.mjs";

const TRADE = Buffer.from([189, 219, 127, 211, 78, 230, 97, 238]), CREATE = Buffer.from([27, 114, 169, 77, 222, 235, 99, 118]);
const EVENT_IX = Buffer.from([0xe4, 0x45, 0xa5, 0x2e, 0x51, 0xcb, 0x9a, 0x1d]); // anchor's self-CPI event tag
const B58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const b58 = (buf) => { let n = BigInt("0x" + (Buffer.from(buf).toString("hex") || "0")), s = ""; while (n > 0n) { s = B58[Number(n % 58n)] + s; n /= 58n; } for (const x of buf) { if (x === 0) s = "1" + s; else break; } return s; };
const pk = (b, o) => b58(b.subarray(o, o + 32)), u64 = (b, o) => b.readBigUInt64LE(o);

/** decode one TradeEvent payload (after its 8-byte discriminator) */
export function decodeTrade(p) { if (p.length < 32 + 8 + 8 + 1 + 32 + 8 + 8 * 4) return null; let o = 0; const mint = pk(p, o); o += 32; const sol = u64(p, o); o += 8; const tok = u64(p, o); o += 8; const buy = p[o] === 1; o += 1; const user = pk(p, o); o += 32; const ts = Number(p.readBigInt64LE(o)); o += 8;
  const vS = u64(p, o), vT = u64(p, o + 8); return { mint, sol: Number(sol) / 1e9, tok: Number(tok) / 1e6, buy, user, ts, vS: Number(vS) / 1e9, vT: Number(vT) / 1e6 }; }
const decodeCreate = (p) => { try { let o = 0; const str = () => { const n = p.readUInt32LE(o); o += 4; const s = p.subarray(o, o + n).toString("utf8"); o += n; return s; }; str(); str(); str(); return { mint: pk(p, o), curve: pk(p, o + 32), user: pk(p, o + 64) }; } catch { return null; } };

/** every pump.fun event in a transaction, in order: logs first ("Program data:"), else self-CPI inner instructions */
export function eventsOf(tx) {
  const out = [], push = (buf) => { if (buf.length < 16) return; const d = buf.subarray(0, 8), p = buf.subarray(8); if (d.equals(TRADE)) { const e = decodeTrade(p); if (e) out.push({ kind: "trade", ...e }); } else if (d.equals(CREATE)) { const e = decodeCreate(p); if (e) out.push({ kind: "create", ...e }); } };
  for (const l of tx.meta?.logMessages || []) if (l.startsWith("Program data: ")) { try { push(Buffer.from(l.slice(14), "base64")); } catch {} }
  if (!out.length) for (const g of tx.meta?.innerInstructions || []) for (const ix of g.instructions || []) { if (typeof ix.data !== "string") continue; let b; try { b = Buffer.from(bs58dec(ix.data)); } catch { continue; } if (b.length > 16 && b.subarray(0, 8).equals(EVENT_IX)) push(b.subarray(8)); }
  return out;
}

/** chain events of one coin, from Helius full transactions; { complete:false } when the creation was not found */
export function chainTrades(txs, { mint }) {
  const trades = []; let create = null;
  for (const tx of txs) { if (!tx?.meta || tx.meta.err) continue; const sig = tx.transaction?.signatures?.[0] ?? tx.signature; let pos = 0;
    for (const e of eventsOf(tx)) { if (e.mint !== mint) continue; if (e.kind === "create" && !create) create = { sig, slot: tx.slot, t: tx.blockTime, user: e.user };
      if (e.kind === "trade") trades.push({ sig, slot: tx.slot, idx: tx.transactionIndex ?? null, pos: pos++, t: tx.blockTime, user: e.user, buy: e.buy, sol: e.sol, tok: e.tok, vS: e.vS, vT: e.vT, inCreate: false }); } }
  if (create) for (const x of trades) if (x.sig === create.sig) x.inCreate = true;
  return { complete: !!create, create, trades };
}

/** the books' ledger features from a list of trades {w, buy, sol, tok} — the SAME function for both sides, so only the data differs */
export function ledger(list, { creator, devTok = 0 }) {
  const bal = new Map(devTok > 0 && creator ? [[creator, devTok]] : []), sol = new Map();
  for (const x of list) { bal.set(x.w, (bal.get(x.w) || 0) + (x.buy ? x.tok : -x.tok)); if (x.w !== creator) sol.set(x.w, (sol.get(x.w) || 0) + (x.buy ? x.sol : -x.sol)); }
  let buyers = 0, inflow = 0, holders = 0; const bals = [];
  for (const [w, b] of bal) { if (b > 1e-6) { holders++; bals.push(b); } if (w === creator) continue; const s = sol.get(w) || 0; inflow += s; if (s >= 0.05 && b > 1e-6) buyers++; }
  bals.sort((a, b) => b - a); return { trades: list.length, buyers, inflow: +inflow.toFixed(4), holders, top10: +(bals.slice(0, 10).reduce((s, x) => s + x, 0) / 1e9).toFixed(4) };
}

/** compare: pp = PumpPortal messages [{sig, trader, buy, sol, tok, at}] (at = ms after our launch message), cutMs = our decision cutoff (20 s) */
export function compare(ct, pp, { creator, cutMs = 20000 }) {
  if (!ct.complete) return { complete: false };
  const W = ct.trades.filter((x) => !x.inCreate && x.t <= ct.create.t + 20); // the chain's first 20 s (block time, 1 s resolution); the dev's own buy left out on both sides
  const used = new Set(), match = (x) => { let best = -1; for (let i = 0; i < pp.length; i++) { if (used.has(i)) continue; const p = pp[i]; if (p.sig !== x.sig || p.buy !== x.buy) continue; if (Math.abs(p.tok - x.tok) <= Math.max(1e-6 * x.tok, 1e-6)) { best = i; break; } if (best < 0) best = i; } if (best >= 0) used.add(best); return best; };
  let seen = 0, timely = 0, wrongUser = 0, solGap = 0; const missWhen = { s0_1: 0, s1_3: 0, s3_10: 0, s10_20: 0 }, gaps = [];
  for (const x of W) { const i = match(x); const d = x.t - ct.create.t;
    if (i < 0) { missWhen[d <= 1 ? "s0_1" : d <= 3 ? "s1_3" : d <= 10 ? "s3_10" : "s10_20"]++; continue; }
    const p = pp[i]; seen++; if (p.at <= cutMs) timely++; if (p.trader !== x.user) wrongUser++; const g = Math.abs(p.sol - x.sol); solGap += g; if (g > 1e-6) gaps.push({ sig: x.sig.slice(0, 12), pp: p.sol, chain: x.sol, buy: x.buy }); }
  const dirWrong = pp.filter((p, i) => !used.has(i) && W.some((x) => x.sig === p.sig && x.buy !== p.buy)).length; // a PumpPortal message whose transaction has only the other direction on chain
  const devTok = ct.trades.find((x) => x.inCreate && x.buy)?.tok || 0;
  const chainF = ledger(W.map((x) => ({ w: x.user, buy: x.buy, sol: x.sol, tok: x.tok })), { creator, devTok });
  const ppF = ledger(pp.filter((p) => p.at <= cutMs).map((p) => ({ w: p.trader, buy: p.buy, sol: p.sol, tok: p.tok })), { creator, devTok });
  return { complete: true, chain_events: W.length, seen, timely, missed: W.length - seen, missed_when: missWhen, wrong_user: wrongUser, side_wrong: dirWrong, sol_gap: +solGap.toFixed(6), gaps: gaps.sort((a, b) => Math.abs(b.pp - b.chain) - Math.abs(a.pp - a.chain)).slice(0, 5),
    facts: { same_slot: W.some((x) => x.slot === ct.create.slot), early_2_slots: W.some((x) => x.slot - ct.create.slot <= 2), in_create_tx: Math.max(0, ct.trades.filter((x) => x.inCreate).length - 1) }, chain: chainF, pp: ppF,
    diff: { buyers: ppF.buyers - chainF.buyers, inflow: +(ppF.inflow - chainF.inflow).toFixed(4), holders: ppF.holders - chainF.holders, top10: +(ppF.top10 - chainF.top10).toFixed(4) } };
}
