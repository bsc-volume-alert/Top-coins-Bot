// READ-ONLY (3 Dec 2026): which Telegram settings exist on the server — prints only setting NAMES and whether each has a value, never a value.
import { readFileSync, existsSync } from "node:fs";
for (const f of ["/root/older/.env", "/root/tracker/.env", "/root/launcher/.env", "/root/montra/.env"]) {
  if (!existsSync(f)) { console.log(f, "— no file"); continue; }
  const names = readFileSync(f, "utf8").split("\n").map((l) => l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/)).filter(Boolean).map((m) => `${m[1]}${m[2] ? "" : " (empty)"}`).filter((n) => /TG|TELEGRAM|CHAT|SITE|PORT|PUBLIC/.test(n));
  console.log(f, "→", names.join(", ") || "(no Telegram/site names)"); }
