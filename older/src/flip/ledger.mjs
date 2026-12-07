// HELIUS DECISION LEDGER (owner + ChatGPT, 6 Dec 2026 20:25 UK). PumpPortal's trade feed missed ~38% of trades in the first 20 s, so the
// FLIP books' decision data now comes from the chain itself, confirmed only:
//   1. on a launch (free PumpPortal event: signature, mint, curve) → transactionSubscribe on the coin's bonding curve (Helius enhanced
//      socket, one connection for all coins, failed excluded, confirmed); stream events are BUFFERED;
//   2. when Helius acknowledges the subscription → read the confirmed slot S (getSlot). Everything after S arrives on the stream;
//   3. the PREFIX up to S: getSignaturesForAddress(curve, confirmed) → every signature with slot ≤ S is fetched (getTransaction) and
//      decoded with the same authenticated pump.fun decoder as the chain check; the creation must be among them (indexing lag → retry);
//   4. WATERMARK: ready only when the creation is present, every prefix signature is decoded (no truncated log), and the socket has been
//      connected without a break since the acknowledgement. A disconnect stops the watermark for good (the coin is not decidable).
//   5. events are released to the books in chain order (slot, transaction index, event position), each signature applied once.
// Not ready by the deadline → the coin is NOT_DECIDABLE (counted). Nothing here signs or sends.
import { eventsOf } from "./chaincheck.mjs";

export class Ledger {
  constructor({ WS, atlasUrl, rpcUrl, fetchImpl = globalThis.fetch, log = () => {}, now = () => Date.now(), onEvent = () => {}, onReady = () => {}, onBreak = () => {}, capMB = 15000 } = {}) { // cap 15 GB a day ≈ 300k credits (owner 6 Dec 21:15 UK: "we are gonna use 50m anyway") — a safety stop, not a limit in normal use
    Object.assign(this, { WS, atlasUrl, rpcUrl, fetch: fetchImpl, log, now, onEvent, onReady, onBreak }); this.capBytes = capMB * 1e6; this.coins = new Map(); this.byId = new Map(); this.bySub = new Map(); this.nid = 100;
    this.st = { up: false, bytes: 0, msgs: 0, events: 0, watched: 0, ready: 0, notReady: 0, prefixTx: 0, rpcCalls: 0, rpcBytes: 0, breaks: 0, readyMs: [], lastErr: null };
  }
  start() { if (!this.WS || !this.atlasUrl) { this.log("[ledger] no Helius socket — not started"); return; } this.connect(); }
  connect() {
    const ws = new this.WS(this.atlasUrl); this.ws = ws;
    ws.on("open", () => { this.st.up = true; this.log("[ledger] Helius socket up"); });
    ws.on("message", (b) => { const n = b.length ?? Buffer.byteLength(String(b)); this.st.bytes += n; this.dayBytes(n); this.st.msgs++; let j; try { j = JSON.parse(b); } catch { return; } this.lastBytes = n; this.onMsg(j); });
    const down = () => { if (this.ws !== ws) return; this.ws = null; this.st.up = false; this.st.breaks++; // a break: continuity is lost for every watched coin — each is dropped and the books are told (ChatGPT 22:42: no resubscribe before the new socket is open, positions interrupted)
      for (const c of [...this.coins.values()]) { c.broken = true; this.onBreak(c.mint, "Helius socket break"); } this.coins.clear(); this.byId.clear(); this.bySub.clear(); setTimeout(() => this.connect(), 2000); };
    ws.on("close", down); ws.on("error", (e) => { this.st.lastErr = String(e.message).slice(0, 100); try { ws.close(); } catch {} });
  }
  /** DAILY BUDGET (6 Dec 21:00 UK: 224 MB in 9 min ≈ 700k credits/day, over the plan): stream bytes per UTC day; over the cap only coins
   *  the books HOLD stay watched (new coins are not taken: NOT_DECIDABLE, reason "Helius daily cap") */
  dayBytes(n) { const d = new Date(this.now()).toISOString().slice(0, 10); if (this.st.day !== d) { this.st.day = d; this.st.dayBytes = 0; } this.st.dayBytes += n; }
  overCap() { return (this.st.dayBytes || 0) > this.capBytes; }
  send(o) { try { if (this.ws && this.ws.readyState === 1) { this.ws.send(JSON.stringify(o)); return true; } } catch {} return false; }
  // ONE GATE for every read (ChatGPT 7 Dec: the prefix fired all its reads at once → "Too Many Requests", ~20% of coins never ready):
  // at most 4 in flight; a rate-limit answer is retried after ~1, 2, 4 s; then the read fails and the coin is simply not decidable.
  gate() { this.inflight ||= 0; this.waiters ||= []; if (this.inflight < 4) { this.inflight++; return null; } return new Promise((r) => this.waiters.push(r)); }
  ungate() { const w = this.waiters.shift(); if (w) w(); else this.inflight--; }
  async rpc(method, params) { await this.gate(); try { for (let a = 0; ; a++) { this.st.rpcCalls++; const r = await this.fetch(this.rpcUrl, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) }); const t = await r.text(); this.st.rpcBytes += t.length;
        if (r.status === 429 || /^\s*Too Many/i.test(t)) { this.st.limited = (this.st.limited || 0) + 1; if (a >= 3) throw new Error(method + ": rate limited"); await new Promise((z) => setTimeout(z, (1 << a) * 1000 + Math.random() * 300)); continue; }
        const j = JSON.parse(t); if (j.error) throw new Error(method + ": " + (j.error.message || "error")); return j.result; } } finally { this.ungate(); } }
  /** start watching a new coin (keep = stay subscribed after the decision window, e.g. while a paper position is open) */
  watch({ mint, curve, createSig, t0 }) {
    if (this.coins.has(mint) || !curve) return; if (this.overCap()) { this.st.capSkips = (this.st.capSkips || 0) + 1; return; } const c = { mint, curve, createSig, t0, buf: [], seen: new Set(), ready: false, broken: false, keep: true, subId: null, subSlot: null, applied: 0 };
    this.coins.set(mint, c); this.st.watched++; this.subscribe(c);
  }
  subscribe(c) { const id = this.nid++; this.byId.set(id, c.mint); c.reqId = id;
    if (!this.send({ jsonrpc: "2.0", id, method: "transactionSubscribe", params: [{ accountInclude: [c.curve], failed: false, vote: false }, { commitment: "confirmed", encoding: "base64", transactionDetails: "full", maxSupportedTransactionVersion: 1 }] })) c.broken = true; } // base64 body: ~1/3 the bytes of jsonParsed; pump.fun events are read from the logs in meta
  unwatch(mint) { const c = this.coins.get(mint); if (!c) return; const kb = (c.bytes || 0) / 1e3; (this.perCoin ||= []).push(kb); if (this.perCoin.length > 500) this.perCoin.shift(); if (c.subId != null) { this.send({ jsonrpc: "2.0", id: this.nid++, method: "transactionUnsubscribe", params: [c.subId] }); this.bySub.delete(c.subId); } this.coins.delete(mint); }
  onMsg(j) {
    if (j.id != null && j.result != null && this.byId.has(j.id)) { const c = this.coins.get(this.byId.get(j.id)); this.byId.delete(j.id); if (!c) return; c.subId = j.result; this.bySub.set(j.result, c.mint); c.ackT = this.now(); if (!c.ready && !c.broken && !c.prefixStarted) { c.prefixStarted = true; this.prefix(c); } return; }
    if (j.method !== "transactionNotification") return; const r = j.params?.result, c = this.coins.get(this.bySub.get(j.params?.subscription)); if (c) c.bytes = (c.bytes || 0) + (this.lastBytes || 0); if (!c || !r?.transaction?.meta || r.transaction.meta.err) return;
    const ev = this.decode(r.transaction, r.signature, r.slot, c.mint, r.transactionIndex ?? r.transaction.transactionIndex ?? null); if (!ev) return;
    if (ev.bad && c.ready) { c.broken = true; c.why = ev.bad + " after readiness"; this.st.brokenAfter = (this.st.brokenAfter || 0) + 1; this.onBreak(c.mint, c.why); return; } // an undecodable transaction ends the coin's continuity
    if (c.ready) this.release(c, [ev]); else c.buf.push(ev);
  }
  decode(tx, sig, slot, mint, idx = null) { sig = sig || tx.transaction?.signatures?.[0]; const evs = eventsOf(tx); if (evs.truncated) return { sig, slot, bad: "truncated log" };
    let pos = 0; const trades = []; let create = false; for (const e of evs) { if (e.mint !== mint) continue; if (e.kind === "create") create = true; if (e.kind === "trade") trades.push({ ...e, pos: pos++ }); }
    return { sig, slot, idx: idx ?? tx.transactionIndex ?? null, t: tx.blockTime ?? null, create, trades }; }
  /** the prefix up to the acknowledged slot: signatures from the standard index, every transaction fetched and decoded; the creation must be there */
  async prefix(c) {
    // ONE PATH (ChatGPT 22:42): 1. the creation confirmed (read by its signature); 2. a BARRIER slot S2 at or after the creation;
    // 3. every successful signature on the curve up to S2 (the list is newest-first, so its reverse is the chain order — also inside one
    // slot, where getTransaction gives no index); each is taken from the stream buffer or fetched, and must decode; 4. ready. Later
    // transactions come from the stream, which was subscribed before all this.
    const fail = (why) => { c.why ||= c.broken ? "socket break" : why; this.st.notReady++; };
    const opt = { commitment: "confirmed", encoding: "jsonParsed", maxSupportedTransactionVersion: 1 };
    try { let ctx = null; for (let a = 0; a < 25 && !ctx && !c.broken; a++) { ctx = await this.rpc("getTransaction", [c.createSig, opt]); if (!ctx) await new Promise((r) => setTimeout(r, 400)); }
      if (!ctx) return fail("launch not confirmed in time");
      const cev = this.decode(ctx, c.createSig, ctx.slot, c.mint); if (cev.bad || !cev.create) return fail(cev.bad || "creation event not decoded"); c.createSlot = ctx.slot;
      let S2 = null; for (let a = 0; a < 10 && !c.broken; a++) { S2 = await this.rpc("getSlot", [{ commitment: "confirmed" }]); if (S2 >= ctx.slot) break; S2 = null; await new Promise((r) => setTimeout(r, 300)); }
      if (S2 == null) return fail("no barrier slot after the creation");
      let got = null; for (let a = 0; a < 12 && !c.broken && !got; a++) { const sigs = ((await this.rpc("getSignaturesForAddress", [c.curve, { limit: 1000, commitment: "confirmed" }])) || []).filter((x) => !x.err && x.slot <= S2).reverse();
        if (!sigs.some((x) => x.signature === c.createSig)) { await new Promise((r) => setTimeout(r, 500)); continue; }
        got = await Promise.all(sigs.map(async (x, i) => { let e = x.signature === c.createSig ? cev : c.buf.find((b) => b.sig === x.signature); if (!e) { const tx = await this.rpc("getTransaction", [x.signature, opt]); this.st.prefixTx++; e = tx ? this.decode(tx, x.signature, tx.slot, c.mint) : { sig: x.signature, bad: "transaction not returned" }; } e.pord = i; return e; })); }
      if (!got) return fail("launch not in the index in time");
      const bad = got.find((e) => e.bad) || c.buf.find((e) => e.bad); if (bad) return fail(bad.bad); if (c.broken) return fail("socket break");
      c.ready = true; c.readyT = this.now(); this.st.ready++; const ms = c.readyT - c.t0; if (ms <= 20000) this.st.ready20 = (this.st.ready20 || 0) + 1; this.st.readyMs.push(ms); if (this.st.readyMs.length > 2000) this.st.readyMs.shift();
      const all = [...got, ...c.buf.filter((e) => !got.some((g) => g.sig === e.sig))]; c.buf = []; this.release(c, all); this.onReady(c.mint, { barrier: S2, createSlot: c.createSlot, ms, prefix: got.length });
    } catch (e) { this.st.lastErr = String(e.message).slice(0, 120); c.why = "rpc " + String(e.message).slice(0, 60); this.st.notReady++; }
  }
  release(c, evs) { const k = (e) => (e.pord != null ? e.pord : 1e6 + (e.idx ?? 0)); evs.sort((a, b) => (a.slot - b.slot) || (k(a) - k(b)));
    for (const e of evs) { if (c.seen.has(e.sig) || e.bad) continue; c.seen.add(e.sig); for (const x of e.trades) { this.st.events++; c.applied++; this.onEvent(c.mint, { ...x, sig: e.sig, slot: e.slot, idx: e.idx, t: e.t, inCreate: e.create }); } } }
  view() { const a = [...this.st.readyMs].sort((p, q) => p - q), q = (f) => (a.length ? a[Math.min(a.length - 1, Math.floor(f * a.length))] : null);
    return { ...this.st, readyMs: undefined, ready_p50_ms: q(0.5), ready_p95_ms: q(0.95), ready_by20: this.st.watched ? +((this.st.ready20 || 0) / this.st.watched).toFixed(3) : null, /* lifetime counts on both sides */ mb: +(this.st.bytes / 1e6).toFixed(2), rpc_mb: +(this.st.rpcBytes / 1e6).toFixed(2), credits_ws_est: Math.round(this.st.bytes / 1e6 * 20), watching: this.coins.size, day_mb: +((this.st.dayBytes || 0) / 1e6).toFixed(1), cap_mb: this.capBytes / 1e6, per_coin_kb: (() => { const a = [...(this.perCoin || [])].sort((x, y) => x - y); return a.length ? { median: Math.round(a[Math.floor(a.length / 2)]), p95: Math.round(a[Math.floor(a.length * 0.95)]), max: Math.round(a[a.length - 1]), n: a.length } : null; })(), heaviest: [...this.coins.values()].sort((a, b) => (b.bytes || 0) - (a.bytes || 0)).slice(0, 5).map((c) => ({ mint: c.mint, mb: +((c.bytes || 0) / 1e6).toFixed(1) })) }; }
}
