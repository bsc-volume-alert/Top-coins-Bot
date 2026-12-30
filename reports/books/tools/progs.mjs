// read-only: which programs did the bot wallet's real swaps use (public RPC; no key). For the signer's swap-program list (1 Dec 2026).
const RPC = "https://api.mainnet-beta.solana.com", W = "5oyKtoSiGVX6VjYQ1fffnvjH5JvqxYKmZ2MdJY6LP31h";
const call = async (m, p) => { const r = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: m, params: p }) }); return (await r.json()).result; };
const sigs = (await call("getSignaturesForAddress", [W, { limit: 50 }])) || [];
console.log("wallet txs:", sigs.length);
for (const s of sigs) { const t = await call("getTransaction", [s.signature, { encoding: "json", maxSupportedTransactionVersion: 0 }]); if (!t) { console.log(s.signature.slice(0, 8), "unreadable"); continue; }
  const m = t.transaction.message, keys = m.accountKeys, ver = t.version; const progs = m.instructions.map((ix) => keys[ix.programIdIndex]);
  const inner = (t.meta.innerInstructions || []).flatMap((x) => x.instructions.map((ix) => keys[ix.programIdIndex] ?? "lut#" + ix.programIdIndex));
  console.log(new Date(s.blockTime * 1000).toISOString(), s.signature.slice(0, 10), "v", ver, "signers", m.header.numRequiredSignatures, "first", keys[0].slice(0, 6), "top:", progs.join(","), "| inner:", [...new Set(inner)].join(",")); }
