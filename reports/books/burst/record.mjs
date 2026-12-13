// Historical recorder plus a separate live GMGN filter for 6–24 hour coins.
// RECORD-ONLY (13 Dec 2026, owner 16:01/16:04: "record top 10, bundles, holder growth, different wallets buying, fresh wallets, fees —
// the 6-hour plan, to make sure it's not a rug"). Only the separate check624 method can block entries.
// At every burst the bot could act on (bought, refused, or skipped for anything except "under 30 min old" / feed start / unknown age):
//  1. From the existing decoded Alchemy feed: for the last 5 / 10 / 15 min on that coin — buys, sells, different buying wallets, different
//     selling wallets, NEW buying wallets (not seen trading this coin earlier in our memory), buy SOL, sell SOL, net SOL; and how many minutes of
//     memory we had for the coin (the feed only remembers coins 25+ min old, up to 40 min back).
//  2. From GMGN at the signal and again 5, 10 and 15 min later: token info + security (holders, top 10, bundlers, insiders, snipers, fresh
//     wallets, dev, fees if GMGN gives them — kept slimmed) and, at signal only, a top-20 holder summary.
// Written to data/record.jsonl: one "stream" line at the signal, then one "gmgn" line per snapshot (at = 0 / 5 / 10 / 15).
import { appendFileSync } from "node:fs";
import { randomUUID } from "node:crypto";

const KEEP_MS = 40 * 60e3, MAX_PER_COIN = 6000, MAX_COINS = 15000;
export class Recorder {
  constructor({ dir, key = "", log = () => {}, now = () => Date.now(), fetchFn = (...a) => fetch(...a), write = null, snapsAt = [0, 5, 10, 15] }) {
    Object.assign(this, { dir, key, log, now, fetchFn, snapsAt }); this.write = write || ((o) => { try { appendFileSync(dir + "/record.jsonl", JSON.stringify(o) + "\n"); } catch {} });
    this.coins = new Map(); this.lastSig = new Map(); this.q = []; this.busy = false; this.pausedUntil = 0; this.st = { signals: 0, gmgnOk: 0, gmgnFail: 0, lastErr: null };
  }
  // every decoded trade; ageOf = engine.ageOf(mint): number (creation ms), null (known old) or undefined (unknown)
  trade(s, t, created) { if (created === undefined) return; if (typeof created === "number" && t - created < 25 * 60e3) return;
    let c = this.coins.get(s.mint); if (!c) { if (this.coins.size >= MAX_COINS) this.prune(t, true); c = { first: t, tr: [] }; this.coins.set(s.mint, c); }
    c.tr.push({ t, o: s.owner, b: !!s.buy, sol: s.sol }); if (c.tr.length > MAX_PER_COIN) { c.tr.splice(0, c.tr.length - MAX_PER_COIN); c.first = c.tr[0].t; } }
  prune(t, hard = false) { for (const [m, c] of this.coins) { let i = 0; while (i < c.tr.length && t - c.tr[i].t > KEEP_MS) i++; if (i) { c.tr.splice(0, i); c.first = c.tr[0]?.t ?? t; } if (!c.tr.length) this.coins.delete(m); }
    if (hard && this.coins.size >= MAX_COINS) { const old = [...this.coins].sort((a, b) => (a[1].tr.at(-1)?.t ?? 0) - (b[1].tr.at(-1)?.t ?? 0)).slice(0, Math.ceil(MAX_COINS / 10)); for (const [m] of old) this.coins.delete(m); } }
  windows(mint, t) { const c = this.coins.get(mint), out = { memMin: c ? +((t - c.first) / 60e3).toFixed(1) : 0 }; const tr = c?.tr || [];
    for (const w of [5, 10, 15]) { const from = t - w * 60e3, before = new Set(), inW = tr.filter((x) => x.t >= from && x.t <= t); for (const x of tr) if (x.t < from) before.add(x.o);
      const B = inW.filter((x) => x.b), S = inW.filter((x) => !x.b), buyers = new Set(B.map((x) => x.o)), sellers = new Set(S.map((x) => x.o)), fresh = [...buyers].filter((o) => !before.has(o));
      const bs = B.reduce((a, x) => a + x.sol, 0), ss = S.reduce((a, x) => a + x.sol, 0);
      out["m" + w] = { buys: B.length, sells: S.length, buyers: buyers.size, sellers: sellers.size, newBuyers: fresh.length, buySol: +bs.toFixed(3), sellSol: +ss.toFixed(3), net: +(bs - ss).toFixed(3), full: t - (c?.first ?? t) >= w * 60e3 }; }
    return out; }
  // engine log line of kind "signal" or "signal-skipped"
  signal(l) { if (!l?.mint) return; if (l.kind === "signal-skipped" && /under 30 min|feed just started|age not known/.test(l.why || "")) return;
    const t = l.t || this.now(), last = this.lastSig.get(l.mint); if (last && t - last < 60e3) return; this.lastSig.set(l.mint, t); if (this.lastSig.size > 5000) this.lastSig.delete(this.lastSig.keys().next().value);
    this.st.signals++; const id = l.mint + ":" + t;
    this.write({ kind: "stream", id, mint: l.mint, t, created: l.created ?? null, price: l.price ?? null, ...(l.book ? { book: l.book, matches: l.matches, ruleId: l.ruleId, releaseId: l.releaseId, classicStats: l.classicStats, windowS: l.windowS, qualifyingWindows: l.qualifyingWindows,
        buyers: l.buyers, net: l.net, move: l.move, evidence: l.evidence, independentReasons: l.independentReasons }
      : { buyers10s: l.buyers ?? null, net10s: l.net ?? null, move10s: l.move ?? null }), skipped: l.kind === "signal-skipped" ? l.why : null, ...this.windows(l.mint, t) });
    if (this.key) for (const at of this.snapsAt) this.q.push({ id, mint: l.mint, due: t + at * 60e3, at }); if (this.q.length > 600) this.q.splice(0, this.q.length - 600); }
  async get(path, params) { const q = new URLSearchParams({ ...params, timestamp: String(Math.floor(Date.now() / 1000)), client_id: randomUUID() });
    const r = await this.fetchFn(`https://openapi.gmgn.ai${path}?${q}`, { headers: { "X-APIKEY": this.key, "Content-Type": "application/json" }, signal: AbortSignal.timeout(10000) });
    const j = JSON.parse(await r.text()); if (r.status === 429 || /RATE_LIMIT/.test(j.error || "")) { this.pausedUntil = this.now() + 60e3; throw new Error("rate limited"); }
    if (j.code !== 0) throw new Error(String(j.error || j.code).slice(0, 80)); return j.data && j.data.data && typeof j.data.data === "object" && !Array.isArray(j.data.data) && j.data.code !== undefined ? j.data.data : j.data; }
  async tick() { if (this.busy || this.now() < this.pausedUntil) return; const i = this.q.findIndex((x) => x.due <= this.now()); if (i < 0) return; const job = this.q.splice(i, 1)[0]; this.busy = true;
    try { const [info, sec, hold] = await Promise.all([this.get("/v1/token/info", { chain: "sol", address: job.mint }).catch((e) => ({ _err: e.message })), this.get("/v1/token/security", { chain: "sol", address: job.mint }).catch((e) => ({ _err: e.message })),
        (job.at === 0 ? this.get("/v1/market/token_top_holders", { chain: "sol", address: job.mint, limit: "20" }).then(holdersSummary).catch((e) => ({ _err: e.message })) : Promise.resolve(null))]);
      if (info?._err && sec?._err && hold?._err) throw new Error(info._err);
      this.write({ kind: "gmgn", id: job.id, mint: job.mint, at: job.at, t: this.now(), info: slim(info), sec: slim(sec, 4000), hold }); this.st.gmgnOk++; }
    catch (e) { this.st.gmgnFail++; this.st.lastErr = e.message; this.write({ kind: "gmgn", id: job.id, mint: job.mint, at: job.at, t: this.now(), err: e.message }); }
    finally { this.busy = false; } }
  // 13 Dec 18:30 owner rule for coins 6–24 h old: top 10 holders >= 14%, bundlers >= 5%, total fees >= 10 SOL (GMGN token info, cached 60 s).
  // Returns null (pass) or the reason to skip. No answer from GMGN within 1.5 s = skip.
  async check624(mint, lim = { top10: 0.14, bundle: 0.05, fees: 10 }) { if (!this.key) return "no GMGN key"; if (this.now() < this.pausedUntil) return "GMGN busy (rate limit)";
    this.icache = this.icache || new Map(); let c = this.icache.get(mint);
    if (!c || this.now() - c.t > 60e3) { let to; const v = await Promise.race([this.get("/v1/token/info", { chain: "sol", address: mint }), new Promise((_, rej) => { to = setTimeout(() => rej(new Error("GMGN took over 1.5 s")), 1500); })]).catch((e) => ({ _err: e.message })); clearTimeout(to);
      if (v?._err) return "GMGN did not answer (" + v._err.slice(0, 40) + ")"; c = { t: this.now(), v }; this.icache.set(mint, c); if (this.icache.size > 500) this.icache.delete(this.icache.keys().next().value); }
    const st = c.v?.stat || {}, top10 = Number(st.top_10_holder_rate), bundle = Number(st.top_bundler_trader_percentage), fees = Number(c.v?.total_fee), vals = { top10, bundle, fees };
    let why = null; if (!Number.isFinite(top10) || !Number.isFinite(bundle) || !Number.isFinite(fees)) why = "GMGN gave no top 10 / bundle / fee figure";
    else if (top10 < lim.top10) why = `top 10 hold ${(top10 * 100).toFixed(1)}% (needs ${lim.top10 * 100}%+)`; else if (bundle < lim.bundle) why = `bundlers ${(bundle * 100).toFixed(1)}% (needs ${lim.bundle * 100}%+)`; else if (fees < lim.fees) why = `fees ${fees.toFixed(1)} SOL (needs ${lim.fees}+)`;
    this.write({ kind: "filter", mint, t: this.now(), ...vals, pass: !why, why }); return why; }
  start() { this.timers = [setInterval(() => this.tick(), 700), setInterval(() => this.prune(this.now()), 60e3)]; return this; }
  status() { return { ...this.st, coins: this.coins.size, queued: this.q.length }; }
}
// the top-20 holders by GMGN's wallet tags (same summary as the older bot's src/gmgn.js holdersSummary)
const pct = (list, f) => +list.filter(f).reduce((a, w) => a + (Number(w.amount_percentage) || 0), 0).toFixed(4);
const hasTag = (w, t) => [...(Array.isArray(w.tags) ? w.tags : []), ...(Array.isArray(w.maker_token_tags) ? w.maker_token_tags : [])].includes(t);
export function holdersSummary(d) { const list = (d?.list || (Array.isArray(d) ? d : [])).filter((w) => w && w.address), wallets = list.filter((w) => Number(w.addr_type) !== 2);
  return { n: list.length, holder_count: list.find((w) => w.holder_count != null)?.holder_count ?? null, top10: pct(wallets.slice(0, 10), () => true), top20: pct(wallets.slice(0, 20), () => true), largest: wallets[0] ? +(Number(wallets[0].amount_percentage) || 0).toFixed(4) : null, pool: pct(list, (w) => Number(w.addr_type) === 2),
    dev: pct(wallets, (w) => hasTag(w, "dev") || hasTag(w, "dev_team") || hasTag(w, "creator")), bundler: pct(wallets, (w) => hasTag(w, "bundler")), sniper: pct(wallets, (w) => hasTag(w, "sniper")), smart: pct(wallets, (w) => hasTag(w, "smart_degen")), fresh: pct(wallets, (w) => hasTag(w, "fresh_wallet") || w.is_new), insider: pct(wallets, (w) => hasTag(w, "rat_trader")),
    n_bundler: wallets.filter((w) => hasTag(w, "bundler")).length, n_sniper: wallets.filter((w) => hasTag(w, "sniper")).length, n_fresh: wallets.filter((w) => hasTag(w, "fresh_wallet") || w.is_new).length, sold_out: wallets.filter((w) => Number(w.sell_amount_percentage) >= 0.99).length }; }
function slim(o, cap = 9000) { if (!o || typeof o !== "object") return o; const c = JSON.parse(JSON.stringify(o));
  const drop = (x) => { if (!x || typeof x !== "object") return; for (const k of Object.keys(x)) { if (/logo|avatar|banner|description|pfp|image/i.test(k)) delete x[k]; else if (Array.isArray(x[k]) && x[k].length > 20) x[k] = x[k].slice(0, 20); else drop(x[k]); } }; drop(c);
  let s = JSON.stringify(c); while (s.length > cap) { const big = Object.keys(c).sort((a, b) => JSON.stringify(c[b]).length - JSON.stringify(c[a]).length)[0]; if (!big) break; delete c[big]; s = JSON.stringify(c); } return c; }
