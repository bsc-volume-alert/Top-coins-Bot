// READ-ONLY (6 Dec 2026): flipski's failed vs successful transactions — counts over its newest 3,000, fees paid by the failed ones, and why they failed (logs).
import { readFileSync } from "node:fs";
let key = null; try { const m = readFileSync("/root/older/.env", "utf8").match(/^\s*HELIUS_API_KEY\s*=\s*["']?([^"'\s#]+)/m); if (m) key = m[1]; } catch {}
const RPC = "https://mainnet.helius-rpc.com/?api-key=" + key, W = "CyaE1VxvBrahnPWkqm5VsdCvyS2QmNht2UFrKJHga54o";
const rpc = async (method, params) => (await (await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) })).json()).result;
let all = [], before = null; for (let i = 0; i < 3; i++) { const s = (await rpc("getSignaturesForAddress", [W, { limit: 1000, ...(before ? { before } : {}) }])) || []; if (!s.length) break; all.push(...s); before = s.at(-1).signature; }
const ok = all.filter((x) => !x.err), bad = all.filter((x) => x.err), span = (all[0].blockTime - all.at(-1).blockTime) / 60;
console.log(`newest ${all.length} transactions over ${span.toFixed(1)} min: ${ok.length} succeeded, ${bad.length} failed (${(100 * bad.length / all.length).toFixed(1)}%)`);
const errs = {}; for (const x of bad) { const k = JSON.stringify(x.err).slice(0, 80); errs[k] = (errs[k] || 0) + 1; } console.log("error kinds:", Object.entries(errs).sort((a, b) => b[1] - a[1]).slice(0, 6));
let fee = 0, n = 0, payer = {}, logs = {}; for (const x of bad.slice(0, 25)) { const tx = await rpc("getTransaction", [x.signature, { encoding: "json", maxSupportedTransactionVersion: 1 }]); if (!tx) continue; n++; fee += tx.meta.fee;
  const k0 = (tx.transaction.message.accountKeys || [])[0]; payer[k0 === W ? "flipski pays" : "someone else pays"] = (payer[k0 === W ? "flipski pays" : "someone else pays"] || 0) + 1;
  const last = (tx.meta.logMessages || []).filter((l) => /failed|Error|error|msg|Msg|custom/i.test(l)).slice(-2).join(" | ").slice(0, 220); logs[last] = (logs[last] || 0) + 1; }
console.log(`sample of ${n} failed: total fee ${(fee / 1e9).toFixed(6)} SOL (avg ${(fee / Math.max(1, n) / 1e9).toFixed(7)}); payer:`, payer);
console.log("why they failed (last log lines):"); for (const [k, v] of Object.entries(logs).sort((a, b) => b[1] - a[1]).slice(0, 6)) console.log(v + "×", k);
