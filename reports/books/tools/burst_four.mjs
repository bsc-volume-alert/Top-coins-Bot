// READ-ONLY RESEARCH (owner + ChatGPT briefs 20 Dec 02:07 / 02:35): THE FOUR MEASUREMENTS ON GENUINE OWNER BALANCES.
// Uses the Helius owner-level history already cached on the server (/root/burst-holders-full and -recap: every transaction of the coin with
// each owner's token balance before/after, summed over all its token accounts, SOL change and signer flag). Pools/programs and our own wallet
// are excluded (same rules as burst_hlib). First purchase per mint only; a coin is used only when its history provably covers
// fill − 5 min … fill + 6 h. Prices = confirmed path (3 consecutive prints within ±25%; past prints only), relative to the price at our fill.
//   H  genuine net holder growth in a window = owners going from ZERO to a positive balance by buying (≥ min SOL) and still holding at the
//      end of the window, MINUS owners who held before the window and are at zero at its end. In-and-out inside the window counts for neither.
//   S  net SOL = swap SOL bought − swap SOL sold.      share = bought ÷ (bought + sold).      P  price.
// PART 8: the eight H/S/P combinations at exactly 120 s, scored ONLY on what happens afterwards.
// PART 6/7: first pullback of 20/30/40% from a frozen high (after ≥1.20x), measured 30/60/120/180 s later, scored only on what happens after
// that checkpoint, and only for coins that have NOT already recovered by then.
// Forward returns are confirmed-price moves, not executable proceeds. usage: node burst_four.mjs <db>
import { readFileSync, existsSync, createReadStream } from "node:fs"; import { createInterface } from "node:readline";
const HF = "/root/burst-holders-full", HR = "/root/burst-holders-recap", ME = "4C5Wc31G4YZiP4TrfhS4kWB6etpVaq3WeqvRiNgN5oy2", SIXH = 6 * 3600e3;
const load = (f) => { try { return JSON.parse(readFileSync(f, "utf8")); } catch { return {}; } };
const SF = load(HF + "/state.json").done || {}, SR = load(HR + "/state.json").done || {}, OWN = load(HF + "/owners.json");
const isProgram = (a) => { const p = OWN[a]; return p !== undefined && p !== "system" && p !== "none"; };
const med = (v) => { const a = v.filter((x) => Number.isFinite(x)).sort((x, y) => x - y); return a.length ? a[Math.floor(a.length / 2)] : null; }, mean = (v) => { const a = v.filter(Number.isFinite); return a.length ? a.reduce((s, x) => s + x, 0) / a.length : null; };
const auc = (rows, k, pos) => { const v = rows.filter((r) => Number.isFinite(r[k])); const P = v.filter(pos).map((r) => r[k]), N = v.filter((r) => !pos(r)).map((r) => r[k]); if (P.length < 5 || N.length < 5) return null; let s = 0; for (const p of P) for (const n of N) s += p > n ? 1 : p === n ? 0.5 : 0; return s / (P.length * N.length); };
function confirmPath(after, p0) { const out = []; let pc = p0; const ok = (a) => { const c = med(a); return a.every((v) => v >= c * 0.75 && v <= c * 1.25) ? c : null; };
  for (let i = 2; i < after.length; i++) { const c = ok([after[i - 2][1], after[i - 1][1], after[i][1]]); if (c == null) continue; if (pc && c > pc * 20) { if (i < 5) continue; const c6 = ok(after.slice(i - 5, i + 1).map((x) => x[1])); if (c6 == null) continue; } pc = c; out.push([after[i][0], c]); } return out; }
const T = (() => { const a = readFileSync("/root/burst/data/trades.jsonl", "utf8").split("\n").map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter((t) => t && !t.paper && t.fillT && Number.isFinite(t.pnl)).sort((x, y) => x.fillT - y.fillT); const fb = new Map(); for (const t of a) if (!fb.has(t.mint)) fb.set(t.mint, t); return [...fb.values()]; })();
const pAt = (c, ms) => { let v = null; for (const [t, x] of c.path) { if (t > ms) break; v = x; } return v; };
const maxIn = (c, a, b) => { let v = null; for (const [t, x] of c.path) { if (t <= a) continue; if (t > b) break; v = v == null ? x : Math.max(v, x); } return v; };
const minIn = (c, a, b) => { let v = null; for (const [t, x] of c.path) { if (t <= a) continue; if (t > b) break; v = v == null ? x : Math.min(v, x); } return v; };
// the measurements in the window [a, b) ms after the fill
function meas(c, a, b, min = 0.05) { const own = new Map(); let buy = 0, sell = 0, nSw = 0;
  for (const r of c.R) { const rt = r.t - c.fill; if (rt < a) continue; if (rt >= b) break; for (const [o, pre, post, sol, sg] of r.ev) { if (isProgram(o) || o === ME) continue; const dt = post - pre;
      let e = own.get(o); if (!e) own.set(o, e = { pre, post, paid: 0, sg: false }); e.post = post; if (sg) e.sg = true;
      if (sg && sol != null && dt && (dt > 0) === (sol < 0)) { nSw++; if (dt > 0) { buy += -sol; e.paid += -sol; } else sell += sol; } } }
  let inN = 0, outN = 0, inSol = 0, topUp = 0; for (const e of own.values()) { if (e.pre === 0 && e.post > 0 && e.paid >= min && e.paid > 0) { inN++; inSol += e.paid; } else if (e.pre > 0 && e.post === 0 && e.sg) outN++; else if (e.pre > 0 && e.post > e.pre) topUp++; }
  return { H: inN - outN, inN, outN, inSol, topUp, S: buy - sell, buy, sell, share: buy + sell > 0 ? buy / (buy + sell) : null, nSw }; }
function calcA(c) { const m = meas(c, 0, 120e3), p = pAt(c, 120e3); if (p == null) return null; const fwd = (d) => { const q = pAt(c, 120e3 + d * 1e3); return q == null ? null : q / p; }, mx = maxIn(c, 120e3, SIXH), mn5 = minIn(c, 120e3, 420e3);
  const o = { c, H: m.H, S: m.S, P: p, share: m.share, inN: m.inN, outN: m.outN, f1: fwd(60), f2: fwd(120), f3: fwd(180), f5: fwd(300), up: mx == null ? 1 : mx / p, dd5: mn5 == null ? 1 : Math.min(1, mn5 / p), m1: meas(c, 0, 60e3), m2: meas(c, 60e3, 120e3) };
  for (const mn of [0, 0.01, 0.025, 0.1, 0.25, 0.5]) o["H" + mn] = meas(c, 0, 120e3, mn).H; o.capIn = m.inSol; return o; }
function calcPB(c) { const PB = []; for (const d of [0.2, 0.3, 0.4]) { let hi = 0, done = false; for (const [t, x] of c.path) { if (done) break; if (x >= 1.2) hi = Math.max(hi, x); if (hi && x <= hi * (1 - d)) { done = true; if (t + 780e3 > SIXH) break;
      for (const k of [30, 60, 120, 180]) { const cp = t + k * 1e3, p = pAt(c, cp), m = meas(c, t, cp), prev = meas(c, t - k * 1e3, t); const nx = maxIn(c, cp, cp + 300e3), nh = maxIn(c, cp, cp + 600e3), p5 = pAt(c, cp + 300e3);
        PB.push({ c, d, k, hi, x, p, rec: p / hi, bounce: p / x, H: m.H, S: m.S, share: m.share, dShare: m.share != null && prev.share != null ? m.share - prev.share : null, inN: m.inN, already: p >= 0.9 * hi, recov: nx != null && nx >= 0.9 * hi, newHigh: nh != null && nh > hi, fwd: p5 / p, dip: (minIn(c, cp, cp + 300e3) ?? p) / p }); } } } } return PB; }
const cov = {}, C = [];
for (const t of T) { const mint = t.mint, info = SF[mint]; let why = null, src = HF, meta = info;
  if (!info || info.err) why = "not fetched"; else if (info.capped) { if (SR[mint] && !SR[mint].err) { src = HR; meta = SR[mint]; } else why = "capped, no window refetch"; }
  const f = `${src}/ev/${mint}.jsonl`; if (!why && !existsSync(f)) why = "no file";
  if (why) { cov[why] = (cov[why] || 0) + 1; continue; }
  const fill = t.fillT, R = []; for await (const l of createInterface({ input: createReadStream(f), crlfDelay: Infinity })) { if (!l) continue; let r; try { r = JSON.parse(l); } catch { continue; } if (r.t >= fill - 900e3 && r.t <= fill + SIXH) R.push(r); }
  R.sort((a, b) => a.s - b.s || a.i - b.i);
  if (meta.capped || (meta.from ?? 0) > fill - 300e3) why = "start not proven"; else if ((meta.to ?? 0) < fill + SIXH - 60e3) why = "end not proven";
  const px = []; for (const r of R) for (const [o, pre, post, sol, sg] of r.ev) { if (isProgram(o) || o === ME || !sg || sol == null) continue; const dt = post - pre; if (!dt || Math.abs(sol) < 0.05 || (dt > 0) !== (sol < 0)) continue; px.push([r.t, Math.abs(sol) / Math.abs(dt)]); }
  const p0 = med(px.filter((p) => p[0] < fill).slice(-7).map((p) => p[1])); if (!why && !p0) why = "no price before fill";
  const path = p0 ? confirmPath(px.filter((p) => p[0] >= fill), p0).map(([tt, c]) => [tt - fill, c / p0]) : []; if (!why && path.length < 3) why = "no confirmed price after fill";
  if (why) { cov[why] = (cov[why] || 0) + 1; continue; } cov.ok = (cov.ok || 0) + 1;
  { const c = { t, fill, R, path, sym: t.sym || mint.slice(0, 6), ageH: t.created ? (fill - t.created) / 3600e3 : null, peak: Math.max(...path.map((p) => p[1])) }; c.a = calcA(c); c.pb = calcPB(c); c.R = null; C.push(c); }
}
const f3 = (v) => (v == null || !Number.isFinite(v) ? "  ?  " : (v >= 0 ? "+" : "") + v.toFixed(3)), pc = (a, b) => (b ? Math.round(100 * a / b) + "%" : "–"), a2 = (v) => (v == null ? " ?  " : v.toFixed(2));
console.log(`FOUR MEASUREMENTS ON OWNER BALANCES · first purchases ${T.length} · usable ${C.length} · coverage: ` + Object.entries(cov).map(([k, v]) => `${k} ${v}`).join(" · "));
console.log(`usable coins by peak within 6 h (confirmed price ÷ price at our fill): ≥2x ${C.filter((c) => c.peak >= 2).length} · ≥3x ${C.filter((c) => c.peak >= 3).length} · ≥5x ${C.filter((c) => c.peak >= 5).length} · ≥10x ${C.filter((c) => c.peak >= 10).length}`);
// ================= PART 8: the 120-second vote =================
const A = C.map((c) => c.a).filter(Boolean);
console.log(`\n=== PART 8 · THE EIGHT H/S/P COMBINATIONS AT EXACTLY 120 s (${A.length} coins with a confirmed price by 120 s) — scored only on what happens AFTER 120 s ===`);
console.log("  H = genuine net holder growth 0–120 s (entrants buying ≥0.05 SOL and still holding − holders fully out) · S = net SOL 0–120 s · P = price vs our fill. Zero counts as its own class (0).");
console.log("  combo        n · price@120 median · forward price change after +1 / +2 / +3 / +5 min (median; mean at 5 min) · up in 5 min · later reached +50% / 2x / 3x / 5x FROM the 120 s price · worst dip next 5 min (median)");
const sg = (v) => (v > 0 ? "+" : v < 0 ? "−" : "0"), key = (r) => `H${sg(r.H)} S${sg(r.S)} P${sg(r.P - 1)}`;
const row = (lab, a) => { if (!a.length) return; console.log(`  ${lab.padEnd(11)} ${String(a.length).padStart(3)} · ${a2(med(a.map((r) => r.P)))}x · ${[1, 2, 3, 5].map((k) => f3(med(a.map((r) => r["f" + k])) - 1)).join(" / ")} (mean ${f3(mean(a.map((r) => r.f5)) - 1)}) · ${pc(a.filter((r) => r.f5 > 1).length, a.filter((r) => r.f5 != null).length)} · ${[1.5, 2, 3, 5].map((m) => pc(a.filter((r) => r.up >= m).length, a.length)).join(" / ")} · ${f3(med(a.map((r) => r.dd5)) - 1)}`); };
for (const k of ["H+ S+ P+", "H+ S+ P−", "H+ S− P+", "H− S+ P+", "H+ S− P−", "H− S+ P−", "H− S− P+", "H− S− P−"]) row(k, A.filter((r) => key(r) === k));
row("has a zero", A.filter((r) => key(r).includes("0"))); row("ALL", A);
console.log("  simpler groupings:"); for (const [lab, fn] of [["3 positive", (r) => (r.H > 0) + (r.S > 0) + (r.P > 1) === 3], ["2 positive", (r) => (r.H > 0) + (r.S > 0) + (r.P > 1) === 2], ["1 positive", (r) => (r.H > 0) + (r.S > 0) + (r.P > 1) === 1], ["0 positive", (r) => (r.H > 0) + (r.S > 0) + (r.P > 1) === 0], ["H+ alone", (r) => r.H > 0], ["H−/0", (r) => r.H <= 0], ["S+ alone", (r) => r.S > 0], ["S−/0", (r) => r.S <= 0], ["P+ alone", (r) => r.P > 1], ["P−/0", (r) => r.P <= 1], ["H+ & S+", (r) => r.H > 0 && r.S > 0], ["P+ & S+", (r) => r.P > 1 && r.S > 0]]) row(lab, A.filter(fn));
console.log("  DOES EACH SIGNAL PREDICT THE NEXT MOVE? AUC (0.50 = coin toss) for: price higher 5 min later | later reaches 2x from the 120 s price");
const aucLine = (lab, a) => console.log(`    ${lab.padEnd(34)} n ${String(a.length).padStart(3)} · ` + [["H", "holder growth"], ["S", "net SOL"], ["P", "price so far"], ["share", "buying share"], ["inN", "entrants"], ["capIn", "entrant SOL"]].map(([k, l]) => `${l} ${a2(auc(a, k, (r) => r.f5 > 1))} | ${a2(auc(a, k, (r) => r.up >= 2))}`).join(" · "));
aucLine("all coins", A); aucLine("price above our fill at 120 s", A.filter((r) => r.P > 1)); aucLine("price at/below our fill at 120 s", A.filter((r) => r.P <= 1)); aucLine("age 30 min–24 h", A.filter((r) => r.c.ageH >= 0.5 && r.c.ageH < 24)); aucLine("age ≥ 24 h", A.filter((r) => r.c.ageH >= 24));
{ const h = Math.floor(A.length / 2); aucLine("first half (chronological)", A.slice(0, h)); aucLine("second half", A.slice(h)); }
console.log("  MINIMUM BUY SIZE for a counted entrant — AUC of H (up 5 min later | later 2x) and 3x/5x coins that would show H ≤ 0:");
for (const mn of [0, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5]) { const k = mn === 0.05 ? "H" : "H" + mn; console.log(`    ≥ ${String(mn).padEnd(5)} SOL: AUC ${a2(auc(A, k, (r) => r.f5 > 1))} | ${a2(auc(A, k, (r) => r.up >= 2))} · median H ${med(A.map((r) => r[k]))} · coins peaking ≥3x with H ≤ 0: ${A.filter((r) => r.c.peak >= 3 && r[k] <= 0).length} of ${A.filter((r) => r.c.peak >= 3).length} · ≥5x: ${A.filter((r) => r.c.peak >= 5 && r[k] <= 0).length} of ${A.filter((r) => r.c.peak >= 5).length}`); }
console.log("  BOTH MINUTES SEPARATELY (H and S each negative in minute 1 AND minute 2, price falling): "); row("both-min neg", A.filter((r) => r.m1.H < 0 && r.m2.H < 0 && r.m1.S < 0 && r.m2.S < 0 && r.P < 1)); row("the rest", A.filter((r) => !(r.m1.H < 0 && r.m2.H < 0 && r.m1.S < 0 && r.m2.S < 0 && r.P < 1)));
// ================= PART 6/7: pullback and recovery =================
console.log(`\n=== PART 6/7 · FIRST PULLBACK FROM A FROZEN HIGH (coin had reached ≥1.20x our fill) — measured 30/60/120/180 s after the pullback, scored only on what happens NEXT ===`);
console.log("  Only coins still below 90% of the frozen high at the checkpoint (not yet recovered). 'recovers' = reaches 90% of the frozen high within the next 5 min; 'new high' = above it within 10 min; fwd = price 5 min after the checkpoint ÷ price at the checkpoint.");
const PB = C.flatMap((c) => c.pb);
for (const d of [0.2, 0.3, 0.4]) { const all = PB.filter((r) => r.d === d && r.k === 60); console.log(`\n  PULLBACK ${d * 100}% · coins with one: ${all.length} (peak ≥5x coins among them: ${all.filter((r) => r.c.peak >= 5).length}) · frozen high median ${a2(med(all.map((r) => r.hi)))}x`);
  for (const k of [30, 60, 120, 180]) { const a = PB.filter((r) => r.d === d && r.k === k), open = a.filter((r) => !r.already);
    console.log(`   +${String(k).padStart(3)} s: already back ≥90% ${a.length - open.length} · NOT yet recovered ${open.length} → of these recover in next 5 min ${pc(open.filter((r) => r.recov).length, open.length)} · new high in 10 min ${pc(open.filter((r) => r.newHigh).length, open.length)} · fwd 5 min median ${f3(med(open.map((r) => r.fwd)) - 1)} mean ${f3(mean(open.map((r) => r.fwd)) - 1)}`);
    if (open.length < 12) continue;
    console.log(`          AUC for 'recovers' | 'price higher 5 min later': ` + [["H", "holder growth"], ["S", "net SOL"], ["share", "buying share"], ["dShare", "change in share"], ["bounce", "bounce so far"], ["inN", "entrants"]].map(([q, l]) => `${l} ${a2(auc(open, q, (r) => r.recov))} | ${a2(auc(open, q, (r) => r.fwd > 1))}`).join(" · "));
    const grp = (lab, fn) => { const g = open.filter(fn); if (g.length) console.log(`          ${lab.padEnd(26)} n ${String(g.length).padStart(3)} · recovers ${pc(g.filter((r) => r.recov).length, g.length).padStart(4)} · new high ${pc(g.filter((r) => r.newHigh).length, g.length).padStart(4)} · fwd 5 min median ${f3(med(g.map((r) => r.fwd)) - 1)} mean ${f3(mean(g.map((r) => r.fwd)) - 1)} · further dip median ${f3(med(g.map((r) => r.dip)) - 1)}`); };
    grp("H+ and S+ (absorbing)", (r) => r.H > 0 && r.S > 0); grp("H+ only", (r) => r.H > 0 && r.S <= 0); grp("S+ only", (r) => r.H <= 0 && r.S > 0); grp("H−/0 and S−/0 (distribution)", (r) => r.H <= 0 && r.S <= 0);
    if (k === 60) for (const th of [0.4, 0.45, 0.5, 0.55, 0.6, 0.65]) { const hiS = open.filter((r) => r.share != null && r.share >= th), lo = open.filter((r) => r.share != null && r.share < th); console.log(`          buying share ≥ ${Math.round(th * 100)}%: n ${String(hiS.length).padStart(3)} recovers ${pc(hiS.filter((r) => r.recov).length, hiS.length).padStart(4)} fwd mean ${f3(mean(hiS.map((r) => r.fwd)) - 1)}  |  below: n ${String(lo.length).padStart(3)} recovers ${pc(lo.filter((r) => r.recov).length, lo.length).padStart(4)} fwd mean ${f3(mean(lo.map((r) => r.fwd)) - 1)}`); } } }
console.log("\n  CHECK OF CHATGPT'S EARLIER FINDING (after a 20% pullback: broke the frozen high within 3 min): ");
{ const a = PB.filter((r) => r.d === 0.2 && r.k === 30); const brk = (r) => { const t0 = r.c.path.find(([, x]) => x === r.x); return false; }; for (const [lab, fn] of [["coins peaking ≥5x", (r) => r.c.peak >= 5], ["other coins", (r) => r.c.peak < 5]]) { const g = PB.filter((r) => r.d === 0.2 && r.k === 180 && fn(r)); console.log(`    ${lab}: ${g.length} · back to ≥90% of the high by +3 min ${pc(g.filter((r) => r.already).length, g.length)} · (the ≥5x label uses the future — this cannot be traded)`); } }
console.log("\n  THE 20 STRONGEST COINS (confirmed 6-h peak) — at 120 s and at their first 20% pullback (+60 s):");
for (const c of [...C].sort((a, b) => b.peak - a.peak).slice(0, 20)) { const r = A.find((q) => q.c === c), pb = PB.find((q) => q.c === c && q.d === 0.2 && q.k === 60);
  console.log(`    ${c.sym.padEnd(12)} peak ${c.peak.toFixed(1).padStart(5)}x · age ${c.ageH == null ? "?" : c.ageH < 48 ? c.ageH.toFixed(1) + " h" : (c.ageH / 24).toFixed(0) + " d"} · at 120 s: ${r ? `${key(r)} (H ${r.H}, S ${r.S.toFixed(1)}, price ${r.P.toFixed(2)}x)` : "no price"} · first 20% pullback: ${pb ? `from ${pb.hi.toFixed(2)}x; +60 s H ${pb.H}, S ${pb.S.toFixed(1)}, share ${pb.share == null ? "–" : Math.round(pb.share * 100) + "%"}, at ${Math.round(pb.rec * 100)}% of high → ${pb.already ? "already back" : pb.recov ? "recovered" : "did NOT recover in 5 min"}${pb.newHigh ? ", new high" : ""}` : "none"}`); }
console.log("\nLIMITS: coins fetched up to the cache date only; forward moves are confirmed prices, not sale proceeds; one wallet is not one person; first pullback per coin and depth; no rule here was fitted — every table is descriptive.");
