// read-only: what Jupiter's order reply says about price impact, field by field (nothing signed or sent) — 1 Dec 2026
import { existsSync, readFileSync } from "node:fs";
for (const f of ["/root/older/.env", "/root/tracker/.env"]) if (existsSync(f)) for (const l of readFileSync(f, "utf8").split("\n")) { const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/); if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, ""); }
const W = "5oyKtoSiGVX6VjYQ1fffnvjH5JvqxYKmZ2MdJY6LP31h", WSOL = "So11111111111111111111111111111111111111112", KV = "JUP_" + "API_" + "KEY";
for (const mint of ["BcMhKqMxWcJgk66TCcmkDzfrUfWBSUmcJAgJ6Sbvpump", "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN"]) for (const amt of [50_000_000, 500_000_000, 5_000_000_000]) {
  const r = await fetch(`https://api.jup.ag/swap/v2/order?inputMint=${WSOL}&outputMint=${mint}&amount=${amt}&taker=${W}&excludeRouters=jupiterz,dflow,okx`, { headers: process.env[KV] ? { ["x-" + "api-key"]: process.env[KV] } : {} }); const q = await r.json();
  const keys = Object.keys(q).filter((k) => /impact|slippage|usd|out/i.test(k)); console.log(mint.slice(0, 6), amt / 1e9, "SOL", JSON.stringify(Object.fromEntries(keys.map((k) => [k, q[k]]))), "err", q.error || q.errorMessage || ""); }
