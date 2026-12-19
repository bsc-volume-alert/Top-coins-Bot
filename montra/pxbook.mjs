// Price book for the website (owner 14 Dec 2026 12:29 UK: "all the market caps need to be available… I need to have a 7-day, a 1 hour,
// a 24-hour… Please fill in all the gaps for the whole website").
// GMGN's top list drops smaller coins (SOTTO, TOKOS, HOUDINI, PROP…), and the recorder only reads Montra pools it still keeps, so the page
// showed "no price" and "–". This book reads every coin the page shows from two public services (no key, nothing stored but prices):
//  · DexScreener — price, market cap, 1 h / 6 h / 24 h change of the coin's biggest pool. Batches of 30 coins, one round a minute
//    (their limit is 300 calls a minute). A window with no trades is left out by DexScreener, which means no change: shown as 0%.
//  · GeckoTerminal — 4-hour candles of that pool for the 7-day change. One call every 6 s at most (their limit is 30 a minute);
//    each coin refreshed every 6 h. A coin younger than 7 days is measured from its first candle (marked "since launch").
// Display only: nothing here buys or sells, and the trader never reads it.
import { readFileSync, writeFileSync, renameSync } from "node:fs";

const DS = "https://api.dexscreener.com/tokens/v1/elysium/", GT = "https://api.geckoterminal.com/api/v2/networks/elysium/pools/";
const DS_S = 60, GT_GAP_MS = 6000, GT_EVERY_S = 6 * 3600, MAX = 300;
const B = { t: 0, c: {}, miss: {}, err: 0, lastErr: "", gtT: 0, gtErr: "", gtOk: 0 }; // c[token] = { sym, px, mc, pc1, pc6, pc, quiet1, born, pool, liq, t, p7, l7, t7, pc7 }
let FILE = null, log = () => {}, want = () => [], dirty = false;
const now = () => Math.floor(Date.now() / 1000), nap = (ms) => new Promise((r) => setTimeout(r, ms)), low = (s) => String(s || "").toLowerCase();
const num = (v) => (v == null || v === "" || !isFinite(+v) ? null : +v);

async function J(u) { const r = await fetch(u, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(15000) }); if (!r.ok) { const e = new Error("HTTP " + r.status); e.code = r.status; throw e; } return r.json(); }

function p7Set(o) { if (o && o.px > 0 && o.p7 > 0) o.pc7 = (o.px / o.p7 - 1) * 100; }

async function dsRound() {
  let T = []; try { T = [...new Set(want().map(low).filter((x) => /^0x[0-9a-f]{40}$/.test(x)))].slice(0, MAX); } catch {}
  for (let i = 0; i < T.length; i += 30) {
    const part = T.slice(i, i + 30), inPart = new Set(part);
    try {
      const a = await J(DS + part.join(",")), pairs = new Map(), first = new Map();
      for (const p of Array.isArray(a) ? a : []) { const tk = low(p.baseToken?.address); if (!inPart.has(tk)) continue;
        const o = pairs.get(tk); if (!o || (num(p.liquidity?.usd) || 0) > (num(o.liquidity?.usd) || 0)) pairs.set(tk, p);
        const c0 = num(p.pairCreatedAt); if (c0 && (!first.has(tk) || c0 < first.get(tk))) first.set(tk, c0); }
      for (const [tk, p] of pairs) { const px = num(p.priceUsd); if (!(px > 0)) continue; const pc = p.priceChange || {}, o = B.c[tk] || {};
        const n = { ...o, sym: String(p.baseToken?.symbol || o.sym || "?").slice(0, 16), px, mc: num(p.marketCap) || num(p.fdv) || o.mc || null,
          pc1: num(pc.h1) ?? 0, pc6: num(pc.h6) ?? 0, pc: num(pc.h24) ?? 0, quiet1: num(pc.h1) == null, quiet24: num(pc.h24) == null,
          born: first.has(tk) ? Math.floor(first.get(tk) / 1000) : o.born || null, pool: low(p.pairAddress), liq: num(p.liquidity?.usd) || 0, t: now() };
        if (o.pool && o.pool !== n.pool) { n.p7 = null; n.t7 = 0; n.pc7 = null; } // biggest pool changed: read its 7-day candles again
        p7Set(n); B.c[tk] = n; delete B.miss[tk]; dirty = true; }
      for (const tk of part) if (!pairs.has(tk)) B.miss[tk] = now(); // DexScreener has no pool with a price for this coin
      B.err = 0;
    } catch (e) { B.err++; B.lastErr = String(e?.message || e).slice(0, 60); if (B.err === 1 || B.err % 30 === 0) log("price book: DexScreener read failed", B.lastErr); }
    await nap(1200);
  }
  B.t = now();
}

async function gtOne() {
  const T = now(), cand = Object.entries(B.c).filter(([, o]) => o.pool && (!o.t7 || T - o.t7 > GT_EVERY_S) && T - (o.t || 0) < 3600).sort((a, b) => (a[1].t7 || 0) - (b[1].t7 || 0));
  if (!cand.length) return false;
  const [tk, o] = cand[0];
  try {
    const j = await J(`${GT}${o.pool}/ohlcv/hour?aggregate=4&limit=46&currency=usd`), L = (j?.data?.attributes?.ohlcv_list || []).map((x) => x.map(Number)).filter((x) => x[0] > 0 && x[4] > 0).sort((a, b) => a[0] - b[0]);
    const tgt = T - 7 * 86400; let p7 = null, l7 = false;
    for (const x of L) if (x[0] <= tgt) p7 = x[4];
    if (p7 == null && L.length) { p7 = L[0][1] > 0 ? L[0][1] : L[0][4]; l7 = true; }
    const n = B.c[tk]; if (n) { n.p7 = p7; n.l7 = l7; n.t7 = T; p7Set(n); if (p7 == null) n.pc7 = null; dirty = true; }
    B.gtOk++; B.gtErr = "";
  } catch (e) { const n = B.c[tk]; if (e?.code === 404 && n) { n.t7 = T; dirty = true; } B.gtErr = String(e?.message || e).slice(0, 60); if (e?.code === 429) await nap(60000); }
  B.gtT = now(); return true;
}

function save() { if (!FILE || !dirty) return; try { writeFileSync(FILE + ".tmp", JSON.stringify(B)); renameSync(FILE + ".tmp", FILE); dirty = false; } catch {} }

export function pxStart({ file, wanted, logf }) {
  FILE = file || null; if (typeof wanted === "function") want = wanted; if (typeof logf === "function") log = logf;
  try { const j = JSON.parse(readFileSync(FILE, "utf8")); if (j && j.c) Object.assign(B.c, j.c); if (j && j.miss) Object.assign(B.miss, j.miss); } catch {}
  (async () => { await nap(20000); for (;;) { try { await dsRound(); } catch {} const until = now() + DS_S; while (now() < until) { let did = false; try { did = await gtOne(); } catch {} await nap(did ? GT_GAP_MS : 5000); } save(); } })();
  log("price book: on (DexScreener every 60 s for price / market cap / 1 h / 6 h / 24 h; GeckoTerminal candles for 7 d)");
}

// a reading counts only if it is under 15 minutes old
export function pxGet(token) { const o = B.c[low(token)]; return o && now() - (o.t || 0) < 900 ? o : null; }
// the time DexScreener last answered that it has no trading pool for this coin (null if it has one, or was not asked)
export function pxMiss(token) { const t = B.miss[low(token)]; return t && now() - t < 900 ? t : null; }
// the last reading of any age (to show what a coin was worth before DexScreener stopped listing its pool)
export function pxLast(token) { return B.c[low(token)] || null; }
export function pxStatus() { const T = now(), all = Object.values(B.c), fresh = all.filter((o) => T - (o.t || 0) < 900).length, d7 = all.filter((o) => o.pc7 != null && T - (o.t || 0) < 900).length; return { t: B.t, fresh, d7, err: B.err, lastErr: B.lastErr, gtErr: B.gtErr }; }
