// READ-ONLY (6 Dec 2026): the bot process and auto-update state — pm2 status, restarts, last log lines (keys never printed: lines with "key" are dropped).
import { execSync } from "node:child_process";
const sh = (c) => { try { return execSync(c, { encoding: "utf8", timeout: 20000 }); } catch (e) { return "ERR " + String(e.message).slice(0, 200); } };
console.log(sh(`pm2 jlist | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{for(const p of JSON.parse(s))console.log(p.name,p.pm2_env.status,"restarts",p.pm2_env.restart_time,"up since",new Date(p.pm2_env.pm_uptime).toISOString(),"mem MB",Math.round((p.monit?.memory||0)/1e6))})'`));
console.log(sh("cd /root/older && git log --oneline -3 2>/dev/null | cut -c1-70"));
console.log(sh("tail -n 40 /root/.pm2/logs/older-error.log | grep -vi key | cut -c1-220"));
console.log(sh("ls -t /root/older/*.log /root/*.log 2>/dev/null | head -5"));
console.log(sh("tail -n 15 /root/older/autoupdate.log 2>/dev/null | grep -vi key | cut -c1-200"));
