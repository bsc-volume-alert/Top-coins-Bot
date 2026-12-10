// Owner 10 Dec 2026 18:25 UK: "I want to do live trading with the Jack Duval wallet, but a small amount." Switches the Jack Duval books'
// REAL trading on or off by writing /root/jd/LIVE (the program reads it before every buy). usage: node jd_liveon.mjs <database (unused)> on|off
import { writeFileSync } from "node:fs"; import { execSync } from "node:child_process"; const v = process.argv[3] === "on" ? "on" : "off"; writeFileSync("/root/jd/LIVE", v + "\n");
await new Promise((r) => setTimeout(r, 1500)); let h = ""; try { h = execSync("curl -s -m 5 localhost:8792/health", { encoding: "utf8" }); } catch {} console.log("time " + new Date().toISOString() + " · real trading file now says: " + v); console.log("health: " + h);
