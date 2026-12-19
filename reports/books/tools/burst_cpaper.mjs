// BOOK C PAPER (owner 18 Dec 23:52: "paper trade for C… realistic… side by side, add the coins already done").
// Book C is switched OFF for real money. This replays every REAL 2.2 exit-book buy (A or B) as if it had been Book C, on the SAME coin,
// SAME buy, SAME recorded trades (data/path.jsonl: every print ≥0.05 SOL from the fill to 30 min after our sale), with the live release's
// own selling engine (XB_ON.C switched on in this process only — the bot is never touched).
// Realism:
//  · price exits (65% stop, 35% trailing from 3×, 25% at the first 2×) are decided by the engine on the recorded prints;
//  · every sale fills 2 s after the decision, at the first recorded print from then (the price we would really have got, roughly);
//  · exits the replay can't see (new buyers dried up, quiet coin, 2-min wallet check, demand) happen when the REAL bot sold, at the real
//    sale price — Book A's 2-min rule and Book B's 2× trail are NOT applied (C doesn't have them);
//  · costs are calibrated per trade from the real result: what our coins really fetched per 1.00× of price, so fees, slippage and rent
//    are the same as the real trade; the extra 25% sale pays one more network + priority fee (0.0002 SOL);
//  · if C would still hold when the recording stops (30 min after our real sale), it is valued at the last price and marked "open (paper)".
// usage: node burst_cpaper.mjs <db> [install]   install → copies itself to /root/burst-view/ (the website runs it every 2 minutes)
import { readFileSync, writeFileSync, renameSync, readdirSync, copyFileSync, mkdirSync, createReadStream } from "node:fs";
import { createInterface } from "node:readline"; import { fileURLToPath } from "node:url";
if (process.argv[3] === "install") { mkdirSync("/root/burst-view", { recursive: true }); copyFileSync(fileURLToPath(import.meta.url), "/root/burst-view/burst_cpaper.mjs"); console.log("installed /root/burst-view/burst_cpaper.mjs"); }
const D = "/root/burst", DATA = D + "/data", sha = readFileSync(D + "/COMMIT", "utf8").trim(), REL = `${D}/releases/${sha}/`;
const { Burst, LIVE_EXIT } = await import(REL + "engine.mjs"), XBM = await import(REL + "xbook.mjs");
if (XBM.XB_ON) XBM.XB_ON.C = true; /* this process only */
const LAT = 2000, PART_FEE = 0.0002, rd = (f) => { try { return readFileSync(DATA + "/" + f, "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean); } catch { return []; } };
const T = rd("trades.jsonl").filter((t) => !t.paper && t.xb && Number.isFinite(Number(t.pnl)) && Number(t.entry) > 0);
let open = []; try { open = readdirSync(DATA).filter((f) => /^position(-\d+)?\.json$/.test(f)).map((f) => { try { return JSON.parse(readFileSync(DATA + "/" + f, "utf8")); } catch { return null; } }).filter((p) => p && p.xb && p.mint && Number(p.entry) > 0); } catch {}
const want = new Map(); for (const t of T) for (const k of [t.id, t.buySig]) if (k) want.set(k, t.mint); for (const p of open) for (const k of [p.id, p.buySig]) if (k) want.set(k, p.mint);
const mints = new Set([...T.map((t) => t.mint), ...open.map((p) => p.mint)]), P = new Map();
{ const rl = createInterface({ input: createReadStream(DATA + "/path.jsonl"), crlfDelay: Infinity }); for await (const l of rl) { if (!l.includes('"mint"')) continue; let x; try { x = JSON.parse(l); } catch { continue; } if (!mints.has(x.mint) || !(x.price > 0)) continue; const k = want.has(x.id) ? x.id : x.mint; (P.get(k) || P.set(k, []).get(k)).push(x); } }
const nonPrice = (why) => /new buyers|quiet|no trades|2-min (wallet|check:? only)|demand|wallets? \/|selling .*over buying|hand|manual|restart/i.test(why || "") && !/Book A/.test(why || "");
function replay(b, realExitT, realRatio, realWhy) {
  const pr = (P.get(b.id) || P.get(b.buySig) || P.get(b.mint) || []).filter((x) => (x.ev ?? x.t) >= b.fillT).sort((x, y) => (x.ev ?? x.t) - (y.ev ?? y.t) || (x.slot - y.slot) || (x.idx - y.idx));
  const ev = []; const e = new Burst({ cfg: { ...LIVE_EXIT, nb: false, demand: false, quietMs: 0, smallCapSol: 0 }, onSell: (p, why) => ev.push({ k: "exit", why, t: cur }), onLog: () => {} });
  e.onPart = () => ev.push({ k: "part", t: cur });
  e.pos = { mint: b.mint, sig: { book: b.signal?.book || b.book || "momentum" }, entry: Number(b.entry), fillT: b.fillT, sinceFill: 0, px: [], last: Number(b.entry), high: Number(b.entry), opened: b.fillT, xb: "C", ck: { w: new Set(Array.from({ length: 12 }, (_, i) => "w" + i)), sol: 20 } };
  let cur = b.fillT, part = null, exit = null; const fillAt = (t) => { const q = pr.find((x) => (x.ev ?? x.t) >= t + LAT); return q ? q.price : pr.length ? pr[pr.length - 1].price : null; };
  for (const x of pr) { cur = x.ev ?? x.t; if (realExitT != null && nonPrice(realWhy) && cur >= realExitT && !exit) { exit = { t: realExitT, x: realRatio, why: "same as the real sale (" + realWhy + ")" }; break; }
    e.mark({ mint: b.mint, sol: x.sol, price: x.price, owner: x.owner, buy: x.buy, t: cur, slot: x.slot, index: x.idx ?? 0 }, cur);
    for (const v of ev.splice(0)) { if (v.k === "part" && !part) { const px = fillAt(v.t); part = { t: v.t, x: px ? px / Number(b.entry) : 2 }; } if (v.k === "exit" && !exit) { const px = fillAt(v.t); exit = { t: v.t, x: px ? px / Number(b.entry) : e.pos?.last / Number(b.entry), why: v.why }; } }
    if (exit) break; }
  if (!exit && realExitT != null && nonPrice(realWhy)) exit = { t: realExitT, x: realRatio, why: "same as the real sale (" + realWhy + ")" };
  if (!exit) { const l = pr.length ? pr[pr.length - 1] : null; exit = { t: l ? l.ev ?? l.t : null, x: l ? l.price / Number(b.entry) : 1, why: "open (paper) — recording ended, valued at the last price", open: true }; }
  return { part, exit, prints: pr.length };
}
const out = [];
for (const t of T) { const spent = Number(t.spent) > 0 ? Number(t.spent) : 0.05, rr = Number(t.sellPrice ?? t.sold ?? t.exit) / Number(t.entry), k = rr > 0 ? (Number(t.pnl) + spent) / rr : null;
  const r = replay(t, t.exitT, rr, t.why || ""); const v = k == null ? null : k * ((r.part ? 0.25 * r.part.x : 0) + (r.part ? 0.75 : 1) * r.exit.x) - spent - (r.part ? PART_FEE : 0);
  out.push({ id: t.id || t.buySig, mint: t.mint, sym: t.sym || null, real: t.xb, fillT: t.fillT, realPnl: Number(t.pnl), cPnl: v == null ? null : +v.toFixed(5), part: r.part, exit: r.exit, prints: r.prints, state: r.exit.open ? "open" : "closed" }); }
for (const p of open) { const r = replay({ ...p, id: p.id || p.buySig }, null, null, ""); const spent = Number(p.spent) > 0 ? Number(p.spent) : 0.05, k = spent * 0.96; const v = k * ((r.part ? 0.25 * r.part.x : 0) + (r.part ? 0.75 : 1) * r.exit.x) - spent - (r.part ? PART_FEE : 0);
  out.push({ id: p.id || p.buySig, mint: p.mint, sym: p.sym || null, real: p.xb, fillT: p.fillT, realPnl: null, cPnl: +v.toFixed(5), part: r.part, exit: { ...r.exit, open: true, why: r.exit.open ? "open (paper) — real coin still held" : r.exit.why }, prints: r.prints, state: "open" }); }
writeFileSync(DATA + "/xb_cpaper.json.tmp", JSON.stringify({ t: Date.now(), release: sha, rows: out })); renameSync(DATA + "/xb_cpaper.json.tmp", DATA + "/xb_cpaper.json");
const cl = out.filter((x) => x.state === "closed" && x.cPnl != null), sum = (a, f) => a.reduce((s, x) => s + (Number(f(x)) || 0), 0);
console.log(`Book C paper · ${out.length} buys (${cl.length} closed, ${out.length - cl.length} open) · C net ${sum(cl, (x) => x.cPnl).toFixed(4)} SOL vs real ${sum(cl, (x) => x.realPnl).toFixed(4)} on the same buys · 25% sales ${out.filter((x) => x.part).length}`);
for (const x of out.slice(-12)) console.log(`  ${(x.sym || x.mint.slice(0, 6)).padEnd(12).slice(0, 12)} real ${x.real} ${x.realPnl == null ? "open" : x.realPnl.toFixed(4)} · C ${x.cPnl == null ? "—" : x.cPnl.toFixed(4)}${x.part ? ` · 25% at ${x.part.x.toFixed(2)}×` : ""} · ${x.exit.why.slice(0, 60)} · ${x.prints} prints`);
