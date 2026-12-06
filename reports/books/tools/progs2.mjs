// read-only: the Jupiter instruction bytes and account layout of the bot wallet's two real swaps (for the signer's checks, 1 Dec 2026)
const RPC = "https://api.mainnet-beta.solana.com", W = "5oyKtoSiGVX6VjYQ1fffnvjH5JvqxYKmZ2MdJY6LP31h";
const call = async (m, p) => { const r = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: m, params: p }) }); return (await r.json()).result; };
const B58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz"; const d58 = (s) => { let n = 0n; for (const c of s) n = n * 58n + BigInt(B58.indexOf(c)); let h = n.toString(16); if (h.length % 2) h = "0" + h; let z = 0; for (const c of s) { if (c === "1") z++; else break; } return Buffer.concat([Buffer.alloc(z), Buffer.from(h, "hex")]); };
for (const sig of ["5oguZYSgeoCzntS285V7Dh16ycnADXfeYuexaki759n7jE6Wrqq1kfZhXpwWdBgyUBQKhAnd96gEz4ujpt54F4Lf", "3kVwFZ4VTRJEDgUZfH6Wb2XD7xTbDjMm3gr1KfG1B3QEfndkcnszhWyYqRMFAg819JRAUNMvHJ232zhokdcJsFpg"]) {
  const t = await call("getTransaction", [sig, { encoding: "json", maxSupportedTransactionVersion: 0 }]); const m = t.transaction.message, keys = m.accountKeys;
  console.log("TX", sig.slice(0, 8), "static keys", keys.length, "header", JSON.stringify(m.header), "luts", (m.addressTableLookups || []).length, "slot", t.slot);
  keys.forEach((k, i) => console.log("  key", i, k));
  for (const ix of m.instructions) { const d = d58(ix.data); console.log(" ix", keys[ix.programIdIndex], "acc", JSON.stringify(ix.accounts), "len", d.length, "head", d.subarray(0, 9).toString("hex"), "tail19", d.subarray(-19).toString("hex"), d.length <= 64 ? "all " + d.toString("hex") : ""); } }
