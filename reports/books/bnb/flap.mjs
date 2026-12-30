// Flap Portal + PancakeSwap V2 decoding (BigInt throughout). Flap events carry no indexed arguments: every field is a 32-byte data word.
// TokenBought/TokenSold(ts, token, trader, tokenAmount, quoteAmount, fee, postPrice) — quoteAmount is in the coin's QUOTE token's own units
// (decimals per quote token); tokenAmount in 18 decimals. Unknown or unpriced quote → the trade is recorded but can never trigger a buy.
import { T, A } from "./config.mjs"; import { word, big, addr, str, num } from "./rpc.mjs";
export const dstats = { flap: {}, v2: 0, bad: 0, unknownFlap: {} };
const NAME = { [T.flapCreate]: "create", [T.flapBuy]: "buy", [T.flapSell]: "sell", [T.flapDex]: "grad", [T.flapQuote]: "quote", [T.flapTax]: "tax", [T.flapCLPool]: "clpool",
  [T.flapThresh]: "thresh", [T.flapCurveV2]: "curve", [T.flapDexPref]: "dexpref", [T.flapMigrator]: "migrator", [T.flapVersion]: "version" };
export function decode(l) {
  const a = l.address.toLowerCase(), t0 = l.topics?.[0], base = { n: num(l.blockNumber), tx: l.transactionHash, li: num(l.logIndex), bh: l.blockHash };
  if (a === A.FLAP) { const k = NAME[t0]; if (!k) { dstats.unknownFlap[t0] = (dstats.unknownFlap[t0] || 0) + 1; return null; } dstats.flap[k] = (dstats.flap[k] || 0) + 1; const d = l.data, w = (i) => word(d, i);
    try { switch (k) {
      case "create": return { ...base, k, ts: Number(big(w(0))), creator: addr(w(1)), token: addr(w(3)), name: str(d, 4), symbol: str(d, 5) };
      case "buy": case "sell": return { ...base, k, ts: Number(big(w(0))), token: addr(w(1)), trader: addr(w(2)), tokRaw: big(w(3)), qRaw: big(w(4)), feeRaw: big(w(5)), postPriceRaw: big(w(6)) };
      case "grad": return { ...base, k, token: addr(w(0)), pool: addr(w(1)), tokRaw: big(w(2)), qRaw: big(w(3)) };
      case "quote": return { ...base, k, token: addr(w(0)), quote: addr(w(1)) };
      case "tax": return { ...base, k, token: addr(w(0)), taxBps: Number(big(w(1))) };
      case "clpool": return { ...base, k, token: addr(w(0)), poolId: "0x" + w(1) };
      case "dexpref": case "migrator": case "version": case "thresh": return { ...base, k, token: addr(w(0)), value: big(w(1)).toString() };
      default: return { ...base, k, token: addr(w(0)) }; } } catch { dstats.bad++; return null; } }
  if (t0 === T.v2Swap) { dstats.v2++; const d = l.data; // Swap(sender idx, amount0In, amount1In, amount0Out, amount1Out, to idx)
    return { ...base, k: "v2swap", pool: a, sender: addr(l.topics[1]), to: addr(l.topics[2]), a0In: big(word(d, 0)), a1In: big(word(d, 1)), a0Out: big(word(d, 2)), a1Out: big(word(d, 3)) }; }
  return null; // V3 / Infinity / four.meme decoded later, once those routes are enabled
}
