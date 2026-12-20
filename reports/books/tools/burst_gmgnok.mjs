// READ-ONLY (20 Dec 2026): is GMGN answering? Streams the recorder file (no whole-file read) and counts GMGN rows and live filter
// decisions in the last N minutes (default 60). Prints counts and short error labels only — never a key, URL or header.
// usage: node burst_gmgnok.mjs <db> [minutes]
import { createReadStream, existsSync } from "node:fs"; import { createInterface } from "node:readline";
const MIN = Number(process.argv[3]) || 60, FROM = Date.now() - MIN * 60e3, F = "/root/burst/data/record.jsonl";
if (!existsSync(F)) { console.log("no recorder file"); process.exit(0); }
const clean = (e) => String(e).replace(/https?:\S+/g, "[url]").replace(/[A-Za-z0-9_-]{24,}/g, "[…]").slice(0, 60);
let g = 0, gErr = 0, lastOk = 0, lastAny = 0, fl = 0; const errs = new Map(), why = new Map();
for await (const l of createInterface({ input: createReadStream(F), crlfDelay: Infinity })) { if (!l.includes('"kind":"gmgn"') && !l.includes('"kind":"filter"')) continue; let r; try { r = JSON.parse(l); } catch { continue; } if (!(r.t >= FROM)) { if (r.kind === "gmgn" && !r.err && r.t > lastOk) lastOk = r.t; continue; }
  if (r.kind === "gmgn") { g++; lastAny = Math.max(lastAny, r.t); if (r.err) { gErr++; const k = clean(r.err); errs.set(k, (errs.get(k) || 0) + 1); } else lastOk = Math.max(lastOk, r.t); }
  else { fl++; const k = clean(r.why || r.code || r.result || "?"); why.set(k, (why.get(k) || 0) + 1); } }
const hm = (t) => (t ? new Date(t).toISOString().slice(11, 16) + " UTC" : "never");
console.log(`GMGN last ${MIN} min: recorder readings ${g} (failed ${gErr}) · last good reading ${hm(lastOk)} · last reading of any kind ${hm(lastAny)} · live filter decisions ${fl}`);
if (errs.size) console.log("  failures: " + [...errs].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, n]) => `${k} ×${n}`).join(" · "));
if (why.size) console.log("  filter decisions: " + [...why].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, n]) => `${k} ×${n}`).join(" · "));
console.log(g === 0 ? "  NOTE: no recorder readings in the window — the recorder reads GMGN only around buys/signals it tracks; with buying off this can be normal." : gErr / g > 0.5 ? "  VERDICT: GMGN is mostly failing." : "  VERDICT: GMGN is answering.");
