// Read-only: every real trade as one CSV line (for loss analysis): sym, book, pnl, %, why, high/entry, entry vs signal price, held s, land ms, age at buy (min),
// mc at buy, gas $, sale-test loss %, spent BNB, back BNB, then the highest price in the 1 h after the sale vs our entry. usage: node tradedump.mjs
import { readFileSync } from "node:fs"; import { DatabaseSync } from "node:sqlite"; import { DATA } from "./config.mjs";
const db = new DatabaseSync(DATA + "/bnb.db", { readOnly: true }), hi = db.prepare("SELECT MAX(price_usd) p FROM trades WHERE token=? AND ts_ms>? AND ts_ms<=? AND usd>=1");
const rows = readFileSync(DATA + "/trades.jsonl", "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
console.log("mint,sym,book,early,pnl,pct,why,hiX,entryVsSig,heldS,landMs,ageMin,mcK,gasUsd,simLoss,spentBnb,backBnb,after1hX,uk");
for (const r of rows) { const s = r.signal || {}, a = hi.get(r.mint, r.exitT, r.exitT + 3600e3)?.p;
  console.log([String(r.mint).slice(0, 10), String(r.sym || "").replace(/,/g, " "), s.book, s.early ? 1 : 0, r.pnlUsd?.toFixed(2), r.pct?.toFixed(1), String(r.why || "").replace(/,/g, " "), r.high && r.entry ? (r.high / r.entry).toFixed(2) : "", s.price && r.entry ? (r.entry / s.price).toFixed(3) : "",
    r.heldMs != null ? Math.round(r.heldMs / 1000) : "", r.landMs ?? "", r.created && r.fillT ? ((r.fillT - r.created) / 60e3).toFixed(1) : "", r.entry ? (r.entry * 1e6).toFixed(1) : "", r.gasBnb != null ? (r.gasBnb * r.bnbUsd).toFixed(3) : "", r.simLossPct?.toFixed?.(1) ?? "",
    r.spentBnb?.toFixed(5), r.backBnb?.toFixed(5), a && r.entry ? (a / r.entry).toFixed(2) : "", new Date(r.fillT || r.t).toLocaleTimeString("en-GB", { timeZone: "Europe/London" })].join(",")); }
