// READ-ONLY: for every real trade since the 2.2 start (18 Dec 23:00 UK), the highest CONFIRMED price after our sale (per buy, up to 6 h)
// against OUR BUY, with the 1 h / 6 h checkpoints, from the bot's own aftermath records.
import { readFileSync } from "node:fs";
const D = "/root/burst/data/", rd = (f) => { try { return readFileSync(D + f, "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean); } catch { return []; } };
const AM = new Map(); for (const x of rd("aftermath.jsonl")) AM.set(x.id, x); try { for (const x of JSON.parse(readFileSync(D + "aftermath-live.json", "utf8")).records || []) AM.set(x.id, x); } catch {}
const uk = (t) => t ? new Date(t).toLocaleTimeString("en-GB", { timeZone: "Europe/London", hour: "2-digit", minute: "2-digit" }) : "—";
for (const t of rd("trades.jsonl").filter((t) => !t.paper && (t.fillT || t.t) >= Date.parse("2026-12-18T23:00:00Z"))) { const am = AM.get(t.id || t.buySig), a = am?.after, e = Number(t.entry), sx = Number(t.sellPrice ?? t.sold ?? t.exit) / e, c = a?.checks || {};
  const x = (p) => (p > 0 ? (p / e).toFixed(2) + "×" : "—");
  console.log(`${(t.sym || t.mint.slice(0, 6)).padEnd(11).slice(0, 11)} ${t.xb || "-"} sold ${uk(t.exitT)} at ${sx.toFixed(2)}× · ${Number(t.pnl) >= 0 ? "+" : ""}${Number(t.pnl).toFixed(4)} · after sale: 1h ${x(c["1h"]?.p)} · 6h ${x(c["6h"]?.p)} · highest ${x(a?.confHigh)}${a?.confHighT && am?.exitT ? " (" + Math.round((a.confHighT - am.exitT) / 60e3) + " min after)" : ""} · ${am?.quality || "no record"} · ${String(t.why || "").slice(0, 45)}`); }
