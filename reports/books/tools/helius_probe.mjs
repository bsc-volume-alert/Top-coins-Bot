// READ-ONLY (5 Dec 2026): which Helius ways can follow a very busy wallet's SUCCESSFUL trades without streaming its failed spam:
// (1) Enhanced WebSocket transactionSubscribe {accountInclude, failed:false} for 20 s; (2) getTransactionsForAddress with status filter;
// (3) the parsed-history API (type=SWAP). Prints only counts, kinds and samples; the key is read from /root/older/.env and never printed.
// usage: node helius_probe.mjs <database> <wallet>
import { readFileSync } from "node:fs"; import WebSocket from "ws";
let key = null; try { const m = readFileSync("/root/older/.env", "utf8").match(/^\s*HELIUS_API_KEY\s*=\s*["']?([^"'\s#]+)/m); if (m) key = m[1]; } catch {}
const W = process.argv.slice(2).find((x) => x.length > 30 && !/\//.test(x)), RPC = "https://mainnet.helius-rpc.com/?api-key=" + key;
const strip = (s) => String(s).split(key).join("<key>");
// 1
await new Promise((done) => { let n = 0, bytes = 0, first = null, err = null; const ws = new WebSocket("wss://atlas-mainnet.helius-rpc.com/?api-key=" + key);
  const end = () => { try { ws.close(); } catch {} console.log(`1) transactionSubscribe (atlas): notifications ${n}, bytes ${bytes}, error ${err ? strip(err).slice(0, 200) : "none"}`, first ? "sample " + strip(first).slice(0, 300) : ""); done(); };
  ws.on("open", () => ws.send(JSON.stringify({ jsonrpc: "2.0", id: 1, method: "transactionSubscribe", params: [{ accountInclude: [W], failed: false, vote: false }, { commitment: "confirmed", encoding: "jsonParsed", transactionDetails: "full", maxSupportedTransactionVersion: 0 }] })));
  ws.on("message", (b) => { bytes += b.length; const s = b.toString(); if (/"error"/.test(s) && !first) err = s; if (/transactionNotification/.test(s)) { n++; if (!first) first = s.slice(0, 300); } else if (!first) first = s.slice(0, 300); });
  ws.on("error", (e) => { err = e.message; }); ws.on("unexpected-response", (q, r) => { err = "HTTP " + r.statusCode; end(); }); setTimeout(end, 20000); });
// 2
try { const r = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getTransactionsForAddress", params: [W, { transactionDetails: "signatures", limit: 100, sortOrder: "desc", filters: { status: "succeeded" } }] }) }); const j = await r.json();
  console.log("2) getTransactionsForAddress:", r.status, j.error ? "error " + strip(JSON.stringify(j.error)).slice(0, 200) : `ok ${j.result?.data?.length ?? "?"} signatures; newest ${j.result?.data?.[0]?.blockTime ? new Date(j.result.data[0].blockTime * 1000).toISOString() : "?"}; oldest of page ${j.result?.data?.at?.(-1)?.blockTime ? new Date(j.result.data.at(-1).blockTime * 1000).toISOString() : "?"}`); } catch (e) { console.log("2) error", strip(e.message)); }
// 3
for (const base of ["https://api-mainnet.helius-rpc.com", "https://api.helius.xyz"]) { try { const r = await fetch(`${base}/v0/addresses/${W}/transactions?api-key=${key}&type=SWAP&limit=20`); const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch {}
  console.log("3) parsed history", base.replace("https://", ""), r.status, Array.isArray(j) ? `ok ${j.length} swaps; newest ${j[0] ? new Date(j[0].timestamp * 1000).toISOString() : "?"}; sample: ${j.slice(0, 3).map((x) => (x.description || "").slice(0, 90)).join(" | ")}` : strip(t).slice(0, 200)); if (Array.isArray(j)) break; } catch (e) { console.log("3) error", strip(e.message)); } }
