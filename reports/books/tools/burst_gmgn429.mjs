// READ-ONLY (13 Dec 2026): since a UTC time, every live GMGN filter decision by code and source, per minute, plus recorder failures —
// to see whether the shared GMGN key is being throttled. usage: node burst_gmgn429.mjs <db> [fromISO-without-colons e.g. 2026-12-13T21h28]
import { readFileSync } from "node:fs"; const say = console.log, a = process.argv[3] || "2026-12-13T21h28", FROM = Date.parse(a.replace("h", ":") + ":00Z");
const R = readFileSync("/root/burst/data/record.jsonl", "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter((r) => r && r.t >= FROM);
const F = R.filter((r) => r.kind === "filter"), G = R.filter((r) => r.kind === "gmgn");
const c = {}; for (const f of F) { const k = (f.pass ? "PASS" : f.code || "threshold") + " · src " + (f.src || "?").replace(/[0-9]+ s old/, "N s old"); c[k] = (c[k] || 0) + 1; }
say(`since ${new Date(FROM).toISOString()}: filter decisions ${F.length}`); say(JSON.stringify(c, null, 1));
const ge = {}; for (const g of G) { const k = g.err ? "err " + g.err : "ok"; ge[k] = (ge[k] || 0) + 1; } say("recorder snapshots: " + JSON.stringify(ge));
const pm = {}; for (const f of F) { const m = new Date(f.t).toISOString().slice(11, 16); pm[m] = pm[m] || { n: 0, rl: 0 }; pm[m].n++; if (f.code === "rate_limit") pm[m].rl++; }
say("per minute (decisions / rate-limited): " + Object.entries(pm).map(([m, v]) => `${m} ${v.n}/${v.rl}`).join("  "));
say("distinct coins checked: " + new Set(F.map((f) => f.mint)).size);
