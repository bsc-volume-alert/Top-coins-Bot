// READ-ONLY (owner 9 Dec 2026 19:36 UK: "do you check the age of the Twitter, the country… and the name must not have been reused"):
// for every coin on the top list with its own X account, read X's "About this account" facts through twitterapi.io: country the account is based in,
// how it connects (app store / web), how many times the @username was changed, and when the account was made. Key from x.key, never printed.
// usage: <id> montra_xabout.mjs DB [max coins, default 50]
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
const DIR = process.env.MONTRA_DIR || "/root/montra-data", J = (f) => { try { return JSON.parse(readFileSync(`${DIR}/${f}`, "utf8")); } catch { return null; } }, low = (s) => String(s || "").toLowerCase(), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let xk = ""; try { xk = readFileSync(`${DIR}/x.key`, "utf8"); } catch {}
xk = xk.replace(/\x1b\[[0-9;]*[~A-Za-z]/g, "").replace(/[^\x21-\x7e]/g, ""); if (!xk) { console.log("NO X KEY ON THE SERVER"); process.exit(0); }
const hide = (e) => String(e?.message || e).split(xk).join("<hidden>").slice(0, 120);
process.on("uncaughtException", (e) => { console.log("stopped: " + hide(e)); process.exit(0); }); process.on("unhandledRejection", (e) => { console.log("stopped: " + hide(e)); process.exit(0); });
const TOP = J("top.json") || {}, XW = J("xwatch.json") || {}, N = Math.min(60, Math.max(1, Number(process.argv[3]) || 50)), wk = new Set(Object.keys(XW.acc || {}));
const handle = (s) => { let t = String(s || "").trim().replace(/^https?:\/\/(www\.)?(x|twitter)\.com\//i, "").replace(/^@/, ""); const seg = t.split(/[/?#]/); return /^[A-Za-z0-9_]{1,15}$/.test(seg[0]) ? seg[0] : ""; };
const k$ = (x) => (x >= 1e6 ? "$" + (x / 1e6).toFixed(2) + "M" : "$" + (x / 1e3).toFixed(0) + "K"), coins = (TOP.list || []).map((c) => ({ sym: c.sym, h: handle(c.tw), mc: c.mc, pad: c.pad, born: c.born, pc: c.pc })).filter((c) => c.h).sort((a, b) => b.mc - a.mc).slice(0, N);
async function about(h) { for (let a = 0; a < 3; a++) { try { const r = await fetch(`https://api.twitterapi.io/twitter/user_about?${new URLSearchParams({ userName: h })}`, { headers: { "X-API-Key": xk }, signal: AbortSignal.timeout(20000) }); if (r.status === 429) { await sleep(4000); continue; } if (r.status === 402 || r.status === 401 || r.status === 403) return { err: `X answered ${r.status} (credit or key problem)` }; const j = await r.json(); const d = j?.data || j; if (!d || (!d.about_profile && !d.createdAt && !d.id)) return { err: String(j?.msg || j?.message || "no data").slice(0, 60) }; return d; } catch { await sleep(1200); } } return { err: "no answer" }; }
console.log(`top list saved ${TOP.t ? new Date(TOP.t * 1000).toISOString().slice(11, 16) + " UTC" : "?"} · coins with their own X account read: ${coins.length}`);
console.log(`   ${"coin".padEnd(10)} ${"mkt cap".padStart(8)} ${"age".padStart(4)} ${"X account".padEnd(17)} ${"account made".padEnd(12)} ${"based in".padEnd(22)} ${"connects via".padEnd(26)} name changes · note`);
const rows = []; let stop = "";
for (const c of coins) { if (stop) break; const d = await about(c.h); if (d.err) { if (/credit or key/.test(d.err)) stop = d.err; console.log(`   ${String(c.sym).padEnd(10)} ${k$(c.mc).padStart(8)}      @${c.h.padEnd(16)} — ${d.err}`); continue; }
  const ap = d.about_profile || {}, made = String(d.createdAt || d.created_at || "").slice(0, 10), nch = Number(ap.username_changes?.count ?? NaN), age = c.born ? Math.floor((Date.now() / 1000 - c.born) / 86400) + "d" : "?", madeT = Date.parse(d.createdAt || d.created_at || "") / 1000, gap = c.born && madeT ? Math.round((c.born - madeT) / 86400) : null;
  const r = { ...c, made, country: ap.account_based_in || "not shown", acc: ap.location_accurate, src: ap.source || "", nch, gap, own: wk.has(low(c.h)) }; rows.push(r);
  console.log(`   ${String(c.sym).padEnd(10)} ${k$(c.mc).padStart(8)} ${age.padStart(4)} @${c.h.padEnd(16)} ${made.padEnd(12)} ${String(r.country).slice(0, 22).padEnd(22)} ${String(r.src).slice(0, 26).padEnd(26)} ${isNaN(nch) ? " ?" : String(nch).padStart(2)}           · ${gap == null ? "" : gap >= 0 ? `account made ${gap} d before the coin` : `account made ${-gap} d AFTER the coin`}${r.acc === false ? " · X marks the location as not reliable (VPN/proxy)" : ""}${r.own ? " · a watched person's own account" : ""}`); await sleep(150); }
const by = new Map(); for (const r of rows) { const e = by.get(r.country) || []; e.push(r); by.set(r.country, e); }
console.log(`\n== BY COUNTRY (coins, with market caps)`); for (const [k, g] of [...by.entries()].sort((a, b) => b[1].length - a[1].length)) console.log(`  ${String(k).padEnd(24)} ${String(g.length).padStart(2)} · total ${k$(g.reduce((s, r) => s + r.mc, 0))} · ${g.map((r) => `${r.sym} ${k$(r.mc)}`).join(", ")}`);
const ch = rows.filter((r) => r.nch > 0); console.log(`\n== USERNAME CHANGED AT LEAST ONCE: ${ch.length} of ${rows.length}${ch.length ? " — " + ch.map((r) => `${r.sym} (${r.nch}×, ${r.country}, ${k$(r.mc)})`).join(", ") : ""}`);
const big = rows.filter((r) => r.mc >= 5e5), small = rows.filter((r) => r.mc < 1e5), us = (g) => g.filter((r) => /united states/i.test(r.country)).length;
console.log(`== UNITED STATES SHARE: all ${us(rows)} of ${rows.length} · coins worth $500K+ ${us(big)} of ${big.length} · coins under $100K ${us(small)} of ${small.length}`);
try { mkdirSync(`${DIR}/research`, { recursive: true }); writeFileSync(`${DIR}/research/xabout_${Date.now()}.json`, JSON.stringify(rows)); } catch {}
if (stop) console.log(`\nSTOPPED: ${stop}`);
