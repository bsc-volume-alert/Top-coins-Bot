// Owner's instruction 10 Dec 2026 17:43 UK: "The other bot should be off now… Everything else should be off" (Solana).
// Stops the old Solana bot (pm2 "older") and its auto-updater ("older-auto") so it is not restarted. Leaves the publisher (older-pub),
// the Elysium apps (montra, montra-trader) and everything else alone. Prints no keys. usage: node jd_off.mjs <database (unused)>
import { execSync } from "node:child_process";
const sh = (c) => { try { return execSync(c, { encoding: "utf8", timeout: 30000, stdio: ["ignore", "pipe", "pipe"] }); } catch (e) { return "ERR " + String(e.message).slice(0, 200); } };
const list = () => { try { return JSON.parse(sh("pm2 jlist")).map((p) => `${p.name}=${p.pm2_env?.status}(${Math.round((p.monit?.memory || 0) / 1e6)}MB)`).join(" · "); } catch { return "pm2 jlist failed"; } };
console.log("time " + new Date().toISOString()); console.log("before: " + list());
console.log("old bot last live lines: " + sh("tail -3000 /root/.pm2/logs/older-out.log 2>/dev/null | grep -a -E '\\[live\\]|flip live' | tail -8").split("\n").map((l) => l.slice(0, 220)).join(" | "));
for (const n of ["older-auto", "older"]) console.log(`stop ${n}: ` + (sh(`pm2 stop ${n}`).startsWith("ERR") ? "FAILED" : "ok"));
console.log("save: " + (sh("pm2 save").startsWith("ERR") ? "FAILED" : "ok"));
await new Promise((r) => setTimeout(r, 3000)); console.log("after: " + list());
console.log("listening ports: " + sh("ss -ltnp 2>/dev/null | awk 'NR>1 {print $4, $6}' | head -20").split("\n").filter(Boolean).map((l) => l.replace(/users:\(\("([^"]+)".*/, "$1")).join(" | "));
