// READ-ONLY (14 Dec 10:27 owner: independent check of ChatGPT's review). Every real trade from trades.jsonl.
import { readFileSync } from "node:fs"; const say = console.log;
const T = readFileSync("/root/burst/data/trades.jsonl", "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter((t) => t && !t.paper && Number.isFinite(Number(t.pnl)));
const ageH = (t) => (t.created ? ((t.fillT || t.t) - t.created) / 3600e3 : null), sum = (a) => a.reduce((s, t) => s + Number(t.pnl), 0);
const line = (n, a) => say(`${n.padEnd(26)} ${String(a.length).padStart(4)} trades · ${String(a.filter((t) => t.pnl > 0).length).padStart(3)} won (${a.length ? Math.round(100 * a.filter((t) => t.pnl > 0).length / a.length) : 0}%) · net ${sum(a) >= 0 ? "+" : ""}${sum(a).toFixed(4)} SOL`);
say(`all real trades: ${T.length}`); line("ALL", T);
const B = [["under 30 min", (h) => h < 0.5], ["30 min–6 h", (h) => h >= 0.5 && h < 6], ["6–24 h", (h) => h >= 6 && h < 24], ["1–7 days", (h) => h >= 24 && h < 168], ["7 days+", (h) => h >= 168], ["age unknown", (h) => h == null]];
say("\nBY AGE"); for (const [n, f] of B) line(n, T.filter((t) => f(ageH(t))));
const top = [...T].sort((a, b) => b.pnl - a.pnl)[0]; say(`\nbiggest single win: ${top.sym} ${top.pnl.toFixed(4)} SOL, age ${ageH(top)?.toFixed(1)} h`);
line("30 min–24 h without it", T.filter((t) => t !== top && ageH(t) >= 0.5 && ageH(t) < 24));
say("\nBY BOOK"); const bk = new Map(); for (const t of T) { const k = t.signal?.book || "classic/old"; bk.set(k, [...(bk.get(k) || []), t]); } for (const [k, a] of bk) line(k, a);
say("\nREPEAT BUYS (2nd+ buy of same coin)"); const seen = new Set(), rep = []; for (const t of [...T].sort((a, b) => a.t - b.t)) { if (seen.has(t.mint)) rep.push(t); seen.add(t.mint); }
line("repeat, under 24 h", rep.filter((t) => ageH(t) < 24)); line("repeat, 24 h+", rep.filter((t) => ageH(t) >= 24));
say("\nLOSSES WORSE THAN −35%"); const big = T.filter((t) => Number(t.pct) < -35); line("all", big);
let gap = 0, n = 0; for (const t of big) if (t.exitRef && t.sellPrice && t.entry) { n++; if (t.sellPrice < t.exitRef * 0.85) gap++; } say(`of these, sale price >15% under the price when the bot decided to sell: ${gap} of ${n}`);
say("\nWHY SOLD"); const w = new Map(); for (const t of T) { const k = String(t.why || "?").replace(/\d+%/, "N%").slice(0, 30); w.set(k, [...(w.get(k) || []), t]); } for (const [k, a] of w) line(k, a);
say("\nHIGH WHILE HELD vs RESULT (trades with t.high)"); const H = T.filter((t) => t.high && t.entry); line("reached 1.5x+", H.filter((t) => t.high >= t.entry * 1.5)); line("reached 1.5x+ but lost", H.filter((t) => t.high >= t.entry * 1.5 && t.pnl < 0)); line("reached 2x+", H.filter((t) => t.high >= t.entry * 2));
