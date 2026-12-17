// READ-ONLY debug for burst_backfill2: why the 2-min-before-buy window finds no buyers for some coins (prints counts only, never the RPC address)
import { readFileSync } from "node:fs"; const DATA = "/root/burst/data/";
const env = (f) => { const o = {}; try { for (const l of readFileSync(f, "utf8").split("\n")) { const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*["']?([^"'\s#]+)/); if (m) o[m[1]] = m[2]; } } catch {} return o; };
const E = { ...env("/root/jd/.env"), ...env("/root/burst/.env") }, RPC = E.BURST_RPC_URL || "https://mainnet.helius-rpc.com/?api-key=" + E.HELIUS_API_KEY;
const rpc = async (m, p) => { const r = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: m, params: p }) }); const j = await r.json(); return j.error ? { err: j.error.message } : j.result; };
const sym = process.argv.find((x) => x.startsWith("sym_"))?.slice(4);
const t = readFileSync(DATA + "trades.jsonl", "utf8").split("\n").map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter((x) => x && !x.paper && x.sym === sym).sort((a, b) => (b.high / b.entry) - (a.high / a.entry))[0];
console.log("trade", t.sym, "fillT", new Date(t.fillT).toISOString(), "t", new Date(t.t).toISOString(), "buySig?", !!t.buySig, "venue", t.venue, "keys", Object.keys(t).join(","));
const pg = await rpc("getSignaturesForAddress", [t.mint, { limit: 50, before: t.buySig }]);
console.log("before-buySig page:", Array.isArray(pg) ? pg.length : JSON.stringify(pg).slice(0, 200)); if (Array.isArray(pg)) for (const s of pg.slice(0, 5)) console.log("  ", new Date((s.blockTime || 0) * 1000).toISOString(), "slot", s.slot, "err", !!s.err, "Δ to fill s", ((t.fillT - (s.blockTime || 0) * 1000) / 1000).toFixed(1));
const own = await rpc("getSignatureStatuses", [[t.buySig], { searchTransactionHistory: true }]); console.log("our buy sig status:", JSON.stringify(own?.value?.[0] || own).slice(0, 200));
if (Array.isArray(pg) && pg[0]) { const tx = await rpc("getTransaction", [pg[0].signature, { encoding: "jsonParsed", maxSupportedTransactionVersion: 0 }]); const keys = tx.transaction.message.accountKeys.map((k) => k.pubkey); console.log("first tx fee payer", keys[0].slice(0, 6), "token bal owners", (tx.meta.postTokenBalances || []).filter((b) => b.mint === t.mint).map((b) => (b.owner || "").slice(0, 6)).join(",")); }
