// Stuck-coin isolation switch for the news-burst bot (owner 15 Dec 12:48: "keep stuck-coin isolation independently switchable").
// usage: node burst_isolate.mjs DB on|off|status   — the bot reads the switch every 2 s; no restart needed.
import { existsSync, writeFileSync, unlinkSync } from "node:fs"; const F = "/root/burst/ISOLATE", a = process.argv.find((x) => /^(on|off|status)$/.test(x)) || "status";
if (a === "on") writeFileSync(F, new Date().toISOString() + "\n"); if (a === "off" && existsSync(F)) unlinkSync(F);
console.log("stuck-coin isolation is " + (existsSync(F) ? "ON — one coin-specific stuck sale no longer stops the other slots buying" : "OFF — any stuck sale stops all buying (previous behaviour)"));
