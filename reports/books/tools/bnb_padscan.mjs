// BNB — WHICH LAUNCHPADS MATTER NOW? (owner 15 Dec 2026 12:17 UK: "check what's taking most of the volume … make sure Flap and four.meme are still the top two")
// Read-only. Runs on the test droplet (bnb_remote.mjs DB script <ip> bnb_padscan.mjs [blocks]). Uses Alchemy (history) for logs and Chainstack/
// Alchemy for transaction lookups. Method:
//  1. every ERC-20 mint from the zero address of ≥100M tokens (a new memecoin's supply) in the last N blocks = a token creation;
//  2. the creating transaction's "to" address = the launchpad/factory used (direct deployments show as "contract deploy");
//  3. for the top creators: number of logs, distinct transactions and native BNB sent to them in the window (= trading activity), and the
//     vanity suffix of their tokens (Flap …7777/8888, four.meme …4444/ffff).
import { readFileSync } from "node:fs";
const D = process.env.BNB_DIR || "/root/bnb-burst", env = {}; try { for (const l of readFileSync(D + "/.env", "utf8").split("\n")) { const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(\S+)/); if (m) env[m[1]] = m[2]; } } catch {}
const ALC = "https://bnb-mainnet.g.alchemy.com/v2/" + env.BNB_ALCHEMY_KEY, CS = env.CHAINSTACK_BSC_HTTPS || ALC;
const B = Math.min(4000, Number(process.argv[3]) || 2400), hex = (n) => "0x" + n.toString(16), num = (h) => parseInt(h, 16);
const TRANSFER = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef", ZERO = "0x" + "0".repeat(64);
const KNOWN = { "0xe2ce6ab80874fa9fa2aae65d277dd6b8e65c9de0": "Flap Portal", "0x5c952063c7fc8610ffdb798152d69f0b9550762b": "four.meme TokenManager2", "0xec4549cadce5da21df6e6422d448034b5233bfbc": "four.meme TokenManager V1", "0x37ee8aee": "Genius.fun factory?" };
let cu = 0; const say = (s) => console.log(String(s).split(env.BNB_ALCHEMY_KEY || "\u0000").join("[secret]"));
async function rpc(url, method, params) { const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }), signal: AbortSignal.timeout(20000) }); const j = await r.json(); if (j.error) throw new Error(j.error.message); if (url === ALC) cu += method === "eth_getLogs" ? 60 : 20; return j.result; }
async function batch(url, calls) { const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(calls.map((c, i) => ({ jsonrpc: "2.0", id: i, ...c }))), signal: AbortSignal.timeout(30000) }); const j = await r.json(); return Array.isArray(j) ? j.sort((a, b) => a.id - b.id).map((x) => x.result) : calls.map(() => null); }
const head = num(await rpc(ALC, "eth_blockNumber", [])), from = head - B; say(`window: blocks ${from}–${head} (${B} blocks ≈ ${(B * 0.45 / 60).toFixed(0)} min) · ${new Date().toISOString()}`);
// 1. big mints from zero
const mints = new Map(); for (let a = from; a <= head; a += 100) { const logs = await rpc(ALC, "eth_getLogs", [{ fromBlock: hex(a), toBlock: hex(Math.min(head, a + 99)), topics: [TRANSFER, ZERO] }]);
  for (const l of logs) { const amt = BigInt(l.data === "0x" ? 0 : l.data); if (amt < 10n ** 26n) continue; const t = l.address.toLowerCase(); if (!mints.has(t)) mints.set(t, l.transactionHash); } }
say(`new tokens (mint ≥100M units from zero): ${mints.size}`);
// 2. creator = tx.to
const toks = [...mints.entries()], by = new Map();
for (let i = 0; i < toks.length; i += 10) { const part = toks.slice(i, i + 10), res = await batch(ALC, part.map(([, h]) => ({ method: "eth_getTransactionByHash", params: [h] })));
  cu += 20 * part.length; res.forEach((tx, k) => { const to = tx ? (tx.to ? tx.to.toLowerCase() : "contract deploy") : "lookup failed"; const e = by.get(to) || { n: 0, suf: {}, sample: part[k][0] }; e.n++; const s = part[k][0].slice(-4); e.suf[s] = (e.suf[s] || 0) + 1; by.set(to, e); }); }
const ranked = [...by.entries()].sort((a, b) => b[1].n - a[1].n);
const suf = {}; for (const [t] of toks) suf[t.slice(-4)] = (suf[t.slice(-4)] || 0) + 1; say("token address endings (all new tokens): " + JSON.stringify(Object.fromEntries(Object.entries(suf).sort((a, b) => b[1] - a[1]).slice(0, 8))));
say("CREATORS of new tokens (launches in the window):"); for (const [to, e] of ranked.slice(0, 15)) say(`  ${String(e.n).padStart(5)}  ${to}  ${KNOWN[to] || ""}  suffixes ${JSON.stringify(Object.fromEntries(Object.entries(e.suf).sort((a, b) => b[1] - a[1]).slice(0, 3)))}`);
// 3. activity of the top creators + the two known launchpads
const top = [...new Set([...ranked.slice(0, 8).map(([a]) => a).filter((a) => a.startsWith("0x")), ...Object.keys(KNOWN).filter((a) => a.length === 42)])];
say("ACTIVITY in the window (logs emitted, distinct transactions):");
for (const a of top) { let logs = 0; const txs = new Set(); for (let b = from; b <= head; b += 500) { try { const r = await rpc(ALC, "eth_getLogs", [{ fromBlock: hex(b), toBlock: hex(Math.min(head, b + 499)), address: a }]); logs += r.length; r.forEach((l) => txs.add(l.transactionHash)); } catch (e) { say(`  ${a}: logs error ${String(e.message).slice(0, 60)}`); break; } }
  say(`  ${a} ${KNOWN[a] || ""}: ${logs} logs · ${txs.size} transactions · ${(txs.size / (B * 0.45 / 3600)).toFixed(0)} tx/hour`); }
say(`Alchemy ≈ ${cu} CU (≈ $${(cu / 2e6).toFixed(2)})`);
