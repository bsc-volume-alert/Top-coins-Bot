// Owner 10 Dec 2026 18:08 UK: "the old bot should be off because there's no trading… we're doing with the old bot". Turns the OLD bot's REAL
// trading off (LIVE=0 in its settings file — the switch its own code documents) and restarts it, so its paper/Twitter pages keep running.
// Touches nothing else; prints no keys or values. usage: node jd_liveoff.mjs <database (unused)>
import { execSync } from "node:child_process"; import { readFileSync, writeFileSync, copyFileSync } from "node:fs";
const sh = (c, t = 40000) => { try { return execSync(c, { encoding: "utf8", timeout: t, stdio: ["ignore", "pipe", "pipe"] }); } catch (e) { return "ERR " + String(e.stderr || e.message).slice(0, 200); } };
const F = "/root/older/.env"; console.log("time " + new Date().toISOString());
const lines = () => sh("tail -4000 /root/.pm2/logs/older-out.log | grep -a -E '\\[live\\]' | tail -6").split("\n").map((l) => l.replace(/api-key=\S+/g, "").slice(0, 220)).join(" | ");
console.log("before: " + lines());
let pmLive; try { pmLive = JSON.parse(sh("pm2 jlist")).find((p) => p.name === "older")?.pm2_env?.LIVE; } catch {} console.log("LIVE in pm2's own settings: " + (pmLive === undefined ? "not set" : JSON.stringify(pmLive)));
let t = readFileSync(F, "utf8"); copyFileSync(F, F + ".bak-liveoff"); const had = t.match(/^\s*LIVE\s*=\s*(\S*)/m); console.log("LIVE in the settings file before: " + (had ? had[1] : "not set"));
t = had ? t.replace(/^\s*LIVE\s*=.*$/m, "LIVE=0") : t.replace(/\n*$/, "\nLIVE=0\n"); writeFileSync(F, t); console.log("settings file: LIVE=0 written (copy of the old file kept beside it)");
console.log("restart older: " + (sh(pmLive !== undefined ? "LIVE=0 pm2 restart older --update-env" : "pm2 restart older").startsWith("ERR") ? "FAILED" : "ok"));
await new Promise((r) => setTimeout(r, 30000)); console.log("after: " + lines());
console.log("old bot page (8793): HTTP " + sh(`curl -s -m 8 -o /dev/null -w '%{http_code}' "localhost:8793/?k=$(cat /root/jd/.key)"`)); console.log("jd health: " + sh("curl -s -m 5 localhost:8792/health"));
try { console.log("pm2: " + JSON.parse(sh("pm2 jlist")).map((p) => `${p.name}=${p.pm2_env?.status}(${Math.round((p.monit?.memory || 0) / 1e6)}MB,restarts ${p.pm2_env?.restart_time})`).join(" · ")); } catch {}
