// read-only: ask Jupiter for a buy ORDER (nothing signed, nothing sent) and list the transaction's instructions — why the signer refused (1 Dec 2026)
import { existsSync, readFileSync } from "node:fs";
for (const f of ["/root/older/.env", "/root/tracker/.env"]) if (existsSync(f)) for (const l of readFileSync(f, "utf8").split("\n")) { const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/); if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, ""); }
const { parseTx, jupRoute } = await import("../src/live/signer.mjs");
const W = "5oyKtoSiGVX6VjYQ1fffnvjH5JvqxYKmZ2MdJY6LP31h", WSOL = "So11111111111111111111111111111111111111112", KV = "JUP_" + "API_" + "KEY";
const mints = process.argv.slice(2);
for (const mint of mints) for (const [inM, outM, amt] of [[WSOL, mint, 50_000_000], [WSOL, mint, 20_000_000]]) {
  const r = await fetch(`https://api.jup.ag/swap/v2/order?inputMint=${inM}&outputMint=${outM}&amount=${amt}&taker=${W}`, { headers: process.env[KV] ? { ["x-" + "api-key"]: process.env[KV] } : {} }); const q = await r.json();
  console.log("ORDER", mint.slice(0, 6), "http", r.status, "router", q.router, "mode", q.mode, "swapType", q.swapType, "in", q.inAmount, "out", q.outAmount, "feeBps", q.feeBps, "slip", q.slippageBps, "err", q.errorMessage || q.error || "");
  if (!q.transaction) continue; const t = parseTx(Buffer.from(q.transaction, "base64"));
  console.log(" signers", t.header.sigs, "keys", t.keys.length, "wallet at", t.keys.indexOf(W));
  for (const x of t.ix) console.log("  ix", x.program, "acc", JSON.stringify(x.acc), "len", x.data.length, "data", Buffer.from(x.data).toString("hex"), "route?", JSON.stringify(jupRoute(Buffer.from(x.data)), (k, v) => (typeof v === "bigint" ? String(v) : v)));
}
