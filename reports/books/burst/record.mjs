// Historical recorder plus a separate live GMGN filter with age-specific limits.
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
// Only these public messages can reach the decision log or the status page.
const reasons = {
  no_key: "no GMGN key",
  rate_limit: "GMGN busy (rate limit)",
  timeout: "GMGN did not answer (timeout)",
  api_error: "GMGN did not answer (API failure)",
  token_missing: "GMGN has no data for this token"
};
class GmgnError extends Error {
  constructor(code) { super(reasons[code]); this.code = code; }
}
function failureCode(e) {
  if (e instanceof GmgnError) return e.code;
  return e?.name === "TimeoutError" || e?.name === "AbortError" || e?.code === "ETIMEDOUT"
    ? "timeout" : "api_error";
}

// GMGN returns decimal strings as well as numbers. Never coerce missing
// values, booleans, or arrays into a valid zero. Rates are fractions.
function figure(value, max = Infinity) {
  if (typeof value === "string" && /^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(value.trim())) {
    value = Number(value);
  }
  return Number.isFinite(value) && value >= 0 && value <= max ? value : null;
}

export class Recorder {
  constructor({ dir, key = "", log = () => {}, now = () => Date.now(), fetchFn = (...a) => fetch(...a), write = null, snapsAt = [0, 10] }) {
    Object.assign(this, { dir, key, log, now, fetchFn, snapsAt }); this.write = write || ((o) => { try { appendFileSync(dir + "/record.jsonl", JSON.stringify(o) + "\n"); } catch {} });
    this.coins = new Map(); this.lastSig = new Map(); this.q = []; this.busy = false; this.pausedUntil = 0; this.filterPausedUntil = 0; this.st = { signals: 0, gmgnOk: 0, gmgnFail: 0, lastErr: null };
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
  // who: "rec" (background snapshots) or "filter" (live buy check). 13 Dec 21:22 fix: each has its own pause, so a throttled
  // snapshot can never block a buy (50 coins were blocked this way 18:34–21:13).
  async get(path, params, signal = AbortSignal.timeout(10000), who = "rec") {
    const q = new URLSearchParams({ ...params, timestamp: String(Math.floor(Date.now() / 1000)), client_id: randomUUID() });
    try {
      const r = await this.fetchFn(`https://openapi.gmgn.ai${path}?${q}`, {
        headers: { "X-APIKEY": this.key, "Content-Type": "application/json" }, signal
      });
      // A throttled endpoint can return HTML or an empty body.
      if (r.status === 429) throw new GmgnError("rate_limit");
      if (r.status === 404) throw new GmgnError("token_missing");
      if (r.status === 408 || r.status === 504) throw new GmgnError("timeout");
      const unwrap = j => {
        const message = [j?.code, j?.error, j?.message, j?.msg].join(" ");
        if (j?.code === 429 || /RATE[_ -]?LIMIT|TOO MANY REQUESTS/i.test(message)) throw new GmgnError("rate_limit");
        if (j?.code === 404 || /TOKEN[_ -]?NOT[_ -]?FOUND/i.test(message)) throw new GmgnError("token_missing");
        if (r.ok === false || r.status >= 400 || j?.code !== 0) throw new GmgnError("api_error");
        return j.data;
      };
      const data = unwrap(JSON.parse(await r.text()));
      return data?.code !== undefined ? unwrap(data) : data;
    } catch (e) {
      const code = failureCode(e);
      if (code === "rate_limit") { if (who === "filter") this.filterPausedUntil = Date.now() + 300; else this.pausedUntil = this.now() + 60e3; }
      throw new GmgnError(code);
    }
  }
  async tick() { if (this.busy || this.now() < this.pausedUntil) return; const i = this.q.findIndex((x) => x.due <= this.now()); if (i < 0) return; const job = this.q.splice(i, 1)[0]; this.busy = true;
    try { const [info, sec, hold] = await Promise.all([this.get("/v1/token/info", { chain: "sol", address: job.mint }).catch((e) => ({ _err: e.message })), (job.at === 0 ? this.get("/v1/token/security", { chain: "sol", address: job.mint }).catch((e) => ({ _err: e.message })) : Promise.resolve(null)),
        (job.at === 0 ? this.get("/v1/market/token_top_holders", { chain: "sol", address: job.mint, limit: "20" }).then(holdersSummary).catch((e) => ({ _err: e.message })) : Promise.resolve(null))]);
      if (info?._err && sec?._err && hold?._err) throw new Error(info._err);
      this.write({ kind: "gmgn", id: job.id, mint: job.mint, at: job.at, t: this.now(), info: slim(info), sec: slim(sec, 4000), hold }); this.st.gmgnOk++; }
    catch (e) { this.st.gmgnFail++; this.st.lastErr = e.message; this.write({ kind: "gmgn", id: job.id, mint: job.mint, at: job.at, t: this.now(), err: e.message }); }
    finally { this.busy = false; } }
  // The runner supplies the age band's limits. Keep the original defaults and
  // null/string result for callers that do not track unavailable data.
  async check624(mint, lim = { top10: 0.14, bundle: 0.05, fees: 10 }, onUnavailable) {
    const vals = { top10: null, bundle: null, fees: null, src: null };
    const finish = (why, code = null) => {
      try { this.write({ kind: "filter", mint, t: this.now(), ...vals, pass: why === null, why, code }); } catch {}
      this.lastFilter = { mint, t: this.now(), ...vals, pass: why === null, why }; /* 18 Dec: the runner attaches the reading to the trade's signal */
      if (code) {
        // Report exactly once, before resolving. An observer cannot change a decision.
        try { onUnavailable?.({ code, reason: why }); } catch {}
      }
      return why;
    };
    if (typeof this.key !== "string" || !this.key.trim()) return finish(reasons.no_key, "no_key");
    // 13 Dec 21:22 fix: the filter has its own short pause (0.3 s after its own 429), retries once inside the same 1.5 s,
    // and if GMGN still fails it uses this coin's last reading if it is under 10 minutes old. It blocks only with no reading.
    this.icache ??= new Map();
    let c = this.icache.get(mint);
    vals.src = c && this.now() - c.t <= 60e3 ? "cache" : "fresh";
    if (!c || this.now() - c.t > 60e3) {
      const controller = new AbortController(), deadline = Date.now() + 1500;
      let timer, lastCode = null, got = false;
      try {
        for (let k = 0; k < 2 && !got; k++) {
          const wait = this.filterPausedUntil - Date.now();
          if (wait > 0) { if (Date.now() + wait > deadline - 300) { lastCode = "rate_limit"; break; } await new Promise(r => setTimeout(r, wait)); }
          {
            try {
              const left = deadline - Date.now();
              if (k && left < 300) break;
              const v = await Promise.race([
                this.get("/v1/token/info", { chain: "sol", address: mint }, controller.signal, "filter"),
                new Promise((_, reject) => { timer = setTimeout(() => { reject(new GmgnError("timeout")); controller.abort(); }, Math.max(0, left)); })
              ]);
              clearTimeout(timer);
              c = { t: this.now(), v }; got = true;
              this.icache.set(mint, c);
              if (this.icache.size > 500) this.icache.delete(this.icache.keys().next().value);
            } catch (e) {
              clearTimeout(timer); lastCode = controller.signal.aborted ? "timeout" : failureCode(e);
              if (lastCode === "token_missing" || controller.signal.aborted) break;
            }
          }
        }
      } finally { clearTimeout(timer); }
      if (!got) {
        if (c && this.now() - c.t <= 600e3 && lastCode !== "token_missing") vals.src = "fallback " + Math.round((this.now() - c.t) / 1000) + " s old";
        else {
          const reason = lastCode === "timeout" && controller.signal.aborted ? "GMGN did not answer (GMGN took over 1.5 s)" : reasons[lastCode || "api_error"];
          return finish(reason, lastCode || "api_error");
        }
      }
    }
    const v = c.v;
    if (!v || typeof v !== "object" || Array.isArray(v) || !Object.keys(v).length)
      return finish(reasons.token_missing, "token_missing");
    const top10 = vals.top10 = figure(v.stat?.top_10_holder_rate, 1);
    const bundle = vals.bundle = figure(v.stat?.top_bundler_trader_percentage, 1);
    const fees = vals.fees = figure(v.total_fee);
    // A known failed limit would have blocked the entry even with full data.
    if (top10 != null && top10 < lim.top10) return finish(`top 10 hold ${(top10 * 100).toFixed(1)}% (needs ${Number((lim.top10 * 100).toFixed(6))}%+)`);
    if (lim.twitter && !String(v.link?.twitter_username ?? "").trim()) return finish("no Twitter link on GMGN"); /* owner 14 Dec 10:11: no Twitter link, no buy — every book */
    if (lim.bundle != null && bundle != null && bundle < lim.bundle) return finish(`bundlers ${(bundle * 100).toFixed(1)}% (needs ${Number((lim.bundle * 100).toFixed(6))}%+)`);
    if (lim.fees != null && fees != null && fees < lim.fees) return finish(`fees ${fees.toFixed(1)} SOL (needs ${lim.fees}+)`);
    const missing = [];
    if (top10 == null) missing.push("top 10 holder share");
    if (bundle == null && lim.bundle != null) missing.push("bundler share");
    if (fees == null && lim.fees != null) missing.push("total fees");
    if (missing.length) return finish("GMGN gave no " + missing.join(" / "), "partial_data");
    return finish(null);
  }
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
