// WALLET WATCH (owner 5 Dec 2026 22:19 UK: "can we have an alert if these two wallets have bought any tokens… the moment they bought?").
// One WebSocket logsSubscribe per watched wallet ("mentions" the wallet, confirmed). Each of the wallet's successful transactions is read once
// (getTransaction, jsonParsed); a BUY is the wallet's own balance of a token going UP while its SOL goes DOWN. Every buy is sent to Telegram
// at once (coin name, SOL spent, market cap, Axiom / FOMO / GMGN links) and kept in the database (table wallet_buys) for the research and the page.
// Sells are kept too (not alerted). Cost guard: at most MAX_TX_HOUR transaction reads an hour across the watched wallets; beyond that the
// signature is still logged, unread. Keys (Helius, Telegram) come from the environment and are never printed.
import WebSocket from "ws";
import { WSOL } from "./jupiter.mjs";
const STABLE = ["EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB"]; // USDC, USDT

export const WATCH_WALLETS = [
  // W1 = Axiom "Center" @flipski77 (owner's screenshot 22:38 UK: 8,404 buys / 2,033 sells in 7 days). About 260 FAILED transactions a second
  // also mention it, so it is followed with Helius's enhanced transactionSubscribe (successful transactions only, full detail in the message —
  // no extra reads), never with logsSubscribe.
  { addr: "CyaE1VxvBrahnPWkqm5VsdCvyS2QmNht2UFrKJHga54o", name: "W1 Center (flipski77)" },
  { addr: "CoSBdHyBnZA8uAeu3fJn1mByCK3qeX2q6mqUVTsagDDT", name: "W2 CoSB" },
];
const MAX_TX_HOUR = 600;
export const ws_stats = { up: false, subs: 0, notes: 0, reads: 0, readFail: 0, skippedCap: 0, buys: 0, sells: 0, alerts: 0, last: null, reconnects: 0 };

/** a transaction's effect on one wallet: per mint the token change (raw, and UI), and the wallet's SOL change (native + wrapped) */
export function walletDelta(tx, wallet) {
  const m = tx?.meta; if (!m || m.err) return null;
  const keys = (tx.transaction?.message?.accountKeys || []).map((k) => (typeof k === "string" ? k : k.pubkey)), wi = keys.indexOf(wallet);
  const solNative = wi >= 0 ? ((m.postBalances?.[wi] ?? 0) - (m.preBalances?.[wi] ?? 0)) / 1e9 : 0;
  const tok = new Map(); const add = (b, sign) => { if (b.owner !== wallet) return; const r = tok.get(b.mint) || { raw: 0n, ui: 0, dec: b.uiTokenAmount?.decimals ?? 0 }; r.raw += sign * BigInt(b.uiTokenAmount?.amount ?? "0"); r.ui += Number(sign) * Number(b.uiTokenAmount?.uiAmount ?? 0); tok.set(b.mint, r); };
  for (const b of m.preTokenBalances || []) add(b, -1n); // pre counts negative
  for (const b of m.postTokenBalances || []) add(b, 1n);
  let wsol = 0; const w = tok.get(WSOL); if (w) { wsol = w.ui; tok.delete(WSOL); }
  let usd = 0; for (const k of STABLE) { const x = tok.get(k); if (x) { usd += x.ui; tok.delete(k); } } // a buy paid in USDC / USDT counts too
  return { usd, sol: solNative + wsol, tokens: [...tok].map(([mint, r]) => ({ mint, raw: r.raw, ui: r.ui })).filter((x) => x.raw !== 0n) };
}
/** buys and sells in a transaction, for one wallet */
export function trades(tx, wallet) { const d = walletDelta(tx, wallet); if (!d) return [];
  const up = d.tokens.filter((x) => x.raw > 0n), down = d.tokens.filter((x) => x.raw < 0n), out = [];
  const paid = d.sol < -0.005 || d.usd < -0.5, got = d.sol > 0.005 || d.usd > 0.5; // ChatGPT 6 Dec 16:19: a token transfer paying ~0.002 SOL account rent was read as a buy — a trade now needs ≥0.005 SOL (or $0.50) moved
  if (up.length && paid) for (const x of up) out.push({ side: "buy", mint: x.mint, tokens: x.ui, sol: Math.max(0, -d.sol) / up.length, usd: Math.max(0, -d.usd) / up.length });
  if (down.length && got) for (const x of down) out.push({ side: "sell", mint: x.mint, tokens: -x.ui, sol: Math.max(0, d.sol) / down.length, usd: Math.max(0, d.usd) / down.length });
  return out; }

/** Helius's enhanced WebSocket address, from HELIUS_API_KEY or the key inside a Helius RPC_WS / RPC_HTTP address */
function heliusAtlas() { let k = process.env.HELIUS_API_KEY || null; for (const u of [process.env.RPC_WS, process.env.RPC_HTTP]) if (!k && u && /helius/.test(u)) k = (u.match(/api-key=([^&]+)/) || [])[1] || null; return k ? "wss://atlas-mainnet.helius-rpc.com/?api-key=" + k : null; }
export function startWalletWatch({ db, atlasUrl = heliusAtlas(), wsUrl = process.env.RPC_WS, httpUrl = process.env.RPC_HTTP, wallets = WATCH_WALLETS, send, tokenInfo, log = console.log, fetchImpl = fetch } = {}) {
  if (!atlasUrl) { wallets = wallets.filter((w) => !/flipski/.test(w.name)); log("[watch] no Helius enhanced socket: the busy wallet W1 is not watched"); } // never a logs socket on W1
  if ((!atlasUrl && (!wsUrl || !httpUrl)) || !wallets.length) return { stats: ws_stats, stop() {} };
  db.exec("CREATE TABLE IF NOT EXISTS wallet_buys (sig TEXT, wallet TEXT, side TEXT, mint TEXT, sol REAL, tokens REAL, t REAL, slot INTEGER, mc REAL, sym TEXT, PRIMARY KEY (sig, wallet, mint))");
  const ins = db.prepare("INSERT OR IGNORE INTO wallet_buys VALUES (?,?,?,?,?,?,?,?,?,?)"), seen = new Set(), hour = { h: 0, n: 0 };
  let sock = null, stopped = false, pingT = null, byId = new Map(), backoff = 1000;
  const rpc = async (method, params) => { const r = await fetchImpl(httpUrl, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }), signal: AbortSignal.timeout(8000) }); const j = await r.json(); if (j.error) throw new Error(j.error.message || "rpc error"); return j.result; };
  async function readTx(sig, w) {
    const h = Math.floor(Date.now() / 3600e3); if (hour.h !== h) { hour.h = h; hour.n = 0; } if (hour.n >= MAX_TX_HOUR) { ws_stats.skippedCap++; return; } hour.n++;
    let tx = null; for (let i = 0; i < 4 && !tx; i++) { try { tx = await rpc("getTransaction", [sig, { encoding: "jsonParsed", maxSupportedTransactionVersion: 1, commitment: "confirmed" }]); } catch {} if (!tx) await new Promise((r) => setTimeout(r, 700 * (i + 1))); }
    if (!tx) { ws_stats.readFail++; return; } ws_stats.reads++; return onTx(sig, w, tx); }
  async function onTx(sig, w, tx) {
    for (const x of trades(tx, w.addr)) {
      let sym = null, mc = null; try { const i = await tokenInfo?.(x.mint); sym = i?.symbol ?? null; mc = i?.mcap ?? null; } catch {}
      ins.run(sig, w.addr, x.side, x.mint, x.sol, x.tokens, tx.blockTime ?? Date.now() / 1000, tx.slot ?? null, mc, sym);
      ws_stats[x.side === "buy" ? "buys" : "sells"]++; ws_stats.last = { wallet: w.name, side: x.side, sym, mint: x.mint, sol: x.sol, t: Date.now() / 1000 };
      log(`[watch] ${w.name} ${x.side.toUpperCase()} ${sym || x.mint.slice(0, 6)} ${x.sol.toFixed(3)} SOL mc ${mc ? Math.round(mc) : "?"}`);
      if (x.side === "buy" && send) { try { await send(w, x, { sym, mc, sig, t: tx.blockTime }); ws_stats.alerts++; } catch {} } } }
  // ENHANCED MODE (5 Dec 22:41 UK): one transactionSubscribe for all watched wallets, failed transactions excluded by Helius; each message
  // already carries the whole transaction (balances included), so nothing else is read
  if (atlasUrl) { const handle = (r) => { const tx = r?.transaction; if (!tx?.meta || tx.meta.err) return; const sig = r.signature; ws_stats.notes++;
      for (const w of wallets) { const key = sig + w.addr; if (seen.has(key)) continue; seen.add(key); if (seen.size > 20000) seen.clear(); onTx(sig, w, { ...tx, slot: r.slot, blockTime: tx.blockTime ?? Math.floor(Date.now() / 1000) }).catch(() => {}); } };
    const conA = () => { if (stopped) return; sock = new WebSocket(atlasUrl);
      sock.on("open", () => { ws_stats.up = true; backoff = 1000; sock.send(JSON.stringify({ jsonrpc: "2.0", id: 1, method: "transactionSubscribe", params: [{ accountInclude: wallets.map((w) => w.addr), failed: false, vote: false }, { commitment: "confirmed", encoding: "jsonParsed", transactionDetails: "full", maxSupportedTransactionVersion: 1 }] })); pingT = setInterval(() => { try { sock.ping(); } catch {} }, 30000); });
      sock.on("message", (b) => { let j; try { j = JSON.parse(b); } catch { return; } if (j.id === 1 && typeof j.result === "number") { ws_stats.subs = 1; return; } if (j.method === "transactionNotification") handle(j.params?.result); });
      sock.on("close", () => { ws_stats.up = false; ws_stats.subs = 0; clearInterval(pingT); if (stopped) return; ws_stats.reconnects++; setTimeout(conA, backoff); backoff = Math.min(backoff * 2, 30000); });
      sock.on("error", () => { try { sock.close(); } catch {} }); };
    conA(); return { stats: ws_stats, stop() { stopped = true; try { sock?.close(); } catch {} }, recent: (n = 50) => db.prepare("SELECT * FROM wallet_buys ORDER BY t DESC LIMIT ?").all(n) }; }
  function connect() { if (stopped) return; sock = new WebSocket(wsUrl); byId = new Map();
    sock.on("open", () => { ws_stats.up = true; backoff = 1000; wallets.forEach((w, i) => { byId.set(i + 1, w); sock.send(JSON.stringify({ jsonrpc: "2.0", id: i + 1, method: "logsSubscribe", params: [{ mentions: [w.addr] }, { commitment: "confirmed" }] })); });
      pingT = setInterval(() => { try { sock.ping(); } catch {} }, 30000); });
    const subs = new Map();
    sock.on("message", (buf) => { let j; try { j = JSON.parse(buf); } catch { return; }
      if (j.id && byId.has(j.id) && typeof j.result === "number") { subs.set(j.result, byId.get(j.id)); ws_stats.subs = subs.size; return; }
      if (j.method !== "logsNotification") return; const v = j.params?.result?.value, w = subs.get(j.params?.subscription); if (!v || !w || v.err) return;
      ws_stats.notes++; const key = v.signature + w.addr; if (seen.has(key)) return; seen.add(key); if (seen.size > 20000) seen.clear();
      readTx(v.signature, w).catch(() => {}); });
    const again = () => { ws_stats.up = false; ws_stats.subs = 0; clearInterval(pingT); if (stopped) return; ws_stats.reconnects++; setTimeout(connect, backoff); backoff = Math.min(backoff * 2, 30000); };
    sock.on("close", again); sock.on("error", () => { try { sock.close(); } catch {} }); }
  connect();
  return { stats: ws_stats, stop() { stopped = true; try { sock?.close(); } catch {} }, recent: (n = 50) => db.prepare("SELECT * FROM wallet_buys ORDER BY t DESC LIMIT ?").all(n) };
}
