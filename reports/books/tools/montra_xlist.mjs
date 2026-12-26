// READ-ONLY: print who one or more X accounts follow (newest first) with follower counts and bios, from the saved copy when it is under 24 h old.
// Reads the twitterapi.io key from x.key only if a list has to be fetched; never prints it. usage: <id> montra_xlist.mjs DB <handle> [handle…]
import { readFileSync, writeFileSync } from "node:fs";
const DIR = process.env.MONTRA_DIR || "/root/montra-data", CF = `${DIR}/research/xfollow_cache.json`, hs = process.argv.slice(3).filter((h) => /^[A-Za-z0-9_]{1,15}$/.test(h)).slice(0, 6), low = (s) => String(s || "").toLowerCase();
let xk = ""; try { xk = readFileSync(`${DIR}/x.key`, "utf8"); } catch {} xk = xk.replace(/\x1b\[[0-9;]*[~A-Za-z]/g, "").replace(/[^\x21-\x7e]/g, ""); let cache = {}; try { cache = JSON.parse(readFileSync(CF, "utf8")); } catch {}
let W = {}; try { W = JSON.parse(readFileSync(`${DIR}/xwatch.json`, "utf8")); } catch {} const watched = new Set(Object.keys(W.acc || {})), coinAcc = new Set(Object.keys(W.coin || {})); let spent = 0;
async function get(h) { const c = cache[low(h)]; if (c && Date.now() - c.t < 24 * 3600e3 && !c.err) return c; if (!xk) return { list: [], err: "no key" }; const out = []; let cur = "";
  for (let p = 0; p < 5; p++) { const r = await fetch(`https://api.twitterapi.io/twitter/user/followings?${new URLSearchParams({ userName: h, pageSize: "200", cursor: cur })}`, { headers: { "X-API-Key": xk }, signal: AbortSignal.timeout(25000) }), j = await r.json().catch(() => null), arr = j?.followings; if (!Array.isArray(arr)) return { list: out, err: "no list" };
    spent += arr.length >= 200 ? arr.length : arr.length >= 100 ? 2 * arr.length : Math.max(15, 3 * arr.length); for (const u of arr) out.push({ h: u.userName || "", n: String(u.name || "").slice(0, 40), b: String(u.description || "").replace(/\s+/g, " ").slice(0, 200), f: u.followers ?? null }); if (!j.has_next_page || !j.next_cursor) break; cur = j.next_cursor; }
  const v = { t: Date.now(), list: out, cut: false, err: "" }; cache[low(h)] = v; return v; }
const all = new Map();
for (const h of hs) { const L = await get(h); console.log(`\n== @${h} follows ${L.list.length}${L.err ? " (problem: " + L.err + ")" : ""} — newest first`); L.list.forEach((u, i) => { const k = low(u.h); all.set(k, (all.get(k) || 0) + 1); console.log(`${String(i + 1).padStart(3)}. @${String(u.h).padEnd(16)} ${String(u.f ?? "?").padStart(8)} followers ${watched.has(k) ? "[WATCHED]" : coinAcc.has(k) ? "[TOP-50 COIN]" : "         "} ${u.n} — ${u.b.slice(0, 150)}`); }); }
if (hs.length > 1) console.log(`\nfollowed by more than one of them: ${[...all].filter(([, n]) => n > 1).map(([k]) => "@" + k).join(", ") || "none"}`);
if (spent) { try { writeFileSync(CF, JSON.stringify(cache)); } catch {} } console.log(`\ncredits used ${spent}`);
