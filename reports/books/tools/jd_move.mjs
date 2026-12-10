// Owner 10 Dec 2026 18:01 UK: the Twitter/story project inside the old bot IS still wanted, and the Jack Duval books get their own website.
// Moves pm2 app "jd" to port 8792 (already open in the firewall), then starts "older" and "older-auto" again exactly as they were.
// Prints no keys. usage: node jd_move.mjs <database (unused)>
import { execSync } from "node:child_process";
const sh = (c, t = 40000) => { try { return execSync(c, { encoding: "utf8", timeout: t, stdio: ["ignore", "pipe", "pipe"] }); } catch (e) { return "ERR " + String(e.stderr || e.message).slice(0, 200); } };
const ok = (s) => (s.startsWith("ERR") ? "FAILED " + s : "ok"); console.log("time " + new Date().toISOString());
console.log("jd off 8793: " + ok(sh("pm2 delete jd"))); console.log("jd on 8792: " + ok(sh("cd /root/jd && JD_PORT=8792 pm2 start run.mjs --name jd --max-memory-restart 400M --time")));
for (const n of ["older", "older-auto"]) console.log(`start ${n}: ` + ok(sh(`pm2 restart ${n}`))); console.log("save: " + ok(sh("pm2 save")));
await new Promise((r) => setTimeout(r, 30000));
console.log("jd health (8792): " + sh("curl -s -m 5 localhost:8792/health")); console.log("jd page with key: HTTP " + sh(`curl -s -m 5 -o /dev/null -w '%{http_code}' "localhost:8792/?k=$(cat /root/jd/.key)"`)); console.log("old bot page (8793): HTTP " + sh(`curl -s -m 8 -o /dev/null -w '%{http_code}' "localhost:8793/?k=$(cat /root/jd/.key)"`));
try { console.log("pm2: " + JSON.parse(sh("pm2 jlist")).map((p) => `${p.name}=${p.pm2_env?.status}(${Math.round((p.monit?.memory || 0) / 1e6)}MB)`).join(" · ")); } catch {}
console.log("old bot live lines: " + sh("tail -400 /root/.pm2/logs/older-out.log | grep -a -E '\\[live\\]|flip live' | tail -3").split("\n").map((l) => l.slice(0, 200)).join(" | "));
console.log("jd log: " + sh("tail -6 /root/.pm2/logs/jd-out.log").split("\n").map((l) => l.replace(/api-key=\S+/g, "").slice(0, 160)).join(" | "));
