// jupiter.mjs — Jupiter API client (read-only: prices, token metadata/risk, routed QUOTES). Never signs, never calls /execute.
// Docs read 20 Nov 2026 (developers.jup.ag): base https://api.jup.ag, header x-api-key (optional; keyless = 0.5 req/s).
//   GET /price/v3?ids=…            ≤ 50 mints  → { mint: { usdPrice, liquidity, createdAt, decimals, blockId, priceChange24h } }; unreliable/inactive mints are OMITTED
//   GET /tokens/v2/search?query=…  ≤ 100 mints → identity, tokenProgram, audit flags, mcap, fdv, liquidity, holderCount, 5m/1h/6h/24h stats   (10 credits)
//   GET /tokens/v2/recent                       → mints ordered by first-pool creation
//   GET /tokens/v2/{category}/{interval}        → toptrending | toptraded | toporganicscore                                                    (5 credits)
//   GET /swap/v2/order?inputMint&outputMint&amount   (no `taker` → quote only, no transaction)                                               (1 credit)
// One shared rate bucket for all of the above (Keyless 0.5/s, Free 1/s, Developer 10/s, Launch 50/s). JUP_RPS sets our pacing.
// Field names of /order beyond inAmount/outAmount/feeBps/router are read defensively and the raw reply's keys are recorded,
// because the full response schema could not be fetched from this workspace (marked UNVERIFIED in docs/REVIEW.md).
export const WSOL = "So11111111111111111111111111111111111111112";
const BASE = () => process.env.JUP_BASE || "https://api.jup.ag";
import { JUP_CREDIT_BURST } from "./spec.mjs";
export const CREDITS = { price: 1, search: 10, recent: 1, category: 5, order: 1 };
export const ju = { calls: {}, credits: 0, errors: 0, limited: 0, lastErr: "", omitted: 0, requested: 0, lastOk: null, headers: {} };
let fetchImpl = (...a) => fetch(...a), next = 0;
export const setFetch = (f) => { fetchImpl = f; };
const nap = (ms) => new Promise((r) => setTimeout(r, ms));
const rps = () => Number(process.env.JUP_RPS || (process.env.JUP_API_KEY ? 1 : 0.5));
// Pacing respects BOTH limits: requests per second, and the plan's monthly credits (endpoints cost 1–50 credits each, so a
// request cap alone does not protect the allowance). JUP_CREDITS_MONTH (e.g. 25000000 on Developer) spreads credits evenly.
const creditsPerSec = () => (Number(process.env.JUP_CREDITS_MONTH || 0) > 0 ? Number(process.env.JUP_CREDITS_MONTH) / (30 * 86400) : Infinity);
// The credit allowance is a BUCKET (26 Nov 2026, paid plan): it fills at the monthly rate and holds up to JUP_CREDIT_BURST credits,
// so a 10-credit token search is paid from the reserve and does not hold every other request — a sale's quote included — for a
// second, as an even spacing by credits did. A request waits only when the reserve is empty. Unset allowance = no credit limit.
let credTok = JUP_CREDIT_BURST, credAt = 0;
const credWait = (cost, now) => { const cps = creditsPerSec(); if (!isFinite(cps)) return 0; if (credAt) credTok = Math.min(JUP_CREDIT_BURST, credTok + ((now - credAt) / 1000) * cps); credAt = now; return credTok >= cost ? 0 : Math.ceil(((cost - credTok) / cps) * 1000); };
// PRIORITY LANES on the one rate bucket: an executable quote for a scheduled order is never queued behind background work.
//   0 = routed quotes for orders that are DUE (a scheduled buy or sale waiting for its price)
//   1 = price samples AND routine position valuations, first come first served — measured live on the free key (20 Nov, 19:02 UK):
//       with valuations in lane 0 they took the whole allowance (269 quotes against 11 price requests in 5 minutes) and price sampling stalled
//   2 = discovery / metadata · 3 = background measurements
// A request that has waited is promoted one lane per 10 s (so background work is delayed, never starved) but nothing is ever
// promoted into lane 0.
const PRIO = { order: 0, price: 1, recent: 2, category: 2, search: 2 }; const waiting = []; let pumping = false, seq = 0;
// A FLOOR job (opts.floor, the runners watcher — runwatch.mjs; 28 Nov 2026) is never promoted: it stays in its own lane below position prices,
// it gives way again if something more urgent arrived while it waited for credits, and a floor job not sent by opts.expireMs is dropped
// (its promise fails with e.expired = true) rather than sent late. Every other caller behaves exactly as before.
/** the lane a waiting request is in at `now` (ms): lane 0 never changes; a FLOOR job is never promoted; any other job rises one lane per 10 s, not into 0 */
export const laneOf = (w, now) => (w.prio === 0 ? 0 : w.floor ? w.prio : Math.max(1, w.prio - Math.floor((now - w.at) / 10000)));
/** the waiting requests in the order they are sent (lane, then first come) */
export const sendOrder = (list, now) => list.slice().sort((a, b) => laneOf(a, now) - laneOf(b, now) || a.seq - b.seq);
/** after a floor job waited for credits: does something more urgent now wait? (then it goes back in the queue) */
export const yieldsTo = (w, list, now) => !!w.floor && list.some((x) => laneOf(x, now) < w.prio);
async function pump() { if (pumping) return; pumping = true; try { while (waiting.length) { const d = next - Date.now(); if (d > 0) await nap(d);
  const now = Date.now();
  for (let i = waiting.length - 1; i >= 0; i--) { const x = waiting[i]; if (x.exp && now > x.exp) { waiting.splice(i, 1); ju.expired = (ju.expired || 0) + 1; const e = new Error("dropped: not sent within its time limit"); e.expired = true; x.no(e); } } if (!waiting.length) break;
  const ord = sendOrder(waiting, now); waiting.length = 0; waiting.push(...ord);
  const w = waiting.shift(), cost = CREDITS[w.kind] ?? 1; { const cw = credWait(cost, Date.now()); if (cw > 0) { await nap(cw); credWait(cost, Date.now()); } }
  if (yieldsTo(w, waiting, Date.now())) { waiting.push(w); continue; } // something more urgent came in during the wait: it goes first
  if (isFinite(creditsPerSec())) credTok -= cost;
  next = Math.max(Date.now(), next) + 1000 / rps(); w.go(); } } finally { pumping = false; } }
function slot(kind, prio = PRIO[kind] ?? 2, { floor = false, expireMs = 0 } = {}) { return new Promise((go, no) => { waiting.push({ kind, prio, floor, exp: floor && expireMs > 0 ? Date.now() + expireMs : 0, seq: seq++, at: Date.now(), go, no }); pump(); }); }
export const queueDepth = () => waiting.length;
async function get(kind, path, { paced = true, prio, floor = false, expireMs = 0 } = {}) {
  if (paced) await slot(kind, prio, { floor, expireMs });
  ju.calls[kind] = (ju.calls[kind] || 0) + 1; ju.credits += CREDITS[kind] ?? 1;
  const req = Date.now() / 1000;
  let r; try { r = await fetchImpl(BASE() + path, { headers: process.env.JUP_API_KEY ? { "x-api-key": process.env.JUP_API_KEY } : {}, signal: AbortSignal.timeout(10000) }); } catch (e) { ju.errors++; ju.lastErr = `${kind}: ${e.message}`.slice(0, 160); throw e; }
  for (const [k, v] of r.headers || []) if (/ratelimit|credit|retry-after/i.test(k)) ju.headers[k] = v;
  if (r.status === 429) { ju.limited++; next = Date.now() + 2000; throw new Error("jupiter rate limited"); }
  let j; try { j = await r.json(); } catch { ju.errors++; throw new Error(`jupiter ${kind} HTTP ${r.status}`); }
  if (r.status >= 400) { ju.errors++; ju.lastErr = `${kind}: HTTP ${r.status} ${j?.error || j?.message || ""}`.slice(0, 160); const e = new Error(ju.lastErr); e.status = r.status; e.body = j; throw e; }
  ju.lastOk = Date.now() / 1000;
  return { j, req, resp: Date.now() / 1000 };
}
const num = (v) => (v == null || v === "" || isNaN(Number(v)) ? null : Number(v));

/** batched current prices. Returns { t, req, prices: Map(mint → {px, liqUsd, createdAt, decimals, blockId}), omitted: [mint…] }.
 *  A mint missing from the reply is MISSING COVERAGE — not a zero price, not a safe token, not a strategy failure. */
export async function prices(mints, { prio, floor = false, expireMs = 0 } = {}) { // opts: the runners watcher's background floor lane (runwatch.mjs); existing callers pass none
  if (mints.length > 50) throw new Error("≤ 50 mints per price request");
  const { j, req, resp } = await get("price", `/price/v3?ids=${mints.join(",")}`, { prio, floor, expireMs });
  const out = new Map(), omitted = [];
  for (const m of mints) { const x = j?.[m]; const px = num(x?.usdPrice); if (px > 0) out.set(m, { px, liqUsd: num(x.liquidity), createdAt: x.createdAt ? Math.floor(Date.parse(x.createdAt) / 1000) || num(x.createdAt) : null, decimals: num(x.decimals), blockId: num(x.blockId) }); else omitted.push(m); }
  ju.requested += mints.length; ju.omitted += omitted.length;
  return { t: resp, req, prices: out, omitted };
}
/** token metadata + risk indicators for ≤ 100 mints */
export async function tokens(mints) {
  if (mints.length > 100) throw new Error("≤ 100 mints per search");
  const { j, req, resp } = await get("search", `/tokens/v2/search?query=${mints.join(",")}`);
  return (Array.isArray(j) ? j : []).map((x) => ({ ...normToken(x), req, resp })); // req / resp: when this batch was asked and answered (recorded with every new-coin measurement)
}
const numsOf = (o) => { if (!o || typeof o !== "object") return null; const out = {}; for (const [k, v] of Object.entries(o)) if (typeof v !== "boolean" && num(v) != null) out[k] = num(v); return out; };
/** RECORDED MEASUREMENT for one token at an entry: holder count and the provider's own 5-minute and 1-hour statistics, kept
 *  with the request and reply times. The statistics objects are stored as returned (numeric fields only): their field names
 *  are the provider's, not ours, and nothing here is used as a filter. */
export async function tokenStats(mint) {
  const { j, req, resp } = await get("search", `/tokens/v2/search?query=${mint}`, { prio: 3 }); // background lane: never ahead of a quote or a price sample
  const x = (Array.isArray(j) ? j : []).find((y) => y.id === mint);
  if (!x) return { ok: false, req, t: resp, why: "token not returned" };
  return { ok: true, req, t: resp, holders: num(x.holderCount), top_holders_pct: num(x.audit?.topHoldersPercentage), organic: num(x.organicScore), liq_usd: num(x.liquidity), mcap: num(x.mcap), stats5m: numsOf(x.stats5m), stats1h: numsOf(x.stats1h), updated: x.updatedAt ?? null };
}
export async function recent() { const { j } = await get("recent", "/tokens/v2/recent"); return (Array.isArray(j) ? j : []).map(normToken); }
export async function category(cat, interval, limit = 100) { const { j } = await get("category", `/tokens/v2/${cat}/${interval}?limit=${limit}`); return (Array.isArray(j) ? j : []).map(normToken); }
export function normToken(x) {
  const a = x.audit || {};
  return { mint: x.id, twitter: x.twitter ?? null, symbol: x.symbol ?? null, decimals: num(x.decimals), token_program: x.tokenProgram ?? null, px: num(x.usdPrice), mcap: num(x.mcap), fdv: num(x.fdv), liq_usd: num(x.liquidity), holders: num(x.holderCount),
    circ_supply: num(x.circSupply), total_supply: num(x.totalSupply), launchpad: x.launchpad ?? null, first_pool: x.firstPool ? { id: x.firstPool.id ?? null, created: x.firstPool.createdAt ? Math.floor(Date.parse(x.firstPool.createdAt) / 1000) : null } : null, graduated_pool: x.graduatedPool ?? null, graduated_at: x.graduatedAt ? Math.floor(Date.parse(x.graduatedAt) / 1000) : null, // kept for diagnosis (30 Nov 2026: the missed SLOP graduated 3 s after creation)
    mint_authority_disabled: a.mintAuthorityDisabled ?? null, freeze_authority_disabled: a.freezeAuthorityDisabled ?? null, top_holders_pct: num(a.topHoldersPercentage), is_sus: a.isSus ?? null, organic: num(x.organicScore), keys: Object.keys(x),
    stats5m: numsOf(x.stats5m), stats1h: numsOf(x.stats1h), curve_pct: num(x.bondingCurve), updated: x.updatedAt ?? null }; // the provider's own 5-minute / 1-hour statistics, as returned (numeric fields only) — read by the new-coin books (newcoin.mjs)
}
/** a routed quote, exact size. side "buy": spend `amount` lamports of SOL for the token; "sell": sell `amount` raw token units for SOL.
 *  Returns { ok, req, t, in, out (raw units), router, route: [labels], feeBps, impact, keys } or { ok: false, why } — a missing route stays visible. */
export async function quote(mint, side, amountRaw, { urgent = true } = {}) {
  const [i, o] = side === "buy" ? [WSOL, mint] : [mint, WSOL];
  try {
    const { j, req, resp } = await get("order", `/swap/v2/order?inputMint=${i}&outputMint=${o}&amount=${BigInt(Math.floor(amountRaw))}`, { paced: true, prio: urgent ? 0 : 1 }); // lane 0 only for an order that is DUE; a routine valuation shares lane 1 with price samples
    const out = num(j?.outAmount), inn = num(j?.inAmount) ?? Number(amountRaw);
    if (!(out > 0)) return { ok: false, req, t: resp, why: (j?.errorMessage || j?.error || "no route / no output amount").toString().slice(0, 160), keys: Object.keys(j || {}) };
    const route = Array.isArray(j.routePlan) ? j.routePlan.map((r) => r?.swapInfo?.label ?? r?.label ?? "?") : null;
    return { ok: true, req, t: resp, in: inn, out, router: j.router ?? null, route, feeBps: num(j.feeBps), platformFee: j.platformFee ?? null, impact: num(j.priceImpactPct ?? j.priceImpact), keys: Object.keys(j) };
  } catch (e) { return { ok: false, t: Date.now() / 1000, why: String(e.message).slice(0, 160), status: e.status ?? null }; }
}
