// READ-ONLY (6 Dec 2026, owner 10:49 UK: "the coins that we bought and he also bought as far back as you can go"). The wallet's whole history
// back to a start date (successful transactions; each read and reduced at once) → per coin its first buy, SOL in/out, result, last sale; then
// joined with OUR paper buys (older.db entries), our CONFIRM cards and our REAL orders (live.db): which coins both bought, who was first and by
// how much, was it still holding when we bought, its result and ours. Helius key never printed.
// FAST VERSION (6 Dec 11:10): instead of reading the wallet's whole history (too big: the first run timed out at 15 min), for every coin WE
// touched (paper buys, cards, real orders) look up the wallet's own token account for that coin (Token and Token-2022) and read only those trades.
// usage: node overlap_ata.mjs <database> <wallet> <yyyy-mm-dd start>
import { readFileSync, existsSync } from "node:fs"; import Database from "better-sqlite3"; import { findProgramAddress, bs58dec } from "../src/decoder.mjs";
let key = null; try { const m = readFileSync("/root/older/.env", "utf8").match(/^\s*HELIUS_API_KEY\s*=\s*["']?([^"'\s#]+)/m); if (m) key = m[1]; } catch {}
const RPC = "https://mainnet.helius-rpc.com/?api-key=" + key, a = process.argv.slice(2), DBP = a[0], W = a.find((x) => x.length > 30 && !/\//.test(x)), START = Date.parse((a.find((x) => /^\d{4}-\d\d-\d\d$/.test(x)) || "2026-11-25") + "T00:00:00Z") / 1000;
const WSOL = "So11111111111111111111111111111111111111112", SKIP = new Set([WSOL, "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB"]);
let calls = 0; const rpc = async (method, params) => { for (let i = 0; i < 5; i++) { calls++; try { const r = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) }); if (r.status === 429) { await new Promise((z) => setTimeout(z, 1000)); continue; } const j = await r.json(); if (j.error) return null; return j.result; } catch {} } return null; };
async function pool(items, n, f) { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; await f(items[k], k); } })); }
const T = (t) => (t ? new Date(t * 1000).toLocaleString("en-GB", { timeZone: "Europe/London", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }) : "—");
// 1) the wallet's trades on OUR coins only (its associated token account per coin)
const TOKEN = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA", TOKEN22 = "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb", ATAP = "ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL";
const p32 = (s) => { const b = bs58dec(s); return b.length === 32 ? b : Buffer.concat([Buffer.alloc(32 - b.length), b]); }, ata = (mint, prog) => findProgramAddress([p32(W), p32(prog), p32(mint)], ATAP)[0];
// 2) ours (read first: they decide which coins to look up)
const odb = new Database(DBP, { readonly: true }); const paper = new Map();
{ const one = odb.prepare("SELECT json FROM entries WHERE decision_t >= ? AND done = 1 LIMIT 1").get(START); let k = []; try { k = Object.keys(JSON.parse(one?.json || "{}")); } catch {} console.log("paper entry fields:", k.slice(0, 50).join(",")); }
// light read (the full JSON of every entry does not fit in memory): book and result fields only
for (const r of odb.prepare("SELECT mint, status, decision_t t, coalesce(json_extract(json,'$.family'), json_extract(json,'$.book'), json_extract(json,'$.fam'), '?') book, json_extract(json,'$.pnl_sol') pnl, json_extract(json,'$.pnl') pnl2, json_extract(json,'$.x') x FROM entries WHERE decision_t >= ?").iterate(START - 86400)) { const p = paper.get(r.mint) || paper.set(r.mint, []).get(r.mint); p.push({ t: r.t, book: r.book, status: r.status, j: { pnl_sol: r.pnl ?? undefined, pnl: r.pnl2 ?? undefined, x: r.x ?? undefined } }); }
let live = null; if (existsSync("/root/live-wallet/live.db")) live = new Database("/root/live-wallet/live.db", { readonly: true });
const orders = new Map(), cards = new Map(); if (live) { for (const o of live.prepare("SELECT mint, side, by, book, state, t, sol_in, sol_out FROM orders WHERE t >= ?").all(START - 86400)) (orders.get(o.mint) || orders.set(o.mint, []).get(o.mint)).push(o);
  for (const c of live.prepare("SELECT mint, sym, book, t, mc, state FROM cards WHERE t >= ?").all(START - 86400)) (cards.get(c.mint) || cards.set(c.mint, []).get(c.mint)).push(c); }
const pnlOf = (j) => { for (const k of ["pnl_sol", "pnl", "net_sol", "ret_sol"]) if (typeof j[k] === "number") return { k, v: j[k] }; for (const k of ["x", "mult", "exit_x", "ret"]) if (typeof j[k] === "number") return { k, v: j[k] }; return null; };
const ourMints = new Set([...paper.keys(), ...orders.keys(), ...cards.keys()]); const his = new Map(); let ok = 0, touched = 0;
await pool([...ourMints], 10, async (m) => { let sigs = []; for (const prog of [TOKEN22, TOKEN]) { const r = await rpc("getSignaturesForAddress", [ata(m, prog), { limit: 200 }]); if (r?.length) { sigs = r.filter((x) => !x.err); break; } } if (!sigs.length) return; touched++;
  const c = his.set(m, { t0: Infinity, in: 0, out: 0, lastSell: null, nb: 0, ns: 0, tokIn: 0, tokOut: 0 }).get(m);
  for (const s of sigs.slice(0, 80)) { const tx = await rpc("getTransaction", [s.signature, { encoding: "jsonParsed", maxSupportedTransactionVersion: 1, commitment: "confirmed" }]); if (!tx?.meta) continue; ok++;
    const keys = tx.transaction.message.accountKeys.map((k) => k.pubkey), wi = keys.indexOf(W); let v = 0, ws = 0;
    for (const b of tx.meta.preTokenBalances || []) if (b.owner === W) { if (b.mint === m) v -= Number(b.uiTokenAmount.uiAmount || 0); if (b.mint === WSOL) ws -= Number(b.uiTokenAmount.uiAmount || 0); }
    for (const b of tx.meta.postTokenBalances || []) if (b.owner === W) { if (b.mint === m) v += Number(b.uiTokenAmount.uiAmount || 0); if (b.mint === WSOL) ws += Number(b.uiTokenAmount.uiAmount || 0); }
    const sol = (wi >= 0 ? (tx.meta.postBalances[wi] - tx.meta.preBalances[wi]) / 1e9 : 0) + ws, t = s.blockTime;
    if (v > 0 && sol < -0.0005) { c.in += -sol; c.nb++; c.tokIn += v; if (t < c.t0) c.t0 = t; } else if (v < 0 && sol > 0.0005) { c.out += sol; c.ns++; c.tokOut += -v; if (!c.lastSell || t > c.lastSell) c.lastSell = t; } } });
console.log(`coins we touched since ${T(START)} UK: ${ourMints.size} (paper ${paper.size}, cards ${cards.size}, real orders ${orders.size}) · the wallet traded ${touched} of them · its transactions read ${ok}`);
// 3) overlap
const rows = []; for (const [m, c] of his) { if (!c.nb) continue; const P = paper.get(m), O = (orders.get(m) || []).filter((o) => o.side === "buy" && o.state === "confirmed"), C = cards.get(m); if (!P && !O.length && !C) continue;
  const ourT = Math.min(...[...(P || []).map((x) => x.t), ...O.map((x) => x.t), ...(C || []).map((x) => x.t)]); const realIn = O.reduce((s, x) => s + (x.sol_in ?? 0), 0), realOut = (orders.get(m) || []).filter((o) => o.side === "sell" && o.state === "confirmed").reduce((s, x) => s + (x.sol_out ?? 0), 0);
  const heldShare = c.tokIn > 0 ? 1 - c.tokOut / c.tokIn : null, soldBeforeUs = c.lastSell != null && c.lastSell <= ourT;
  rows.push({ m, sym: C?.[0]?.sym || "", hisT: c.t0, ourT, lag: ourT - c.t0, hisNet: c.out - c.in, hisIn: c.in, hold: c.lastSell ? c.lastSell - c.t0 : null, soldBeforeUs, heldShare, paper: P ? P.map((x) => x.book + (pnlOf(x.j) ? " " + pnlOf(x.j).k + "=" + pnlOf(x.j).v.toFixed(3) : "") + " [" + x.status + "]").join("; ") : "", card: C ? C.map((x) => x.book + " " + x.state).join("; ") : "", real: O.length ? `in ${realIn.toFixed(3)} out ${realOut.toFixed(3)} = ${(realOut - realIn).toFixed(3)} SOL` : "" }); }
rows.sort((p, q) => p.hisT - q.hisT);
console.log(`\nCOINS BOTH OF US BOUGHT: ${rows.length} (our paper buys on ${rows.filter((r) => r.paper).length}, cards ${rows.filter((r) => r.card).length}, real buys ${rows.filter((r) => r.real).length}) · our paper coins in the window ${[...paper.keys()].length} · his coins ${[...his.values()].filter((c) => c.nb).length}`);
const med = (v) => { const s = v.filter((x) => x != null && isFinite(x)).sort((p, q) => p - q); return s.length ? s[Math.floor(s.length / 2)] : null; };
console.log(`  we came after him on ${rows.filter((r) => r.lag > 0).length}, before him on ${rows.filter((r) => r.lag <= 0).length}; median gap ${Math.round(med(rows.map((r) => r.lag)) ?? 0)} s · he had ALREADY SOLD OUT before our first buy/card on ${rows.filter((r) => r.soldBeforeUs).length} · his result on these coins ${rows.reduce((s, r) => s + r.hisNet, 0).toFixed(1)} SOL (won ${rows.filter((r) => r.hisNet > 0).length}, lost ${rows.filter((r) => r.hisNet <= 0).length})`);
console.log("\nhis first buy (UK) | coin | his result | his hold | our first look/buy (UK) | gap | he had sold out before us? | our paper buys | our cards | our real result");
for (const r of rows) console.log(`${T(r.hisT)} | ${r.sym || r.m.slice(0, 8)} ${r.m} | ${r.hisNet >= 0 ? "+" : ""}${r.hisNet.toFixed(2)} (in ${r.hisIn.toFixed(1)}) | ${r.hold ?? "—"}s | ${T(r.ourT)} | ${Math.round(r.lag)}s | ${r.soldBeforeUs ? "YES" : "no"} | ${r.paper || "—"} | ${r.card || "—"} | ${r.real || "—"}`);
console.log(`\nrpc calls ${calls}`);
