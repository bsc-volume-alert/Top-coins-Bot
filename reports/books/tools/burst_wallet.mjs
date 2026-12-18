// Read-only wallet check for the news-burst bot (18 Dec 2026): on-chain SOL balance and coin holdings of the bot wallet (research key, never the
// bot's RPC), compared with the bot's own records (last balance in trades.jsonl, open position files, armed flag). Prints no keys.
// usage: burst_wallet.mjs DB
import { readFileSync, readdirSync, existsSync } from "node:fs";
const W = "4C5Wc31G4YZiP4TrfhS4kWB6etpVaq3WeqvRiNgN5oy2", D = "/root/burst/data";
const env = (f) => { try { return Object.fromEntries(readFileSync(f, "utf8").split("\n").map((l) => l.match(/^\s*([A-Z0-9_]+)\s*=\s*["']?([^"'\s#]+)/)).filter(Boolean).map((m) => [m[1], m[2]])); } catch { return {}; } };
const E = { ...env("/root/jd/.env"), ...env("/root/older/.env") }, RPC = "https://mainnet.helius-rpc.com/?api-key=" + E.HELIUS_API_KEY;
const rpc = async (method, params) => (await (await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) })).json()).result;
const bal = await rpc("getBalance", [W, { commitment: "confirmed" }]); const toks = [];
for (const prog of ["TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA", "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb"]) { const r = await rpc("getTokenAccountsByOwner", [W, { programId: prog }, { encoding: "jsonParsed", commitment: "confirmed" }]); for (const a of r?.value || []) { const i = a.account.data.parsed.info; toks.push({ mint6: i.mint.slice(0, 6), ui: i.tokenAmount.uiAmount }); } }
const T = (() => { try { return readFileSync(D + "/trades.jsonl", "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)).filter((t) => !t.paper); } catch { return []; } })(), last = T.at(-1);
const pos = readdirSync(D).filter((f) => /^position(-\d+)?\.json$/.test(f)).map((f) => { try { const p = JSON.parse(readFileSync(D + "/" + f, "utf8")); return p ? `${f}: ${p.mint?.slice(0, 6)} ${p.state}` : null; } catch { return null; } }).filter(Boolean);
const armed = existsSync("/root/burst/LIVE") ? readFileSync("/root/burst/LIVE", "utf8").trim() : "no flag file";
console.log(`wallet on-chain: ${(bal?.value / 1e9).toFixed(4)} SOL at slot ${bal?.context?.slot} · coin accounts ${toks.length} (non-zero ${toks.filter((t) => t.ui > 0).length}): ${toks.filter((t) => t.ui > 0).map((t) => t.mint6).join(", ") || "none"}`);
console.log(`bot records: last trade ${last ? new Date(last.settledT || last.exitT).toISOString().slice(0, 16) + " UTC, wallet after it " + Number(last.balAfter).toFixed(4) + " SOL" : "none"} · open position files: ${pos.length ? pos.join("; ") : "none"} · armed flag: ${armed}`);
const day = T.filter((t) => (t.settledT || t.exitT || 0) > Date.now() - 864e5); console.log(`last 24 h: ${day.length} trades, ${day.reduce((s, t) => s + Number(t.pnl), 0).toFixed(4)} SOL`);
