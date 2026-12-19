// READ-ONLY (owner 11 Dec 2026 02:01 UK: "we'll just make it correct" — the website assumed 1 billion coins for every Montra coin, HERMES has fewer):
// print each coin's total supply on chain and the amounts sitting at the burn addresses, the PoolManager and the Montra hook.
// Public RPC only, no key read, changes nothing. usage: node montra_supply.mjs DB <token> [token]…
const RPC = "https://rpc.elysium.kinetiq.xyz", PM = "0xe2e105d3f7209a9da11f83ccf3e7398a753823f1", HOOK = "0x6b1216a40b65c83e9c9e18a562c446697b8cf8ec";
process.on("uncaughtException", (e) => { console.log("error:", String(e?.message || e).slice(0, 120)); process.exit(0); });
process.on("unhandledRejection", (e) => { console.log("error:", String(e?.message || e).slice(0, 120)); process.exit(0); });
let rid = 0; const nap = (ms) => new Promise((r) => setTimeout(r, ms));
async function call(to, data) { for (let i = 0; i < 3; i++) { try { const r = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: ++rid, method: "eth_call", params: [{ to, data }, "latest"] }), signal: AbortSignal.timeout(15000) }); const j = await r.json(); if (j.result && j.result.length >= 66) return BigInt(j.result.slice(0, 66)); } catch {} await nap(500); } return null; }
const bal = (a) => "0x70a08231" + a.slice(2).toLowerCase().padStart(64, "0"), M = (v, d) => (v == null ? "?" : (Number(v) / 10 ** d / 1e6).toFixed(2) + "M");
const toks = process.argv.slice(3).filter((a) => /^0x[0-9a-fA-F]{40}$/.test(a)).slice(0, 12);
console.log("coin | decimals | total supply | at 0x…dEaD | at 0x0 | in PoolManager | in Montra hook | in its own contract");
for (const t of toks) { const d = Number((await call(t, "0x313ce567")) ?? 18n), s = await call(t, "0x18160ddd");
  const dead = await call(t, bal("0x000000000000000000000000000000000000dEaD")), zero = await call(t, bal("0x0000000000000000000000000000000000000000")), pm = await call(t, bal(PM)), hk = await call(t, bal(HOOK)), self = await call(t, bal(t));
  let sym = "?"; try { const r = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: ++rid, method: "eth_call", params: [{ to: t, data: "0x95d89b41" }, "latest"] }), signal: AbortSignal.timeout(15000) }); const b = Buffer.from((await r.json()).result.slice(2), "hex"); sym = b.subarray(64, 64 + Number(BigInt("0x" + b.subarray(32, 64).toString("hex")))).toString("utf8").replace(/[^\x20-\x7e]/g, "").slice(0, 16); } catch {}
  console.log(`${sym} ${t} | ${d} | ${M(s, d)} | ${M(dead, d)} | ${M(zero, d)} | ${M(pm, d)} | ${M(hk, d)} | ${M(self, d)}`); await nap(150); }
