// USD prices. BNB from the PancakeSwap V2 WBNB/USDT pool; stablecoins = $1; any other quote token only via its V2 pool with WBNB and at least
// MIN_BNB of liquidity — otherwise it is UNTRUSTED (trades recorded, never a buy). Decimals read from each token contract (never assumed).
import { A, STABLES } from "./config.mjs"; import { ethCall, word, big, addr } from "./rpc.mjs";
const MIN_BNB = 20; export const px = { bnb: 0, bnbAt: 0, quotes: new Map() }; // quote → { dec, usd, at, trusted, sym }
async function reserves(pair) { const r = await ethCall(pair, "0x0902f1ac"); return [big(word(r, 0)), big(word(r, 1))]; }
export async function refreshBnb() { try { const [r0, r1] = await reserves(A.V2_WBNB_USDT); const v = Number(r0 * 10000n / r1) / 10000; if (v > 50 && v < 100000) { px.bnb = v; px.bnbAt = Date.now(); } } catch {} return px.bnb; }
export async function decimals(tok) { try { return Number(big(word(await ethCall(tok, "0x313ce567"), 0))); } catch { return null; } }
export async function quoteInfo(q) { q = (q || "0x0000000000000000000000000000000000000000").toLowerCase(); let e = px.quotes.get(q);
  if (e && Date.now() - e.at < 60000) return e;
  if (q === "0x0000000000000000000000000000000000000000" || q === A.WBNB) e = { dec: 18, usd: px.bnb, trusted: px.bnb > 0, sym: "BNB" };
  else if (STABLES[q]) e = { dec: (await decimals(q)) ?? null, usd: 1, trusted: true, sym: STABLES[q] };
  else { const dec = await decimals(q); let usd = 0, trusted = false;
    try { const pair = addr(word(await ethCall(A.V2_FACTORY, "0xe6a43905" + q.slice(2).padStart(64, "0") + A.WBNB.slice(2).padStart(64, "0")), 0));
      if (pair !== "0x0000000000000000000000000000000000000000") { const [r0, r1] = await reserves(pair), qIs0 = q < A.WBNB, rq = qIs0 ? r0 : r1, rb = qIs0 ? r1 : r0;
        const bnbSide = Number(rb / 10n ** 14n) / 1e4; if (dec != null && rq > 0n) { usd = (Number(rb) / 1e18) / (Number(rq) / 10 ** dec) * px.bnb; trusted = bnbSide >= MIN_BNB && usd > 0; } } } catch {}
    e = { dec, usd, trusted, sym: "?" }; }
  e.at = Date.now(); if (e.dec == null) e.trusted = false; px.quotes.set(q, e); return e; }
setInterval(refreshBnb, 10000);
