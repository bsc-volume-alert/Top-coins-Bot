// READ-ONLY: which accounts that the OWNER follows on X also follow each top-list coin's X account.
// Reads the owner's following list once (twitterapi.io, key from x.key, never printed), then each coin account's follower list, and prints the overlap by name.
// Stops reading new coins when the credit budget is used. usage: <id> montra_xmine.mjs DB <owner handle> [budget in thousands of credits, default 60]
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
const DIR = process.env.MONTRA_DIR || "/root/montra-data", J = (f) => { try { return JSON.parse(readFileSync(`${DIR}/${f}`, "utf8")); } catch { return null; } }, low = (s) => String(s || "").toLowerCase(), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let xk = ""; try { xk = readFileSync(`${DIR}/x.key`, "utf8"); } catch {}
xk = xk.replace(/\x1b\[[0-9;]*[~A-Za-z]/g, "").replace(/[^\x21-\x7e]/g, ""); if (!xk) { console.log("NO X KEY ON THE SERVER"); process.exit(0); }
const TOP = J("top.json") || {}, XW = J("xwatch.json") || {}, me = String(process.argv[3] || "").replace(/^@/, ""), BUDGET = Math.min(150, Math.max(5, Number(process.argv[4]) || 60)) * 1000, T0 = Date.now(); let spent = 0, err = "";
if (!/^[A-Za-z0-9_]{1,15}$/.test(me)) { console.log("give the owner's X handle"); process.exit(0); }
const handle = (s) => { let t = String(s || "").trim().replace(/^https?:\/\/(www\.)?(x|twitter)\.com\//i, "").replace(/^@/, ""); const seg = t.split(/[/?#]/); return /^[A-Za-z0-9_]{1,15}$/.test(seg[0]) ? seg[0] : ""; };
const k$ = (x) => (x >= 1e6 ? "$" + (x / 1e6).toFixed(2) + "M" : "$" + (x / 1e3).toFixed(0) + "K"), cost = (n) => (n >= 200 ? n : n >= 100 ? 2 * n : Math.max(15, 3 * n));
async function list(kind, h, maxPages) { const out = []; let cur = "", full = true;
  for (let p = 0; p < maxPages; p++) { let j = null;
    for (let a = 0; a < 3 && !j; a++) { try { const r = await fetch(`https://api.twitterapi.io/twitter/user/${kind}?${new URLSearchParams({ userName: h, pageSize: "200", cursor: cur })}`, { headers: { "X-API-Key": xk }, signal: AbortSignal.timeout(25000) }); if (r.status === 429) { await sleep(5000); continue; } if (r.status === 402 || r.status === 401 || r.status === 403) { err = `X answered ${r.status} (credit or key problem)`; return { out, full: false }; } j = await r.json(); } catch { await sleep(1500); } }
    const arr = j?.[kind] || j?.data?.[kind]; if (!Array.isArray(arr)) { if (j?.message || j?.msg) err = String(j.message || j.msg).slice(0, 80); full = p > 0; break; }
    spent += cost(arr.length); for (const u of arr) out.push({ h: u.userName || "", f: u.followers ?? u.followers_count ?? 0, b: String(u.description || "").replace(/\s+/g, " ").slice(0, 90) });
    if (!j.has_next_page || !j.next_cursor) break; cur = j.next_cursor; if (p === maxPages - 1) full = false; await sleep(120); }
  return { out, full }; }
const mine = await list("followings", me, 15), M = new Map(mine.out.filter((u) => u.h).map((u) => [low(u.h), u]));
console.log(`owner @${me}: ${M.size} followed accounts read${mine.full ? "" : " (list not complete)"}${err ? " · " + err : ""}`); if (!M.size) process.exit(0);
const wk = new Map(Object.entries(XW.acc || {}).map(([k, v]) => [k, v.h || k])), watchedMine = [...M.keys()].filter((k) => wk.has(k));
console.log(`of those, on the bot's watch list already: ${watchedMine.length}${watchedMine.length ? " — " + watchedMine.map((k) => "@" + M.get(k).h).join(", ") : ""}`);
const coins = (TOP.list || []).map((c) => ({ sym: c.sym, h: handle(c.tw), mc: c.mc, pad: c.pad, born: c.born })).filter((c) => c.h && !wk.has(low(c.h))).sort((a, b) => b.mc - a.mc), seenH = new Set(), res = [], skipped = [];
console.log(`top list saved ${TOP.t ? new Date(TOP.t * 1000).toISOString().slice(11, 16) + " UTC" : "?"} · coins with their own X account: ${coins.length}\n`);
for (const c of coins) { if (seenH.has(low(c.h))) continue; seenH.add(low(c.h)); if (spent > BUDGET || err || Date.now() - T0 > 12 * 60000) { skipped.push(c.sym); continue; }
  const fl = await list("followers", c.h, 40), hit = fl.out.map((u, i) => ({ u, i })).filter(({ u }) => M.has(low(u.h))); res.push({ ...c, n: fl.out.length, full: fl.full, hit });
  const age = c.born ? Math.floor((Date.now() / 1000 - c.born) / 86400) + "d" : "?";
  console.log(`${String(c.sym).padEnd(10)} ${k$(c.mc).padStart(8)} · ${String(c.pad || "–").padEnd(16)} · age ${age.padStart(4)} · @${String(c.h).padEnd(16)} ${String(fl.out.length).padStart(5)} followers read${fl.full ? "" : "+"} · you follow ${hit.length} of them${hit.length ? ": " + hit.map(({ u, i }) => `@${u.h} (${u.f >= 1000 ? Math.round(u.f / 1000) + "K" : u.f}${wk.has(low(u.h)) ? ", watched" : ""}, #${i + 1})`).join(", ") : ""}`); }
console.log(`\n== COINS BY HOW MANY OF YOUR FOLLOWED ACCOUNTS FOLLOW THEM`); for (const r of [...res].sort((a, b) => b.hit.length - a.hit.length || b.mc - a.mc)) console.log(`  ${String(r.hit.length).padStart(3)} · ${String(r.sym).padEnd(10)} ${k$(r.mc).padStart(8)} · ${r.pad || "–"} · ${r.n} followers (${r.n ? ((100 * r.hit.length) / r.n).toFixed(1) : "0"}% are accounts you follow)`);
const by = new Map(); for (const r of res) for (const { u } of r.hit) { const e = by.get(low(u.h)) || { u, syms: [] }; e.syms.push(r.sym); by.set(low(u.h), e); }
console.log(`\n== YOUR FOLLOWED ACCOUNTS THAT FOLLOW ANY OF THESE COINS: ${by.size} of ${M.size}`); for (const e of [...by.values()].sort((a, b) => b.syms.length - a.syms.length || b.u.f - a.u.f).slice(0, 60)) console.log(`  @${String(e.u.h).padEnd(16)} ${String(e.u.f).padStart(8)} followers · follows ${String(e.syms.length).padStart(2)}: ${e.syms.join(", ")}${wk.has(low(e.u.h)) ? " · WATCHED" : ""} · "${(M.get(low(e.u.h))?.b || e.u.b).slice(0, 60)}"`);
if (skipped.length) console.log(`\nNOT READ (budget, time or error): ${skipped.join(", ")}`);
try { mkdirSync(`${DIR}/research`, { recursive: true }); writeFileSync(`${DIR}/research/xmine_${Date.now()}.json`, JSON.stringify({ me, t: Date.now(), following: [...M.values()], coins: res.map((r) => ({ sym: r.sym, h: r.h, mc: r.mc, pad: r.pad, n: r.n, hit: r.hit.map(({ u, i }) => [u.h, u.f, i + 1]) })) })); } catch {}
console.log(`\ncredits used about ${spent} ($${(spent / 100000).toFixed(3)})${err ? " · STOPPED: " + err : ""}`);
