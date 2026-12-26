// READ-ONLY (4 Dec 2026, owner 18:58 UK: "search for my Twitter API, which should be on the system"): finds TWITTERAPI_KEY in the droplet's settings
// files — prints ONLY where it is and its length, never the key — then reads one tweet with it to prove it works.
// usage: node tw_probe.mjs <database> [tweet_id]
import { readFileSync, existsSync, readdirSync } from "node:fs"; import { join } from "node:path";
const a = process.argv.slice(2), id = a.find((x) => /^\d{10,25}$/.test(x)) || "2128916151262458145";
const cands = ["/root/tracker/.env", "/root/launcher/.env", "/root/.env", "/root/older/.env", "/root/older-coins/.env", "/root/Top-coins-Bot/.env", "/root/Top-coins-Bot/older/.env", "/mnt/volume_nyc1_01/backup/tracker.env", "/mnt/volume_nyc1_01/.env"];
for (const d of ["/root", "/mnt"]) try { for (const f of readdirSync(d, { recursive: true, withFileTypes: false })) { const s = String(f); if (/(^|\/)\.env[^/]*$|\.env$/.test(s) && !s.includes("node_modules") && s.split("/").length < 6) cands.push(join(d, s)); } } catch {}
let key = null, where = null;
for (const p of [...new Set(cands)]) { if (!existsSync(p)) continue; let t = ""; try { t = readFileSync(p, "utf8"); } catch { continue; }
  const m = t.match(/^\s*(?:export\s+)?(TWITTERAPI_KEY|TWITTER_API_KEY|TWITTERAPI_IO_KEY|TWITTER_KEY)\s*=\s*["']?([^"'\s#]+)/m);
  console.log(p, m ? `has ${m[1]} (length ${m[2].length})` : "no twitter key"); if (m && !key) { key = m[2]; where = `${p} ${m[1]}`; } }
if (!key) { console.log("NO TWITTERAPI KEY FOUND"); process.exit(0); }
console.log("using", where);
const r = await fetch(`https://api.twitterapi.io/twitter/tweets?tweet_ids=${id}`, { headers: { "x-api-key": key } }); const j = await r.json().catch(() => null);
console.log("http", r.status); const tw = j?.tweets?.[0];
if (!tw) { console.log(JSON.stringify(j).slice(0, 400)); process.exit(0); }
const au = (u) => (u ? { user: u.userName, name: u.name, followers: u.followers, verified: u.isBlueVerified } : null);
console.log(JSON.stringify({ id: tw.id, text: String(tw.text).slice(0, 140), author: au(tw.author), views: tw.viewCount, likes: tw.likeCount, rts: tw.retweetCount, created: tw.createdAt, reply_to: tw.inReplyToUsername ?? null, quoted: tw.quoted_tweet ? { id: tw.quoted_tweet.id, author: au(tw.quoted_tweet.author), views: tw.quoted_tweet.viewCount } : null, retweeted: tw.retweeted_tweet ? { id: tw.retweeted_tweet.id, author: au(tw.retweeted_tweet.author) } : null, media: (tw.extendedEntities?.media || tw.entities?.media || []).length }));
