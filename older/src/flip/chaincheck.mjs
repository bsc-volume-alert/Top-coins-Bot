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
const decodeCreate = (p) => { try { let o = 0; const str = () => { const n = p.readUInt32LE(o); o += 4; const s = p.subarray(o, o + n).toString("utf8"); o += n; return s; }; str(); str(); str(); return { mint: pk(p, o), curve: pk(p, o + 32), user: pk(p, o + 64), creator: pk(p, o + 96) }; } catch { return null; } };

export const PUMP = "6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P";
/** every pump.fun event in a transaction, in order — only events the PUMP PROGRAM itself emitted (ChatGPT 17:37: another program can log the
 *  same bytes): "Program data:" lines while pump.fun is the running program, and self-CPI event instructions addressed to pump.fun. Both are
 *  read; the fuller list wins (a truncated log can hold fewer). truncated = the log says so. */
export function eventsOf(tx) {
  const dec = (buf, out) => { if (buf.length < 16) return; const d = buf.subarray(0, 8), p = buf.subarray(8); if (d.equals(TRADE)) { const e = decodeTrade(p); if (e) out.push({ kind: "trade", ...e }); } else if (d.equals(CREATE)) { const e = decodeCreate(p); if (e) out.push({ kind: "create", ...e }); } };
  const fromLogs = [], stack = []; let truncated = false;
  for (const l of tx.meta?.logMessages || []) { const inv = l.match(/^Program (\w+) invoke/); if (inv) { stack.push(inv[1]); continue; } if (/^Program \w+ (success|failed)/.test(l)) { stack.pop(); continue; } if (l === "Log truncated") truncated = true; // the runtime's own marker (ChatGPT 17:49)
    if (l.startsWith("Program data: ") && stack.at(-1) === PUMP) { try { dec(Buffer.from(l.slice(14), "base64"), fromLogs); } catch {} } }
  const keys = [...(tx.transaction?.message?.accountKeys || []), ...(tx.meta?.loadedAddresses?.writable || []), ...(tx.meta?.loadedAddresses?.readonly || [])].map((k) => (typeof k === "string" ? k : k.pubkey)), fromCpi = [];
  for (const g of tx.meta?.innerInstructions || []) for (const ix of g.instructions || []) { const prog = ix.programId ?? keys[ix.programIdIndex]; if (prog !== PUMP || typeof ix.data !== "string") continue; let b; try { b = Buffer.from(bs58dec(ix.data)); } catch { continue; } if (b.length > 16 && b.subarray(0, 8).equals(EVENT_IX)) dec(b.subarray(8), fromCpi); }
  const out = fromCpi.length > fromLogs.length ? fromCpi : fromLogs; out.truncated = truncated && fromCpi.length <= fromLogs.length; return out;
}

/** chain events of one coin, from Helius full transactions; { complete:false } when the creation was not found */
export function chainTrades(txs, { mint }) {
  const trades = []; let create = null, truncated = 0, noSol = 0;
  let noTime = 0;
  for (const tx of txs) { if (!tx?.meta || tx.meta.err) continue; if (tx.blockTime == null) { noTime++; continue; } const sig = tx.transaction?.signatures?.[0] ?? tx.signature; let pos = 0; const evs = eventsOf(tx); if (evs.truncated) truncated++;
    for (const e of evs) { if (e.mint !== mint) continue; if (e.kind === "create" && !create) create = { sig, slot: tx.slot, t: tx.blockTime, user: e.user, creator: e.creator };
      if (e.kind === "trade") { if (!(e.sol > 0) && e.tok > 0) noSol++; trades.push({ sig, slot: tx.slot, idx: tx.transactionIndex ?? null, pos: pos++, t: tx.blockTime, user: e.user, buy: e.buy, sol: e.sol, tok: e.tok, vS: e.vS, vT: e.vT, inCreate: false, devBuy: false }); } } }
  if (create) { for (const x of trades) if (x.sig === create.sig) x.inCreate = true; const d = trades.find((x) => x.inCreate && x.buy && x.user === create.user); if (d) d.devBuy = true; }
  return { complete: !!create && !truncated && !noSol && !noTime, why: !create ? "no creation event" : truncated ? "truncated log" : noSol ? "not a SOL-quoted coin" : noTime ? "transaction without block time" : null, create, trades };
}

/** the books' ledger features from a list of trades {w, buy, sol, tok} — the SAME function for both sides, so only the data differs */
export function ledger(list, { creator, devTok = 0 }) {
  const bal = new Map(devTok > 0 && creator ? [[creator, devTok]] : []), sol = new Map();
  for (const x of list) { bal.set(x.w, (bal.get(x.w) || 0) + (x.buy ? x.tok : -x.tok)); if (x.w !== creator) sol.set(x.w, (sol.get(x.w) || 0) + (x.buy ? x.sol : -x.sol)); }
  let buyers = 0, inflow = 0, holders = 0; const bals = [];
  for (const [w, b] of bal) { if (b > 1e-6) { holders++; bals.push(b); } if (w === creator) continue; const s = sol.get(w) || 0; inflow += s; if (s >= 0.05 && b > 1e-6) buyers++; }
  bals.sort((a, b) => b - a); return { trades: list.length, buyers, inflow: +inflow.toFixed(4), holders, top10: +(bals.slice(0, 10).reduce((s, x) => s + x, 0) / 1e9).toFixed(4) };
}

/** compare: pp = PumpPortal messages [{sig, trader, buy, sol, tok, at}] (at = ms after our launch message), devTokPP = PumpPortal's own launch figure */
export function compare(ct, pp, { creator, devTokPP = 0, rawSigs = null, range = null }) {
  if (!ct.complete) return { complete: false, why: ct.why };
  if (range && !(ct.create.t >= range.gte && ct.create.t + 20 < range.lt)) return { complete: false, why: "query window does not cover creation +20 s" };
  const W = ct.trades.filter((x) => !x.devBuy && x.t <= ct.create.t + 20); // the chain's first 20 s (block time); only the dev's own launch buy is left out (other buys in the creation transaction stay — ChatGPT 17:37)
  // MATCHING (ChatGPT 17:49): events and messages grouped by signature + direction + exact tokens; inside a group the same-wallet pairs are
  // reserved first; what is left is paired in order — a definite WRONG WALLET only when one event and one message are left, otherwise AMBIGUOUS.
  const key = (sig, buy, tok) => sig + "|" + (buy ? 1 : 0) + "|" + Math.round(tok * 1e6), G = new Map();
  W.forEach((x, i) => { const k = key(x.sig, x.buy, x.tok); if (!G.has(k)) G.set(k, { ev: [], pm: [] }); G.get(k).ev.push(i); });
  pp.forEach((p, i) => { const k = key(p.sig, p.buy, p.tok); if (G.has(k)) G.get(k).pm.push(i); });
  const pairOf = new Map(), used = new Set(); let ambiguous = 0, wrongUser = 0;
  for (const g of G.values()) { const evL = [], pmL = new Set(g.pm);
    for (const e of g.ev) { const j = [...pmL].find((k) => pp[k].trader === W[e].user); if (j != null) { pairOf.set(e, j); pmL.delete(j); } else evL.push(e); }
    const left = [...pmL]; evL.forEach((e, n) => { if (n < left.length) { pairOf.set(e, left[n]); if (evL.length === 1 && left.length === 1) wrongUser++; else ambiguous++; } }); }
  for (const j of pairOf.values()) used.add(j);
  let seen = 0, solGap = 0; const by = { s20: 0, s40: 0, s60: 0 }, missWhen = { s0_1: 0, s1_3: 0, s3_10: 0, s10_20: 0 }, gaps = [], missed = [];
  W.forEach((x, e) => { const d = x.t - ct.create.t; const i = pairOf.has(e) ? pairOf.get(e) : -1;
    if (i < 0) { missWhen[d <= 1 ? "s0_1" : d <= 3 ? "s1_3" : d <= 10 ? "s3_10" : "s10_20"]++; if (!missed.some((m) => m.sig === x.sig)) missed.push({ sig: x.sig, pos: x.pos, s: d, raw: rawSigs ? rawSigs.has(x.sig) : null }); return; }
    const p = pp[i]; seen++; if (p.at <= 20000) by.s20++; if (p.at <= 40000) by.s40++; if (p.at <= 60000) by.s60++; const g = Math.abs(p.sol - x.sol); solGap += g; if (g > 1e-9) gaps.push({ sig: x.sig.slice(0, 12), pp: p.sol, chain: x.sol, buy: x.buy }); });
  const missedRaw = rawSigs ? missed.filter((m) => m.raw).length : null; // a missed trade whose signature DID arrive from PumpPortal (then lost locally) vs never arrived
  const inWin = new Set(W.map((x) => x.sig)), ppUnmatched = pp.filter((p, i) => !used.has(i) && inWin.has(p.sig)).length; // PumpPortal messages for chain-window transactions that match no chain event
  const devChain = ct.trades.find((x) => x.devBuy);
  const chainF = ledger(W.map((x) => ({ w: x.user, buy: x.buy, sol: x.sol, tok: x.tok })), { creator: ct.create.user, devTok: devChain?.tok || 0 });
  const ppF = ledger(pp.filter((p) => p.at <= 20000).map((p) => ({ w: p.trader, buy: p.buy, sol: p.sol, tok: p.tok })), { creator, devTok: devTokPP });
  return { complete: true, chain_events: W.length, seen, by, missed: W.length - seen, missed_when: missWhen, missed_sigs: missed.slice(0, 8), missed_raw: missedRaw, wrong_user: wrongUser, ambiguous, pp_unmatched: ppUnmatched, sol_gap: +solGap.toFixed(6),
    gaps: gaps.sort((a, b) => Math.abs(b.pp - b.chain) - Math.abs(a.pp - a.chain)).slice(0, 5),
    launch: { dev_tok_pp: devTokPP, dev_tok_chain: devChain?.tok ?? null, creator_pp: creator, user_chain: ct.create.user, creator_chain: ct.create.creator },
    facts: (() => { const B = W.filter((x) => x.buy && x.user !== ct.create.user); return { same_slot: B.some((x) => x.slot === ct.create.slot), early_2_slots: B.some((x) => x.slot - ct.create.slot <= 2), in_create_tx: B.filter((x) => x.inCreate).length }; })(), /* buys by others only (ChatGPT 17:49) */ chain: chainF, pp: ppF,
    diff: { buyers: ppF.buyers - chainF.buyers, inflow: +(ppF.inflow - chainF.inflow).toFixed(4), holders: ppF.holders - chainF.holders, top10: +(ppF.top10 - chainF.top10).toFixed(4) } };
}
