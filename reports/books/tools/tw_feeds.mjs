// READ-ONLY (14 Dec 2026, owner 20:39 UK: "cancel the KHIDR follow tracking"): finds every program on this server that reads X/Twitter
// through twitterapi.io, checks whether the old Zidane droplet (KHIDR follow-tracker) still answers, checks the twitterapi.io key works
// and how many credits are left, and tries the endpoints the hype recorder will use on one sample account. Never prints any key.
// usage: node tw_feeds.mjs <database (unused)> [sample_handle]
import { execSync } from "node:child_process"; import { readFileSync, existsSync } from "node:fs"; import net from "node:net";
const sh = (c) => { try { return execSync(c, { encoding: "utf8", timeout: 20000 }).trim(); } catch (e) { return "ERR " + String(e.message).slice(0, 100); } };
const handle = process.argv.slice(2).find((x) => /^[A-Za-z0-9_]{2,20}$/.test(x) && x !== "DB") || "DreggNet";
console.log("time " + new Date().toISOString());
console.log("\nPM2 PROGRAMS that mention twitter:");
try { for (const p of JSON.parse(execSync("pm2 jlist", { encoding: "utf8" }))) { const s = p.pm2_env.pm_exec_path || "", cwd = p.pm2_env.pm_cwd || ""; let hit = false;
  try { hit = /twitterapi|x\.key|TWITTERAPI/i.test(readFileSync(s, "utf8")) || /twitterapi/i.test(sh(`grep -rIl -i twitterapi ${JSON.stringify(cwd)} --include=*.mjs --include=*.js --include=*.py 2>/dev/null | grep -v node_modules | head -3`)); } catch {}
  console.log(`  ${p.name.padEnd(16)} ${p.pm2_env.status.padEnd(8)} twitter:${hit ? "YES" : "no "} ${s}`); } } catch (e) { console.log("  pm2 ERR " + e.message.slice(0, 80)); }
console.log("\nSYSTEMD / CRON mentioning twitter or khidr:\n  " + (sh("systemctl list-units --type=service --all --no-pager 2>/dev/null | grep -i -E 'tw|khidr|follow|monitor' ; crontab -l 2>/dev/null | grep -i -E 'tw|khidr|follow'") || "none"));
const probe = (host, port) => new Promise((ok) => { const s = net.connect({ host, port, timeout: 4000 }); s.on("connect", () => { s.destroy(); ok("OPEN"); }); s.on("timeout", () => { s.destroy(); ok("no answer"); }); s.on("error", (e) => ok(e.code || "error")); });
console.log(`\nZIDANE 178.128.38.159: ssh port 22 ${await probe("178.128.38.159", 22)} · dashboard 3010 ${await probe("178.128.38.159", 3010)}`);
let key = null; for (const p of ["/root/tracker/.env", "/root/launcher/.env", "/root/older/.env", "/root/burst/.env"]) { if (!existsSync(p)) continue; const m = readFileSync(p, "utf8").match(/^\s*(?:export\s+)?TWITTERAPI_KEY\s*=\s*["']?([^"'\s#]+)/m); if (m) { key = m[1]; console.log("\nkey found in " + p + " (length " + key.length + ")"); break; } }
if (!key && existsSync("/root/montra-data/x.key")) { key = readFileSync("/root/montra-data/x.key", "utf8").replace(/\x1b\[[0-9;]*[~A-Za-z]/g, "").replace(/[^\x21-\x7e]/g, "") || null; if (key) console.log("\nkey found in /root/montra-data/x.key (length " + key.length + ")"); }
if (!key) { console.log("NO TWITTERAPI KEY"); process.exit(0); }
process.on("uncaughtException", (e) => { console.log("ERR " + String(e.message).split(key).join("***").slice(0, 120)); process.exit(0); });
const api = async (path, q) => { const t = Date.now(); try { const r = await fetch(`https://api.twitterapi.io${path}${q ? "?" + new URLSearchParams(q) : ""}`, { headers: { "X-API-Key": key }, signal: AbortSignal.timeout(20000) }); const j = await r.json().catch(() => null); return { http: r.status, ms: Date.now() - t, j }; } catch (e) { return { http: "ERR", ms: Date.now() - t, j: null }; } };
const me = await api("/oapi/my/info"); console.log("ACCOUNT http " + me.http + " " + JSON.stringify(me.j ?? {}).replace(/"(api_?key|key|token)[^,}]*/gi, "").slice(0, 300));
const ui = await api("/twitter/user/info", { userName: handle }); const u = ui.j?.data;
console.log(`\nUSER @${handle}: http ${ui.http} ${ui.ms}ms · followers ${u?.followers} · following ${u?.following} · created ${u?.createdAt} · blue ${u?.isBlueVerified} · type ${u?.verifiedType ?? "-"} · posts ${u?.statusesCount}`);
const lt = await api("/twitter/tweet/advanced_search", { query: `from:${handle} since_time:${Math.floor(Date.now() / 1000) - 7200}`, queryType: "Latest" }); const tw = lt.j?.tweets ?? [];
console.log(`LAST POSTS: http ${lt.http} ${lt.ms}ms · ${tw.length} returned`);
for (const t of tw.slice(0, 6)) console.log(`  ${t.createdAt} likes ${t.likeCount} replies ${t.replyCount} rts ${t.retweetCount} quotes ${t.quoteCount} views ${t.viewCount} reply_to ${t.inReplyToUsername ?? "-"} quoted ${t.quoted_tweet?.author?.userName ?? "-"}`);
const ms = await api("/twitter/tweet/advanced_search", { query: `(@${handle} OR $DREGG) -from:${handle} since_time:${Math.floor(Date.now() / 1000) - 1800}`, queryType: "Latest" }); const mt = ms.j?.tweets ?? [];
console.log(`MENTIONS last 30m: http ${ms.http} ${ms.ms}ms · ${mt.length} posts · ${new Set(mt.map((t) => t.author?.userName)).size} accounts · biggest ${Math.max(0, ...mt.map((t) => t.author?.followers ?? 0))} followers`);
for (const t of mt.slice(0, 5)) console.log(`  @${t.author?.userName} (${t.author?.followers}) likes ${t.likeCount} ${String(t.text).replace(/\s+/g, " ").slice(0, 80)}`);
if (tw[0]?.id) { const rp = await api("/twitter/tweet/replies", { tweetId: tw[0].id }); console.log(`REPLIES to newest post: http ${rp.http} ${rp.ms}ms · ${(rp.j?.tweets ?? rp.j?.replies ?? []).length}`); }
