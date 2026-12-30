// EXIT GRID v3 (19 Dec 2026 01:40, owner + ChatGPT 01:30) — read-only. Replays EVERY real trade that has recorded prints (data/path.jsonl:
// trades ≥0.05 SOL from the fill to 30 min after our sale; recording began 13 Dec) through the LIVE release's own selling engine, with
// inactivity exit Q s (30/60/90/180) × emergency stop S below our buy (35/50/65/80%, applied to big AND small coins).
// Everything else is the current live selling: 35% trailing from 3× (from 2× for Book B), Book A's 2-min check, 2-min wallet check passed.
// The "new buyers dried up" exit can't be replayed (it needs who-is-new data the prints don't keep): for trades the real bot sold that way,
// the sale happens when and where it really did, in every variant. Sales fill 2 s after the decision at the next recorded print.
// Costs are calibrated per trade from the real result. If a variant still holds when the recording stops, it is valued at the last price
// and counted as "no data". The CURRENT row (180 s / 65%) is a replay too, so compare variants with that row, not with the real figure.
import { readFileSync, createReadStream } from "node:fs"; import { createInterface } from "node:readline";
const D = "/root/burst", DATA = D + "/data", sha = readFileSync(D + "/COMMIT", "utf8").trim(), { Burst, LIVE_EXIT } = await import(`${D}/releases/${sha}/engine.mjs`);
const T = readFileSync(DATA + "/trades.jsonl", "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } })
  .filter((t) => t && !t.paper && Number(t.entry) > 0 && Number.isFinite(Number(t.pnl)) && Number(t.sellPrice ?? t.sold ?? t.exit) > 0 && (t.fillT || t.t));
const mints = new Set(T.map((t) => t.mint)), P = new Map();
{ const rl = createInterface({ input: createReadStream(DATA + "/path.jsonl"), crlfDelay: Infinity }); for await (const l of rl) { if (!l.includes('"mint"')) continue; let x; try { x = JSON.parse(l); } catch { continue; } if (!mints.has(x.mint) || !(x.price > 0)) continue; (P.get(x.mint) || P.set(x.mint, []).get(x.mint)).push(x); } }
for (const a of P.values()) a.sort((x, y) => (x.ev ?? x.t) - (y.ev ?? y.t) || x.slot - y.slot || (x.idx ?? 0) - (y.idx ?? 0));
const NB = /new buyers|2-min check: only|hand|manual|owner sold/i;
function run(t, Q, S) {
  const f = t.fillT || t.t, e0 = Number(t.entry), pr = (P.get(t.mint) || []).filter((x) => (x.ev ?? x.t) >= f), ev = []; let cur = f;
  const e = new Burst({ cfg: { ...LIVE_EXIT, nb: false, demand: false, quietMs: Q * 1000, floorStop: S, smallFloor: S }, onSell: (p, why) => ev.push({ why, t: cur }), onLog: () => {} });
  e.pos = { mint: t.mint, sig: { book: t.signal?.book || "momentum" }, entry: e0, fillT: f, sinceFill: 0, px: [], last: e0, high: e0, opened: f, lastPrintT: f, xb: t.xb === "A" || t.xb === "B" ? t.xb : null, ck: { w: new Set(Array.from({ length: 12 }, (_, i) => "w" + i)), sol: 20 } };
  const nb = NB.test(t.why || "") && t.exitT, fill = (i, td) => { const q = pr.slice(i).find((x) => (x.ev ?? x.t) >= td + 2000); return (q || pr[pr.length - 1] || { price: e0 }).price / e0; };
  let lastT = f;
  for (let i = 0; i < pr.length; i++) { const x = pr[i], tt = x.ev ?? x.t;
    for (const ck of [lastT + Q * 1000, f + 120e3].sort((a, b) => a - b)) if (ck > lastT && ck <= tt) { cur = ck; e.tick(ck); if (ev.length) return { x: e.pos?.last != null && /no trades/.test(ev[0].why) ? e.pos.last / e0 : fill(i, ck), why: ev[0].why, i }; }
    if (nb && tt >= t.exitT) return { x: Number(t.sellPrice ?? t.sold ?? t.exit) / e0, why: "real: " + t.why, i };
    cur = tt; e.mark({ mint: t.mint, sol: x.sol, price: x.price, owner: x.owner, buy: x.buy, t: tt, slot: x.slot, index: x.idx ?? 0 }, tt); lastT = tt;
    if (ev.length) return { x: fill(i + 1, tt), why: ev[0].why, i: i + 1 }; }
  if (nb) return { x: Number(t.sellPrice ?? t.sold ?? t.exit) / e0, why: "real: " + t.why, i: pr.length };
  return { x: (pr.length ? pr[pr.length - 1].price : e0) / e0, why: "no data", i: pr.length }; }
const Qs = [30, 60, 90, 180], Ss = [0.35, 0.5, 0.65, 0.8], R = {}; let n = 0, real = 0;
const cls = (w) => /no trades/.test(w) ? "quiet" : /below our buy|stop \d+%/.test(w) ? "stop" : /trail|from its high/.test(w) ? "trail" : /Book A/.test(w) ? "bookA" : /^real/.test(w) ? "nb" : w === "no data" ? "nodata" : "other";
for (const t of T) { const pr = P.get(t.mint) || []; if (!pr.some((x) => (x.ev ?? x.t) >= (t.fillT || t.t))) continue; n++; real += Number(t.pnl);
  const spent = Number(t.spent) > 0 ? Number(t.spent) : 0.05, rx = Number(t.sellPrice ?? t.sold ?? t.exit) / Number(t.entry), k = (Number(t.pnl) + spent) / rx;
  for (const Q of Qs) for (const S of Ss) { const key = `${Q}s/${Math.round(S * 100)}%`, r = run(t, Q, S), v = k * r.x - spent, prs = pr.filter((x) => (x.ev ?? x.t) >= (t.fillT || t.t)), later = prs.slice(r.i).reduce((m, x) => Math.max(m, x.price), 0) / Number(t.entry);
    const o = (R[key] ||= { net: 0, won: 0, c: {}, lost3: 0, lost5: 0, lost10: 0, worst: 0, big: 0 }); o.net += v; if (v > 0) o.won++; const c = cls(r.why); o.c[c] = (o.c[c] || 0) + 1; o.worst = Math.min(o.worst, v); if (v <= -0.03) o.big++;
    if (r.x < 3 && later >= 3) o.lost3++; if (r.x < 5 && later >= 5) o.lost5++; if (r.x < 10 && later >= 10) o.lost10++; } }
console.log(`EXIT GRID v3 · ${n} real trades with recorded prints (13 Dec → now) · real result on them ${real.toFixed(4)} SOL · engine ${sha.slice(0, 7)}`);
console.log("quiet/stop |   net SOL | won | losses ≥0.03 | worst   | exits: quiet stop trail bookA nb other nodata | sold before a later 3x/5x/10x");
for (const [k, o] of Object.entries(R)) console.log(`${k.padEnd(9)} | ${(o.net >= 0 ? "+" : "") + o.net.toFixed(4).padStart(8)} | ${String(o.won).padStart(3)} | ${String(o.big).padStart(12)} | ${o.worst.toFixed(4)} | ${["quiet", "stop", "trail", "bookA", "nb", "other", "nodata"].map((c) => String(o.c[c] || 0).padStart(4)).join(" ")} | ${o.lost3}/${o.lost5}/${o.lost10}`);
console.log("Compare each row with 180s/65% (today's rule, replayed the same way). Trades before 17 Dec had other exit rules; here they all get today's rules.");
