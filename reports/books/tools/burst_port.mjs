// READ-ONLY: who holds the news-burst page port, which page ports the firewall opens, and the burst bot's recent log. Prints no keys.
// usage: node burst_port.mjs <database (unused)>
import { execSync } from "node:child_process";
const sh = (c) => { try { return execSync(c, { encoding: "utf8", timeout: 20000, stdio: ["ignore", "pipe", "pipe"] }); } catch (e) { return "ERR " + String(e.stderr || e.message).slice(0, 200); } };
console.log("time " + new Date().toISOString());
console.log("listening on 879x/880x:\n" + sh("ss -ltnp | grep -E ':(879[0-9]|880[0-9])\\b' || true"));
console.log("firewall:\n" + sh("ufw status 2>/dev/null | grep -E '879|880|Status' || echo 'ufw not readable'"));
console.log("burst log:\n" + sh("tail -25 /root/.pm2/logs/burst-out.log").split("\n").map((l) => l.replace(/api-key=\S+/g, "").slice(0, 200)).join("\n"));
