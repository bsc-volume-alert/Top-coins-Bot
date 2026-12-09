// READ-ONLY (9 Dec 2026, side-wallet pilot): WHAT IS THIS ADDRESS? account type, balance, and a profile of its latest transactions:
// how many it SIGNED itself, the time they cover, who pays the fees, which programs run, which tokens move for it and for others.
// Key from /root/older/.env — never printed. usage: node jd_probe.mjs <database (unused)> <address> [pages of 100 = 5]
import { readFileSync } from "node:fs";
let key = null; try { const m = readFileSync("/root/older/.env", "utf8").match(/^\s*HELIUS_API_KEY\s*=\s*["']?([^"'\s#]+)/m); if (m) key = m[1]; } catch {}
const RPC = "https://mainnet.helius-rpc.com/?api-key=" + key, a = process.argv.slice(2), W = a.find((x) => x.length > 30 && !/\//.test(x)), PAGES = Number(a.find((x) => /^\d+$/.test(x)) || 5);
const rpc = async (method, params) => { for (let i = 0; i < 5; i++) { try { const r = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) }); if (r.status === 429) { await new Promise((z) => setTimeout(z, 1000)); continue; } const j = await r.json(); if (j.error) { console.log("rpc error", method, JSON.stringify(j.error).slice(0, 200)); return null; } return j.result; } catch {} } return null; };
const UK = (t) => new Date(t * 1000).toLocaleString("en-GB", { timeZone: "Europe/London", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
const ai = await rpc("getAccountInfo", [W, { encoding: "jsonParsed" }]); const v = ai?.value;
console.log(`ACCOUNT ${W}: ${v ? `owner program ${v.owner} · executable ${v.executable} · ${(v.lamports / 1e9).toFixed(4)} SOL · data ${typeof v.data === "object" && v.data?.parsed ? "parsed type " + v.data.parsed.type + " " + JSON.stringify(v.data.parsed.info || {}).slice(0, 300) : Array.isArray(v.data) ? "raw " + (v.data[0] || "").length + " chars" : String(v.data).slice(0, 80)}` : "does not exist / empty"}`);
const as = await rpc("getAsset", [W]); if (as?.content) console.log(`AS AN ASSET: ${as.interface} · ${as.content?.metadata?.symbol} · ${as.content?.metadata?.name} · supply ${as.token_info?.supply} decimals ${as.token_info?.decimals}`);
const ta = await rpc("getTokenAccountsByOwner", [W, { programId: "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA" }, { encoding: "jsonParsed" }]); const t2 = await rpc("getTokenAccountsByOwner", [W, { programId: "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb" }, { encoding: "jsonParsed" }]);
const held = [...(ta?.value || []), ...(t2?.value || [])].map((x) => x.account.data.parsed.info).filter((i) => Number(i.tokenAmount.uiAmount) > 0);
console.log(`TOKEN ACCOUNTS it owns: ${(ta?.value?.length || 0) + (t2?.value?.length || 0)} · with a balance ${held.length}: ${held.slice(0, 25).map((i) => i.mint.slice(0, 6) + "…" + i.mint.slice(-4) + "=" + Number(i.tokenAmount.uiAmount).toPrecision(4)).join(" ")}`);
const txs = []; let tok = null; for (let p = 0; p < PAGES; p++) { const r = await rpc("getTransactionsForAddress", [W, { transactionDetails: "full", limit: 100, sortOrder: "desc", filters: { status: "succeeded" }, maxSupportedTransactionVersion: 1, encoding: "jsonParsed", ...(tok ? { paginationToken: tok } : {}) }]); const d = r?.data || []; txs.push(...d); tok = r?.paginationToken; if (!tok || !d.length) break; }
if (!txs.length) { console.log("no transactions returned"); process.exit(0); }
console.log(`\nLATEST ${txs.length} successful transactions: ${UK(txs.at(-1).blockTime)} → ${UK(txs[0].blockTime)} UK (${((txs[0].blockTime - txs.at(-1).blockTime) / 60).toFixed(1)} minutes) · keys of an item: ${Object.keys(txs[0]).join(",")}`);
const cnt = (m, k, n = 1) => m.set(k, (m.get(k) || 0) + n), top = (m, n = 10) => [...m].sort((x, y) => y[1] - x[1]).slice(0, n).map(([k, c]) => `${k} ×${c}`).join(" · ");
const payers = new Map(), progs = new Map(), mintsW = new Map(), mintsAll = new Map(), roles = new Map(); let signed = 0, solMoves = 0, inKeys = 0; const samples = [];
for (const tx of txs) { const ks = tx.transaction?.message?.accountKeys || [], keys = ks.map((k) => (typeof k === "string" ? k : k.pubkey)), wi = keys.indexOf(W), kw = ks[wi];
  if (wi >= 0) inKeys++; cnt(roles, wi < 0 ? "not in the static keys (address table / inner)" : `${kw?.signer ? "signer" : "non-signer"} ${kw?.writable ? "writable" : "read-only"}`); if (kw?.signer) signed++; cnt(payers, keys[0] === W ? "ITSELF" : keys[0]);
  for (const ix of tx.transaction?.message?.instructions || []) cnt(progs, ix.program ? ix.program + ":" + (ix.parsed?.type || "") : ix.programId);
  const m = tx.meta || {}; const dsol = wi >= 0 ? (m.postBalances[wi] - m.preBalances[wi]) / 1e9 : 0; if (Math.abs(dsol) > 1e-6) solMoves++;
  const d = new Map(); for (const b of m.preTokenBalances || []) { cnt(mintsAll, b.mint, 0); if (b.owner === W) d.set(b.mint, (d.get(b.mint) || 0) - Number(b.uiTokenAmount.uiAmount || 0)); } for (const b of m.postTokenBalances || []) { cnt(mintsAll, b.mint); if (b.owner === W) d.set(b.mint, (d.get(b.mint) || 0) + Number(b.uiTokenAmount.uiAmount || 0)); }
  for (const [k, x] of d) if (Math.abs(x) > 1e-12) cnt(mintsW, k);
  if (samples.length < 6 || (kw?.signer && samples.filter((s) => s.startsWith("SIGNED")).length < 6)) samples.push(`${kw?.signer ? "SIGNED" : "other "} ${UK(tx.blockTime)} payer ${keys[0].slice(0, 8)} SOL ${dsol.toFixed(6)} tokens ${[...d].filter(([, x]) => Math.abs(x) > 1e-12).map(([k, x]) => k.slice(0, 6) + ":" + x.toPrecision(4)).join(",") || "—"} progs ${[...new Set((tx.transaction?.message?.instructions || []).map((ix) => (ix.program || ix.programId || "").slice(0, 10)))].join(",")} ${tx.transaction?.signatures?.[0]}`); }
console.log(`signed by this address ${signed}/${txs.length} · its SOL balance moved in ${solMoves} · role in the transaction: ${top(roles)}`);
console.log(`FEE PAYERS: ${payers.size} different · ${top(payers, 8)}`);
console.log(`PROGRAMS (top-level instructions): ${top(progs, 14)}`);
console.log(`TOKENS whose balance changed FOR THIS ADDRESS: ${mintsW.size} · ${top(mintsW, 12)}`);
console.log(`TOKENS present in these transactions for anyone: ${mintsAll.size} · ${top(mintsAll, 8)}`);
console.log("\nSAMPLES:"); for (const s of samples) console.log(s);
// its own signed transactions only, further back: signatures-only pages are cheap — count how many of 1000 it signed is not available there, so report the share above.
