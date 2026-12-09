// TWEET CHECK (owner 4 Dec 2026 18:56–18:58 UK: "if there's a tweet that's linked to Alon or anybody that's big in Twitter… over 20k followers…
// 100k is even better, and 200k even better… I can always confirm the buy"). Reads, with his TwitterAPI.io key:
//   1. the coin's own Twitter link (Jupiter's token data): a tweet → its author, and the account it quotes, reposts or replies to; a profile → that account;
//   2. X's latest tweets that contain the coin's contract address → their authors.
// Returns every account found with its followers and how it is linked, and the biggest. The key is read from the environment or the launcher's
// kept settings file; it is never logged or returned.
import { readFileSync, existsSync } from "node:fs";
const REST = "https://api.twitterapi.io";
let KEY = process.env.TWITTERAPI_KEY || null;
if (!KEY) for (const p of ["/root/older/.env", "/root/keys-backup/launcher_.env", "/root/launcher/.env", "/root/tracker/.env"]) { try { if (!existsSync(p)) continue; const m = readFileSync(p, "utf8").match(/^\s*(?:export\s+)?TWITTERAPI_KEY\s*=\s*["']?([^"'\s#]+)/m); if (m) { KEY = m[1]; break; } } catch {} }
export const tweetKeyOk = () => !!KEY;
export const stats = { calls: 0, errors: 0, last_error: null };
async function get(path) { stats.calls++; const ac = new AbortController(), tm = setTimeout(() => ac.abort(), 6000); tm.unref?.();
  try { const r = await fetch(REST + path, { headers: { "x-api-key": KEY }, signal: ac.signal }); if (!r.ok) throw new Error("http " + r.status); return await r.json(); }
  catch (e) { stats.errors++; stats.last_error = String(e.message).slice(0, 80); return null; } finally { clearTimeout(tm); } }
const userInfo = async (u) => { const j = await get(`/twitter/user/info?userName=${encodeURIComponent(u)}`); const d = j?.data; return d ? { user: d.userName, followers: d.followers ?? null } : null; };
/** one account by handle: followers, verified, profile text (STORY: the organisation an author says he works for) */
export async function userRaw(u) { if (!KEY || !/^[A-Za-z0-9_]{1,15}$/.test(String(u))) return null; const j = await get(`/twitter/user/info?userName=${encodeURIComponent(u)}`); return j?.data || null; }
/** the linked tweet as TwitterAPI.io returns it (STORY, owner 9 Dec 2026): text, author, counts, media, what it quotes / reposts / replies to */
export async function tweetRaw(id) { if (!KEY || !/^\d{6,25}$/.test(String(id))) return null; const j = await get(`/twitter/tweets?tweet_ids=${id}`); return j?.tweets?.[0] || null; }
export function parseLink(link) { if (!link) return null; const s = String(link); const t = s.match(/(?:x|twitter)\.com\/([A-Za-z0-9_]{1,20})\/status(?:es)?\/(\d{6,25})/i); if (t) return { kind: "tweet", user: t[1], id: t[2] };
  const c = s.match(/(?:x|twitter)\.com\/i\/communities\/(\d+)/i); if (c) return { kind: "community", id: c[1] }; const p = s.match(/(?:x|twitter)\.com\/([A-Za-z0-9_]{1,20})\/?(?:\?|$)/i); return p && !/^(i|home|search|intent)$/i.test(p[1]) ? { kind: "profile", user: p[1] } : null; }
/** @returns {Promise<{ ok, link, accounts: [{user, followers, how}], best, tweet }>} */
export async function tweetCheck(mint, link, { search = true, replyInfo = true } = {}) {
  if (!KEY) return { ok: false, why: "no TwitterAPI key" };
  const accounts = [], add = (a, how) => { if (a?.user) accounts.push({ user: a.user, followers: a.followers ?? null, how }); }, L = parseLink(link); let tweet = null;
  if (L?.kind === "tweet") { const j = await get(`/twitter/tweets?tweet_ids=${L.id}`), tw = j?.tweets?.[0];
    if (tw) { tweet = { id: tw.id, views: tw.viewCount ?? null, likes: tw.likeCount ?? null, created: tw.createdAt ?? null, // + what kind of tweet it is (FLIP, owner 6 Dec 15:48 UK)
        type: tw.retweeted_tweet ? "repost" : tw.quoted_tweet ? "quote" : tw.inReplyToUsername ? "reply" : "original", author: tw.author?.userName ?? null, author_followers: tw.author?.followers ?? null, author_since: tw.author?.createdAt ?? null, text: typeof tw.text === "string" ? tw.text.slice(0, 160) : null,
        of: (tw.retweeted_tweet || tw.quoted_tweet)?.author ? { user: (tw.retweeted_tweet || tw.quoted_tweet).author.userName, followers: (tw.retweeted_tweet || tw.quoted_tweet).author.followers ?? null } : tw.inReplyToUsername ? { user: tw.inReplyToUsername } : null };
      add({ user: tw.author?.userName, followers: tw.author?.followers }, "posted the linked tweet");
      if (tw.quoted_tweet?.author) add({ user: tw.quoted_tweet.author.userName, followers: tw.quoted_tweet.author.followers }, "quoted by the linked tweet");
      if (tw.retweeted_tweet?.author) add({ user: tw.retweeted_tweet.author.userName, followers: tw.retweeted_tweet.author.followers }, "reposted by the linked tweet");
      if (tw.inReplyToUsername && replyInfo) add(await userInfo(tw.inReplyToUsername), "the linked tweet replies to them"); } }
  else if (L?.kind === "profile") add(await userInfo(L.user), "the coin's Twitter account");
  if (search) { const j = await get(`/twitter/tweet/advanced_search?query=${encodeURIComponent(mint)}&queryType=Latest`);
    for (const tw of (j?.tweets || []).slice(0, 20)) add({ user: tw.author?.userName, followers: tw.author?.followers }, "tweeted the contract address"); }
  const seen = new Map(); for (const a of accounts) { const k = a.user.toLowerCase(); if (!seen.has(k) || (a.followers ?? -1) > (seen.get(k).followers ?? -1)) seen.set(k, a); }
  const list = [...seen.values()].sort((p, q) => (q.followers ?? -1) - (p.followers ?? -1));
  return { ok: true, link: link || null, kind: L?.kind ?? null, accounts: list.slice(0, 8), best: list[0] ?? null, tweet };
}
