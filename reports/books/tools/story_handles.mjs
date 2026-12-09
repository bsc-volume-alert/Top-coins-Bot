// STORY handle list (owner 9 Dec 2026 19:45 UK: "everyone I follow is good" — his X account @BlueSki37345263): reads the PUBLIC list of accounts
// that username follows (TwitterAPI.io, the owner's key on the server — never printed) and saves it as the story bot's handle list:
// <data folder>/story-handles.json = { at, source, handles: [lowercase usernames], info: { username: { id, name, followers, verified } } }.
// Prints only counts and the largest accounts. usage: node story_handles.mjs <database> <username> [extra,handles,comma,separated]
import { readFileSync, writeFileSync, existsSync } from "node:fs";
let KEY = process.env.TWITTERAPI_KEY || null; if (!KEY) for (const p of ["/root/older/.env", "/root/keys-backup/launcher_.env", "/root/launcher/.env", "/root/tracker/.env"]) { try { if (!existsSync(p)) continue; const m = readFileSync(p, "utf8").match(/^\s*(?:export\s+)?TWITTERAPI_KEY\s*=\s*["']?([^"'\s#]+)/m); if (m) { KEY = m[1]; break; } } catch {} }
if (!KEY) { console.log("no TwitterAPI key on the server — stop"); process.exit(0); }
const a = process.argv.slice(2).filter((x) => !/[\\/]|\.db$/.test(x) && x !== "DB"), USER = (a[0] || "").replace(/^@/, ""), EXTRA = a.slice(1).join(",").split(",").map((x) => x.replace(/^@/, "").trim()).filter(Boolean);
if (!/^[A-Za-z0-9_]{1,20}$/.test(USER)) { console.log("usage: <username> [extra handles]"); process.exit(0); }
const get = async (path) => { for (let i = 0; i < 4; i++) { try { const r = await fetch("https://api.twitterapi.io" + path, { headers: { "x-api-key": KEY }, signal: AbortSignal.timeout(20000) }); if (r.status === 429) { await new Promise((z) => setTimeout(z, 3000 * (i + 1))); continue; } if (!r.ok) return { err: "http " + r.status }; return await r.json(); } catch (e) { if (i === 3) return { err: String(e.name) }; } } return { err: "rate limited" }; };
const info = {}; let cursor = "", pages = 0, err = null;
for (; pages < 40; pages++) { const j = await get(`/twitter/user/followings?userName=${USER}&pageSize=200${cursor ? "&cursor=" + encodeURIComponent(cursor) : ""}`); if (j.err) { err = j.err; break; }
  const L = j.followings || j.users || j.data || []; if (pages === 0 && !L.length) console.log("first answer keys:", Object.keys(j).join(","), "· status:", j.status, "· msg:", String(j.msg || j.message || "").slice(0, 120));
  for (const u of L) { const n = u.userName || u.screen_name || u.username; if (n) info[n.toLowerCase()] = { id: u.id ?? u.id_str ?? null, name: String(u.name || "").slice(0, 40), followers: u.followers ?? u.followers_count ?? null, verified: !!(u.isBlueVerified || u.verified || u.isVerified) }; }
  if (!(j.has_next_page && j.next_cursor) || !L.length) break; cursor = j.next_cursor; }
for (const h of EXTRA) { const j = await get(`/twitter/user/info?userName=${encodeURIComponent(h)}`), d = j?.data; if (d?.userName) info[d.userName.toLowerCase()] = { id: d.id ?? null, name: String(d.name || "").slice(0, 40), followers: d.followers ?? null, verified: !!(d.isBlueVerified || d.isVerified), added: true }; else console.log("extra handle not found:", h); }
const handles = Object.keys(info).sort(); console.log(`@${USER}: follows read ${handles.length - EXTRA.filter((h) => info[h.toLowerCase()]?.added).length} accounts in ${pages + 1} page(s)${err ? " — STOPPED: " + err : ""} · extra added ${handles.filter((h) => info[h].added).length}`);
if (handles.length < 5) { console.log("too few — nothing saved"); process.exit(0); }
const dir = process.env.OLDER_OUT || (existsSync("/mnt/volume_1794164707392/older") ? "/mnt/volume_1794164707392/older" : "."), file = dir + "/story-handles.json";
writeFileSync(file, JSON.stringify({ at: new Date().toISOString(), source: "@" + USER + " follows" + (EXTRA.length ? " + added" : ""), handles, info })); console.log("saved", handles.length, "handles to", file);
const by = handles.map((h) => ({ h, ...info[h] })).sort((p, q) => (q.followers ?? -1) - (p.followers ?? -1)), k = (n) => (n == null ? "?" : n >= 1e6 ? (n / 1e6).toFixed(1) + "M" : n >= 1e3 ? Math.round(n / 1e3) + "K" : String(n));
const band = (lo, hi) => by.filter((x) => (x.followers ?? 0) >= lo && (x.followers ?? 0) < hi).length; console.log(`by followers: 1M+ ${band(1e6, Infinity)} · 100K–1M ${band(1e5, 1e6)} · 10K–100K ${band(1e4, 1e5)} · 1K–10K ${band(1e3, 1e4)} · under 1K ${band(0, 1e3)}`);
console.log("largest 60: " + by.slice(0, 60).map((x) => `@${x.h} ${k(x.followers)}`).join(" · "));
console.log("crypto names in the list: " + by.filter((x) => /mert|alon|toly|rajgokal|helius|pump|solana|jup|phantom|axiom|bonk|ansem|murad|blknoiz|cobie|hsaka|binance|coinbase/i.test(x.h + " " + x.name)).slice(0, 60).map((x) => `@${x.h} (${x.name}) ${k(x.followers)}`).join(" · "));
for (const w of ["elonmusk", "a1lon9", "aeyakovenko", "rajgokal", "0xmert_", "cz_binance", "sama", "openai", "jeffbezos", "realdonaldtrump", "pumpdotfun", "solana", "heliuslabs"]) if (!info[w]) console.log("not followed (candidate to add):", "@" + w);
