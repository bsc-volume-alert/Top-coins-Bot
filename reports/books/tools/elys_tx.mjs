// READ-ONLY (owner 2 Dec 2026 15:32 UK: "Montra — just focus on this"): show how a Montra coin looks on-chain, so the Montra
// research scanner decodes the right events. For one token: its creation transaction's receipt (every log: emitter, topics, data
// length) and the receipts of its first few buys and one sell, plus the PoolManager events seen. Public RPC only; changes nothing.
// usage: node elys_tx.mjs DB <token address> [blocks back to search, default 60000]
const RPC = process.env.ELYS_RPC || "https://rpc.elysium.kinetiq.xyz";
const TRANSFER = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef", ZERO_T = "0x" + "0".repeat(64);
const KNOWN = { [TRANSFER]: "ERC20 Transfer", "0xdd466e674ea557f56295e2d0218a125ea4b4f0f6f3307b95f85e6110838d6438": "V4 Initialize",
  "0x40e9cecb9f5f1f1c5b9c97dec2917b7ee92e57ba5563708daca94dd84ad7112f": "V4 Swap", "0xf208f4912782fd25c7f114ca3723a2d5dd6f3bcc3ac8db5af63baa85f711d5ec": "V4 ModifyLiquidity",
  "0x1b3d7edb2e9c0b0e7c525b20aaaef0f5940d2ed71663c7d39266ecafac728859": "ERC6909 Transfer", "0xe1fffcc4923d04b559f4d29a8bfc6cda04eb5b0d3c460751c2402c5c5cc9109c": "WETH Deposit",
  "0x7fcf532c15f0a6db0bd6d0e038bea71d30d808c7d98cb3bf7268a95bf5081b65": "WETH Withdrawal" };
let id = 0; const rpc = async (m, p) => { const r = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: ++id, method: m, params: p }), signal: AbortSignal.timeout(25000) }); const j = await r.json(); if (j.error) throw new Error(m + ": " + j.error.message); return j.result; };
const hex = (n) => "0x" + n.toString(16), num = (h) => parseInt(h, 16), tA = (t) => "0x" + t.slice(26);
const token = (process.argv[3] || "").toLowerCase(), back = Number(process.argv[4]) || 60000;
const latest = num(await rpc("eth_blockNumber", []));
async function show(label, hash) { const tx = await rpc("eth_getTransactionByHash", [hash]), rc = await rpc("eth_getTransactionReceipt", [hash]);
  console.log(`\n--- ${label}: ${hash}\n from ${tx.from} → to ${tx.to} · value ${BigInt(tx.value)} wei · input ${tx.input.slice(0, 10)} (${(tx.input.length - 2) / 2} bytes) · block ${num(rc.blockNumber)} · status ${rc.status} · gasUsed ${num(rc.gasUsed)} · logs ${rc.logs.length}`);
  for (const l of rc.logs) console.log(`  [${num(l.logIndex)}] ${l.address} · ${KNOWN[l.topics[0]] || l.topics[0]} · topics ${l.topics.slice(1).map((t) => (t.startsWith("0x000000000000000000000000") ? tA(t) : t)).join(" ")} · data ${(l.data.length - 2) / 2} bytes${l.data.length <= 2 + 64 * 6 ? " " + l.data : ""}`); }
let logs = []; for (let b = latest - back; b <= latest && logs.length < 400; b += 5000) { try { logs.push(...(await rpc("eth_getLogs", [{ address: token, topics: [TRANSFER], fromBlock: hex(b), toBlock: hex(Math.min(latest, b + 4999)) }]))); } catch (e) { console.log("getLogs", e.message); } }
console.log(`token ${token} · ${logs.length} transfer logs found (first 400)`);
const mint = logs.find((l) => l.topics[1] === ZERO_T); if (mint) await show("CREATION", mint.transactionHash);
const seen = new Set([mint?.transactionHash]); let buys = 0, sells = 0;
for (const l of logs) { if (seen.has(l.transactionHash)) continue; const pm = "0xe2e105d3f7209a9da11f83ccf3e7398a753823f1";
  if (tA(l.topics[1]) === pm && buys < 3) { seen.add(l.transactionHash); buys++; await show("BUY " + buys, l.transactionHash); }
  else if (tA(l.topics[2]) === pm && sells < 1 && buys >= 1) { seen.add(l.transactionHash); sells++; await show("SELL", l.transactionHash); }
  if (buys >= 3 && sells >= 1) break; }
