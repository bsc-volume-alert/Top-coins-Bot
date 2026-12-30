// READ-ONLY (12 Dec 2026: the New-follows row for XMAS showed no contract address, so the coin could not be read):
// print the newest follow events the X watch has saved (xwatch.json → ev), with every field of each event, so the contract address of a followed coin can be seen.
// Reads one file; no key, no network; changes nothing. usage: node montra_xev.mjs DB [how many, default 6]
import { readFileSync } from "node:fs";
process.on("uncaughtException", (e) => { console.log("error:", String(e?.message || e).slice(0, 120)); process.exit(0); });
const DIR = "/root/montra-data", n = Math.min(30, +process.argv[3] || 6);
let S = null; try { S = JSON.parse(readFileSync(`${DIR}/xwatch.json`, "utf8")); } catch { console.log("xwatch.json not readable"); process.exit(0); }
const ev = Array.isArray(S.ev) ? S.ev : []; console.log(`follow events saved: ${ev.length} · showing the newest ${Math.min(n, ev.length)}`);
const uk = (t) => new Date((t > 2e10 ? t : t * 1000)).toLocaleString("en-GB", { timeZone: "Europe/London", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
for (const e of ev.slice().sort((a, b) => (b.t || 0) - (a.t || 0)).slice(0, n)) {
  const o = {}; for (const [k, v] of Object.entries(e)) o[k] = typeof v === "string" ? v.slice(0, 140) : (v && typeof v === "object" ? JSON.stringify(v).slice(0, 140) : v);
  console.log(`\n${e.t ? uk(e.t) : "?"} UK`); for (const [k, v] of Object.entries(o)) console.log(`  ${k}: ${v}`);
}
