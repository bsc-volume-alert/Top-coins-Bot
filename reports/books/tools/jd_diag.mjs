// READ-ONLY diagnostic (10 Dec 2026): server memory, load, pm2 process list (restarts, uptime, memory) and any out-of-memory kills in the
// kernel log — to see why the bot process restarted while a research job was running. Prints no keys. usage: node jd_diag.mjs <database (unused)>
import os from "node:os"; import { execSync } from "node:child_process";
const sh = (c) => { try { return execSync(c, { encoding: "utf8", timeout: 15000, stdio: ["ignore", "pipe", "pipe"] }); } catch (e) { return "ERR " + String(e.message).slice(0, 200); } };
console.log(`time ${new Date().toISOString()} · cpus ${os.cpus().length} · load ${os.loadavg().map((x) => x.toFixed(2)).join(" ")} · memory total ${(os.totalmem() / 1e9).toFixed(2)} GB free ${(os.freemem() / 1e9).toFixed(2)} GB`);
console.log(sh("free -m | head -3"));
try { const l = JSON.parse(sh("pm2 jlist")); for (const p of l) console.log(`pm2 ${p.pm_id} ${p.name} · status ${p.pm2_env?.status} · restarts ${p.pm2_env?.restart_time} · up since ${new Date(p.pm2_env?.pm_uptime).toISOString()} · memory ${Math.round((p.monit?.memory || 0) / 1e6)} MB · cpu ${p.monit?.cpu}% · max_memory_restart ${p.pm2_env?.max_memory_restart || "—"} · node args ${(p.pm2_env?.node_args || []).join(" ") || "—"}`); } catch (e) { console.log("pm2 jlist failed " + e.message); }
console.log("KERNEL out-of-memory lines:\n" + (sh("dmesg -T 2>/dev/null | grep -i -E 'out of memory|oom-kill|killed process' | tail -8") || "none"));
console.log("pm2 log, restart lines:\n" + sh("grep -a -i -E 'exited with code|restart|SIGKILL|SIGTERM|memory' /root/.pm2/pm2.log | tail -14").split("\n").map((l) => l.slice(0, 220)).join("\n"));
console.log("top by memory:\n" + sh("ps -eo pid,rss,pcpu,etimes,args --sort=-rss | head -8").split("\n").map((l) => l.replace(/api-key=[^ &]+/g, "api-key=…").slice(0, 160)).join("\n"));
