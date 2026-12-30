// GO LIVE for the news-burst bot (owner's word only). Reads the wallet balance; refuses under MIN SOL; writes /root/burst/DAYFROM = now (the day's
// loss count starts again from this moment); restarts pm2 "burst" (nothing held, checked first) so the count is rebuilt; then arms (LIVE = on).
// Prints no keys. usage: node burst_golive.mjs <database (unused)> <min SOL>
import { readFileSync, writeFileSync, existsSync } from "node:fs"; import { execSync } from "node:child_process";
const MIN = Number(process.argv[3] || 1), say = console.log, W = "4C5Wc31G4YZiP4TrfhS4kWB6etpVaq3WeqvRiNgN5oy2";
const env = (f) => { const o = {}; try { for (const l of readFileSync(f, "utf8").split("\n")) { const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*["']?([^"'\s#]+)/); if (m) o[m[1]] = m[2]; } } catch {} return o; };
const HK = env("/root/jd/.env").HELIUS_API_KEY, r = await fetch("https://mainnet.helius-rpc.com/?api-key=" + HK, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getBalance", params: [W, { commitment: "confirmed" }] }) }).then((x) => x.json()).catch(() => null);
const bal = r?.result?.value != null ? r.result.value / 1e9 : null; say("time " + new Date().toISOString() + " · wallet " + W + " · " + (bal ?? "unreadable") + " SOL");
if (bal == null || bal < MIN) { say(`not armed: balance under ${MIN} SOL`); process.exit(0); }
let pos = null; try { pos = JSON.parse(readFileSync("/root/burst/data/position.json", "utf8")); } catch {} if (pos) { say("not armed: a position file is open — " + JSON.stringify(pos).slice(0, 200)); process.exit(0); }
const t = Date.now(); writeFileSync("/root/burst/DAYFROM", String(t) + "\n"); say("day's loss count restarts from " + new Date(t).toISOString());
say(execSync("pm2 restart burst 2>&1 | tail -2", { encoding: "utf8" })); await new Promise((r) => setTimeout(r, 15000));
writeFileSync("/root/burst/LIVE", "on\n"); say("LIVE now says: " + readFileSync("/root/burst/LIVE", "utf8").trim());
say(execSync("tail -6 /root/.pm2/logs/burst-out.log", { encoding: "utf8" }).split("\n").map((l) => l.slice(0, 200)).join("\n"));
