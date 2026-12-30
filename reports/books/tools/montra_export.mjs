// READ-ONLY: everything the Montra recorder has for analysis — recorder status, paper-card counters, every paper position
// (POS lines) and every recorded coin with its $20K/$50K snapshots and slimmed minute looks (COIN lines). usage: node montra_export.mjs DB
import { readFileSync, existsSync, readdirSync } from "node:fs"; import { execSync } from "node:child_process";
const D = "/root/montra-data"; if (!existsSync(`${D}/state.json`)) { console.log("no state.json"); process.exit(0); }
const s = JSON.parse(readFileSync(`${D}/state.json`, "utf8")), f = (t) => (t ? new Date(t * 1000).toISOString().slice(0, 19) : "-");
let pm = "-"; try { const j = JSON.parse(execSync("pm2 jlist", { encoding: "utf8", maxBuffer: 8e6, stdio: ["ignore", "pipe", "ignore"] })).find((p) => p.name === "montra"); pm = JSON.stringify({ status: j.pm2_env.status, restarts: j.pm2_env.restart_time, upSince: new Date(j.pm2_env.pm_uptime).toISOString(), memMB: Math.round(j.monit.memory / 1048576) }); } catch {}
console.log("now", new Date().toISOString(), "saved", f(s.saved), "pm2", pm);
console.log("stats", JSON.stringify(s.stats)); console.log("cardsStart", f(s.cardsStart), "cardStats", JSON.stringify(s.cardStats || {}));
console.log("hours", JSON.stringify(s.hours || {}));
try { console.log("tracks", readdirSync(`${D}/tracks`).length, "files"); } catch { console.log("tracks none"); }
// the publisher cuts a printout at ~200 KB, so the big parts are printed gzip+base64, in slices: node montra_export.mjs DB pos | coins <from> <to>
import { gzipSync } from "node:zlib";
const what = process.argv[3] || "head", A = Number(process.argv[4] || 0), B = Number(process.argv[5] || 1e9), z = (o) => console.log("GZ " + gzipSync(Buffer.from(JSON.stringify(o))).toString("base64"));
const slim = (l) => ({ m: l.m, mc$: l.mc$, holders: l.holders, top10: l.top10, buys: l.buys, sells: l.sells, vol$: l.vol$, bundleGroups: l.bundleGroups, creatorHold: l.creatorHold });
const coins = Object.values(s.coins).sort((a, b) => a.launchT - b.launchT); console.log("coins total", coins.length, "positions total", (s.pos || []).length);
if (what === "pos") z(s.pos || []);
if (what === "coins") z(coins.slice(A, B).map((r) => ({ ...r, looks: r.looksOk && r.looks ? r.looks.map(slim) : undefined })));
