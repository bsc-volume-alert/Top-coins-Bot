// read-only: a Jupiter order (nothing signed or sent): full unsigned transaction, static keys and lookup-table addresses — test fixture for the signer (1 Dec 2026)
import { existsSync, readFileSync } from "node:fs";
for (const f of ["/root/older/.env", "/root/tracker/.env"]) if (existsSync(f)) for (const l of readFileSync(f, "utf8").split("\n")) { const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/); if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, ""); }
const W = "5oyKtoSiGVX6VjYQ1fffnvjH5JvqxYKmZ2MdJY6LP31h", WSOL = "So11111111111111111111111111111111111111112", KV = "JUP_" + "API_" + "KEY", RPC = "https://api.mainnet-beta.solana.com";
const rpc = async (m, p) => (await (await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: m, params: p }) })).json()).result;
const [mint, side = "buy", amt = "50000000"] = process.argv.slice(2);
const [i, o] = side === "buy" ? [WSOL, mint] : [mint, WSOL];
const r = await fetch(`https://api.jup.ag/swap/v2/order?inputMint=${i}&outputMint=${o}&amount=${amt}&taker=${W}`, { headers: process.env[KV] ? { ["x-" + "api-key"]: process.env[KV] } : {} }); const q = await r.json();
console.log("ORDER", side, mint, "http", r.status, "in", q.inAmount, "out", q.outAmount, "slip", q.slippageBps, "err", q.errorMessage || q.error || "");
if (q.transaction) { console.log("TX_B64", q.transaction);
  // self-contained v0 parse (the deployed signer may be older): static keys and the lookup tables
  const B = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz", b58 = (b) => { let n = 0n; for (const x of b) n = n * 256n + BigInt(x); let s = ""; while (n > 0n) { s = B[Number(n % 58n)] + s; n /= 58n; } for (const x of b) { if (x) break; s = "1" + s; } return s; };
  const sv = (b, o) => { let v = 0, s = 0, n = 0; for (;;) { const x = b[o + n++]; v |= (x & 0x7f) << s; if (!(x & 0x80)) break; s += 7; } return [v, n]; };
  const buf = Buffer.from(q.transaction, "base64"); const [ns, a0] = sv(buf, 0); const m = buf.subarray(a0 + 64 * ns); let p = 1 + 3; const [nk, b] = sv(m, p); p += b; const keys = []; for (let k = 0; k < nk; k++) { keys.push(b58(m.subarray(p, p + 32))); p += 32; } p += 32;
  const [ni, c] = sv(m, p); p += c; for (let k = 0; k < ni; k++) { p++; const [na, d] = sv(m, p); p += d + na; const [dl, e] = sv(m, p); p += e + dl; }
  keys.forEach((k, n) => console.log("KEY", n, k)); const [nl, f] = sv(m, p); p += f; const W2 = [], R2 = [];
  for (let k = 0; k < nl; k++) { const key = b58(m.subarray(p, p + 32)); p += 32; const [nw, g] = sv(m, p); p += g; const w = [...m.subarray(p, p + nw)]; p += nw; const [nr, h] = sv(m, p); p += h; const r = [...m.subarray(p, p + nr)]; p += nr;
    const acc = await rpc("getAccountInfo", [key, { encoding: "jsonParsed" }]); const adr = acc?.value?.data?.parsed?.info?.addresses || []; console.log("LUT", key, "size", adr.length, "w", JSON.stringify(w), "r", JSON.stringify(r)); W2.push(...w.map((x) => adr[x])); R2.push(...r.map((x) => adr[x])); }
  [...W2, ...R2].forEach((k, n) => console.log("LOADED", keys.length + n, k)); }
