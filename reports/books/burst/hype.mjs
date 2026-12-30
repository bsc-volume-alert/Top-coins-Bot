// HYPE RECORDER — Stage 1 (owner 14 Dec 2026 20:39 UK: "every single coin that is bought must have a Twitter connection that is continuously
// monitored while we have it… record and see what happens with the coin depending on the Twitter reaction").
// RECORD-ONLY: nothing here buys, sells, holds or changes a stop. It reads X through twitterapi.io (key from /root/montra-data/x.key or
// TWITTERAPI_KEY; never logged, never shown, masked in every error) for each coin we hold, every 2 minutes, and for 60 minutes after the
// sale every 6 minutes (to see whether the hype kept going after we sold). Each look is one line in data/hype.jsonl with the raw counts and
// a 0–100 score, so the score can be re-weighted later from the raw numbers.
// The coin's X link comes from GMGN (the same link the "no Twitter link, no buy" rule checks). Three link kinds: an account (x.com/name),
// one post (x.com/name/status/id → the poster's account), or a community (x.com/i/communities/id → no account; ticker/contract mentions only).
// Cost guard: twitterapi.io charges ~15 credits per post returned and 18 per profile (100,000 credits = $1). Daily cap BURST_X_CAP credits
// (default 1,000,000 = $10/day); at the cap it stops looking until midnight UTC and says so on the page.
import { readFileSync, writeFileSync, renameSync, appendFileSync } from "node:fs";

export function parseLink(raw) {
  const s = String(raw ?? "").trim(); if (!s) return null;
  let m = s.match(/(?:twitter|x)\.com\/i\/communities\/(\d+)/i); if (m) return { kind: "community", id: m[1], h: null, url: "https://x.com/i/communities/" + m[1] };
  m = s.match(/(?:twitter|x)\.com\/([A-Za-z0-9_]{1,15})\/status\/(\d+)/i); if (m) return { kind: "post", id: m[2], h: m[1], url: `https://x.com/${m[1]}/status/${m[2]}` };
  m = s.match(/(?:twitter|x)\.com\/([A-Za-z0-9_]{1,15})(?:[/?#]|$)/i); if (m && !/^(i|home|search|intent|share)$/i.test(m[1])) return { kind: "account", id: null, h: m[1], url: "https://x.com/" + m[1] };
  m = s.match(/^@?([A-Za-z0-9_]{1,15})$/); if (m) return { kind: "account", id: null, h: m[1], url: "https://x.com/" + m[1] };
  return { kind: "other", id: null, h: null, url: s.slice(0, 120) };
}

// Score 0–100 from the raw counts. Parts are kept so the page can show where the points came from.
export function score(x) {
  const p = {};
  p.talk = Math.min(30, 3 * (x.men?.authors ?? 0));                                  // different accounts posting about it, last 30 min
  p.big = Math.min(20, 10 * (x.men?.big ?? 0));                                      // of those, accounts with 10K+ followers
  p.posts = Math.min(10, 4 * (x.own?.n30 ?? 0));                                     // the coin's own posts, last 30 min
  p.eng = Math.min(20, Math.round(8 * Math.log10(1 + (x.own?.engHr ?? 0))));        // likes+replies+reposts+quotes per hour on its posts (last 2 h)
  p.acct = x.acct ? Math.min(10, Math.round(2.5 * Math.log10(1 + (x.acct.fol ?? 0) / 100) * 10) / 10) : 0; // account size
  p.age = x.acct ? Math.min(10, Math.round((x.acct.ageD ?? 0) / 3)) : 0;          // account age: 30 days+ = full 10
  p.bots = -Math.round(15 * (x.men?.botShare ?? 0) * Math.min(1, (x.men?.authors ?? 0) / 5)); // share of tiny/new accounts in the chatter
  const total = Math.max(0, Math.min(100, Math.round(Object.values(p).reduce((a, b) => a + b, 0))));
  return { score: total, parts: p };
}

export class Hype {
  constructor({ dir, keyFile = "/root/montra-data/x.key", envKey = "", cap = 1e6, getCoin, held, log = () => {}, fetchFn = fetch, now = Date.now }) {
    Object.assign(this, { dir, keyFile, envKey, cap, getCoin, held, log, fetchFn, now });
    this.w = new Map(); this.busy = false; this.st = { day: "", spent: 0, looks: 0, fails: 0, err: "", lastT: 0 };
    try { const j = JSON.parse(readFileSync(dir + "/hype-state.json", "utf8")); if (j.st) this.st = { ...this.st, ...j.st }; for (const c of j.watch || []) this.w.set(c.mint, c); } catch {}
  }
  key() { let k = ""; try { k = readFileSync(this.keyFile, "utf8").replace(/\x1b\[[0-9;]*[~A-Za-z]/g, "").replace(/[^\x21-\x7e]/g, ""); } catch {} return k || String(this.envKey || "").trim(); }
  mask(s, k) { s = String(s ?? ""); return k ? s.split(k).join("***") : s; }
  day() { const d = new Date(this.now()).toISOString().slice(0, 10); if (this.st.day !== d) { this.st.day = d; this.st.spent = 0; } return d; }
  capped() { this.day(); return this.st.spent >= this.cap; }
  charge(n) { this.day(); this.st.spent += n; }
  async api(path, q) {
    const k = this.key(); if (!k) throw new Error("no twitterapi.io key on the server");
    try { const r = await this.fetchFn(`https://api.twitterapi.io${path}?${new URLSearchParams(q)}`, { headers: { "X-API-Key": k }, signal: AbortSignal.timeout(15000) });
      if (r.status === 429) throw new Error("twitterapi.io rate limit"); if (r.status === 402) throw new Error("twitterapi.io account has no credits left — top up at twitterapi.io"); const j = await r.json().catch(() => null); if (!j) throw new Error("http " + r.status); return j; }
    catch (e) { throw new Error(this.mask(e.message, k).slice(0, 100)); }
  }
  async search(query) { const j = await this.api("/twitter/tweet/advanced_search", { query, queryType: "Latest" }); const t = Array.isArray(j.tweets) ? j.tweets : []; this.charge(Math.max(15, 15 * t.length)); return t; }
  // one look at one coin
  async look(c) {
    const now = this.now(), since = Math.floor(now / 1000) - 1800, L = c.link || {}, out = { t: now, mint: c.mint, sym: c.sym, src: c.src, kind: L.kind || "none", h: L.h || null, url: L.url || null };
    if (L.h && (!c.acct || now - (c.acctT || 0) > 1800e3)) {
      const j = await this.api("/twitter/user/info", { userName: L.h }); this.charge(18); const d = j.data || {};
      if (d.userName || d.followers != null) { c.acct = { fol: d.followers ?? null, ageD: d.createdAt ? Math.floor((now - Date.parse(d.createdAt)) / 864e5) : null, blue: !!d.isBlueVerified, posts: d.statusesCount ?? null }; c.acctT = now; }
    }
    out.acct = c.acct || null;
    if (L.h) { // the coin's own posts in the last 2 hours
      const t = await this.search(`from:${L.h} since_time:${since - 5400}`), n30 = t.filter((x) => Date.parse(x.createdAt) >= since * 1000).length;
      const eng = t.reduce((a, x) => a + (x.likeCount || 0) + (x.replyCount || 0) + (x.retweetCount || 0) + (x.quoteCount || 0), 0);
      out.own = { n30, n120: t.length, eng, engHr: Math.round(eng / 2), views: t.reduce((a, x) => a + (x.viewCount || 0), 0) };
    }
    const terms = [L.h ? "@" + L.h : null, /^[A-Za-z][A-Za-z0-9]{1,9}$/.test(c.sym || "") ? "$" + c.sym : null, c.mint].filter(Boolean);
    const t = await this.search(`(${terms.join(" OR ")})${L.h ? " -from:" + L.h : ""} since_time:${since}`), au = new Map();
    for (const x of t) { const a = x.author || {}; if (a.userName && !au.has(a.userName)) au.set(a.userName, { fol: a.followers ?? 0, ageD: a.createdAt ? (now - Date.parse(a.createdAt)) / 864e5 : null }); }
    const big = [...au].filter(([, v]) => v.fol >= 10000).sort((a, b) => b[1].fol - a[1].fol);
    out.men = { n: t.length, full: t.length >= 20, authors: au.size, big: big.length, bigTop: big.slice(0, 3).map(([h, v]) => `${h}:${v.fol}`), botShare: au.size ? [...au.values()].filter((v) => v.fol < 50 || (v.ageD != null && v.ageD < 30)).length / au.size : 0,
      eng: t.reduce((a, x) => a + (x.likeCount || 0) + (x.retweetCount || 0), 0) };
    Object.assign(out, score(out)); out.spent = this.st.spent;
    return out;
  }
  sync() { // which coins to watch: every held coin (from the bot), plus 60 min after each sale
    const now = this.now(), heldNow = new Set();
    for (const p of this.held()) { if (!p?.mint) continue; heldNow.add(p.mint); let c = this.w.get(p.mint);
      if (!c || c.src !== "held") { const g = this.getCoin(p.mint) || {}; c = { ...(c || {}), mint: p.mint, sym: g.sym || c?.sym || null, link: parseLink(g.twitter) || c?.link || null, src: "held", since: now, next: 0, first: null }; this.w.set(p.mint, c); }
      else if (!c.link || !c.sym) { const g = this.getCoin(p.mint) || {}; c.link ||= parseLink(g.twitter); c.sym ||= g.sym || null; } }
    for (const [m, c] of this.w) { if (c.src === "held" && !heldNow.has(m)) { c.src = "after"; c.soldT = now; c.next = now; } if (c.src === "after" && now - c.soldT > 3600e3) this.w.delete(m); }
  }
  async tick() {
    if (this.busy) return; this.busy = true;
    try { this.sync(); if (this.capped()) { this.st.err = `daily cap reached (${this.cap.toLocaleString()} credits) — paused until 00:00 UTC`; return; }
      const due = [...this.w.values()].filter((c) => this.now() >= (c.next || 0)).sort((a, b) => (a.src === "held" ? 0 : 1) - (b.src === "held" ? 0 : 1) || (a.next || 0) - (b.next || 0));
      for (const c of due.slice(0, 4)) { if (this.capped()) break;
        if (!c.link && !c.sym) { c.next = this.now() + 120e3; continue; }
        try { const r = await this.look(c); c.last = r; c.first ||= r; c.next = this.now() + (c.src === "held" ? 120e3 : 360e3); this.st.looks++; this.st.lastT = r.t; this.st.err = "";
          try { appendFileSync(this.dir + "/hype.jsonl", JSON.stringify({ ...r, atBuy: c.first?.score ?? null }) + "\n"); } catch {} }
        catch (e) { this.st.fails++; this.st.err = e.message; c.next = this.now() + 180e3; this.log("[hype] " + e.message); } }
    } finally { this.busy = false; this.save(); }
  }
  save() { try { writeFileSync(this.dir + "/hype-state.json.tmp", JSON.stringify({ st: this.st, watch: [...this.w.values()] })); renameSync(this.dir + "/hype-state.json.tmp", this.dir + "/hype-state.json"); } catch {} }
  get(mint) { const c = this.w.get(mint); if (!c?.last) return c ? { kind: c.link?.kind || "none", url: c.link?.url || null, score: null } : null;
    const l = c.last; return { score: l.score, atBuy: c.first?.score ?? null, parts: l.parts, kind: l.kind, url: l.url, h: l.h, t: l.t, acct: l.acct, own: l.own, men: { n: l.men.n, authors: l.men.authors, big: l.men.big, bigTop: l.men.bigTop, full: l.men.full } }; }
  all() { const o = {}; for (const m of this.w.keys()) { const g = this.get(m); if (g) o[m] = g; } return o; }
  status() { this.day(); return { on: !!this.key(), watching: this.w.size, held: [...this.w.values()].filter((c) => c.src === "held").length, spentToday: this.st.spent, usdToday: +(this.st.spent / 1e5).toFixed(2), cap: this.cap, looks: this.st.looks, fails: this.st.fails, err: this.st.err, lastT: this.st.lastT }; }
  start() { this.timer = setInterval(() => this.tick().catch(() => {}), 15e3); setTimeout(() => this.tick().catch(() => {}), 5e3); return this; }
}
