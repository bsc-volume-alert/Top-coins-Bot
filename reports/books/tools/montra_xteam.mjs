// READ-ONLY: for the top Elysium coins — who the coin's X account follows, which of those are its TEAM (their bio names the coin's account),
// and which watched people (Montra, the accounts Montra follows, Elysium/Kinetiq team, launchpad teams, Hyperliquid core) follow the coin or its team.
// Reads the twitterapi.io key from x.key and never prints it. Sends nothing on chain. Follow lists are kept in research/xfollow_cache.json for 24 h. Stops at a credit budget.
// usage: <id> montra_xteam.mjs DB [topN, default 30] [credit budget in thousands, default 200]
import { readFileSync, writeFileSync, mkdirSync } from "node:fs"; import { randomUUID } from "node:crypto";
const DIR = process.env.MONTRA_DIR || "/root/montra-data", N = Math.min(50, +process.argv[3] || 30), BUDGET = (+process.argv[4] || 200) * 1000, T0 = Date.now(), CF = `${DIR}/research/xfollow_cache.json`;
let xk = ""; try { xk = readFileSync(`${DIR}/x.key`, "utf8"); } catch {} xk = xk.replace(/\x1b\[[0-9;]*[~A-Za-z]/g, "").replace(/[^\x21-\x7e]/g, "");
if (!xk) { console.log("NO X KEY ON THE SERVER — nothing checked, nothing spent."); process.exit(0); }
const ENV = {}; try { for (const l of readFileSync("/root/older/.env", "utf8").split("\n")) { const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/); if (m) ENV[m[1]] = m[2].replace(/^["']|["']$/g, ""); } } catch {}
const gk = process.env.GMGN_API_KEY || ENV.GMGN_API_KEY || "", hide = (s) => { let t = String(s).split(xk).join("<hidden>"); if (gk) t = t.split(gk).join("<hidden>"); return t; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), low = (s) => String(s || "").toLowerCase();
const handle = (s) => { let t = String(s || "").trim(); if (!t) return ""; t = t.replace(/^https?:\/\/(www\.)?(x|twitter)\.com\//i, "").replace(/^@/, ""); const seg = t.split(/[/?#]/); if (/^(i|search|hashtag|home|intent)$/i.test(seg[0])) return ""; return /^[A-Za-z0-9_]{1,15}$/.test(seg[0]) ? seg[0] : ""; };
let cache = {}; try { cache = JSON.parse(readFileSync(CF, "utf8")); } catch {}
let spent = 0, calls = 0, fromCache = 0;
async function page(user, cursor) { for (let a = 0; a < 3; a++) { try { const q = new URLSearchParams({ userName: user, pageSize: "200", cursor: cursor || "" }); const r = await fetch(`https://api.twitterapi.io/twitter/user/followings?${q}`, { headers: { "X-API-Key": xk }, signal: AbortSignal.timeout(25000) }); calls++;
      if (r.status === 429) { await sleep(6000); continue; } const j = await r.json().catch(() => null); if (!j) return { err: `http ${r.status}, not JSON` };
      const arr = j.followings || j.data?.followings || j.users || (Array.isArray(j.data) ? j.data : null); if (!Array.isArray(arr)) return { err: `http ${r.status} · ${hide(j.message || j.msg || j.error || JSON.stringify(j).slice(0, 120))}` };
      const n = arr.length; spent += n >= 200 ? n : n >= 100 ? 2 * n : Math.max(15, 3 * n); return { arr, more: !!(j.has_next_page ?? j.data?.has_next_page) && n > 0, next: j.next_cursor || j.data?.next_cursor || "" }; } catch (e) { if (a === 2) return { err: hide(e.message + (e.cause ? " / " + (e.cause.code || "") : "")).slice(0, 120) }; await sleep(2000); } } return { err: "rate-limited three times" }; }
async function followings(user, maxPages) { const k = low(user), c = cache[k]; if (c && Date.now() - c.t < 24 * 3600e3 && !c.err) { fromCache++; return c; }
  const out = []; let cur = "", cut = false, err = ""; for (let p = 0; p < maxPages; p++) { if (spent > BUDGET || Date.now() - T0 > 12 * 60000) { cut = true; err = err || "budget or time limit"; break; } const r = await page(user, cur); if (r.err) { err = r.err; break; }
    for (const u of r.arr) out.push({ h: u.userName || u.screen_name || "", n: String(u.name || "").slice(0, 40), b: String(u.description || u.profile_bio?.description || u.bio || "").replace(/\s+/g, " ").slice(0, 200), f: u.followers ?? u.followers_count ?? null });
    if (!r.more || !r.next) break; cur = r.next; if (p === maxPages - 1) cut = true; await sleep(250); }
  const v = { t: Date.now(), list: out, cut, err }; if (!err) cache[k] = v; return v; }

// 1. top coins
let coins = [], rawN = 0;
if (gk) { try { const q = new URLSearchParams({ chain: "elysium", interval: "24h", order_by: "marketcap", direction: "desc", limit: "60", timestamp: String(Math.floor(Date.now() / 1000)), client_id: randomUUID() });
    const r = await fetch(`https://openapi.gmgn.ai/v1/market/rank?${q}`, { headers: { "X-APIKEY": gk, "Content-Type": "application/json" }, signal: AbortSignal.timeout(15000) }), j = await r.json(), d = j.data?.data && !Array.isArray(j.data.data) ? j.data.data : j.data, raw = Array.isArray(d?.rank) ? d.rank : Array.isArray(d?.list) ? d.list : Array.isArray(d) ? d : []; rawN = raw.length;
    coins = raw.map((x) => ({ sym: x.symbol, mc: +x.market_cap || 0, tw: x.twitter_username || "", h: handle(x.twitter_username), pc: +x.price_change_percent || 0, pad: String(x.launchpad_platform || x.launchpad || "").trim(), born: +x.creation_timestamp || +x.open_timestamp || 0 })).sort((a, b) => b.mc - a.mc).slice(0, N); } catch (e) { console.log("GMGN failed: " + hide(e.message).slice(0, 80)); } }
if (!coins.length) { console.log("no coins read from GMGN — stopping, nothing spent on X"); process.exit(0); }
const mcs = (v) => v >= 1e6 ? "$" + (v / 1e6).toFixed(2) + "M" : "$" + (v / 1e3).toFixed(0) + "K", day = (s) => s ? new Date(s * 1000).toISOString().slice(5, 10) : "?";
console.log(`GMGN rows ${rawN} · checking the top ${coins.length} by market cap · ${new Date().toISOString().slice(11, 16)} UK`);
const pads = {}; for (const c of coins) pads[c.pad || "(not named by GMGN)"] = (pads[c.pad || "(not named by GMGN)"] || 0) + 1;
console.log("launchpad named by GMGN for these coins: " + Object.entries(pads).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(" · "));

// 2. watch list
const M = await followings("MontraXYZ", 10);
const G = new Map(), D = new Map(), add = (h, g) => { const k = low(h); if (k && !G.has(k)) { G.set(k, g); D.set(k, h); } };
add("MontraXYZ", "Montra"); for (const u of M.list) add(u.h, "followed by Montra");
for (const h of ["Tunaswiminsea", "0xmagnus"]) add(h, "Elysium team"); for (const h of ["AscendLaunch", "CryptoTomYT", "analyzationz"]) add(h, "Ascend launchpad");
for (const h of ["chameleon_jeff", "xulian_hl", "iliensinc", "jaygee_hl", "Valinorae", "Sterling_hl", "Hypurr", "HyperFND", "HyperliquidPC", "HyperliquidX"]) add(h, "Hyperliquid");
const W = new Map(); let failed = 0; // watcher -> Map(lower handle -> position)
for (const [k] of G) { const L = k === "montraxyz" ? M : await followings(D.get(k), 15); if (L.err && !L.list.length) failed++; const m = new Map(); L.list.forEach((u, i) => { const x = low(u.h); if (x && !m.has(x)) m.set(x, i + 1); }); W.set(k, { m, n: L.list.length, cut: L.cut, err: L.err }); await sleep(120); }
console.log(`watch list: ${G.size} accounts (${[...new Set(G.values())].map((g) => g + " " + [...G.values()].filter((x) => x === g).length).join(" · ")})${failed ? ` · ${failed} lists could NOT be read` : ""}`);
const whoFollows = (h) => { const k = low(h), out = []; for (const [w, v] of W) if (w !== k && v.m.has(k)) out.push(`@${D.get(w)} [${G.get(w)}${v.m.get(k) <= 30 ? ", among their newest 30 follows" : ""}]`); return out; };

// 3. each coin
let nDirect = 0, nTeam = 0, nAcc = 0, nTeamFound = 0; const sum = [];
for (let i = 0; i < coins.length; i++) { const c = coins[i]; let line = `\n${String(i + 1).padStart(2)}. ${c.sym} · ${mcs(c.mc)} · 24h ${c.pc >= 0 ? "+" : ""}${c.pc.toFixed(0)}% · created ${day(c.born)} · launchpad: ${c.pad || "not named"}`;
  if (!c.h) { console.log(line + ` · X account: ${c.tw ? "link is not an account" : "none listed"} — cannot be checked`); sum.push([c.sym, "-", "-", "no X account"]); continue; } nAcc++;
  const direct = whoFollows(c.h), L = G.has(low(c.h)) && W.get(low(c.h)) ? { list: (low(c.h) === "montraxyz" ? M : await followings(c.h, 3)).list, cut: false, err: "" } : await followings(c.h, 3);
  const hk = low(c.h), team = [], watchedByCoin = []; for (const u of L.list) { const b = low(u.b); if (G.has(low(u.h))) watchedByCoin.push("@" + u.h); if (b.includes("@" + hk) || new RegExp("(^|[^a-z0-9_])" + hk.replace(/[^a-z0-9_]/g, "") + "([^a-z0-9_]|$)").test(b)) team.push(u); }
  console.log(line + ` · @${c.h} follows ${L.list.length}${L.cut ? "+" : ""}${L.err ? " (problem: " + L.err + ")" : ""}`);
  console.log(`    followed directly by: ${direct.length ? direct.join(", ") : "nobody on the watch list"}`); if (direct.length) nDirect++;
  let tl = 0; if (team.length) nTeamFound++;
  for (const u of team.slice(0, 8)) { const f = whoFollows(u.h); if (f.length) tl++; console.log(`    team: @${u.h} — "${u.b.slice(0, 90)}"${u.f != null ? ` (${u.f} followers)` : ""} → followed by: ${f.length ? f.join(", ") : "nobody on the watch list"}`); }
  if (!team.length) console.log(`    team: no account it follows names @${c.h} in its bio`); if (tl) nTeam++;
  console.log(`    the coin itself follows these watched accounts: ${watchedByCoin.length ? watchedByCoin.slice(0, 14).join(", ") : "none"}`);
  sum.push([c.sym, String(direct.length), team.length ? `${tl} of ${team.length}` : "none found", direct.length || tl ? "LINKED" : ""]); await sleep(120); }
try { mkdirSync(`${DIR}/research`, { recursive: true }); writeFileSync(CF, JSON.stringify(cache)); } catch (e) { console.log("could not save the list cache: " + e.message); }
console.log(`\nSUMMARY (coin · watched accounts following it directly · team members followed by a watched account)`); for (const s of sum) console.log(`  ${String(s[0]).padEnd(12)} direct ${String(s[1]).padEnd(3)} team ${String(s[2]).padEnd(11)} ${s[3]}`);
console.log(`\nOf ${coins.length} coins: ${nAcc} have an X account · ${nDirect} are followed directly by a watched account · team identified for ${nTeamFound} · ${nTeam} have a team member followed by a watched account.`);
console.log(`X calls ${calls} (${fromCache} lists from the saved copy) · credits used about ${spent.toLocaleString("en-GB")} (about $${(spent / 100000).toFixed(2)}) · took ${Math.round((Date.now() - T0) / 1000)} s`);
