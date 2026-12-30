// GMGN filter for BNB buys — the Solana bot's check624 (burst/record.mjs) with chain "bsc". Same limits as Solana, by the coin's age:
//   under 6 h and 6–24 h: top 10 holders ≥ 14%, bundlers ≥ 5% · 24 h+: top 10 ≥ 9%. (Twitter-link rule dropped 16 Dec, as Solana.)
// Solana's "total fees" limit is NOT copied (GMGN reports fees very differently on BNB) — the value is recorded only.
// Same failure rules: 1.5 s budget, one retry, a reading under 10 minutes old is used if GMGN fails; no reading → no buy (reason recorded).
// The GMGN key is read from /root/bnb-burst/.env (GMGN_API_KEY), never printed.
import { appendFileSync } from "node:fs"; import { randomUUID } from "node:crypto";
export const LIM06 = { top10: 0.14, bundle: 0.03, twitter: false }, LIM624 = { top10: 0.14, bundle: 0.03, twitter: false } /* 20 Dec 20:14 owner: bundlers 3%+ (18:56 4%, before 5%) */, LIM24 = { top10: 0.09, bundle: null, twitter: false }; /* 16 Dec 01:51 owner: copy Solana 1.7.2 — "no Twitter link" rule dropped (Solana 15 Dec 20:40) */
export const limFor = (ageH) => (ageH < 6 ? LIM06 : ageH < 24 ? LIM624 : LIM24);
const fig = (v) => { const n = Number(v); return v == null || v === "" || !Number.isFinite(n) ? null : n; };
export class Gmgn {
  constructor({ key = "", file = null, log = () => {} }) { Object.assign(this, { key, file, log }); this.cache = new Map(); this.pausedUntil = 0; this.st = { ok: 0, fail: 0, lastErr: null, lastMs: null, lastAt: null }; }
  rec(o) { if (this.file) try { appendFileSync(this.file, JSON.stringify(o) + "\n"); } catch {} }
  async get(token, signal) { const q = new URLSearchParams({ chain: "bsc", address: token, timestamp: String(Math.floor(Date.now() / 1000)), client_id: randomUUID() });
    const r = await fetch("https://openapi.gmgn.ai/v1/token/info?" + q, { headers: { "X-APIKEY": this.key, "Content-Type": "application/json" }, signal });
    if (r.status === 429) { this.pausedUntil = Date.now() + 300; throw new Error("rate_limit"); } if (r.status === 404) throw new Error("token_missing");
    const j = JSON.parse(await r.text()); const msg = [j?.code, j?.error, j?.message, j?.msg].join(" ");
    if (j?.code === 429 || /RATE[_ -]?LIMIT|TOO MANY/i.test(msg)) { this.pausedUntil = Date.now() + 300; throw new Error("rate_limit"); }
    if (j?.code === 404 || /NOT[_ -]?FOUND/i.test(msg)) throw new Error("token_missing"); if (!r.ok || j?.code !== 0) throw new Error("api_error"); return j.data?.code !== undefined ? j.data.data : j.data; }
  /** null = pass; otherwise the reason (string). ageH = coin age in hours. */
  async check(token, ageH) { const lim = limFor(ageH), t0 = Date.now(), vals = { top10: null, bundle: null, fees: null, twitter: null, src: "fresh" };
    const done = (why, code = null) => { this.rec({ kind: "filter", token, t: Date.now(), ms: Date.now() - t0, ageH, ...vals, pass: why === null, why, code }); return why; };
    if (!this.key) return done("no GMGN key on the BNB server", "no_key");
    let c = this.cache.get(token);
    if (!c || Date.now() - c.t > 60e3) { let got = false, code = null; const deadline = t0 + 1500;
      for (let k = 0; k < 2 && !got; k++) { const wait = this.pausedUntil - Date.now(); if (wait > 0) { if (Date.now() + wait > deadline - 300) { code = "rate_limit"; break; } await new Promise((r) => setTimeout(r, wait)); }
        const left = deadline - Date.now(); if (k && left < 300) break;
        try { const v = await this.get(token, AbortSignal.timeout(Math.max(100, left))); c = { t: Date.now(), v }; this.cache.set(token, c); if (this.cache.size > 2000) this.cache.delete(this.cache.keys().next().value); got = true; this.st.ok++; this.st.lastMs = Date.now() - t0; this.st.lastAt = Date.now(); }
        catch (e) { code = /abort|timeout/i.test(e.name + e.message) ? "timeout" : e.message; this.st.fail++; this.st.lastErr = code; if (code === "token_missing") break; } }
      if (!got) { if (c && Date.now() - c.t <= 600e3 && code !== "token_missing") vals.src = "fallback " + Math.round((Date.now() - c.t) / 1000) + " s old";
        else return done(code === "timeout" ? "GMGN did not answer (over 1.5 s)" : code === "rate_limit" ? "GMGN rate limit" : code === "token_missing" ? "GMGN does not know this coin" : "GMGN error", code || "api_error"); } }
    else vals.src = "cache";
    const v = c.v; if (!v || typeof v !== "object") return done("GMGN gave no data", "token_missing");
    vals.top10 = fig(v.stat?.top_10_holder_rate); vals.bundle = fig(v.stat?.top_bundler_trader_percentage); vals.fees = fig(v.total_fee); vals.twitter = String(v.link?.twitter_username ?? "").trim() || null;
    if (vals.top10 != null && vals.top10 < lim.top10) return done(`top 10 hold ${(vals.top10 * 100).toFixed(1)}% (needs ${lim.top10 * 100}%+)`);
    if (lim.twitter && !vals.twitter) return done("no Twitter link on GMGN");
    if (lim.bundle != null && vals.bundle != null && vals.bundle < lim.bundle) return done(`bundlers ${(vals.bundle * 100).toFixed(1)}% (needs ${lim.bundle * 100}%+)`);
    const missing = []; if (vals.top10 == null) missing.push("top 10 holder share"); if (lim.bundle != null && vals.bundle == null) missing.push("bundler share");
    if (missing.length) return done("GMGN gave no " + missing.join(" / "), "partial_data");
    return done(null); }
  /** the coin's X link as GMGN has it (a post, an account or a community) → full URL, or null. Background only, at most one call every 2 s. */
  async xlink(token) { if (!this.key) return null; this.xmap ??= new Map(); const h = this.xmap.get(token); if (h && (h.url || Date.now() - h.at < 600e3)) return h.url;
    if (Date.now() < (this.nextX || 0) || Date.now() < this.pausedUntil) return h?.url ?? null; this.nextX = Date.now() + 2000;
    try { const v = this.cache.get(token)?.v || (await this.get(token, AbortSignal.timeout(4000))); const raw = String(v?.link?.twitter_username ?? "").trim();
      const url = !raw ? null : /^https?:\/\//i.test(raw) ? raw.replace(/^https?:\/\/(www\.)?twitter\.com/i, "https://x.com") : /^@?[A-Za-z0-9_]{1,15}$/.test(raw) ? "https://x.com/" + raw.replace(/^@/, "") : null;
      this.xmap.set(token, { at: Date.now(), url }); if (this.xmap.size > 3000) this.xmap.delete(this.xmap.keys().next().value); return url; } catch { this.xmap.set(token, { at: Date.now() - 540e3, url: null }); return null; } }
  xlinks() { return Object.fromEntries([...(this.xmap || new Map())].filter(([, v]) => v.url).map(([k, v]) => [k, v.url])); }
  info(token) { const v = this.cache.get(token)?.v; return v ? { sym: v.symbol || null, twitter: String(v.link?.twitter_username ?? "").trim() || null } : null; }
  status() { return { ...this.st, key: !!this.key }; }
}
