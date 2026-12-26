// READ-ONLY: why did the Montra recorder's auto-update not restart it? Prints the update log tail, the code version on disk,
// the cron line, and the recorder's pm2 status (no environment values, no keys). usage: node montra_diag.mjs DB
import { readFileSync, existsSync } from "node:fs"; import { execSync } from "node:child_process";
const sh = (c) => { try { return execSync(c, { encoding: "utf8", timeout: 20000, stdio: ["ignore", "pipe", "pipe"] }).trim(); } catch (e) { return "ERR " + String(e.stderr || e.message).trim().slice(0, 300); } };
console.log("now", new Date().toISOString());
console.log("src HEAD:", sh("git -C /root/montra-src log -1 --format=%h_%cI_%s").slice(0, 160));
console.log("src status:", sh("git -C /root/montra-src status -sb").slice(0, 200));
console.log("cron line:", sh("crontab -l 2>/dev/null | grep -c montra/update.sh"), "|", sh("crontab -l 2>/dev/null | grep montra/update.sh").slice(0, 200));
console.log("cron service:", sh("systemctl is-active cron"));
console.log("which node:", sh("command -v node"), "| which pm2:", sh("command -v pm2"), "| pm2 first line:", sh("head -1 $(command -v pm2)"));
console.log("node visible to cron PATH (/usr/bin:/bin):", sh("PATH=/usr/bin:/bin command -v node || echo NOT_FOUND"));
const lf = "/root/montra-data/update.log"; console.log("update.log:", existsSync(lf) ? "\n" + readFileSync(lf, "utf8").split("\n").slice(-25).join("\n").slice(-2500) : "missing");
try { const j = JSON.parse(sh("pm2 jlist")).find((p) => p.name === "montra"); console.log("pm2 montra:", j ? JSON.stringify({ status: j.pm2_env.status, restarts: j.pm2_env.restart_time, upSince: new Date(j.pm2_env.pm_uptime).toISOString(), memMB: Math.round(j.monit.memory / 1048576), script: j.pm2_env.pm_exec_path }) : "not found"); } catch (e) { console.log("pm2 jlist failed", e.message.slice(0, 200)); }
