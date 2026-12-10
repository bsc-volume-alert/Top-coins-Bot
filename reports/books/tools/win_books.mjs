// READ-ONLY (29 Nov 2026, owner 06:40 UK: "analyse the main losses the last six hours… the actual book… in order"): the Total box's wallet figure
// for the last N hours, split by the book that bought each coin first — built with the page's OWN code (booksApi, half at 2× + 20%, 0.5 SOL),
// so the sums match the page. Hand sale replaces the rule's result where he sold it all; open buys at their value now. Changes nothing.
// usage: node win_books.mjs <database> [hours=6]
import Database from "better-sqlite3";
import { booksApi } from "../src/page.mjs";
const db = new Database(process.argv[2], { readonly: true, fileMustExist: true }), H = Number(process.argv[3] || 6), now = Date.now() / 1000, from = now - H * 3600;
const E = db.prepare("SELECT json FROM entries").all().map((r) => JSON.parse(r.json)), fam = new Map(E.map((e) => [e.id, e.families?.[0] || "?"]));
const j = booksApi(E, { stop: 0.2, policy: "scale", stake: 0.5, now }), cost = j.cost || 0.5, seen = new Set(), rows = [];
for (const k of Object.keys(j.books || {})) for (const t of j.books[k] || []) { if (t.fill_t == null || seen.has(t.id)) continue; seen.add(t.id); if (t.w === 0 || t.fill_t < from) continue; rows.push(t); }
const B = new Map(), coins = [];
for (const t of rows) { const hand = !!(t.man && t.man.closed), r = t.net != null ? t.net : t.now_x != null ? (t.now_x - 1) * cost : null, h = hand ? (t.man.net_v ?? t.man.net) : null, v = hand ? h : r ?? 0;
  const b = fam.get(t.id), o = B.get(b) || { n: 0, tot: 0, rule: 0, ruleN: 0, open: 0, hand: 0, handN: 0, handRule: 0, lost: 0, lostN: 0, won: 0 }; B.set(b, o);
  o.n++; o.tot += v; if (v > 0) o.won++; if (hand) { o.handN++; o.hand += h; o.handRule += r ?? 0; } else if (t.net != null) { o.ruleN++; o.rule += t.net; } else o.open += r ?? 0;
  if (v < 0) { o.lost += v; o.lostN++; } coins.push({ b, sym: t.sym, t: t.fill_t, v, how: hand ? "you" : t.net != null ? "rule" : "open", px: t.peak_x ?? t.max ?? null }); }
const f = (x) => (x >= 0 ? "+" : "") + x.toFixed(3);
console.log(`last ${H} h (buys from ${new Date(from * 1000).toISOString().slice(11, 16)} UTC) · wallet buys ${rows.length} · total ${f(rows.reduce((a, t) => a, 0) + [...B.values()].reduce((a, o) => a + o.tot, 0))} SOL`);
console.log("book | buys | total | won | losers (sum) | rule-sold | open | your sales (rule would have)");
for (const [b, o] of [...B].sort((a, c) => a[1].tot - c[1].tot)) console.log(`${b} | ${o.n} | ${f(o.tot)} | ${o.won} | ${o.lostN} (${f(o.lost)}) | ${o.ruleN}: ${f(o.rule)} | ${f(o.open)} | ${o.handN}: ${f(o.hand)} (${f(o.handRule)})`);
console.log("worst 15 buys:"); for (const c of coins.sort((a, b) => a.v - b.v).slice(0, 15)) console.log(`${new Date(c.t * 1000).toISOString().slice(11, 16)} | ${c.sym} | ${c.b} | ${c.how} | ${f(c.v)}`);
