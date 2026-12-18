// SHARED research loader (18 Dec 2026 07:20, after ChatGPT review 3). Used by burst_hconn.mjs and burst_hgrowth3.mjs so both apply
// identical corrections. Research only, server-side caches; never imported by the bot.
//  · POOLS by program: an owner is infrastructure when its account is owned by a program (pump.fun curve, PumpSwap, Meteora, Raydium,
//    Orca, fee programs…) per owners.json (burst_hverify owners). Never by how often it appears later. Owners not looked up = wallets.
//  · COVERAGE: start proven (query began ≥ 5 min before fill and not cut by the cap) AND end proven (query ran to ≥ fill + 6 h and the
//    pagination was exhausted, i.e. not capped). lifetime = history from creation (full run, not jumped); recap coins = window only, so
//    lifetime facts (returning holders, frozen top-20, holders before the window) are null for them.
//  · PRICE: confirmed-price rule (3 consecutive swaps within ±25% of their median, no 20× jump); no confirmed peak = unknown, never 1×.
//  · CREATOR: fee payer of the verified pump.fun Create transaction (creators.json); unverified launches flagged.
import { readFileSync, existsSync, createReadStream } from "node:fs"; import { createInterface } from "node:readline";
export const HF = "/root/burst-holders-full", HR = "/root/burst-holders-recap", ME = "4C5Wc31G4YZiP4TrfhS4kWB6etpVaq3WeqvRiNgN5oy2", D = 864e5, SIXH = 6 * 3600e3;
const load = (f) => { try { return JSON.parse(readFileSync(f, "utf8")); } catch { return {}; } };
export const SF = load(HF + "/state.json").done || {}, SR = load(HR + "/state.json").done || {}, OWN = load(HF + "/owners.json"), CRE = load(HF + "/creators.json");
export const isProgram = (a) => { const p = OWN[a]; return p !== undefined && p !== "system" && p !== "none"; };
export const med = (v) => { const a = v.filter((x) => Number.isFinite(x)).sort((x, y) => x - y); return a.length ? a[Math.floor(a.length / 2)] : null; };
export const auc = (rows, k, pos) => { const v = rows.filter((r) => Number.isFinite(r[k])); const P = v.filter(pos).map((r) => r[k]), N = v.filter((r) => !pos(r)).map((r) => r[k]); if (!P.length || !N.length) return null; let s = 0; for (const p of P) for (const n of N) s += p > n ? 1 : p === n ? 0.5 : 0; return s / (P.length * N.length); };
export function fisher(a, b, c, d) { // two-sided Fisher exact p for [[a,b],[c,d]]
  const lf = (n) => { let s = 0; for (let i = 2; i <= n; i++) s += Math.log(i); return s; }, n = a + b + c + d, r1 = a + b, c1 = a + c;
  const p = (x) => Math.exp(lf(r1) + lf(n - r1) + lf(c1) + lf(n - c1) - lf(n) - lf(x) - lf(r1 - x) - lf(c1 - x) - lf(n - r1 - c1 + x)), p0 = p(a); let s = 0;
  for (let x = Math.max(0, r1 + c1 - n); x <= Math.min(r1, c1); x++) { const q = p(x); if (q <= p0 * (1 + 1e-9)) s += q; } return Math.min(1, s); }
export function trades() { const T = readFileSync("/root/burst/data/trades.jsonl", "utf8").split("\n").map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter((t) => t && !t.paper && t.fillT && Number.isFinite(t.pnl));
  const fb = new Map(); for (const t of T.sort((a, b) => a.fillT - b.fillT)) if (!fb.has(t.mint)) fb.set(t.mint, t); return fb; }
// CONFIRMED PRICE v2 (18 Dec 20:30, ChatGPT review 4 fix): a level is confirmed by 3 CONSECUTIVE prints within ±25% of their median.
// Falls of any size are accepted once confirmed (v1 rejected anything below 0.2× the last level for ever, hiding genuine 90% crashes).
// A rise of more than 20× in one step needs 6 consecutive consistent prints (protection against clusters of bad prints, e.g. AgenC).
export function confirmPath(after, p0) { const out = []; let pc = p0; const ok = (a) => { const c = med(a); return a.every((v) => v >= c * 0.75 && v <= c * 1.25) ? c : null; };
  for (let i = 2; i < after.length; i++) { const c = ok([after[i - 2][1], after[i - 1][1], after[i][1]]); if (c == null) continue;
    if (pc && c > pc * 20) { if (i < 5) continue; const c6 = ok(after.slice(i - 5, i + 1).map((x) => x[1])); if (c6 == null) continue; }
    pc = c; out.push([after[i][0], c]); } return out; }
export async function loadCoin(mint, t) {
  const info = SF[mint]; if (!info || info.err) return { coverage: "error" }; let src = HF, meta = info, lifetime = !info.capped;
  if (info.capped) { if (SR[mint] && !SR[mint].err) { src = HR; meta = SR[mint]; } else return { coverage: "capped-no-recap" } }
  const f = `${src}/ev/${mint}.jsonl`; if (!existsSync(f)) return { coverage: "no-file" }; const fill = t.fillT;
  const R = []; for await (const l of createInterface({ input: createReadStream(f), crlfDelay: Infinity })) { if (!l) continue; try { R.push(JSON.parse(l)); } catch {} }
  R.sort((a, b) => a.s - b.s || a.i - b.i);
  const startOK = !meta.capped && (meta.from ?? 0) <= fill - 300e3, endOK = !meta.capped && (meta.to ?? 0) >= fill + SIXH - 60e3;
  const pool = (o) => isProgram(o);
  const px = []; for (const r of R) for (const [o, pre, post, sol, sg] of r.ev) { if (pool(o) || o === ME || !sg || sol == null) continue; const dt = post - pre; if (!dt || Math.abs(sol) < 0.05 || (dt > 0) !== (sol < 0)) continue; px.push([r.t, Math.abs(sol) / Math.abs(dt)]); }
  const p0 = med(px.filter((p) => p[0] < fill).slice(-7).map((p) => p[1]));
  const path = []; let peak = 0, tPeak = null; if (p0) { let pc = p0; const after = px.filter((p) => p[0] >= fill && p[0] <= fill + SIXH);
    for (const [tt, c] of confirmPath(after, p0)) { path.push([tt - fill, c / p0]); if (c > peak) { peak = c; tPeak = tt; } } }
  const coverage = !startOK ? "start-unproven" : !endOK ? "end-unproven" : !p0 ? "no-price" : !peak ? "no-confirmed-peak" : "ok";
  const cr = CRE[mint]; const creator = cr && !cr.err ? cr.payer : null;
  return { R, fill, meta, lifetime, src, pool, px, p0, path, coverage, reach: coverage === "ok" ? peak / p0 : null, tPeak, creator, creatorVerified: !!cr?.verified };
}
// FUNDING as of an event time. funders2.json gives, per wallet, first-ever inflow (f0,t0) and latest inflow before its earliest observed
// buy (fr,tr). Fan-out is counted AS OF the event (only fundings dated ≤ event); retro=true uses the whole dataset (kept separately).
// F3 (optional, funders3.json "wallet|mint" → latest funder as of THAT buy) replaces the latest-funder pair when present.
export const fundOf = (FU, F3, w, mint) => { const v = FU[w], x = F3 && mint ? F3[w + "|" + mint] : null; if (!v && !x) return null; if (!x || !x.ok) return v; return { ...(v || { ok: true }), fr: x.fr, tr: x.tr, ok: (v ? v.ok : true) && x.ok }; };
export function funding(FU, HUB, retro = false, F3 = null) {
  const times = new Map(), addT = (w, f, t) => { if (!f || !t) return; if (!times.has(f)) times.set(f, new Map()); const m = times.get(f); m.set(w, Math.min(m.get(w) ?? Infinity, t)); };
  for (const [w, v] of Object.entries(FU)) { addT(w, v.f0, v.t0); addT(w, v.fr, v.tr); } if (F3) for (const [k, x] of Object.entries(F3)) addT(k.split("|")[0], x.fr, x.tr);
  const sorted = new Map([...times].map(([f, m]) => [f, [...m.values()].sort((a, b) => a - b)]));
  const fanAt = (f, t) => { const a = sorted.get(f); if (!a) return 0; if (retro) return a.length; let lo = 0, hi = a.length; while (lo < hi) { const m = (lo + hi) >> 1; if (a[m] <= t) lo = m + 1; else hi = m; } return lo; };
  // class: private | hub | program-only | unknown | failed ; key = private funder used for grouping (null otherwise)
  return (w, t, mint) => { const v = fundOf(FU, F3, w, mint); if (!v || !v.ok) return { cls: "failed", keys: [] };
    const cand = [[v.fr, v.tr], [v.f0, v.t0]].filter(([f, ft]) => f && ft && ft <= t); if (!cand.length) return { cls: "unknown", keys: [] };
    const wal = cand.filter(([f]) => !isProgram(f)); if (!wal.length) return { cls: "program-only", keys: [] };
    const priv = wal.filter(([f]) => fanAt(f, t) <= HUB).map(([f]) => f); return priv.length ? { cls: "private", keys: [...new Set(priv)] } : { cls: "hub", keys: [] }; }; }
