// READ-ONLY (owner 19 Dec 22:15): "of the runners that went 3x/5x — what was the prompt we bought on, how far into the pump were we,
// could we have entered sooner, and could we exit sooner when it is not a runner?"
// For every real trade: the signal we bought on (book, window, buyers, net SOL, move); the FIRST signal for that coin in the 6 h before our buy
// (any book, refused or not — engine.jsonl signal-skipped + signals.jsonl) and how far the price had already risen from it; how fast the coin
// moved after our fill (path.jsonl prints: price and best-so-far at 15/30/60/90/120/180 s, time to 1.5x/2x/3x); and two what-ifs:
//   EARLIER: same exit, but bought at the first prompt's price (exit price ÷ first-prompt price).
//   FAST FAIL: sell at T seconds if the best print so far is under X × our buy (uses only prints up to T; exit at the last print × 0.98, −0.0005 SOL).
// usage: node burst_prompt.mjs <db> [since e.g. 20261216T1800 | all]
import { createReadStream, readFileSync } from "node:fs"; import { createInterface } from "node:readline";
const D = "/root/burst/data/", USD = 54, STAKE = 0.05, arg = process.argv[3] || "20261216T1800";
const since = arg === "all" ? 0 : Date.parse(arg.replace(/^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)$/, "$1-$2-$3T$4:$5:00Z"));
const lines = async (f, keep) => { const out = []; try { const rl = createInterface({ input: createReadStream(D + f), crlfDelay: Infinity }); for await (const l of rl) { if (!keep(l)) continue; try { out.push(JSON.parse(l)); } catch {} } } catch {} return out; };
const rdAll = (f) => { try { return readFileSync(D + f, "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean); } catch { return []; } };
const AM = new Map(); for (const x of rdAll("aftermath.jsonl")) AM.set(x.id, x); try { for (const x of JSON.parse(readFileSync(D + "aftermath-live.json", "utf8")).records || []) AM.set(x.id, x); } catch {}
const T = rdAll("trades.jsonl").filter((t) => !t.paper && (t.fillT || t.t) >= since && Number.isFinite(Number(t.pnl)) && Number(t.entry) > 0).sort((a, b) => (a.fillT || a.t) - (b.fillT || b.t));
const mints = new Set(T.map((t) => t.mint)), has = (l) => { const m = l.match(/"mint":"([^"]+)"/); return m && mints.has(m[1]); };
const SIG = [...(await lines("engine.jsonl", (l) => l.includes('"signal-skipped"') && has(l))), ...(await lines("signals.jsonl", has))].map((s) => ({ mint: s.mint, t: s.recv || s.t, price: Number(s.price), book: s.book, why: s.why || (s.armed ? "BOUGHT/armed" : "not armed"), buyers: s.buyers, net: s.net, move: s.move })).filter((s) => s.t && s.price > 0);
const PATH = new Map(); for (const r of await lines("path.jsonl", has)) (PATH.get(r.mint) || PATH.set(r.mint, []).get(r.mint)).push(r);
const SP = new Map(); for (const r of await lines("sigpath.jsonl", has)) (SP.get(r.mint) || SP.set(r.mint, []).get(r.mint)).push(r);
const f4 = (x) => (x >= 0 ? "+" : "") + x.toFixed(4), x2 = (v) => (v == null || !Number.isFinite(v) ? "  ?  " : v.toFixed(2) + "x"), uk = (t) => new Date(t).toISOString().slice(5, 16).replace("T", " "), $ = (p) => "$" + (p * 1e9 * USD / 1e3).toFixed(0) + "K";
const best = (t) => Math.max(Number(t.high) || 0, Number(AM.get(t.id || t.buySig)?.after?.confHigh) || 0) / Number(t.entry);
const R = T.map((t) => {
  const f = t.fillT || t.t, e = Number(t.entry), exitT = t.exitT || t.settledT || f, g = t.signal || {}, pct = Number(t.pct);
  const pre = SIG.filter((s) => s.mint === t.mint && s.t <= f && s.t >= f - 6 * 3600e3).sort((a, b) => a.t - b.t), first = pre[0] || null;
  const low60 = pre.filter((s) => s.t >= f - 3600e3).reduce((m, s) => Math.min(m, s.price), Infinity);
  const sp = (SP.get(t.mint) || []).filter((r) => r.t < Math.floor(f / 60e3) * 60e3 && r.t >= f - 30 * 60e3), spLo = sp.reduce((m, r) => Math.min(m, Number(r.lo) || Infinity), Infinity);
  const pr = (PATH.get(t.mint) || []).filter((r) => r.t >= f && r.t <= exitT + 31 * 60e3 && Number(r.price) > 0).sort((a, b) => a.t - b.t);
  const at = (s) => { let last = null, hi = 0; for (const r of pr) { if (r.t > f + s * 1e3) break; last = Number(r.price); hi = Math.max(hi, last); } return last == null ? null : { last: last / e, hi: hi / e, held: exitT > f + s * 1e3 }; };
  const reach = (m) => { const r = pr.find((r) => Number(r.price) >= m * e); return r ? (r.t - f) / 1e3 : null; };
  return { t, f, e, best: best(t), pct, sym: t.sym || t.mint.slice(0, 6), ageH: t.created ? (f - t.created) / 3600e3 : null, book: g.book || "?", xb: t.xb || "?", g, first, nPre: pre.length, refusals: [...new Set(pre.filter((s) => s.why !== "BOUGHT/armed").map((s) => s.why))].slice(0, 3),
    upFirst: first ? e / first.price : null, upLow60: Number.isFinite(low60) ? e / low60 : null, upSp30: Number.isFinite(spLo) ? e / spLo : null, minsFirst: first ? (f - first.t) / 60e3 : null,
    at: Object.fromEntries([15, 30, 60, 90, 120, 180].map((s) => [s, at(s)])), r15: reach(1.5), r2: reach(2), r3: reach(3), nPr: pr.length, why: t.why };
});
const net = (a) => a.reduce((s, r) => s + Number(r.t.pnl), 0), cnt = (a, m) => a.filter((r) => r.best >= m).length;
console.log(`ENTRY PROMPTS & SPEED · ${R.length} real trades since ${arg} · net ${f4(net(R))} SOL · ≥2x ${cnt(R, 2)} · ≥3x ${cnt(R, 3)} · ≥5x ${cnt(R, 5)} · with a logged earlier prompt ${R.filter((r) => r.first).length} · with post-buy prints ${R.filter((r) => r.nPr).length}`);
console.log(`$ figures at a fixed $${USD}/SOL (approximate). "rise before buy" = our buy price ÷ the first prompt's price (1.00x = we bought on the first prompt).`);
console.log("\n=== 1. EVERY COIN THAT REACHED 3x AFTER OUR BUY (best of our high and the confirmed after-sale high) ===");
for (const r of R.filter((r) => r.best >= 3).sort((a, b) => b.best - a.best)) {
  const g = r.g, a = r.at; console.log(`${r.sym} · ${uk(r.f)} UTC · age ${r.ageH == null ? "?" : r.ageH < 48 ? r.ageH.toFixed(1) + " h" : (r.ageH / 24).toFixed(0) + " d"} · best ${r.best.toFixed(1)}x · we made ${f4(Number(r.t.pnl))} (${r.pct.toFixed(0)}%) · sold: ${String(r.why || "?").slice(0, 60)}`);
  console.log(`   PROMPT we bought on: book ${r.book} (exit book ${r.xb}) · window ${g.windowS ?? "?"} s · ${g.buyers ?? "?"} buyers · net ${Number(g.net ?? NaN).toFixed(1)} SOL · move +${(Number(g.move ?? NaN) * 100).toFixed(0)}% · buy at ${$(r.e)}`);
  console.log(`   FIRST prompt: ${r.first ? `${uk(r.first.t)} (${r.minsFirst.toFixed(0)} min before) at ${$(r.first.price)} · ${r.nPre} signal(s) before the buy · refused: ${r.refusals.join(" | ") || "—"}` : "none logged before the buy"} · rise before buy: first ${x2(r.upFirst)} · 60-min low ${x2(r.upLow60)} · 30-min price low ${x2(r.upSp30)}`);
  console.log(`   AFTER the buy: reached 1.5x in ${r.r15 == null ? "—" : r.r15.toFixed(0) + " s"} · 2x in ${r.r2 == null ? "—" : r.r2.toFixed(0) + " s"} · 3x in ${r.r3 == null ? "— (after the recorded path)" : r.r3.toFixed(0) + " s"} · price (best so far) at 30 s ${x2(a[30]?.last)} (${x2(a[30]?.hi)}) · 60 s ${x2(a[60]?.last)} (${x2(a[60]?.hi)}) · 120 s ${x2(a[120]?.last)} (${x2(a[120]?.hi)})`);
}
console.log("\n=== 2. HOW FAR INTO THE PUMP WE BOUGHT (our buy ÷ first prompt price in the 6 h before) ===");
const grp = (lab, a) => console.log(`  ${lab.padEnd(26)} ${String(a.length).padStart(4)} trades · won ${String(a.filter((r) => r.t.pnl > 0).length).padStart(3)} · net ${f4(net(a))} · ≥2x ${cnt(a, 2)} · ≥3x ${cnt(a, 3)} · ≥5x ${cnt(a, 5)}`);
for (const [lab, lo, hi] of [["bought on the first prompt", 0, 1.001], ["up to 1.25x", 1.001, 1.25], ["1.25–1.5x", 1.25, 1.5], ["1.5–2x", 1.5, 2], ["2–3x", 2, 3], ["3x+", 3, 1e9]]) grp(lab, R.filter((r) => r.upFirst != null && r.upFirst >= lo && r.upFirst < hi));
grp("no earlier prompt logged", R.filter((r) => r.upFirst == null));
console.log("  by rise from the 30-min price low before the buy (sigpath, only when the coin was already being watched):");
for (const [lab, lo, hi] of [["under 1.25x", 0, 1.25], ["1.25–1.5x", 1.25, 1.5], ["1.5–2x", 1.5, 2], ["2–3x", 2, 3], ["3x+", 3, 1e9]]) grp(lab, R.filter((r) => r.upSp30 != null && r.upSp30 >= lo && r.upSp30 < hi));
console.log("\n=== 3. WHAT-IF: SAME EXITS, BUT BOUGHT AT THE FIRST PROMPT'S PRICE ===");
{ const a = R.filter((r) => r.first && r.upFirst !== 1), d = a.map((r) => { const exitRatio = 1 + r.pct / 100, early = exitRatio * r.upFirst; return { r, delta: STAKE * (early - exitRatio) }; });
  const sum = d.reduce((s, x) => s + x.delta, 0); console.log(`  ${a.length} trades had an earlier prompt · actual ${f4(net(a))} → if bought at the first prompt ${f4(net(a) + sum)} (change ${f4(sum)}) · cheaper ${d.filter((x) => x.delta > 0).length} · dearer ${d.filter((x) => x.delta < 0).length}`);
  const why = new Map(); for (const r of a) for (const w of r.refusals) why.set(w.replace(/\d+ new wallets/, "N new wallets"), (why.get(w.replace(/\d+ new wallets/, "N new wallets")) || 0) + 1); console.log("  what stopped the earlier prompts: " + [...why].sort((p, q) => q[1] - p[1]).slice(0, 8).map(([w, n]) => `${w} ${n}`).join(" · "));
  console.log("  biggest gains from buying at the first prompt: " + d.sort((p, q) => q.delta - p.delta).slice(0, 8).map((x) => `${x.r.sym} ${x2(x.r.upFirst)} ${f4(x.delta)}`).join(" · ")); }
console.log("\n=== 4. HOW QUICKLY RUNNERS AND LOSERS SEPARATE (price ÷ our buy; median, of trades still held at that time) ===");
const med = (v) => { v = v.filter((x) => x != null && Number.isFinite(x)).sort((a, b) => a - b); return v.length ? v[v.length >> 1] : null; };
for (const [lab, a] of [["went ≥3x", R.filter((r) => r.best >= 3)], ["went 2–3x", R.filter((r) => r.best >= 2 && r.best < 3)], ["never 2x", R.filter((r) => r.best < 2)]]) console.log(`  ${lab.padEnd(10)} (${String(a.length).padStart(3)}) ` + [15, 30, 60, 90, 120, 180].map((s) => { const h = a.filter((r) => r.at[s]?.held); return `${s}s: now ${x2(med(h.map((r) => r.at[s].last)))} best ${x2(med(h.map((r) => r.at[s].hi)))} (${h.length})`; }).join(" · "));
console.log("\n=== 5. WHAT-IF: FAST FAIL — sell at T s if the best print so far is under X × our buy ===");
for (const s of [15, 30, 60, 90, 120]) for (const X of [1.0, 1.05, 1.1, 1.2]) { const hit = R.filter((r) => r.at[s]?.held && r.at[s].hi < X); if (!hit.length) continue; const d = hit.reduce((acc, r) => acc + STAKE * (r.at[s].last * 0.98 - (1 + r.pct / 100)) - 0.0005, 0);
  console.log(`  at ${String(s).padStart(3)} s, best < ${X.toFixed(2)}x: sells ${String(hit.length).padStart(3)} · of them went ≥2x ${cnt(hit, 2)} ≥3x ${cnt(hit, 3)} ≥5x ${cnt(hit, 5)} · actual on these ${f4(net(hit))} → ${f4(net(hit) + d)} · change for the whole set ${f4(d)} → ${f4(net(R) + d)}`); }
console.log("\nCAVEATS: post-buy prints exist only from the fill to sale + 30 min (path.jsonl); a coin's best may come later (after-sale confirmed high, no timing).\nThe earlier-entry what-if keeps our real exit price and ignores that an earlier buy might have been sold differently or failed (age rule, GMGN, building).\nSection 5 uses only prints up to T (no look-ahead) but the exit is a print × 0.98, not an executable quote.");
