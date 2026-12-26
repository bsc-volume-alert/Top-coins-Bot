// READ-ONLY probe (owner 4 Dec 2026 16:55 UK, Axiom screenshot: "Top coins should be this"): what can the server see about the
// biggest coins on the whole Elysium chain (not only Montra launches the recorder follows)?
//   A. GMGN's ranking for chain "elysium", by market cap (≤ 4 calls, 3 s apart; shared key, never printed)
//   B. every pool that traded on the Uniswap V4 PoolManager in the last N minutes: its two currencies, hook, symbol, supply, price → market cap
// Opens no database; changes nothing. usage: node montra_top.mjs DB [minutes back, default 60]
import { readFileSync } from "node:fs";
try { for (const l of readFileSync("/root/older/.env", "utf8").split("\n")) { const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/); if (m && process.env[m[1]] == null) process.env[m[1]] = m[2].replace(/^["']|["']$/g, ""); } } catch {}
const RPC = process.env.ELYS_RPC || "https://rpc.elysium.kinetiq.xyz", PM = "0xe2e105d3f7209a9da11f83ccf3e7398a753823f1", HOOK = "0x6b1216a40b65c83e9c9e18a562c446697b8cf8ec";
const T_INIT = "0xdd466e674ea557f56295e2d0218a125ea4b4f0f6f3307b95f85e6110838d6438", T_SWAP = "0x40e9cecb9f5f1f1c5b9c97dec2917b7ee92e57ba5563708daca94dd84ad7112f";
const nap = (ms) => new Promise((r) => setTimeout(r, ms)), hex = (n) => "0x" + n.toString(16), num = (h) => parseInt(h, 16);
const MIN = Math.min(Number(process.argv[3]) || 60, 720), t0 = Date.now(); let rid = 0, calls = 0;
async function rpc(m, p, tries = 3) { calls++; for (let i = 0; i < tries; i++) { try { const r = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: ++rid, method: m, params: p }), signal: AbortSignal.timeout(25000) });
  const j = await r.json(); if (j.error) throw new Error(m + ": " + String(j.error.message).slice(0, 140)); return j.result; } catch (e) { if (i === tries - 1) throw e; await nap(1200); } } }
const words = (d) => { const o = []; for (let i = 2; i < d.length; i += 64) o.push(d.slice(i, i + 64)); return o; };
const sInt = (w) => { const v = BigInt("0x" + w); return v >> 255n ? v - (1n << 256n) : v; };
const money = (v) => (v == null || !isFinite(v) ? "-" : v >= 1e6 ? "$" + (v / 1e6).toFixed(2) + "M" : v >= 1e3 ? "$" + (v / 1e3).toFixed(1) + "K" : "$" + v.toFixed(0));
function str(h) { try { if (!h || h === "0x") return null; const b = Buffer.from(h.slice(2), "hex"); if (b.length >= 96) return b.slice(64, 64 + Number(BigInt("0x" + b.slice(32, 64).toString("hex")))).toString("utf8").replace(/[^\x20-\x7e]/g, "").slice(0, 20); return b.toString("utf8").replace(/[^\x20-\x7e]/g, "").slice(0, 20); } catch { return null; } }
const call = async (to, data) => { try { return await rpc("eth_call", [{ to, data }, "latest"], 2); } catch { return null; } };
let hype = null; try { const r = await fetch("https://api.hyperliquid.xyz/info", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ type: "allMids" }), signal: AbortSignal.timeout(10000) }); hype = Number((await r.json()).HYPE) || null; } catch {}
console.log(`HYPE $${hype}`);
// ---------- A. GMGN ----------
console.log("\n== A. GMGN ranking, chain elysium");
let gcall = null; try { ({ gcall } = await import("../src/gmgn.mjs")); } catch (e) { console.log("GMGN client not loaded:", String(e.message).slice(0, 120)); }
const show = (d) => { const list = Array.isArray(d?.rank) ? d.rank : Array.isArray(d?.list) ? d.list : Array.isArray(d) ? d : null; if (!list) { console.log("  shape:", JSON.stringify(d).slice(0, 300)); return; }
  console.log(`  ${list.length} rows; fields: ${Object.keys(list[0] || {}).slice(0, 60).join(",")}`);
  for (const x of list.slice(0, 25)) console.log(`  ${String(x.symbol).slice(0, 14).padEnd(14)} mc ${money(Number(x.market_cap ?? x.usd_market_cap ?? x.fdv))} price ${x.price} liq ${money(Number(x.liquidity))} vol ${money(Number(x.volume))} launchpad ${x.launchpad ?? x.launchpad_platform ?? "-"} open ${x.open_timestamp ?? x.creation_timestamp ?? "-"} ${x.address}`); };
if (gcall) for (const q of [{ interval: "24h", order_by: "marketcap", direction: "desc", limit: "50" }, { interval: "24h", order_by: "market_cap", direction: "desc", limit: "50" }, { interval: "24h", order_by: "volume", direction: "desc", limit: "100" }, { interval: "1h", limit: "100" }]) {
  await nap(3000); console.log(` query ${JSON.stringify(q)}`); try { show(await gcall("/v1/market/rank", { chain: "elysium", ...q })); } catch (e) { console.log("  error:", String(e.message).slice(0, 200)); } }
// ---------- B. chain ----------
console.log(`\n== B. pools traded on the PoolManager, last ${MIN} min`);
const head = num(await rpc("eth_blockNumber", [])), tH = num((await rpc("eth_getBlockByNumber", [hex(head), false])).timestamp), tB = num((await rpc("eth_getBlockByNumber", [hex(head - 20000), false])).timestamp);
const bps = (tH - tB) / 20000, from = head - Math.round((MIN * 60) / bps); console.log(`head ${head}, ${bps.toFixed(4)} s per block, reading from ${from}`);
const P = new Map(); let nLogs = 0;
for (let b = from, s = 2000; b <= head; ) { const e = Math.min(head, b + s - 1); try { const ls = await rpc("eth_getLogs", [{ address: PM, topics: [T_SWAP], fromBlock: hex(b), toBlock: hex(e) }], 2);
    for (const l of ls) { nLogs++; const w = words(l.data), id = l.topics[1]; let p = P.get(id); if (!p) P.set(id, (p = { id, n: 0, v0: 0 })); p.n++; p.v0 += Math.abs(Number(sInt(w[0]))); p.sq = w[2]; p.liq = w[3]; p.last = num(l.blockNumber); }
    b = e + 1; if (s < 2000) s *= 2; } catch (er) { if (s > 20) { s = Math.floor(s / 4); continue; } console.log("getLogs failed:", er.message); break; }
  if (Date.now() - t0 > 6 * 60000) { console.log("time limit: stopped reading at block", b); break; } }
console.log(`${nLogs} swaps in ${P.size} pools`);
const top = [...P.values()].sort((a, b) => b.n - a.n);
let wide = null; const tok = new Map();
async function info(a) { if (tok.has(a)) return tok.get(a); const o = { sym: str(await call(a, "0x95d89b41")), dec: null, sup: null }; const d = await call(a, "0x313ce567"), s = await call(a, "0x18160ddd"); if (d && d.length > 2) o.dec = Number(BigInt(d)); if (s && s.length > 2) o.sup = BigInt(s); tok.set(a, o); return o; }
const rows = [];
for (const p of top.slice(0, 60)) { if (Date.now() - t0 > 11 * 60000) { console.log("time limit: stopped looking up pools"); break; }
  let ini = null; if (wide !== false) { try { ini = (await rpc("eth_getLogs", [{ address: PM, topics: [T_INIT, p.id], fromBlock: "0x1", toBlock: "latest" }], 1))[0] || null; wide = true; } catch (e) { if (wide === null) console.log("whole-chain Initialize lookup refused:", String(e.message).slice(0, 160)); wide = false; } }
  if (!ini) { rows.push({ p, note: wide === false ? "pool birth not readable" : "no Initialize log" }); continue; }
  const c0 = "0x" + ini.topics[2].slice(26), c1 = "0x" + ini.topics[3].slice(26), w = words(ini.data), hook = "0x" + w[2].slice(24), nat = /^0x0+$/.test(c0);
  const i1 = await info(c1), i0 = nat ? { sym: "HYPE", dec: 18 } : await info(c0);
  const raw = (Number(BigInt("0x" + p.sq)) / 2 ** 96) ** 2; // token1 per token0, raw units
  const p1in0 = raw > 0 && i1.dec != null && i0.dec != null ? (1 / raw) * 10 ** (i1.dec - i0.dec) : null; // price of token1 counted in token0
  const mc = nat && p1in0 && i1.sup != null && hype ? (Number(i1.sup) / 10 ** i1.dec) * p1in0 * hype : null;
  rows.push({ p, c0, c1, i0, i1, hook, nat, p1in0, mc, born: num(ini.blockNumber), fee: num("0x" + w[0]), ts: num("0x" + w[1]) }); }
rows.sort((a, b) => (b.mc || 0) - (a.mc || 0));
console.log("pair            market cap   price(tok1 in tok0)  swaps  HYPE vol  montra  born-block   token1 / hook");
for (const r of rows) { if (r.note) { console.log(`${r.p.id.slice(0, 14)}…  ${r.note}  swaps ${r.p.n}`); continue; }
  console.log(`${(String(r.i1.sym) + "/" + r.i0.sym).slice(0, 15).padEnd(15)} ${money(r.mc).padStart(10)}   ${(r.p1in0 == null ? "-" : r.p1in0.toPrecision(5)).padStart(12)}   ${String(r.p.n).padStart(6)}  ${(r.nat ? (r.p.v0 / 1e18).toFixed(0) : "-").padStart(8)}  ${r.hook === HOOK ? "yes" : "no "}  ${String(r.born).padStart(10)}  ${r.c1}${r.nat ? "" : " c0 " + r.c0} hook ${r.hook.slice(0, 10)} fee ${r.fee} ts ${r.ts} sup ${r.i1.sup != null && r.i1.dec != null ? (Number(r.i1.sup) / 10 ** r.i1.dec).toExponential(2) : "-"}`); }
console.log(`\nMontra-hook pools traded: ${rows.filter((r) => r.hook === HOOK).length} of ${rows.filter((r) => !r.note).length} looked up; rpc calls ${calls}; ${((Date.now() - t0) / 1000).toFixed(0)} s`);
