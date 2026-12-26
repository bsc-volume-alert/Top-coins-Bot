// Providers: Chainstack primary, Alchemy fallback (pay-as-you-go, only used when Chainstack fails). Keys come from /root/bnb-burst/.env only.
import { readFileSync } from "node:fs"; import { DIR } from "./config.mjs";
export const env = (() => { const o = {}; try { for (const l of readFileSync(DIR + "/.env", "utf8").split("\n")) { const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*["']?([^"'\s#]+)/); if (m) o[m[1]] = m[2]; } } catch {} return o; })();
export const P = {
  cs: env.CHAINSTACK_BSC_HTTPS ? { id: "cs", http: env.CHAINSTACK_BSC_HTTPS, ws: env.CHAINSTACK_BSC_WSS } : null,
  alc: env.BNB_TEST_ALC ? { id: "alc", http: env.BNB_TEST_ALC, ws: env.BNB_TEST_ALC.replace("http", "ws") } : env.BNB_ALCHEMY_KEY ? { id: "alc", http: "https://bnb-mainnet.g.alchemy.com/v2/" + env.BNB_ALCHEMY_KEY, ws: "wss://bnb-mainnet.g.alchemy.com/v2/" + env.BNB_ALCHEMY_KEY } : null,
  pub: { id: "pub", http: env.BNB_TEST_PUB || "https://bsc-rpc.publicnode.com" } };
const SECRETS = Object.values(env).filter((v) => v.length >= 8);
export const redact = (s) => { s = String(s); for (const v of SECRETS) s = s.split(v).join("[secret]"); return s.replace(/(https?|wss?):\/\/[^\s"'`)]+/g, "[url]"); };
export const meter = { cs: 0, alc: 0, pub: 0, byMethod: {}, errors: {} };
const ALC_CU = { eth_blockNumber: 10, eth_getLogs: 60, eth_getBlockReceipts: 20, eth_getBlockByNumber: 20, eth_call: 26, eth_getTransactionByHash: 20, eth_getTransactionReceipt: 20, eth_simulateV1: 40, eth_sendRawTransaction: 40, eth_getTransactionCount: 26, eth_gasPrice: 10, eth_chainId: 0, eth_getBalance: 20 };
export const errCode = (e) => { const m = String(e?.message || e); const h = m.match(/^(\d{3})/); return h ? "http" + h[1] : /timeout|aborted/i.test(m) ? "timeout" : /limit|rate|429/i.test(m) ? "rate" : /not found|unknown block|not available/i.test(m) ? "notready" : "error"; };
export async function call(prov, method, params, timeout = 8000) {
  meter[prov.id] += prov.id === "alc" ? ALC_CU[method] ?? 26 : 1; meter.byMethod[prov.id + ":" + method] = (meter.byMethod[prov.id + ":" + method] || 0) + 1;
  let r; try { r = await fetch(prov.http, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }), signal: AbortSignal.timeout(timeout) }); }
  catch (e) { meter.errors[prov.id] = (meter.errors[prov.id] || 0) + 1; throw e; }
  const txt = await r.text(); if (r.status !== 200) { meter.errors[prov.id] = (meter.errors[prov.id] || 0) + 1; throw new Error(r.status + " http"); }
  const j = JSON.parse(txt); if (j.error) throw new Error(String(j.error.message || "rpc error")); return j.result; }
/** primary first (Chainstack), then Alchemy, then (for reads only) publicnode */
export async function rpc(method, params, { timeout = 8000, pub = true } = {}) { let last;
  for (const p of [P.cs, P.alc, pub ? P.pub : null]) { if (!p) continue; try { return await call(p, method, params, timeout); } catch (e) { last = e; } }
  throw last || new Error("no provider"); }
export const hex = (n) => "0x" + BigInt(n).toString(16), num = (h) => Number(BigInt(h));
// ABI helpers (BigInt everywhere — no 64-bit caps)
export const word = (data, i) => data.slice(2 + i * 64, 2 + (i + 1) * 64);
export const big = (w) => BigInt("0x" + (w || "0"));
export const addr = (w) => "0x" + String(w).slice(-40).toLowerCase();
export function str(data, headWord) { try { const off = Number(big(word(data, headWord))) / 32, len = Number(big(word(data, off))); return Buffer.from(data.slice(2 + (off + 1) * 64, 2 + (off + 1) * 64 + len * 2), "hex").toString("utf8").replace(/[\0<>&]/g, "").slice(0, 64); } catch { return ""; } }
export const sel = (s) => s; // 4-byte selectors are written literally below
export async function ethCall(to, data, block = "latest") { return rpc("eth_call", [{ to, data }, block]); }
