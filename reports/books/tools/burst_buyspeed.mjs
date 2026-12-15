// READ-ONLY (15 Dec 12:40, owner brief: "measure where we lose time and which rejected purchases subsequently become significant runners").
// Real trades since a date: decision→send→fill timings and price paid vs signal price; buy refusals by reason; and for refused/skipped coins,
// how high they went later (highest later signal price on the same coin, from record.jsonl) — i.e. runners we missed and why.
// usage: node burst_buyspeed.mjs DB [YYYY-MM-DD from]
import { readFileSync } from "node:fs"; const D = "/root/burst/data/", from = Date.parse((process.argv.find((x) => /^\d{4}-\d\d-\d\d$/.test(x)) || "2026-12-14") + "T00:00:00Z");
const rd = (f, keep) => { const o = []; try { for (const l of readFileSync(D + f, "utf8").split("\n")) { if (!l || (keep && !keep(l))) continue; try { o.push(JSON.parse(l)); } catch {} } } catch {} return o; };
const pct = (a, q) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(q * s.length))]; }, f = (a) => a.length ? `p50 ${pct(a, .5)} · p90 ${pct(a, .9)} · max ${Math.max(...a)} (n ${a.length})` : "none";
const T = rd("trades.jsonl").filter((t) => !t.paper && t.t >= from && t.fillT);
console.log(`REAL TRADES since ${new Date(from).toISOString().slice(0, 10)}: ${T.length}`);
console.log("decision→fill ms:", f(T.map((t) => t.fillT - t.t).filter((x) => x >= 0 && x < 120e3)));
console.log("build ms:", f(T.map((t) => t.buildMs).filter(Number.isFinite)), "· sim ms:", f(T.map((t) => t.simMs).filter(Number.isFinite)));
const sigT = T.map((t) => (t.signal?.t ? t.fillT - t.signal.t : null)).filter((x) => x != null && x >= 0 && x < 120e3); console.log("trade-that-fired → fill ms:", f(sigT));
const mv = T.map((t) => (t.signal?.signalPrice > 0 && t.entry > 0 ? Math.round((t.entry / t.signal.signalPrice - 1) * 1000) / 10 : null)).filter((x) => x != null); console.log("entry price vs signal price %:", f(mv));
const O = rd("orders.jsonl").filter((o) => o.t >= from && o.action === "buy" && o.result !== "submitted" && o.result !== "confirmed"); const why = {};
for (const o of O) { const k = String(o.why || o.result || "?").replace(/[0-9.]+/g, "#").slice(0, 70); why[k] = (why[k] || 0) + 1; }
console.log(`\nBUYS NOT SENT/FAILED: ${O.length}`); for (const [k, n] of Object.entries(why).sort((a, b) => b[1] - a[1]).slice(0, 14)) console.log(`  ${n} × ${k}`);
const S = rd("record.jsonl", (l) => l.includes('"kind":"stream"')).filter((r) => r.t >= from), byMint = new Map(); for (const r of S) { if (!byMint.has(r.mint)) byMint.set(r.mint, []); byMint.get(r.mint).push(r); }
const bought = new Set(T.map((t) => t.mint)), miss = {};
for (const [m, L] of byMint) { L.sort((a, b) => a.t - b.t); for (let i = 0; i < L.length; i++) { const r = L[i]; const reason = r.skipped || null; if (!reason || bought.has(m)) continue; const later = L.slice(i + 1).filter((x) => x.t - r.t <= 3 * 3600e3).map((x) => x.price); if (!later.length || !(r.price > 0)) continue;
    const x = Math.max(...later) / r.price, k = String(reason).replace(/[0-9.]+/g, "#").slice(0, 60); miss[k] ??= { n: 0, x2: 0, x5: 0, ex: [] }; miss[k].n++; if (x >= 2) miss[k].x2++; if (x >= 5) { miss[k].x5++; if (miss[k].ex.length < 3) miss[k].ex.push(`${m.slice(0, 6)} ${x.toFixed(1)}x`); } break; } }
console.log("\nSKIPPED SIGNALS (first skip per coin, never bought) → highest later signal price within 3 h:"); for (const [k, v] of Object.entries(miss).sort((a, b) => b[1].x2 - a[1].x2).slice(0, 12)) console.log(`  ${k}: ${v.n} coins · ${v.x2} went 2x+ · ${v.x5} went 5x+ ${v.ex.join(", ")}`);
