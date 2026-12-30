// LIVE FEED — Phase 1 winner: Chainstack newHeads → one topic-filtered eth_getLogs per block (by block hash).
// Guarantees (ChatGPT review 15 Dec): blocks are handed on STRICTLY IN ORDER and only once complete; a block is LIVE only if handed on within
// LIVE_MS of its own block time — anything later (outage, back-fill, restart) is HISTORY and can never trigger a buy; parent-hash check on
// every block (reorg → re-fetch and tell the strategy layer); persistent cursor so a restart resumes without gaps.
// Fallback: if Chainstack's head stream is unhealthy for 3 s, Alchemy is POLLED (blockNumber every 400 ms + per-block getLogs) until Chainstack
// is healthy again — Alchemy is never streamed permanently (its headers alone would cost ≈ $300/month).
import { readFileSync, writeFileSync, renameSync, existsSync } from "node:fs";
import { P, call, hex, num, errCode } from "./rpc.mjs"; import { Ws } from "./ws.mjs"; import { TOPICS, FEED, DATA } from "./config.mjs";
export const LIVE_MS = 3000;
const CUR = DATA + "/cursor.json";
export const fs = { blocks: 0, live: 0, history: 0, reorgs: 0, gapsFilled: 0, retries: 0, alcBlocks: 0, csBlocks: 0, errors: {}, fallbackMs: 0, fallbackOn: false, ageHist: new Uint32Array(80), lastEmit: 0, lastBlock: 0, startedAt: Date.now() };
export function startFeed(onBlock, onReorg = () => {}) {
  const hdr = new Map(); // n → { hash, parent, ms }
  const got = new Map(); // n → { logs, hash, src }
  const inflight = new Set(), tries = new Map(); let emitted = 0, emittedHash = null, top = 0, csHealthySince = 0, fallbackT = null;
  try { const c = JSON.parse(readFileSync(CUR, "utf8")); emitted = c.n; emittedHash = c.hash; } catch {}
  const saveCursor = () => { const tmp = CUR + ".tmp"; writeFileSync(tmp, JSON.stringify({ n: emitted, hash: emittedHash, at: Date.now() })); renameSync(tmp, CUR); };
  const msOf = (r) => r.milliTimestamp ? num(r.milliTimestamp) : (r.mixHash && BigInt(r.mixHash) < 1000n ? num(r.timestamp) * 1000 + Number(BigInt(r.mixHash)) : num(r.timestamp) * 1000);
  function noteHead(r) { const n = num(r.number); hdr.set(n, { hash: r.hash, parent: r.parentHash, ms: msOf(r) }); if (n > top) top = n;
    if (!emitted || top - emitted > FEED.recoverMax) { if (emitted) { fs.gapsFilled += top - emitted; } emitted = top - 1; emittedHash = null; } // too far behind: start fresh (the gap is history anyway)
    schedule(); }
  async function header(n) { if (hdr.has(n)) return hdr.get(n); // every provider in turn until one returns the block (an empty answer is "not here", not success)
    for (const p of fs.fallbackOn ? [P.pub, P.alc, P.cs] : [P.cs, P.alc, P.pub]) { if (!p) continue; try { const r = await call(p, "eth_getBlockByNumber", [hex(n), false], 4000); if (r?.hash) { hdr.set(n, { hash: r.hash, parent: r.parentHash, ms: msOf(r) }); return hdr.get(n); } } catch {} }
    throw new Error("block not available"); }
  async function fetchBlock(n) { inflight.add(n); const t = tries.get(n) || 0;
    try { const h = await header(n); const prov = fs.fallbackOn || !P.cs ? (t >= 2 ? (P.alc || P.pub) : (P.pub || P.alc)) : (t >= 2 ? (P.alc || P.cs) : P.cs); // 23 Dec: Chainstack down → publicnode (free) first, Alchemy only on retries
      let logs = await call(prov, "eth_getLogs", [{ blockHash: h.hash, topics: [TOPICS] }], 6000); if (!Array.isArray(logs)) throw new Error("null logs");
      if (!logs.length) { // a real BSC block practically always has matching swaps (~37 per block measured) — an empty answer may be a node that is behind: confirm elsewhere
        fs.emptyChecks = (fs.emptyChecks || 0) + 1; const other = prov === P.cs ? P.alc : P.cs;
        if (other) { try { const o = await call(other, "eth_getLogs", [{ blockHash: h.hash, topics: [TOPICS] }], 6000); if (Array.isArray(o) && o.length) { fs.emptyCaught = (fs.emptyCaught || 0) + 1; logs = o; } } catch {} } } // 23 Dec: a dead second provider (Chainstack 403) must not fail the block
      got.set(n, { logs, hash: h.hash, src: prov.id }); tries.delete(n); }
    catch (e) { const c = errCode(e); fs.errors[c] = (fs.errors[c] || 0) + 1; fs.retries++; tries.set(n, t + 1); if (c !== "notready") hdr.delete(n); await new Promise((r) => setTimeout(r, FEED.retryMs * 2 ** Math.min(t, 5))); }
    finally { inflight.delete(n); schedule(); } }
  function schedule() { // fetch the next blocks (bounded), then emit everything that is complete and in order
    for (let n = emitted + 1; n <= top && inflight.size < FEED.maxConcurrent; n++) if (!got.has(n) && !inflight.has(n)) fetchBlock(n);
    while (got.has(emitted + 1)) { const n = emitted + 1, b = got.get(n), h = hdr.get(n); got.delete(n);
      if (emittedHash && h && h.parent && h.parent !== emittedHash) { // reorg: our previous block was replaced → step back and re-fetch
        fs.reorgs++; hdr.delete(n - 1); hdr.delete(n); emitted = n - 2; emittedHash = null; onReorg(n - 1); continue; }
      emitted = n; emittedHash = b.hash; const age = Date.now() - (h?.ms ?? 0), live = !!h && age <= LIVE_MS;
      fs.blocks++; if (live) fs.live++; else fs.history++; fs[b.src === "alc" ? "alcBlocks" : "csBlocks"]++; fs.ageHist[Math.min(79, Math.max(0, Math.floor(age / 50)))]++; fs.lastEmit = Date.now(); fs.lastBlock = n;
      try { onBlock({ n, hash: b.hash, ms: h?.ms, logs: b.logs.filter((l) => !l.removed).sort((a, c) => num(a.logIndex) - num(c.logIndex)), live, age }); } catch (e) { console.error("[block handler]", e.message); }
      if (n % FEED.cursorEvery === 0) saveCursor(); }
    for (const k of hdr.keys()) if (k < emitted - 50) hdr.delete(k); }
  // primary head stream
  const cs = P.cs?.ws ? new Ws("cs-heads", P.cs.ws, [["newHeads"]], (k, r) => noteHead(r), FEED.headSilentMs) : null;
  // fallback: poll Alchemy only while Chainstack is unhealthy
  setInterval(() => { const ok = cs?.healthy; if (ok) { if (!csHealthySince) csHealthySince = Date.now(); } else csHealthySince = 0;
    const want = !ok && !!P.alc; if (want && !fs.fallbackOn) { fs.fallbackOn = true; fs.fallbackStart = Date.now(); fallbackT = setInterval(async () => { try { let b; try { b = await call(P.pub, "eth_blockNumber", [], 3000); } catch { b = await call(P.alc, "eth_blockNumber", [], 3000); } const n = num(b); if (n > top) { for (let m = Math.max(top + 1, n - 5); m <= n; m++) await header(m).catch(() => {}); top = Math.max(top, n);
      if (!emitted || top - emitted > FEED.recoverMax) { if (emitted) fs.gapsFilled += top - emitted; emitted = top - 1; emittedHash = null; } schedule(); } } catch {} }, 400); } // 23 Dec fix: recoverMax applied here too
    if (!want && fs.fallbackOn && Date.now() - csHealthySince > 2000) { fs.fallbackOn = false; fs.fallbackMs += Date.now() - fs.fallbackStart; clearInterval(fallbackT); } }, 500);
  process.on("SIGTERM", () => { saveCursor(); }); process.on("SIGINT", () => { saveCursor(); });
  return { stats: () => ({ ...fs, ageHist: undefined, p50: pct(0.5), p95: pct(0.95), p99: pct(0.99), top, emitted, behind: top - emitted, csHealthy: !!cs?.healthy, csDrops: cs?.drops ?? 0, csStalls: cs?.stalls ?? 0 }), saveCursor };
}
function pct(p) { const h = fs.ageHist, n = h.reduce((a, b) => a + b, 0); if (!n) return null; let c = 0; for (let i = 0; i < h.length; i++) { c += h[i]; if (c >= n * p) return (i + 1) * 50; } return null; }
