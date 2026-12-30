// Diagnostic: which processes hold the BNB trade database open (for "database is locked"). Read-only. usage: node dbcheck.mjs
import { execSync } from "node:child_process"; import { DATA } from "./config.mjs";
const sh = (c) => { try { return execSync(c, { encoding: "utf8", timeout: 15000 }); } catch (e) { return (e.stdout || "") + (e.stderr || e.message); } };
console.log("db:", DATA + "/bnb.db"); console.log(sh(`ls -la ${DATA}/bnb.db*`));
console.log("== holders (lsof/fuser)"); console.log(sh(`fuser -v ${DATA}/bnb.db ${DATA}/bnb.db-wal 2>&1 || true`)); console.log(sh(`lsof ${DATA}/bnb.db 2>/dev/null | head -20 || true`));
console.log("== node processes"); console.log(sh(`ps -eo pid,etime,pcpu,rss,args | grep -E "node|sqlite" | grep -v grep | cut -c1-200`));
