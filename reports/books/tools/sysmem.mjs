// READ-ONLY: the server's memory and disk (29 Nov 2026) — total / free RAM, swap, the biggest processes, disk use. Changes nothing.
import os from "node:os"; import { execSync } from "node:child_process";
const mb = (b) => Math.round(b / 1048576);
console.log(`RAM total ${mb(os.totalmem())} MB · free ${mb(os.freemem())} MB · cpus ${os.cpus().length} · load ${os.loadavg().map((x) => x.toFixed(2)).join(" ")}`);
for (const c of ["free -m", "ps -eo rss,comm --sort=-rss | head -8", "df -h / /mnt/volume_1794164707392 | tail -2", "ps -eo pid,etime,args | grep [m]ax-old-space | cut -c1-140"]) { try { console.log(execSync(c, { encoding: "utf8" }).trim()); } catch (e) { console.log(c + ": " + e.message); } }
