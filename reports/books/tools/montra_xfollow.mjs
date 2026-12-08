// READ-ONLY: do the people Montra follows (and the Hyperliquid core accounts) follow the X accounts of the top Elysium coins?
// Reads the twitterapi.io key from x.key in the data folder and never prints it. Sends nothing on chain. Stops itself at a credit budget.
// usage: <id> montra_xfollow.mjs DB [topN, default 10] [credit budget in thousands, default 200]
import { readFileSync } from "node:fs"; import { randomUUID } from "node:crypto";
const DIR = process.env.MONTRA_DIR || "/root/montra-data", N = Math.min(50, +process.argv[3] || 10), BUDGET = (+process.argv[4] || 200) * 1000, T0 = Date.now();
let xk = ""; try { xk = readFileSync(`${DIR}/x.key`, "utf8"); } catch {}
const rawLen = xk.length; xk = xk.replace(/\x1b\[[0-9;]*[~A-Za-z]/g, "").replace(/[^\x21-\x7e]/g, ""); // the iPad paste wraps the key in invisible paste markers — strip them
console.log(`x.key: ${rawLen} characters in the file, ${xk.length} after removing invisible paste markers`);
try { const r = await fetch("https://api.twitterapi.io/", { signal: AbortSignal.timeout(10000) }); console.log("reach api.twitterapi.io: http " + r.status); } catch (e) { console.log("reach api.twitterapi.io: FAILED " + e.message + " / " + (e.cause?.code || "") + " " + (e.cause?.message || "")); }
if (!xk) { console.log("NO X KEY ON THE SERVER: the file x.key is not in the data folder yet, so nothing was checked and no credits were spent."); process.exit(0); }
const ENV = {}; try { for (const l of readFileSync("/root/older/.env", "utf8").split("\n")) { const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/); if (m) ENV[m[1]] = m[2].replace(/^["']|["']$/g, ""); } } catch {}
const gk = process.env.GMGN_API_KEY || ENV.GMGN_API_KEY || "", hide = (s) => { let t = String(s).split(xk).join("<hidden>"); if (gk) t = t.split(gk).join("<hidden>"); return t; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), low = (s) => String(s || "").toLowerCase();
const handle = (s) => { let t = String(s || "").trim(); if (!t) return ""; t = t.replace(/^https?:\/\/(www\.)?(x|twitter)\.com\//i, "").replace(/^@/, ""); const seg = t.split(/[/?#]/); if (/^(i|search|hashtag|home|intent)$/i.test(seg[0])) return ""; return /^[A-Za-z0-9_]{1,15}$/.test(seg[0]) ? seg[0] : ""; };
let spent = 0, calls = 0;
async function page(user, cursor) { for (let a = 0; a < 3; a++) { try { const q = new URLSearchParams({ userName: user, pageSize: "200", cursor: cursor || "" }); const r = await fetch(`https://api.twitterapi.io/twitter/user/followings?${q}`, { headers: { "X-API-Key": xk }, signal: AbortSignal.timeout(25000) }); calls++;
      if (r.status === 429) { await sleep(6000); continue; } const j = await r.json().catch(() => null); if (!j) return { err: `http ${r.status}, not JSON` };
      const arr = j.followings || j.data?.followings || j.users || (Array.isArray(j.data) ? j.data : null); if (!Array.isArray(arr)) return { err: `http ${r.status} · ${hide(j.message || j.msg || j.error || JSON.stringify(j).slice(0, 120))}` };
      const n = arr.length; spent += n >= 200 ? n : n >= 100 ? 2 * n : Math.max(15, 3 * n); return { arr, more: !!(j.has_next_page ?? j.data?.has_next_page) && n > 0, next: j.next_cursor || j.data?.next_cursor || "" }; } catch (e) { if (a === 2) return { err: hide(e.message + (e.cause ? " / " + (e.cause.code || "") + " " + (e.cause.message || "") : "")).slice(0, 160) }; await sleep(2000); } } return { err: "rate-limited three times" }; }
async function followings(user, maxPages) { const out = []; let cur = "", cut = false, err = ""; for (let p = 0; p < maxPages; p++) { if (spent > BUDGET || Date.now() - T0 > 12 * 60000) { cut = true; break; } const r = await page(user, cur); if (r.err) { err = r.err; break; } for (const u of r.arr) out.push({ h: u.userName || u.screen_name || "", name: u.name || "", fol: u.followers ?? u.followers_count ?? null }); if (!r.more || !r.next) break; cur = r.next; if (p === maxPages - 1) cut = true; await sleep(250); } return { list: out, cut, err }; }

// 1. top coins by market cap from GMGN
let coins = [];
if (!gk) console.log("no GMGN key on the server — cannot read the top coins"); else { try { const q = new URLSearchParams({ chain: "elysium", interval: "24h", order_by: "marketcap", direction: "desc", limit: "60", timestamp: String(Math.floor(Date.now() / 1000)), client_id: randomUUID() });
    const r = await fetch(`https://openapi.gmgn.ai/v1/market/rank?${q}`, { headers: { "X-APIKEY": gk, "Content-Type": "application/json" }, signal: AbortSignal.timeout(15000) }), j = await r.json(), d = j.data?.data && !Array.isArray(j.data.data) ? j.data.data : j.data, raw = Array.isArray(d?.rank) ? d.rank : Array.isArray(d?.list) ? d.list : Array.isArray(d) ? d : [];
    coins = raw.map((x) => ({ sym: x.symbol, mc: +x.market_cap || 0, tw: x.twitter_username || "", h: handle(x.twitter_username), pc: +x.price_change_percent || 0, born: +x.creation_timestamp || +x.open_timestamp || 0 })).sort((a, b) => b.mc - a.mc).slice(0, N); console.log(`GMGN: http ${r.status} · rows ${raw.length}`); } catch (e) { console.log("GMGN failed: " + hide(e.message).slice(0, 80)); } }
if (!coins.length) { console.log("no coins read — stopping, nothing spent on X"); process.exit(0); }
const mcs = (v) => v >= 1e6 ? "$" + (v / 1e6).toFixed(2) + "M" : "$" + (v / 1e3).toFixed(0) + "K";
console.log(`\nTOP ${coins.length} ELYSIUM COINS BY MARKET CAP (${new Date().toISOString().slice(11, 16)} UTC = UK time)`);
coins.forEach((c, i) => console.log(`  ${String(i + 1).padStart(2)}. ${String(c.sym).padEnd(12)} ${mcs(c.mc).padStart(9)} · 24h ${c.pc >= 0 ? "+" : ""}${c.pc.toFixed(0)}% · X account: ${c.h ? "@" + c.h : c.tw ? "(link is not an account: " + String(c.tw).slice(0, 40) + ")" : "none listed"}`));
const want = new Map(); for (const c of coins) if (c.h) { const k = low(c.h); if (!want.has(k)) want.set(k, []); want.get(k).push(c.sym); }
console.log(`coins with an X account to match: ${[...want.values()].flat().length} of ${coins.length}` + ([...want.values()].some((v) => v.length > 1) ? " (some coins share one account)" : ""));

// 2. who Montra follows
const M = await followings("MontraXYZ", 10); console.log(`\n@MontraXYZ follows ${M.list.length} accounts${M.cut ? " (list cut short)" : ""}${M.err ? " · problem: " + M.err : ""}`);
if (M.list.length) console.log("  newest first: " + M.list.map((u) => "@" + u.h).join(", "));
const HL = ["chameleon_jeff", "xulian_hl", "iliensinc", "jaygee_hl", "Valinorae", "Sterling_hl", "Hypurr", "HyperFND", "HyperliquidPC", "HyperliquidX"];
const groupOf = new Map(); groupOf.set("montraxyz", "Montra itself"); for (const u of M.list) if (u.h) groupOf.set(low(u.h), "followed by Montra"); for (const h of HL) if (!groupOf.has(low(h))) groupOf.set(low(h), "Hyperliquid core");
const disp = new Map([["montraxyz", "MontraXYZ"]]); for (const u of M.list) disp.set(low(u.h), u.h); for (const h of HL) if (!disp.has(low(h))) disp.set(low(h), h);
const watchers = [...groupOf.keys()]; let failed = 0;

// 3. each watched account's follow list against the coin accounts
const hits = [], rows = []; const coinFollowsBack = [];
for (const w of watchers) { let L; if (w === "montraxyz") L = M; else { if (spent > BUDGET || Date.now() - T0 > 12 * 60000) { rows.push(`  @${disp.get(w)} — NOT CHECKED (budget or time limit reached)`); continue; } L = await followings(disp.get(w), 15); await sleep(250); }
  if (L.err && !L.list.length) failed++;
  const found = []; L.list.forEach((u, i) => { const k = low(u.h); if (want.has(k) && k !== w) { found.push(`@${u.h} [${want.get(k).join("/")}] (follow number ${i + 1} of ${L.list.length}, counting from the newest)`); hits.push({ w: disp.get(w), g: groupOf.get(w), coin: want.get(k).join("/"), pos: i + 1, of: L.list.length }); } });
  rows.push(`  @${String(disp.get(w)).padEnd(16)} ${String(groupOf.get(w)).padEnd(19)} follows ${String(L.list.length).padStart(5)}${L.cut ? "+ (only the newest read)" : ""}${L.err ? " · problem: " + L.err : ""} · coin accounts followed: ${found.length ? found.join("; ") : "none"}`); }
console.log(`\nWATCHED ACCOUNTS (${watchers.length}) — does each one follow a top-${coins.length} coin's X account?`); for (const r of rows) console.log(r);

console.log(`\nPER COIN`); for (const c of coins) { const k = low(c.h), hs = c.h ? hits.filter((x) => want.get(k)?.includes(c.sym) && low(x.coin).includes(low(c.sym))) : []; const isM = c.h && groupOf.get(k) && groupOf.get(k) !== "Hyperliquid core";
  console.log(`  ${String(c.sym).padEnd(12)} ${mcs(c.mc).padStart(9)} · ${!c.h ? "no X account listed — cannot be matched" : `@${c.h} · followed by ${hs.length} watched account${hs.length === 1 ? "" : "s"}${hs.length ? ": " + hs.map((x) => "@" + x.w + " (" + x.g + ")").join(", ") : ""}${isM ? " · this account is itself " + groupOf.get(k) : ""}`}`); }
const withAcc = coins.filter((c) => c.h), followed = withAcc.filter((c) => hits.some((x) => want.get(low(c.h))?.includes(c.sym)));
if (failed) console.log(`\nWARNING: ${failed} of ${watchers.length} follow lists could NOT be read — the totals below are incomplete, not a real zero.`);
console.log(`\nTOTAL: ${followed.length} of the ${withAcc.length} coins that have an X account are followed by at least one watched account; ${coins.length - withAcc.length} coins have no X account listed.`);
console.log(`X calls ${calls} · credits used about ${spent.toLocaleString("en-GB")} (about $${(spent / 100000).toFixed(2)}) · took ${Math.round((Date.now() - T0) / 1000)} s`);
