// ONE-OFF, NOT read-only (owner 2 Dec 16:47 UK: "self-automate … I don't need to cut and paste anything"): adds the Montra recorder's
// 5-minute auto-update line to root's crontab if it is missing. install.sh meant to add it but a set -e bug skipped it.
// Touches nothing else: every existing cron line is kept as it is; prints only the Montra line. usage: node montra_cron_fix.mjs DB
import { writeFileSync, unlinkSync } from "node:fs"; import { execSync } from "node:child_process";
const sh = (c) => execSync(c, { encoding: "utf8", timeout: 20000, stdio: ["ignore", "pipe", "pipe"] });
let cur = ""; try { cur = sh("crontab -l 2>/dev/null"); } catch { cur = ""; }
const has = cur.split("\n").some((l) => l.includes("montra/update.sh") && !l.trim().startsWith("#"));
if (has) console.log("cron line already there — nothing changed");
else { let pm2 = "/usr/bin/pm2"; try { pm2 = sh("command -v pm2").trim() || pm2; } catch {}
  const line = `*/5 * * * * PM2=${pm2} bash /root/montra-src/montra/update.sh >> /root/montra-data/update.log 2>&1`;
  const tmp = "/root/montra-data/crontab.tmp"; writeFileSync(tmp, (cur && !cur.endsWith("\n") ? cur + "\n" : cur) + line + "\n"); sh(`crontab ${tmp}`); unlinkSync(tmp); console.log("added:", line); }
const after = sh("crontab -l").split("\n"); console.log("crontab now has", after.filter((l) => l.trim() && !l.trim().startsWith("#")).length, "active line(s); montra line:", after.find((l) => l.includes("montra/update.sh")) || "MISSING");
