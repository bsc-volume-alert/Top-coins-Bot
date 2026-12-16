// CZ / BINANCE POST WATCHER — owner 16 Dec 2026 00:24 UK: "any coin linked to anything BNB is going to be a runner… CZ or one of his cronies".
// STAGE 1 = RECORD ONLY (nothing here buys): every few seconds it asks twitterapi.io for new posts from the watched accounts (owner's key,
// TWITTERAPI_KEY in /root/bnb-burst/.env, never printed). Each post's words are kept for 60 minutes; every Flap coin CREATED in that time whose
// name or ticker appears in a post is marked as linked (data/xlinks.jsonl: post, coin, seconds from post to launch). The coin's prices are in the
// trade history, so the page can show what linked coins did (5 / 15 / 60 min, highest market cap) and the hit rate can be measured before any buying.
// Cost: twitterapi.io bills at least $0.00015 per search, so one search every 4 s ≈ $3.2 a day; daily cap BNB_X_CAP_USD (default $5) → it pauses.
import { appendFileSync, readFileSync, writeFileSync, renameSync } from "node:fs";
export const WATCH = ["cz_binance", "heyibinance", "binance", "BNBCHAIN", "_RichardTeng", "fourdotmemezh", "four_meme_", "flap_sh", "yzilabs", "BinanceWallet"]; /* owner 16 Dec 01:56: CZ, He Yi, Binance, BNB Chain, Flap, Four.meme, Genius (handle to confirm) */
const STOP = new Set(["bnb", "bsc", "binance", "crypto", "coin", "token", "the", "and", "for", "you", "this", "that", "with", "are", "not", "but", "all", "new", "web3", "币安", "代币", "加密"]);
export const norm = (s) => String(s || "").toLowerCase().normalize("NFKC").replace(/[\s​$#@._\-'"“”‘’!?,:;()\[\]{}|/\\]+/g, "");
const cjk = (s) => /[㐀-鿿぀-ヿ가-힯]/.test(s);
/** does this coin name/ticker appear in the post text? (CJK: 2+ characters, latin: 3+, not a stop word) */
export function matchTerm(text, name, sym) { const t = norm(text); for (const raw of [sym, name]) { const n = norm(raw); if (!n || STOP.has(n)) continue; if (cjk(n) ? n.length < 2 : n.length < 3) continue; if (n.length > 40) continue; if (t.includes(n)) return raw; } return null; }
export class XWatch {
  constructor({ key, dir, log = () => {}, everyMs = 4000, capUsd = 5 }) { Object.assign(this, { key, dir, log, everyMs, capUsd }); this.posts = []; this.seen = new Set(); this.st = { calls: 0, posts: 0, links: 0, errors: 0, lastErr: null, lastOk: null, day: null, usd: 0, paused: null };
    try { const j = JSON.parse(readFileSync(dir + "/xwatch.json", "utf8")); this.posts = (j.posts || []).filter((p) => Date.now() - p.t < 3600e3); for (const p of this.posts) this.seen.add(p.id); if (j.day === new Date().toISOString().slice(0, 10)) Object.assign(this.st, { day: j.day, usd: j.usd || 0 }); } catch {} }
  save() { try { writeFileSync(this.dir + "/xwatch.json.tmp", JSON.stringify({ posts: this.posts, day: this.st.day, usd: this.st.usd })); renameSync(this.dir + "/xwatch.json.tmp", this.dir + "/xwatch.json"); } catch {} }
  rec(f, o) { try { appendFileSync(this.dir + "/" + f, JSON.stringify(o) + "\n"); } catch {} }
  async poll() { const day = new Date().toISOString().slice(0, 10); if (this.st.day !== day) { this.st.day = day; this.st.usd = 0; this.st.paused = null; }
    if (!this.key) { this.st.paused = "no twitterapi.io key on the BNB server"; return; } if (this.st.usd >= this.capUsd) { this.st.paused = `daily cap $${this.capUsd} reached — paused until midnight UTC`; return; }
    const since = Math.floor(Date.now() / 1000) - 120, query = "(" + WATCH.map((u) => "from:" + u).join(" OR ") + ") since_time:" + since;
    try { const r = await fetch("https://api.twitterapi.io/twitter/tweet/advanced_search?" + new URLSearchParams({ query, queryType: "Latest" }), { headers: { "X-API-Key": this.key }, signal: AbortSignal.timeout(8000) });
      this.st.calls++; if (r.status === 402) throw new Error("twitterapi.io has no credits left"); if (r.status === 429) throw new Error("twitterapi.io rate limit"); const j = await r.json(); const tw = Array.isArray(j?.tweets) ? j.tweets : [];
      this.st.usd += Math.max(0.00015, tw.length * 0.00015); this.st.lastOk = Date.now(); this.st.paused = null;
      for (const x of tw) this.addPost({ id: x?.id, t: Date.parse(x?.createdAt), user: x?.author?.userName, text: x?.text, via: "search" });
      this.posts = this.posts.filter((p) => Date.now() - p.t < 3600e3); if (this.seen.size > 5000) this.seen = new Set(this.posts.map((p) => p.id)); }
    catch (e) { this.st.errors++; this.st.lastErr = String(e.message).slice(0, 80).split(this.key).join("[key]"); } }
  /** one new post (from the live stream or the search) → kept 60 min, logged, and handed to onPost (the CZ book checks coins ALREADY launched since the post) */
  addPost({ id, t, user, text, via }) { if (!id || this.seen.has(String(id))) return; this.seen.add(String(id)); const p = { id: String(id), t: Number.isFinite(t) ? t : Date.now(), seenAt: Date.now(), user: user || "?", text: String(text || "").slice(0, 1000), via };
    this.posts.push(p); this.st.posts++; this.st.lastPostDelayMs = p.seenAt - p.t; this.rec("xposts.jsonl", p); this.log(`[x] @${p.user} (${via}, ${Math.round((p.seenAt - p.t) / 100) / 10} s after posting): ${p.text.slice(0, 100).replace(/\s+/g, " ")}`); try { this.onPost?.(p); } catch {} }
  /** twitterapi.io live stream of the monitored accounts (Stream page): wss://ws.twitterapi.io/twitter/tweet/websocket, header x-api-key. One connection per key;
   *  after a drop wait ≥ 90 s (their rule). The 4-s search keeps running as the backup. */
  async stream() { if (!this.key) return; let WS; try { WS = (await import("ws")).default; } catch (e) { this.st.streamErr = "ws package missing"; return; }
    const go = () => { const ws = new WS("wss://ws.twitterapi.io/twitter/tweet/websocket", { headers: { "x-api-key": this.key } }); let ping;
      ws.on("open", () => { this.st.stream = "connected"; this.st.streamSince = Date.now(); ping = setInterval(() => { try { ws.ping(); } catch {} }, 40000); });
      ws.on("message", (buf) => { let m; try { m = JSON.parse(String(buf)); } catch { return; } this.st.streamLast = Date.now();
        if (m.event_type === "fast_tweet") { const x = m.tweet || m.data || m; this.addPost({ id: x.id, t: Number(x.created_ms) || Date.now(), user: x.screen_name, text: x.text, via: "stream" }); }
        else if (m.event_type === "tweet") for (const x of m.tweets || []) this.addPost({ id: x.id, t: Date.parse(x.createdAt), user: x.author?.username || x.author?.userName, text: x.text, via: "stream" }); });
      ws.on("close", (code) => { clearInterval(ping); this.st.stream = "closed " + code; this.st.streamDrops = (this.st.streamDrops || 0) + 1; setTimeout(go, code === 1008 ? 300e3 : code === 1013 ? 65e3 : 95e3); });
      ws.on("error", (e) => { this.st.streamErr = String(e.message || e).slice(0, 80).split(this.key).join("[key]"); }); };
    go(); }
  /** called for every Flap coin created: is it named after a recent watched post? */
  created(token, name, symbol, ms) { for (const p of this.posts) { if (ms < p.t || ms - p.t > 3600e3) continue; const term = matchTerm(p.text, name, symbol); if (!term) continue;
      const l = { t: ms, token, name, symbol, term, post: p.id, user: p.user, secsAfterPost: Math.round((ms - p.t) / 1000), text: p.text.slice(0, 200) }; this.st.links++; this.rec("xlinks.jsonl", l); this.log(`[x] LINKED ${symbol || name} ← @${p.user} post (+${l.secsAfterPost} s, "${term}")`); return l; } return null; }
  start() { this.stream().catch(() => {}); this.timer = setInterval(() => this.poll().catch(() => {}), this.everyMs); setInterval(() => this.save(), 30000); return this; }
  status() { return { ...this.st, watching: WATCH, recentPosts: this.posts.slice(-10).map((p) => ({ t: p.t, user: p.user, text: p.text.slice(0, 160) })) }; }
}
