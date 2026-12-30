// READ-ONLY: the last N lines of the news-burst bot's orders.jsonl and its pm2 log, for diagnosing a failed sale. Prints no keys.
// usage: node burst_orders.mjs <database (unused)> [N=40]
import { readFileSync } from "node:fs"; import { execSync } from "node:child_process"; const N = Number(process.argv[3] || 40);
const uk = (t) => (t ? new Date(t).toLocaleTimeString("en-GB", { timeZone: "Europe/London", hour12: false }) : "—");
try { for (const l of readFileSync("/root/burst/data/orders.jsonl", "utf8").trim().split("\n").slice(-N)) { const o = JSON.parse(l); console.log(uk(o.t), o.action, (o.mint || "").slice(0, 6), o.slip ?? "", o.result, o.why || o.error || "", o.sig ? o.sig.slice(0, 10) : ""); } } catch (e) { console.log("orders: " + e.message); }
console.log("---- log"); try { console.log(execSync("grep -v '\\[feed\\]' /root/.pm2/logs/burst-out.log | tail -" + N, { encoding: "utf8" }).split("\n").map((l) => l.replace(/api-key=\S+/g, "").slice(0, 260)).join("\n")); } catch {}
