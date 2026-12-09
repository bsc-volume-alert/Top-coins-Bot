// THE LAUNCH CENSUS (owner 7 Dec 2026 13:39 UK, ChatGPT's build spec): one row per discovered pump.fun launch whose creator bought ≥1 SOL in
// the creation transaction — RECORDING ONLY, no trading rule reads it.
//   * fixed observations at 20 / 30 / 60 / 120 / 180 s after discovery, each built ONLY from chain events RECEIVED by its deadline, with its
//     real lateness; a late or not-ready observation is marked so and never replaced by a later one
//   * how demand develops in the windows 20–30 / 30–60 / 60–120 / 120–180 s (new non-creator buyers, SOL bought / sold, the largest wallet's
//     share, what the wallets holding at 20 s still hold, the creator's own buys and sales)
//   * outcomes to 60 min after launch for BOTH reference prices (20 s and 60 s): first crossing of $15K / $40K, already above at the
//     reference, migration, highest / lowest multiple, 2× before 0.5× (upper / lower / neither / unknown), drawdown before the first $15K
//     crossing, time above $15K. EXACT while the coin's own stream is on (every price-changing event), SAMPLED every 15 s after that — the row
//     says which, per result. A gap stays unknown; nothing missing is written as zero.
// WHAT IT CANNOT SEE: token transfers (only curve trades are in the stream — a creator moving tokens to another wallet is not seen: "disposed"
// means SOLD on the curve); wallets are not people; prices after migration (the coin leaves the curve: later results are "unknown").
const SUPPLY = 1e9, DEADLINES = [20, 30, 60] /* owner 9 Dec 19:38 UK: the 120 s and 180 s readings dropped — the stream ends at 65 s to save Helius credits */, REFS = [20, 60], STREAM_S = 65, END_S = 3600, LATE_OK_MS = 1500, MIG = { vS: 115.005359056, vT: 279900000 };
export const CENSUS_V = 1;

export class Census {
  constructor({ write = () => {}, writeEvents = () => {}, now = () => Date.now(), solUsd = () => null, readCurves = null, log = () => {} } = {}) {
    Object.assign(this, { write, writeEvents, now, solUsd, readCurves, log }); this.recs = new Map(); this.lastSample = 0; this.sampling = false;
    this.st = { launches: 0, early: 0, final: 0, lateSnaps: 0, notReadySnaps: 0, samples: 0, sampleFails: 0, gaps: 0, lostAtStart: null };
  }
  launch(c) { if (this.recs.has(c.mint)) return; this.st.launches++;
    this.recs.set(c.mint, { mint: c.mint, sym: c.sym, name: c.name, creator: c.creator, curve: c.curve, t0: c.t0, createSlot: null, dev: { sol: c.devSol, tok: c.devTok }, ev: [], bal: new Map(c.devTok > 0 ? [[c.creator, c.devTok]] : []),
      buy: new Map(), sell: new Map(), win: new Map(), winSell: 0, winNew: 0, cr: { buyTok: 0, sellTok: 0, buySol: 0, sellSol: 0 }, vS: c.vS, vT: c.vT, ready: false, readyMs: null, gaps: [], snaps: {}, hold20: null, add20: 0, next: 0,
      streamOn: true, streamEndS: null, refs: {}, last: null, mig: null, tw: null, nEv: 0, lastSlot: null, early: false, samples: 0 }); }
  /** does this coin's stream have to stay on? (flip keeps a coin subscribed while this is true) */
  streaming(mint, t) { const r = this.recs.get(mint); return !!(r && r.streamOn && !r.mig && t - r.t0 < STREAM_S * 1000); }
  twitter(mint, state, t) { const r = this.recs.get(mint); if (r && (!r.tw || r.tw.state === "unread")) r.tw = { state, ms: t - r.t0 }; } // "link" | "none" (metadata read, no link) | "unread"
  ready(mint, t) { const r = this.recs.get(mint); if (r && !r.ready) { r.ready = true; r.readyMs ??= t - r.t0; } }
  gap(mint, why, t) { const r = this.recs.get(mint); if (!r) return; this.st.gaps++; r.gaps.push({ s: +((t - r.t0) / 1000).toFixed(1), why: String(why).slice(0, 60) }); r.ready = false; this.endStream(r, t, "gap"); }
  unwatched(mint, t) { const r = this.recs.get(mint); if (r) this.endStream(r, t, "left the stream"); }
  endStream(r, t, why) { if (!r.streamOn) return; r.streamOn = false; r.streamEndS = +((t - r.t0) / 1000).toFixed(1); r.streamEndWhy = why; }
  migrated(mint, t, src = "event") { const r = this.recs.get(mint); if (!r || r.mig) return; r.mig = { s: +((t - r.t0) / 1000).toFixed(1), src }; this.observe(r, t, MIG.vS, MIG.vT, "migration"); this.endStream(r, t, "migrated"); }
  /** one decoded curve event (ev: { buy, user, sol, tok, vS, vT, slot, idx, sig, inCreate }) as it is RECEIVED */
  event(mint, ev, t) { const r = this.recs.get(mint); if (!r || !r.streamOn) return; this.due(r, t); // deadlines that passed before this event are observed first, without it
    if (ev.inCreate && r.createSlot == null) r.createSlot = ev.slot;
    const age = t - r.t0; if (age <= STREAM_S * 1000 && r.ev.length < 5000) r.ev.push([age, ev.slot ?? null, ev.idx ?? null, ev.buy ? 1 : 0, ev.user, ev.sol, ev.tok, ev.vS, ev.vT, ev.sig ?? null, ev.inCreate ? 1 : 0]);
    r.nEv++; if (ev.slot != null) r.lastSlot = ev.slot;
    if (ev.inCreate && ev.buy && ev.user === r.creator) { r.bal.set(r.creator, (r.bal.get(r.creator) || 0) - r.dev.tok + ev.tok); r.dev = { sol: ev.sol, tok: ev.tok }; if (ev.vS > 0 && ev.vT > 0) { r.vS = ev.vS; r.vT = ev.vT; } return; }
    const w = ev.user, tok = Number(ev.tok) || 0, sol = Number(ev.sol) || 0; r.bal.set(w, (r.bal.get(w) || 0) + (ev.buy ? tok : -tok));
    if (w === r.creator) { if (ev.buy) { r.cr.buyTok += tok; r.cr.buySol += sol; } else { r.cr.sellTok += tok; r.cr.sellSol += sol; } }
    else if (ev.buy) { if (!r.buy.has(w)) r.winNew++; r.buy.set(w, (r.buy.get(w) || 0) + sol); r.win.set(w, (r.win.get(w) || 0) + sol); if (r.hold20?.has(w)) r.add20 += tok; }
    else { r.sell.set(w, (r.sell.get(w) || 0) + sol); r.winSell += sol; }
    if (ev.vS > 0 && ev.vT > 0) { r.vS = ev.vS; r.vT = ev.vT; this.observe(r, t, ev.vS, ev.vT, "exact"); } }
  mc(vS, vT) { const u = Number(this.solUsd()) || null; return u && vT > 0 ? (vS / vT) * SUPPLY * u : null; }
  /** a price observation after the reference times: the outcome trackers */
  observe(r, t, vS, vT, src) { const px = vS / vT, mc = this.mc(vS, vT), s = +((t - r.t0) / 1000).toFixed(1);
    for (const k of REFS) { const o = r.refs[k]; if (!o || !o.px || t <= o.t) continue; const m = px / o.px;
      if (m > o.max.x) o.max = { x: m, s, src }; if (m < o.min.x) o.min = { x: m, s, src };
      if (!o.bar) { if (m >= 2) o.bar = { first: "upper", s, src }; else if (m <= 0.5) o.bar = { first: "lower", s, src }; }
      if (mc != null) { for (const [key, usd] of [["c15", 15000], ["c40", 40000]]) if (!o[key] && !o["above_" + key] && mc >= usd) o[key] = { s, src };
        if (!o.c15 && !o.above_c15 && m < o.dd15) o.dd15 = m; if (o.lastMc != null && o.lastMc >= 15000) o.over15_s += (t - o.lastT) / 1000; o.lastMc = mc; o.lastT = t; } }
    r.last = { s, px, mc, src }; }
  /** the fixed observations whose deadline has passed */
  due(r, t) { while (r.next < DEADLINES.length && t - r.t0 >= DEADLINES[r.next] * 1000) this.snap(r, DEADLINES[r.next++], t); if (!r.early && r.next >= DEADLINES.length) this.early(r, t); }
  snap(r, D, t) { const late = t - r.t0 - D * 1000, ok = r.ready && r.streamOn && late <= LATE_OK_MS; if (late > LATE_OK_MS) this.st.lateSnaps++; else if (!ok) this.st.notReadySnaps++;
    const base = { late_ms: Math.round(late), ready: !!r.ready, stream: !!r.streamOn, valid: ok, tw: r.tw?.state || "unread", tw_ms: r.tw?.ms ?? null };
    if (!ok) { r.snaps[D] = { ...base, why: late > LATE_OK_MS ? "taken late" : !r.streamOn ? (r.mig ? "migrated" : "stream off: " + (r.streamEndWhy || "?")) : "chain record not ready" }; if (D === 20) r.hold20 = null; r.win = new Map(); r.winSell = 0; r.winNew = 0; return; }
    let holders = 0, buySol = 0, sellSol = 0, topBuy = 0; const bals = []; for (const [w, b] of r.bal) { if (b > 1e-6) { bals.push(b); if (w !== r.creator) holders++; } }
    for (const v of r.buy.values()) { buySol += v; if (v > topBuy) topBuy = v; } for (const v of r.sell.values()) sellSol += v; bals.sort((a, b) => b - a);
    let wBuy = 0, wTop = 0; for (const v of r.win.values()) { wBuy += v; if (v > wTop) wTop = v; }
    const crBal = r.bal.get(r.creator) || 0, px = r.vS / r.vT, mc = this.mc(r.vS, r.vT), f = (x, n = 4) => (x == null ? null : +x.toFixed(n));
    const s = { ...base, n_ev: r.nEv, last_slot: r.lastSlot, vS: f(r.vS, 6), vT: Math.round(r.vT), px, mc: mc != null ? Math.round(mc) : null,
      nc: { buyers: r.buy.size, holders, buy_sol: f(buySol), sell_sol: f(sellSol), net_sol: f(buySol - sellSol), top_wallet_buy_sol: f(topBuy) }, top10_pct: f(100 * bals.slice(0, 10).reduce((a, b) => a + b, 0) / SUPPLY, 2),
      creator: { first_tok: Math.round(r.dev.tok), first_sol: f(r.dev.sol), later_buy_tok: Math.round(r.cr.buyTok), sold_tok: Math.round(r.cr.sellTok), sold_sol: f(r.cr.sellSol), bal_tok: Math.round(crBal), own_pct: f(100 * crBal / SUPPLY, 2), sold_pct_of_first: r.dev.tok > 0 ? f(100 * r.cr.sellTok / r.dev.tok, 2) : null },
      win: { new_buyers: r.winNew, buy_sol: f(wBuy), sell_sol: f(r.winSell), net_sol: f(wBuy - r.winSell), top_wallet_buy_sol: f(wTop), top_wallet_share: wBuy > 0 ? f(wTop / wBuy, 3) : null } };
    if (D === 20) { r.hold20 = new Map(); for (const [w, b] of r.bal) if (w !== r.creator && b > 1e-6) r.hold20.set(w, b); r.add20 = 0; }
    else if (r.hold20) { let tot = 0, kept = 0, half = 0; for (const [w, b0] of r.hold20) { const b = Math.max(0, r.bal.get(w) || 0); tot += b0; kept += Math.min(b, b0); if (b >= 0.5 * b0) half++; } s.held20 = { wallets: r.hold20.size, kept_share: tot > 0 ? f(kept / tot, 3) : null, still_half: half, later_buy_tok: Math.round(r.add20) }; }
    r.snaps[D] = s; r.win = new Map(); r.winSell = 0; r.winNew = 0;
    if (REFS.includes(D)) { const o = { t, px, mc: s.mc, max: { x: 1, s: D, src: "ref" }, min: { x: 1, s: D, src: "ref" }, bar: null, c15: null, c40: null, above_c15: mc != null ? mc >= 15000 : null, above_c40: mc != null ? mc >= 40000 : null, dd15: 1, over15_s: 0, lastMc: mc, lastT: t }; r.refs[D] = o; } }
  row(r, kind, t) { const out = {}; for (const k of REFS) { const o = r.refs[k]; if (!o) { out[k] = { unknown: "no valid " + k + " s observation" }; continue; }
      const exactTo = r.streamEndS ?? (r.streamOn ? +((t - r.t0) / 1000).toFixed(1) : null), cut = r.mig && kind === "final";
      out[k] = { ref_px: o.px, ref_mc: o.mc, above15_at_ref: o.above_c15, above40_at_ref: o.above_c40, cross15: o.c15, cross40: o.c40, max: { ...o.max, x: +o.max.x.toFixed(4) }, min: { ...o.min, x: +o.min.x.toFixed(4) },
        barrier: o.bar ? o.bar : kind !== "final" ? { first: "not due" } : cut ? { first: "unknown", why: "migrated before either barrier — not followed after migration" } : r.samples === 0 && r.streamEndS != null && r.streamEndS < END_S - 30 ? { first: "unknown", why: "no readings after the stream" } : { first: "neither" },
        dd_before15: o.c15 ? +o.dd15.toFixed(4) : null, over15_s: Math.round(o.over15_s), exact_to_s: exactTo, sampled_after: r.samples > 0 }; }
    return { kind, v: CENSUS_V, mint: r.mint, sym: r.sym, creator: r.creator, t0: r.t0, create_slot: r.createSlot, ready_ms: r.readyMs, at_s: +((t - r.t0) / 1000).toFixed(1), tw: r.tw || { state: "unread", ms: null }, dev_first: r.dev,
      snaps: r.snaps, gaps: r.gaps, stream_end_s: r.streamEndS, stream_end_why: r.streamEndWhy || null, migrated: r.mig, samples: r.samples, last: r.last, out }; }
  early(r, t) { r.early = true; this.st.early++; try { this.write(this.row(r, "early", t)); this.writeEvents({ mint: r.mint, t0: r.t0, create_slot: r.createSlot, cols: "recv_ms,slot,idx,buy,wallet,sol,tok,vS,vT,sig,inCreate", ev: r.ev }); } catch (e) { this.st.lastErr = String(e.message).slice(0, 80); } r.ev = []; r.buy = new Map(); r.sell = new Map(); r.hold20 = null; r.bal = new Map(); }
  /** every tick: deadlines on quiet coins, the 15 s curve readings after the stream, the final row at 60 min */
  tick() { const t = this.now(); for (const r of this.recs.values()) { this.due(r, t); if (r.streamOn && t - r.t0 >= STREAM_S * 1000) this.endStream(r, t, "end of the 185 s stream");
      if (t - r.t0 >= END_S * 1000) { this.st.final++; try { this.write(this.row(r, "final", t)); } catch (e) { this.st.lastErr = String(e.message).slice(0, 80); } this.recs.delete(r.mint); } }
    if (this.readCurves && !this.sampling && t - this.lastSample >= 15000) { this.lastSample = t; this.sample().catch((e) => { this.st.sampleFails++; this.st.lastErr = "sample: " + String(e.message).slice(0, 60); }); } }
  async sample() { const L = [...this.recs.values()].filter((r) => !r.streamOn && !r.mig && r.curve); if (!L.length) return; this.sampling = true;
    try { for (let k = 0; k < L.length; k += 100) { const part = L.slice(k, k + 100), got = await this.readCurves(part.map((r) => r.curve)), t = this.now();
        part.forEach((r, i) => { const g = got?.[i]; if (!g) return; if (g.complete) return this.migrated(r.mint, t, "sampled"); if (!(g.vS > 0 && g.vT > 0)) return; r.samples++; this.st.samples++; r.vS = g.vS; r.vT = g.vT; this.observe(r, t, g.vS, g.vT, "sampled"); }); } } finally { this.sampling = false; } }
  view() { return { ...this.st, open: this.recs.size, streaming: [...this.recs.values()].filter((r) => r.streamOn).length }; }
}
