// EXIT GRID (19 Dec 2026, owner + ChatGPT 01:30) — read-only replay. For every real trade since the current selling rules (17 Dec 19:41 UK),
// on the bot's own recorded prints (data/path.jsonl: every trade ≥0.05 SOL from the fill to 30 min after our sale), what would happen with:
//   inactivity exit after Q s without a qualifying trade (Q = 30, 60, 90, 180) × emergency stop at S below our buy (S = 35, 50, 65, 80%).
// Model (same for every variant, so the comparison is like-for-like):
//   · price = median of the last 5 prints (as the engine); stop fires when it is at or under entry × (1 − S), sale at the NEXT print's price
//     (a gap-down is paid in full);
//   · inactivity fires Q s after the last print with nothing since; sale at the last print's price (nobody traded, so the pool hasn't moved);
//   · trailing stop 35% from 3× (2.1/A) or from 2× (B) as live; 25% at 2× not modelled (C is paper elsewhere);
//   · every other exit (new buyers dried up, 2-min wallet check, Book A 2-min check, hand sale) happens when and where the REAL bot sold;
//   · costs calibrated per trade from the real result (what our coins really fetched per 1.00× of price);
//   · if the recording ends first (30 min after the real sale), valued at the last price — counted separately as "ran out of data".
// Runner cost: for each variant, how many trades it exited BEFORE the coin's later high reached 3× / 5× / 10× our buy (from the prints).
import { readFileSync, createReadStream } from "node:fs"; import { createInterface } from "node:readline";
const DATA = "/root/burst/data", FROM = Date.parse("2026-12-17T19:41:00Z");
const T = readFileSync(DATA + "/trades.jsonl", "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } })
  .filter((t) => t && !t.paper && Number(t.entry) > 0 && Number.isFinite(Number(t.pnl)) && (t.fillT || t.t) >= FROM && Number(t.sellPrice ?? t.sold ?? t.exit) > 0);
const mints = new Set(T.map((t) => t.mint)), P = new Map();
{ const rl = createInterface({ input: createReadStream(DATA + "/path.jsonl"), crlfDelay: Infinity }); for await (const l of rl) { if (!l.includes('"mint"')) continue; let x; try { x = JSON.parse(l); } catch { continue; } if (!mints.has(x.mint) || !(x.price > 0)) continue; (P.get(x.mint) || P.set(x.mint, []).get(x.mint)).push(x); } }
for (const a of P.values()) a.sort((x, y) => (x.ev ?? x.t) - (y.ev ?? y.t) || x.slot - y.slot || (x.idx ?? 0) - (y.idx ?? 0));
const kind = (why) => /no trades for|quiet/i.test(why) ? "quiet" : /stop \d+% below|below our buy/i.test(why) ? "stop" : /trailing|fell \d+% from its high/i.test(why) ? "trail" : "other";
const Qs = [30, 60, 90, 180], Ss = [0.35, 0.5, 0.65, 0.8], med = (a) => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };
function run(t, Q, S) {
  const e = Number(t.entry), f = t.fillT || t.t, rx = Number(t.sellPrice ?? t.sold ?? t.exit) / e, rk = kind(t.why || ""), trail = t.xb === "B" ? 2 : 3;
  const pr = (P.get(t.mint) || []).filter((x) => (x.ev ?? x.t) >= f);
  let last5 = [], hi = 1, prevT = f, lastPx = e;
  for (let i = 0; i < pr.length; i++) { const x = pr[i], tt = x.ev ?? x.t;
    if (tt - prevT >= Q * 1000) return { x: lastPx / e, t: prevT + Q * 1000, why: "quiet", pr, i };
    if (rk === "other" && tt >= t.exitT) return { x: rx, t: t.exitT, why: "real", pr, i };
    last5.push(x.price); if (last5.length > 5) last5.shift(); lastPx = x.price; prevT = tt; const m = med(last5) / e; hi = Math.max(hi, m);
    if (i >= 2 && m <= 1 - S) { const n = pr[i + 1]; return { x: (n ? n.price : x.price) / e, t: tt, why: "stop", pr, i }; }
    if (i >= 2 && hi >= trail && m <= hi * 0.65) return { x: m, t: tt, why: "trail", pr, i }; }
  if (rk === "other" && t.exitT != null) return { x: rx, t: t.exitT, why: "real", pr, i: pr.length };
  return { x: lastPx / e, t: prevT, why: "ran out of data", pr, i: pr.length, end: true }; }
const res = {}; let covered = 0;
for (const t of T) { if (!(P.get(t.mint) || []).some((x) => (x.ev ?? x.t) >= (t.fillT || t.t))) continue; covered++;
  const spent = Number(t.spent) > 0 ? Number(t.spent) : 0.05, rx = Number(t.sellPrice ?? t.sold ?? t.exit) / Number(t.entry), k = (Number(t.pnl) + spent) / rx;
  for (const Q of Qs) for (const S of Ss) { const key = Q + "s/" + Math.round(S * 100) + "%", r = run(t, Q, S), v = k * r.x - spent, after = r.pr.slice(r.i).reduce((m, x) => Math.max(m, x.price), 0) / Number(t.entry);
    const o = (res[key] ||= { n: 0, net: 0, won: 0, quiet: 0, stop: 0, trail: 0, real: 0, end: 0, lost3: 0, lost5: 0, lost10: 0, worst: 0, list: [] });
    o.n++; o.net += v; if (v > 0) o.won++; o[r.why === "ran out of data" ? "end" : r.why]++; o.worst = Math.min(o.worst, v); if (r.x < 3 && after >= 3) o.lost3++; if (r.x < 5 && after >= 5) o.lost5++; if (r.x < 10 && after >= 10) o.lost10++; } }
const realNet = T.filter((t) => (P.get(t.mint) || []).some((x) => (x.ev ?? x.t) >= (t.fillT || t.t))).reduce((s, t) => s + Number(t.pnl), 0);
console.log(`EXIT GRID · ${covered} real trades since 17 Dec 19:41 UK with recorded prints (of ${T.length}) · REAL result on them ${realNet.toFixed(4)} SOL`);
console.log(`quiet/stop  |   net SOL | won  | quiet stop trail real nodata | worst  | runners sold before 3x/5x/10x`);
for (const [k, o] of Object.entries(res)) console.log(`${k.padEnd(10)}  | ${(o.net >= 0 ? "+" : "") + o.net.toFixed(4)}  | ${String(o.won).padStart(3)}  | ${[o.quiet, o.stop, o.trail, o.real, o.end].map((x) => String(x).padStart(4)).join(" ")}  | ${o.worst.toFixed(4)} | ${o.lost3}/${o.lost5}/${o.lost10}`);
console.log("model check: the 180s/65% row is the CURRENT rule — its net should sit close to the REAL result above (differences = model error).");
