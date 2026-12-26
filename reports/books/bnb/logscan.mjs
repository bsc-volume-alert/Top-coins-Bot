// Read-only: search the bot's pm2 logs (last 4 MB of out + error logs) for a word. usage: node logscan.mjs <word> [maxLines=40]
import { openSync, readSync, fstatSync, closeSync, existsSync } from "node:fs";
const w = String(process.argv[2] || "").toLowerCase(), N = Number(process.argv[3]) || 40; if (!w) { console.log("give a word"); process.exit(0); }
for (const f of ["/root/.pm2/logs/bnb-burst-out.log", "/root/.pm2/logs/bnb-burst-error.log"]) { if (!existsSync(f)) { console.log("no " + f); continue; }
  const fd = openSync(f, "r"), size = fstatSync(fd).size, len = Math.min(size, 4e6), buf = Buffer.alloc(len); readSync(fd, buf, 0, len, size - len); closeSync(fd);
  const hits = buf.toString("utf8").split("\n").filter((l) => l.toLowerCase().includes(w)); console.log(`== ${f.split("/").pop()} · ${hits.length} hits`); for (const l of hits.slice(-N)) console.log(l.slice(0, 300)); }
