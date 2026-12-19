// READ-ONLY: every real trade since a time (default 2.2 start 18 Dec 23:00 UK) with its signal, entry, exit and after-sale data, plus grouped results.
import { readFileSync } from "node:fs";
const D = "/root/burst/data/", rd = (f) => { try { return readFileSync(D + f, "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean); } catch { return []; } };
const FROM = Date.parse("2026-12-18T23:00:00Z"), USD = 60;
const AM = new Map(); for (const x of rd("aftermath.jsonl")) AM.set(x.id, x); try { for (const x of JSON.parse(readFileSync(D + "aftermath-live.json", "utf8")).records || []) AM.set(x.id, x); } catch {}
const T = rd("trades.jsonl").filter((t) => !t.paper && (t.fillT || t.t) >= FROM && Number.isFinite(Number(t.pnl)));
const uk = (t) => new Date(t).toLocaleTimeString("en-GB", { timeZone: "Europe/London", hour: "2-digit", minute: "2-digit" });
const kind = (w) => /Book A 2-min/.test(w) ? "A 2-min price" : /2-min check|2-min demand/.test(w) ? "2-min wallets" : /new buyers/.test(w) ? "new buyers dried up" : /no trades/.test(w) ? "quiet 180 s" : /below our buy|stop/.test(w) ? "stop-loss" : /from its high|trail/.test(w) ? "trailing stop" : "other";
console.log("time|coin|exitbook|buybook|ageH|mcapK|buyers|netSOL|move%|heldMin|highHeld|soldX|pnl|why|afterHigh|after1h");
for (const t of T) { const e = Number(t.entry), sx = Number(t.sellPrice ?? t.sold ?? t.exit) / e, am = AM.get(t.id || t.buySig), a = am?.after, ageH = t.created && t.fillT ? (t.fillT - t.created) / 3600e3 : null, s = t.signal || {};
  console.log([uk(t.fillT || t.t), t.sym || t.mint.slice(0, 6), t.xb || "-", s.book || "-", ageH == null ? "" : ageH.toFixed(1), Math.round(e * USD / 1000), s.buyers ?? "", s.net != null ? Number(s.net).toFixed(1) : "", s.move != null ? Math.round(s.move * 100) : "", t.exitT && t.fillT ? ((t.exitT - t.fillT) / 60e3).toFixed(1) : "", t.high ? (t.high / e).toFixed(2) : "", sx.toFixed(2), Number(t.pnl).toFixed(4), kind(t.why || ""), a?.confHigh ? (a.confHigh / e).toFixed(2) : "", a?.checks?.["1h"]?.p ? (a.checks["1h"].p / e).toFixed(2) : ""].join("|")); }
const grp = (name, f) => { const g = {}; for (const t of T) { const k = f(t); (g[k] ||= []).push(Number(t.pnl)); } console.log("\n" + name); for (const [k, v] of Object.entries(g).sort()) console.log(`  ${k}: ${v.length} trades · ${v.filter((x) => x > 0).length} won · net ${v.reduce((a, b) => a + b, 0).toFixed(4)}`); };
grp("BY EXIT BOOK", (t) => t.xb || "-"); grp("BY BUY BOOK", (t) => t.signal?.book || "-"); grp("BY EXIT REASON", (t) => kind(t.why || ""));
grp("BY ENTRY MARKET CAP", (t) => { const k = Number(t.entry) * USD / 1000; return k < 30 ? "a <$30K" : k < 100 ? "b $30–100K" : k < 300 ? "c $100–300K" : "d $300K+"; });
grp("BY COIN AGE", (t) => { const h = t.created && t.fillT ? (t.fillT - t.created) / 3600e3 : null; return h == null ? "unknown" : h < 2 ? "a <2 h" : h < 12 ? "b 2–12 h" : h < 48 ? "c 12–48 h" : "d 2 d+"; });
grp("BY HOUR (UK)", (t) => { const h = Number(uk(t.fillT || t.t).slice(0, 2)); return h < 6 ? "a 00–06" : h < 12 ? "b 06–12" : h < 18 ? "c 12–18" : "d 18–24"; });
grp("BY HIGH WHILE HELD", (t) => { const x = Number(t.high) / Number(t.entry); return x < 1.05 ? "a never above 1.05×" : x < 1.3 ? "b 1.05–1.3×" : x < 2 ? "c 1.3–2×" : "d 2×+"; });
