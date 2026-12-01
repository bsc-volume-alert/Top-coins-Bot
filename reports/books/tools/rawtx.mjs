// read-only: a past transaction as raw bytes + the accounts it loaded from lookup tables (test fixtures for the signer, 1 Dec 2026)
const RPC = "https://api.mainnet-beta.solana.com";
for (const sig of process.argv.slice(2)) { const r = await (await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getTransaction", params: [sig, { encoding: "base64", maxSupportedTransactionVersion: 0 }] }) })).json();
  const t = r.result; console.log("SIG", sig.slice(0, 8)); console.log("RAW", t.transaction[0]); for (const a of [...t.meta.loadedAddresses.writable, ...t.meta.loadedAddresses.readonly]) console.log("LOADED", a); }
