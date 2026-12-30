// READ-ONLY (owner 15 Dec 14:12: "we maintain the price after we sold… how high it's gone… is that accurately priced?").
// For each real trade today: price we sold at, highest seen by OUR feed after the sale (30 min and 6 h windows), and the highest from GMGN's own 5-minute
// candles (buy → 6 h after sale, all trades on the coin, saved by the viewer in highs.json). Both sources are compared; disagreement over 15% is flagged.
import { readFileSync } from "node:fs"; const D = "/root/burst/data/", rd = (f) => { try { return readFileSync(D + f, "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean); } catch { return []; } };
const day = Date.parse(new Date().toISOString().slice(0, 10) + "T00:00:00Z"), T = rd("trades.jsonl").filter((t) => !t.paper && (t.exitT || t.t) >= day);
console.log("trade fields:", Object.keys(T.at(-1) || {}).join(","));
let HI = {}; try { HI = JSON.parse(readFileSync("/root/burst-view/highs.json", "utf8")); } catch {} let live = {}; try { live = JSON.parse(readFileSync(D + "after-live.json", "utf8")); } catch {}
const A30 = new Map(), A6 = new Map(); for (const a of rd("after.jsonl")) A30.set(a.mint + ":" + a.closedT, a); for (const a of live.after || []) A30.set(a.mint + ":" + a.closedT, a); for (const a of rd("after6h.jsonl")) A6.set(a.mint + ":" + a.closedT, a); for (const a of live.after6 || []) A6.set(a.mint + ":" + a.closedT, a);
const near = (M, t) => { let best = null; for (const [k, a] of M) if (k.startsWith(t.mint + ":") && Math.abs(a.closedT - t.exitT) < 120e3) best = a; return best; };
const rows = []; for (const t of T) { const sold = t.sellPrice ?? t.sold ?? t.exit ?? null, a30 = near(A30, t), a6 = near(A6, t), g = HI[t.id || t.buySig]?.v ?? null, f6 = a6?.max ?? null; rows.push({ t, sold, f30: a30?.max ?? null, f6, g, r: g && f6 ? g / f6 : null }); }
const rs = rows.map((x) => x.r).filter(Boolean).sort((a, b) => a - b), med = rs[Math.floor(rs.length / 2)] || null;
console.log(`real trades today ${T.length} · GMGN high saved for ${rows.filter((x) => x.g).length} · feed 6 h high for ${rows.filter((x) => x.f6).length} · GMGN$/feed-SOL median ${med?.toFixed(2)} (= SOL price if both agree)`);
let bad = 0; for (const x of rows) { const dev = x.r && med ? x.r / med - 1 : null; if (dev != null && Math.abs(dev) > 0.15) bad++;
  console.log(`${new Date(x.t.exitT || x.t.t).toISOString().slice(11, 16)} ${(x.t.sym || x.t.mint.slice(0, 6)).slice(0, 12).padEnd(12)} sold ${x.sold?.toFixed?.(0) ?? "?"} · feed high 30m ${x.f30?.toFixed(0) ?? "-"} · feed high 6h ${x.f6?.toFixed(0) ?? "-"} · GMGN high $${x.g ? Math.round(x.g / 1000) + "K" : "-"} · after-sale x${x.sold && x.f6 ? (x.f6 / x.sold).toFixed(2) : "-"} · ${dev == null ? "no compare" : Math.abs(dev) > 0.15 ? "DISAGREE " + (dev * 100).toFixed(0) + "%" : "agree " + (dev * 100).toFixed(0) + "%"}`); }
console.log(`disagreements over 15%: ${bad} of ${rs.length}`);
