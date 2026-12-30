// Owner 16 Dec 2026 01:31 UK: "erase the Jack Duval… we don't need it anymore… back burner completely". Stops pm2 "jd" (and a "jd-*" helper if any)
// and saves the pm2 list so it does not come back on reboot. Refuses if the bot holds a coin. Keeps all files, data and the wallet. Prints no keys.
import { execSync } from "node:child_process";
const sh = (c) => { try { return execSync(c, { encoding: "utf8", timeout: 30000, stdio: ["ignore", "pipe", "pipe"] }); } catch (e) { return "ERR " + String(e.message).slice(0, 200); } };
const list = () => { try { return JSON.parse(sh("pm2 jlist")).map((p) => `${p.name}=${p.pm2_env?.status}`).join(" · "); } catch { return "pm2 jlist failed"; } };
console.log("time " + new Date().toISOString()); console.log("before: " + list());
const st = sh("curl -s -m 5 http://127.0.0.1:8789/health || true"); if (/"open":\s*\{/.test(st)) { console.log("REFUSED: a coin is held — try again after it is sold"); process.exit(0); }
const names = (() => { try { return JSON.parse(sh("pm2 jlist")).map((p) => p.name).filter((n) => n === "jd" || /^jd-/.test(n)); } catch { return ["jd"]; } })();
for (const n of names) console.log("stop " + n + ": " + sh(`pm2 stop ${n}`).split("\n").filter((l) => /stop|error/i.test(l)).slice(0, 2).join(" "));
console.log("save: " + sh("pm2 save").split("\n").filter(Boolean).slice(-1)[0]); console.log("after: " + list());
