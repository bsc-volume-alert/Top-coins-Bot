// WALLET RECORDER — RECORD-ONLY, its own pm2 process "burst-wallets" (owner 16 Dec 2026 18:00: "I need to see every wallet that buys — is it
// connected to any existing wallet that's holding, or is it a brand new wallet, as in not connected to the coin… then fresh-wallet analysis as
// well… after 24 hours we'll have a really good idea… if a new meta comes and wallets that haven't held a coin before buy it, that's key").
// It never talks to the trading bot and can be stopped/restarted at any time without touching trading.
// Input: /root/burst/data/buyers.jsonl (written by the bot's sigwatch.mjs for every buyable signal, bought or skipped).
// For each burst (every bought one; skipped ones: the first per coin per 30 min), up to the 40 biggest buyers, on-chain:
//   • HELD BEFORE: did this wallet's token account for this coin have any transaction before the burst window? (catches "sold out and came back")
//   • AGE: oldest transaction the wallet ever signed (up to 2,000 transactions back; busier wallets are "older than X", marked inexact)
//   • FIRST FUNDER: who sent the wallet's first SOL (only when the full history was read)
//   • the coin's TOP 20 HOLDERS at that moment, each with its own age and first funder — so the report can say whether a buyer is
//     connected to a holder (holder funded it, same funder, it funded a holder). Exchanges/hubs (one funder → many wallets) are decided
//     in the report from the whole day's data, so they don't make thousands of strangers look "connected".
// Output: /root/burst/data/wallets.jsonl, one line per burst. Status: /root/burst/data/wallets-status.json.
// Budget: BURST_WALLETS_RPS (default 2 calls/s) and BURST_WALLETS_CAP (default 150,000 calls a UTC day); any rate-limit answer → 90 s pause.
// The RPC address comes from the same .env files as the bot and is NEVER printed or written.
// usage as a job: node burst_wallets.mjs <db> start | stop | status
import { readFileSync, writeFileSync, appendFileSync, mkdirSync, copyFileSync, statSync, openSync, readSync, closeSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process"; import { createHash } from "node:crypto"; import { fileURLToPath } from "node:url";
const me = fileURLToPath(import.meta.url), cmd = process.argv[3], DATA = "/root/burst/data", ST = DATA + "/wallets-status.json";
if (cmd === "start" || cmd === "stop" || cmd === "status") {
  const pm2 = (a) => { try { return execFileSync("pm2", a, { encoding: "utf8", timeout: 20000 }); } catch (e) { return String(e.stdout || e.message); } };
  if (cmd === "stop") { console.log(pm2(["delete", "burst-wallets"]).slice(-300)); process.exit(0); }
  if (cmd === "start") { mkdirSync("/root/burst-wallets", { recursive: true }); copyFileSync(me, "/root/burst-wallets/wallets.mjs"); pm2(["delete", "burst-wallets"]);
    console.log(pm2(["start", "/root/burst-wallets/wallets.mjs", "--name", "burst-wallets", "--max-memory-restart", "400M", "--", "x", "serve"]).slice(-400)); pm2(["save"]); await new Promise((r) => setTimeout(r, 70e3)); }
  try { console.log("status " + readFileSync(ST, "utf8").slice(0, 1500)); } catch { console.log("no status yet"); }
  for (const f of ["buyers.jsonl", "sigpath.jsonl", "wallets.jsonl"]) { try { const s = statSync(DATA + "/" + f); console.log(`${f} ${(s.size / 1e6).toFixed(2)} MB · last write ${new Date(s.mtimeMs).toISOString().slice(11, 19)} UTC`); } catch { console.log(f + " not there yet"); } }
  try { const t = execFileSync("pm2", ["logs", "burst-wallets", "--nostream", "--lines", "12"], { encoding: "utf8", timeout: 15000 }); console.log(t.replace(/api-key=[^\s&"]+/g, "api-key=…").slice(-1500)); } catch {}
  process.exit(0);
}
if (cmd !== "serve") { console.log("usage: burst_wallets.mjs <db> start|stop|status"); process.exit(0); }

// ---------- serve ----------
const env = (f) => { const o = {}; try { for (const l of readFileSync(f, "utf8").split("\n")) { const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*["']?([^"'\s#]+)/); if (m) o[m[1]] = m[2]; } } catch {} return o; };
const E = { ...env("/root/jd/.env"), ...env("/root/burst/.env") };
const RPC = E.BURST_WALLETS_RPC_URL || E.BURST_RPC_URL || (E.HELIUS_API_KEY ? "https://mainnet.helius-rpc.com/?api-key=" + E.HELIUS_API_KEY : null);
const RPS = Number(E.BURST_WALLETS_RPS || 2), CAP = Number(E.BURST_WALLETS_CAP || 150000), MAXB = 40, PAGES = 2, GAP = 1800e3;
const log = (s) => console.log(new Date().toISOString().slice(11, 19) + " " + String(s).replace(/api-key=[^\s&"]+/g, "api-key=…"));
if (!RPC) { log("no RPC address in .env — nothing started"); await new Promise((r) => setTimeout(r, 3600e3)); process.exit(1); }
const A58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const unb58 = (s) => { let n = 0n; for (const c of s) { const i = A58.indexOf(c); if (i < 0) throw new Error("bad base58"); n = n * 58n + BigInt(i); } const out = []; while (n > 0n) { out.unshift(Number(n & 255n)); n >>= 8n; } for (const c of s) { if (c === "1") out.unshift(0); else break; } return Buffer.from(out); };
const b58 = (buf) => { let n = 0n; for (const x of buf) n = n * 256n + BigInt(x); let s = ""; while (n > 0n) { s = A58[Number(n % 58n)] + s; n /= 58n; } for (const x of buf) { if (x === 0) s = "1" + s; else break; } return s; };
const P = 2n ** 255n - 19n; const pw = (b, e) => { let r = 1n; b %= P; while (e > 0n) { if (e & 1n) r = (r * b) % P; b = (b * b) % P; e >>= 1n; } return r; }; const inv = (x) => pw(((x % P) + P) % P, P - 2n); const Dc = (-121665n * inv(121666n)) % P + P;
const onCurve = (bytes) => { const b = Buffer.from(bytes); const sign = b[31] >> 7; b[31] &= 0x7f; let y = 0n; for (let i = 31; i >= 0; i--) y = (y << 8n) | BigInt(b[i]); if (y >= P) return false; const y2 = (y * y) % P, u = (y2 - 1n + P) % P, v = (Dc * y2 + 1n) % P; let x = (u * pw(v, 3n) % P) * pw(u * pw(v, 7n) % P, (P - 5n) / 8n) % P; const vx2 = (v * x % P) * x % P; if (vx2 !== u) { if (vx2 === (P - u) % P) x = x * pw(2n, (P - 1n) / 4n) % P; else return false; } return !(x === 0n && sign === 1); };
const ATA_PROG = "ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL";
const ata = (owner, mint, prog) => { const pr = unb58(ATA_PROG); for (let bump = 255; bump >= 0; bump--) { const h = createHash("sha256"); for (const s of [unb58(owner), unb58(prog), unb58(mint)]) h.update(s); h.update(Buffer.from([bump])); h.update(pr); h.update(Buffer.from("ProgramDerivedAddress")); const d = h.digest(); if (!onCurve(d)) return b58(d); } return null; };

const day = () => new Date().toISOString().slice(0, 10);
const S = { started: new Date().toISOString(), day: day(), calls: 0, byMethod: {}, errors: 0, limited: 0, pausedUntil: 0, read: 0, queued: 0, done: 0, skippedRepeat: 0, dropped: 0, capHit: false, lastDone: null, rps: RPS, cap: CAP };
let next = 0;
async function rpc(method, params) {
  if (day() !== S.day) { S.day = day(); S.calls = 0; S.byMethod = {}; S.capHit = false; }
  if (S.calls >= CAP) { S.capHit = true; throw new Error("daily cap"); }
  for (;;) { const now = Date.now(); const wait = Math.max(S.pausedUntil, next) - now; if (wait <= 0) break; await new Promise((r) => setTimeout(r, Math.min(wait, 5000))); }
  next = Date.now() + 1000 / RPS; S.calls++; S.byMethod[method] = (S.byMethod[method] || 0) + 1;
  let r; try { r = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }), signal: AbortSignal.timeout(10000) }); }
  catch (e) { S.errors++; throw new Error("rpc " + method + " failed: " + (e.name || "error")); }
  if (r.status === 429) { S.limited++; S.pausedUntil = Date.now() + 90e3; throw new Error("rate limited"); }
  const j = await r.json().catch(() => null);
  if (!j || j.error) { if (j?.error?.code === -32429 || /rate|limit/i.test(j?.error?.message || "")) { S.limited++; S.pausedUntil = Date.now() + 90e3; } S.errors++; throw new Error("rpc " + method + ": " + String(j?.error?.message || r.status).slice(0, 80)); }
  return j.result;
}
const W = new Map(), M = new Map(), lastCoin = new Map();
async function walletInfo(w) {
  const c = W.get(w); if (c && Date.now() - c.at < 24 * 3600e3) return c;
  let before, txs = 0, oldest = null, newest = null, exact = false;
  for (let p = 0; p < PAGES; p++) { const page = await rpc("getSignaturesForAddress", [w, { limit: 1000, ...(before ? { before } : {}) }]); if (!page?.length) { exact = true; break; }
    newest ??= page[0]; txs += page.length; oldest = page.at(-1); before = oldest.signature; if (page.length < 1000) { exact = true; break; } }
  let funder = null;
  if (exact && oldest) { try { const tx = await rpc("getTransaction", [oldest.signature, { encoding: "jsonParsed", maxSupportedTransactionVersion: 0 }]); const ixs = [...(tx?.transaction?.message?.instructions || []), ...(tx?.meta?.innerInstructions || []).flatMap((x) => x.instructions || [])];
    const tr = ixs.find((ix) => ix.program === "system" && /transfer/i.test(ix.parsed?.type || "") && ix.parsed?.info?.destination === w); funder = tr?.parsed?.info?.source || null;
    if (!funder) { const k0 = tx?.transaction?.message?.accountKeys?.[0]; const fp = typeof k0 === "string" ? k0 : k0?.pubkey; if (fp && fp !== w) funder = fp; } } catch {} }
  const out = { at: Date.now(), txs, exact, firstT: oldest?.blockTime ? oldest.blockTime * 1000 : null, lastT: newest?.blockTime ? newest.blockTime * 1000 : null, funder };
  W.set(w, out); if (W.size > 300000) W.delete(W.keys().next().value); return out;
}
async function coinInfo(mint) {
  const c = M.get(mint); if (c && Date.now() - c.at < 3600e3 && c.prog) return c;
  const acc = await rpc("getAccountInfo", [mint, { encoding: "base64", dataSlice: { offset: 0, length: 0 } }]); const prog = acc?.value?.owner || null;
  const out = { at: Date.now(), prog, holders: [] }; M.set(mint, out); if (M.size > 20000) M.delete(M.keys().next().value); return out;
}
async function holders(mint, t) {
  const top = await rpc("getTokenLargestAccounts", [mint]); const accts = (top?.value || []).slice(0, 20); if (!accts.length) return [];
  const total = accts.reduce((a, x) => a + Number(x.uiAmount || 0), 0) || 1;
  const info = await rpc("getMultipleAccounts", [accts.map((a) => a.address), { encoding: "jsonParsed" }]);
  const out = [];
  for (const [i, a] of accts.entries()) { const owner = info?.value?.[i]?.data?.parsed?.info?.owner || null; let pool = false; try { pool = owner ? !onCurve(unb58(owner)) : false; } catch {}
    const h = { w: owner, amt: Number(a.uiAmount || 0), shareTop20: Math.round(1e4 * Number(a.uiAmount || 0) / total) / 1e4, pool };
    if (owner && !pool && out.filter((x) => !x.pool).length < 15) { try { const wi = await walletInfo(owner); Object.assign(h, { ageD: wi.firstT ? Math.round((t - wi.firstT) / 864e3) / 100 : null, exact: wi.exact, txs: wi.txs, funder: wi.funder }); } catch (e) { h.err = String(e.message).slice(0, 40); } }
    out.push(h); }
  return out;
}
async function heldBefore(w, mint, prog, slot, windowS) {
  if (!prog || !slot) return null; const a = ata(w, mint, prog); if (!a) return null;
  const startSlot = slot - Math.ceil((windowS || 10) * 2.5) - 25;
  const sigs = await rpc("getSignaturesForAddress", [a, { limit: 100 }]); if (!sigs?.length) return 0;
  return sigs.some((s) => s.slot < startSlot) ? 1 : 0;
}
async function process1(r) {
  const t0 = Date.now(), c0 = S.calls, coin = await coinInfo(r.mint);
  const hs = await holders(r.mint, r.t).catch((e) => ({ err: String(e.message).slice(0, 60) }));
  const buyers = [];
  for (const b of (r.buyers || []).slice(0, MAXB)) {
    const o = { ...b };
    try { o.heldBefore = await heldBefore(b.w, r.mint, coin.prog, r.slot, r.windowS); } catch (e) { o.heldBefore = null; o.err = String(e.message).slice(0, 40); }
    try { const wi = await walletInfo(b.w); Object.assign(o, { ageD: wi.firstT ? Math.round((r.t - wi.firstT) / 864e3) / 100 : null, exact: wi.exact, txs: wi.txs, funder: wi.funder }); } catch (e) { o.err = String(e.message).slice(0, 40); }
    buyers.push(o);
    if (S.capHit) break;
  }
  appendFileSync(DATA + "/wallets.jsonl", JSON.stringify({ t: r.t, mint: r.mint, kind: r.kind, why: r.why, book: r.book, slot: r.slot, price: r.price, windowS: r.windowS, nBuyers: r.nBuyers, net: r.net, move: r.move, ev: r.ev, tokenProgram: coin.prog, holders: hs, buyers, calls: S.calls - c0, ms: Date.now() - t0, doneT: Date.now() }) + "\n");
  S.done++; S.lastDone = new Date().toISOString().slice(11, 19);
}
// tail buyers.jsonl from where it is now (state file keeps the offset across restarts)
const F = DATA + "/buyers.jsonl", OFF = "/root/burst-wallets/offset.json"; let off = 0;
try { off = JSON.parse(readFileSync(OFF, "utf8")).off || 0; } catch { try { off = statSync(F).size; } catch { off = 0; } }
const Q = []; let rest = "";
function readNew() {
  let size = 0; try { size = statSync(F).size; } catch { return; } if (size < off) off = 0; if (size === off) return;
  const fd = openSync(F, "r"); const len = Math.min(size - off, 8e6), buf = Buffer.alloc(len); readSync(fd, buf, 0, len, off); closeSync(fd); off += len;
  const text = rest + buf.toString("utf8"), lines = text.split("\n"); rest = lines.pop();
  for (const l of lines) { let r; try { r = JSON.parse(l); } catch { continue; } S.read++;
    const bought = r.kind === "signal", k = lastCoin.get(r.mint);
    if (!bought && k != null && r.t - k < GAP) { S.skippedRepeat++; continue; }
    lastCoin.set(r.mint, r.t); if (lastCoin.size > 50000) lastCoin.delete(lastCoin.keys().next().value);
    if (bought) Q.unshift(r); else Q.push(r); S.queued++;
    while (Q.length > 400) { const i = Q.findLastIndex((x) => x.kind !== "signal"); Q.splice(i >= 0 ? i : Q.length - 1, 1); S.dropped++; } }
  try { writeFileSync(OFF, JSON.stringify({ off: off - Buffer.byteLength(rest) })); } catch {}
}
setInterval(() => { try { writeFileSync(ST, JSON.stringify({ ...S, queue: Q.length, walletsCached: W.size, at: new Date().toISOString() })); } catch {} }, 30e3);
log(`wallet recorder started · ${RPS} calls/s · cap ${CAP}/day · reading buyers.jsonl from byte ${off}`);
for (;;) {
  readNew();
  const r = Q.shift();
  if (!r) { await new Promise((res) => setTimeout(res, 2000)); continue; }
  if (S.capHit && day() === S.day) { Q.unshift(r); await new Promise((res) => setTimeout(res, 60e3)); continue; }
  try { await process1(r); } catch (e) { log("burst " + r.mint.slice(0, 6) + " failed: " + String(e.message).slice(0, 80)); }
}
