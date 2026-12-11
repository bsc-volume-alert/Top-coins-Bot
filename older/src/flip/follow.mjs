// NARRATIVE FOLLOW (owner 10 Dec 2026, 23:38–23:42 UK): "a tweet that is significant … narrative is good, it can run. That was the idea."
// Until now every story coin was judged on a quick flip (2× / 0.70× / 30 min) and forgotten at the sale. This follows EVERY AI-graded story
// coin (strong, plausible and weak alike — nothing is filtered) for 4 hours from its launch, through graduation, and records how far it went.
// No buying, no filters: a measurement of the owner's question — do strong-narrative coins run more often than weak ones?
//   price while on the bonding curve: the curve account (exact, 100 coins a call) · after graduation: Jupiter /price/v3 (50 coins a call)
//   multiples are against the price at the moment of grading ("ref" — what a buyer acting on the story would have paid, before fees)
//   peak  = highest single reading · peak2 = highest level held on two readings in a row (a one-reading spike does not count as a run)
import { readFileSync, writeFileSync } from "node:fs";
import { holdersOf } from "./top5.mjs";
export const FOLLOW = { hours: 4, start_mc_sol: 27.96, k: 30 * 1.073e9, cps: [1, 5, 15, 30, 60, 120, 240], steps: [[600, 15], [3600, 60], [14400, 300]], rpcPerTick: 4, jupPerTick: 2, holdersAt: [5, 30, 60], holdersPerTick: 6, nearLaunch: 1.15, max: 2500, levels: [2, 5, 10, 25] };
const gap = (age_s) => { for (const [lim, g] of FOLLOW.steps) if (age_s < lim) return g; return 300; };

export class Follow {
  constructor({ now = () => Date.now(), fetchImpl = globalThis.fetch, rpcUrl = null, prices = null, solUsd = () => null, write = () => {}, file = null } = {}) {
    Object.assign(this, { now, fetch: fetchImpl, rpcUrl, prices, solUsd, write, file }); this.coins = new Map(); this.done = []; this.busy = false; this.lastSave = 0;
    this.st = { added: 0, finished: 0, reads: 0, rpcCalls: 0, jupCalls: 0, noPrice: 0, errors: 0, lastErr: null, since: now() };
    if (file) try { const j = JSON.parse(readFileSync(file, "utf8")); for (const c of j.coins || []) this.coins.set(c.mint, c); this.done = j.done || []; Object.assign(this.st, j.st || {}); } catch {}
  }
  /** start following a graded coin. o: { mint, curve, sym, name, t0, E (the verdict and tweet figures at grading), dev_sol } */
  add(o) { if (!o?.mint || !o.curve || this.coins.has(o.mint) || this.coins.size >= FOLLOW.max) return false; const t = this.now();
    this.coins.set(o.mint, { mint: o.mint, curve: o.curve, sym: o.sym || "?", name: o.name || "", t0: o.t0, added: t, E: o.E || null, dev_sol: o.dev_sol ?? null, ref: null, ref_age_s: null, last: null, lastT: 0, n: 0, miss: 0, peak: null, peak_t: null, peak2: null, prev: null, grad_t: null, cp: {}, low: null, bought: o.bought || null, creator: o.creator || null, dev_tok: o.dev_tok || 0, h: {} });
    this.st.added++; return true; }
  /** one reading for one coin: mcSol = market cap in SOL (price × 1e9) */
  note(c, mcSol, t, grad) { if (!(mcSol > 0)) return; this.st.reads++; c.n++; c.lastT = t; c.last = +mcSol.toFixed(3); if (grad && !c.grad_t) c.grad_t = t;
    if (c.ref == null) { c.ref = c.last; c.ref_age_s = +((t - c.t0) / 1000).toFixed(1); } const x = mcSol / c.ref;
    if (c.peak == null || x > c.peak) { c.peak = +x.toFixed(3); c.peak_t = t; } if (c.low == null || x < c.low) c.low = +x.toFixed(3);
    if (c.prev != null) { const held = Math.min(c.prev, x); if (c.peak2 == null || held > c.peak2) c.peak2 = +held.toFixed(3); } c.prev = x;
    const age_min = (t - c.t0) / 60000; for (const m of FOLLOW.cps) if (c.cp[m] == null && age_min >= m && age_min < m * 1.5 + 2) c.cp[m] = +x.toFixed(3); }
  async tick() { if (this.busy) return; this.busy = true; try { await this.round(); } catch (e) { this.st.errors++; this.st.lastErr = String(e.message).slice(0, 80); } finally { this.busy = false; } }
  async round() { const t = this.now(), due = [];
    for (const c of this.coins.values()) { const age = (t - c.t0) / 1000; if (age >= FOLLOW.hours * 3600) { this.finish(c, t); continue; } if (t - (c.tried || 0) >= gap(age) * 1000) due.push(c); }
    due.sort((a, b) => (a.tried || 0) - (b.tried || 0)); const onCurve = due.filter((c) => !c.grad_t).slice(0, FOLLOW.rpcPerTick * 100), grad = due.filter((c) => c.grad_t).slice(0, FOLLOW.jupPerTick * 50), u = Number(this.solUsd()) || null;
    for (let k = 0; k < onCurve.length && this.rpcUrl; k += 100) { const B = onCurve.slice(k, k + 100); for (const c of B) c.tried = t;
      const r = await this.fetch(this.rpcUrl, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getMultipleAccounts", params: [B.map((c) => c.curve), { encoding: "base64" }] }) }); const j = await r.json(); this.st.rpcCalls++; const at = this.now();
      B.forEach((c, i) => { const raw = j.result?.value?.[i]?.data?.[0], b = raw ? Buffer.from(raw, "base64") : null; if (!b || b.length < 49) { c.miss++; return; } if (b[48] === 1) { if (!c.grad_t) { c.grad_t = at; c.tried = 0; } return; } // graduated: priced by Jupiter from the next round
        const vT = Number(b.readBigUInt64LE(8)) / 1e6, vS = Number(b.readBigUInt64LE(16)) / 1e9; if (!(vT > 0 && vS > 0) || Math.abs((vS * vT) / FOLLOW.k - 1) > 0.03) { c.miss++; return; } this.note(c, (vS / vT) * 1e9, at, false); }); }
    for (let k = 0; k < grad.length && this.prices && u; k += 50) { const B = grad.slice(k, k + 50); for (const c of B) c.tried = t; let P = null; try { P = await this.prices(B.map((c) => c.mint)); } catch (e) { this.st.lastErr = "prices: " + String(e.message).slice(0, 60); } this.st.jupCalls++; const at = this.now();
      for (const c of B) { const px = P?.prices?.get(c.mint)?.px; if (px > 0) this.note(c, (px * 1e9) / u, at, true); else { c.miss++; this.st.noPrice++; } } }
    // holders and top-10 share at 5, 30 and 60 minutes (owner 11 Dec 00:28–00:31 UK): did people actually arrive? Recorded, never a filter. One holder-list call a coin a snapshot.
    let hc = 0; for (const c of this.coins.values()) { if (hc >= FOLLOW.holdersPerTick || !this.rpcUrl) break; const age_min = (t - c.t0) / 60000, m = FOLLOW.holdersAt.find((x) => age_min >= x && age_min < x * 1.6 + 3 && !(c.h ||= {})[x]); if (!m) continue; c.h[m] = { pending: true }; hc++;
      try { const r = await this.fetch(this.rpcUrl, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getTokenAccounts", params: { mint: c.mint, limit: 1000, page: 1 } }) }); const j = await r.json(); this.st.holderCalls = (this.st.holderCalls || 0) + 1; const L = j.result?.token_accounts;
        if (!Array.isArray(L)) { c.h[m] = { err: true }; continue; } const hs = holdersOf(L, { mint: c.mint, bondingCurveKey: c.curve, traderPublicKey: c.creator, initialBuy: c.dev_tok }, L.length >= 1000); c.h[m] = { n: hs.holders, more: hs.more, top10: hs.top10, dev: hs.devHolds, grad: !!c.grad_t }; } catch (e) { c.h[m] = { err: true }; this.st.lastErr = "holders: " + String(e.message).slice(0, 60); } }
    if (this.file && t - this.lastSave > 60000) { this.lastSave = t; this.save(); } }
  finish(c, t) { this.coins.delete(c.mint); this.st.finished++; const row = { kind: "follow", v: 1, mint: c.mint, sym: c.sym, name: c.name, t0: c.t0, E: c.E, dev_sol: c.dev_sol, bought: c.bought, ref_mc_sol: c.ref, ref_age_s: c.ref_age_s, ref_vs_launch: c.ref ? +(c.ref / FOLLOW.start_mc_sol).toFixed(3) : null, peak: c.peak, peak_min: c.peak_t ? +((c.peak_t - c.t0) / 60000).toFixed(1) : null, peak2: c.peak2, low: c.low, cp: c.cp, end: c.ref && c.last ? +(c.last / c.ref).toFixed(3) : null, graduated: !!c.grad_t, grad_min: c.grad_t ? +((c.grad_t - c.t0) / 60000).toFixed(1) : null, readings: c.n, missed: c.miss, holders: c.h || {} };
    try { this.write(row); } catch {} this.done.push({ ...Follow.slim(c), end: row.end }); if (this.done.length > 4000) this.done.splice(0, this.done.length - 4000); }
  save() { try { writeFileSync(this.file, JSON.stringify({ at: this.now(), st: this.st, coins: [...this.coins.values()], done: this.done })); } catch (e) { this.st.lastErr = "save: " + String(e.message).slice(0, 60); } }
  static slim(c) { return { sym: c.sym, mint: c.mint, t0: c.t0, grade: c.E?.grade ?? null, cat: c.E?.cat ?? null, src: c.E?.src ?? null, topic: c.E?.topic ?? null, match: c.E?.match ?? null, author: c.E?.author ?? null, followers: c.E?.followers ?? null, views: c.E?.views ?? null, subject: c.E?.subject ?? null, link: c.E?.link ?? null, peak2: c.peak2, peak: c.peak, grad: !!c.grad_t, ref: c.ref, rvl: c.ref ? c.ref / FOLLOW.start_mc_sol : null, h5: c.h?.[5]?.n ?? null, h60: c.h?.[60]?.n ?? null }; }
  /** the owner's tables. HEADLINE: coins whose 4 hours are over, ONE per story (its first coin whose name matches). Also: every coin so far (a coin still followed counts with its best so far, once `minAge_min` old), by kind of story, by source, and split by entry price. */
  view(minAge_min = 30) { const t = this.now(), live = [...this.coins.values()].filter((c) => c.ref != null).map((c) => ({ ...Follow.slim(c), end: c.last / c.ref, age_min: (t - c.t0) / 60000, live: true })), fin = this.done.map((d) => ({ ...d, age_min: FOLLOW.hours * 60 }));
    const all = [...fin, ...live].filter((c) => c.age_min >= minAge_min), med = (v) => { const p = v.filter((x) => x != null).sort((a, b) => a - b); return p.length ? p[Math.floor(p.length / 2)] : null; };
    const row = (k, L) => ({ k, n: L.length, grad: L.filter((c) => c.grad).length, x2: L.filter((c) => (c.peak2 ?? 0) >= 2).length, x5: L.filter((c) => (c.peak2 ?? 0) >= 5).length, x10: L.filter((c) => (c.peak2 ?? 0) >= 10).length, x25: L.filter((c) => (c.peak2 ?? 0) >= 25).length, median: med(L.map((c) => c.peak2 ?? 0)) == null ? null : +med(L.map((c) => c.peak2 ?? 0)).toFixed(2), end: med(L.map((c) => c.end)) == null ? null : +med(L.map((c) => c.end)).toFixed(2), h60: med(L.map((c) => c.h60)), endUp: L.filter((c) => (c.end ?? 0) >= 1).length });
    const ORDER = ["strong", "plausible", "weak", "unseen (not graded)"], grp = (L, key) => { const G = new Map(); for (const c of L) { const k = c[key] || "none"; (G.get(k) || G.set(k, []).get(k)).push(c); } return [...G.entries()].map(([k, g]) => row(k, g)).sort((a, b) => (key === "grade" ? (ORDER.indexOf(a.k) + 99) % 99 - (ORDER.indexOf(b.k) + 99) % 99 : b.n - a.n)); };
    // one story, one count: the story's first coin whose name matches (else its first coin); copies are counted apart
    const stories = (L) => { const S = new Map(); for (const c of [...L].sort((a, b) => a.t0 - b.t0)) { const k = c.topic || c.mint, e = S.get(k); if (!e) S.set(k, { first: c, copies: 1, any5: (c.peak2 ?? 0) >= 5 }); else { e.copies++; if ((c.peak2 ?? 0) >= 5) e.any5 = true; if (e.first.match === "none" && c.match && c.match !== "none") e.first = c; } } return [...S.values()]; };
    const SF = stories(fin), SA = stories(all), near = (c) => c.rvl != null && c.rvl <= FOLLOW.nearLaunch;
    return { st: this.st, following: this.coins.size, counted: all.length, finished: fin.length, minAge_min, hours: FOLLOW.hours,
      headline: grp(SF.map((s) => s.first), "grade"), headlineStories: SF.length, headlineAnyCopy5: SF.filter((s) => s.any5).length, headlineCopies: SF.reduce((a, s) => a + s.copies, 0),
      storiesSoFar: grp(SA.map((s) => s.first), "grade"), byGrade: grp(all, "grade"), byCat: grp(all.filter((c) => c.grade !== "unseen (not graded)"), "cat"), bySrc: grp(all.filter((c) => c.grade !== "unseen (not graded)"), "src"),
      nearLaunch: grp(all.filter(near), "grade"), aboveLaunch: grp(all.filter((c) => c.rvl != null && !near(c)), "grade"),
      top: [...live, ...fin].filter((c) => (c.peak2 ?? 0) >= 2).sort((a, b) => (b.peak2 ?? 0) - (a.peak2 ?? 0)).slice(0, 25).map((c) => ({ sym: c.sym, mint: c.mint, t0: c.t0, grade: c.grade, cat: c.cat, src: c.src, author: c.author ?? null, followers: c.followers ?? null, views: c.views ?? null, subject: c.subject ?? null, link: c.link ?? null, peak2: c.peak2, peak: c.peak, now: c.end != null ? +(+c.end).toFixed(2) : null, grad: !!c.grad, live: !!c.live, mc_ref_sol: c.ref, h5: c.h5, h60: c.h60 })) }; }
}
