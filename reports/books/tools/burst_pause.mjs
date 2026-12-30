// OWNER 20 Dec 2026 19:56: "pause all our expenses… call it quits for now". Stops the news-burst bot process (pm2 "burst") so the paid Alchemy
// stream stops. Refuses if a REAL position is open or the bot is armed. The website (burst-view) is left running — it costs nothing.
// usage: node burst_pause.mjs <db> [list | stop | start]   (list = show every pm2 process only)
import { execFileSync } from "node:child_process"; import { readFileSync, readdirSync, existsSync } from "node:fs";
const cmd = process.argv.slice(2).filter((x) => x !== "DB" && !x.includes("/"))[0] || "list", D = "/root/burst";
const list = () => JSON.parse(execFileSync("pm2", ["jlist"], { encoding: "utf8", maxBuffer: 64e6 })).map((p) => ({ name: p.name, status: p.pm2_env?.status, mb: Math.round((p.monit?.memory || 0) / 1e6), restarts: p.pm2_env?.restart_time, up: p.pm2_env?.pm_uptime ? Math.round((Date.now() - p.pm2_env.pm_uptime) / 3600e3) + " h" : "?" }));
const show = (t) => { console.log(t); for (const p of list()) console.log(`  ${p.name.padEnd(18)} ${String(p.status).padEnd(9)} ${String(p.mb).padStart(5)} MB · up ${p.up} · restarts ${p.restarts}`); };
if (cmd === "list") { show("PROCESSES ON THE SERVER:"); process.exit(0); }
if (cmd === "stop") { let live = "?"; try { live = readFileSync(D + "/LIVE", "utf8").trim(); } catch {} const open = existsSync(D + "/data") ? readdirSync(D + "/data").filter((f) => /^position(-\d+)?\.json$/.test(f)).filter((f) => { try { return readFileSync(D + "/data/" + f, "utf8").trim() !== "null"; } catch { return true; } }) : [];
  if (live !== "off" || open.length) { console.log(`NOT STOPPED: LIVE is "${live}", real position files open: ${open.length}`); process.exit(1); }
  execFileSync("pm2", ["stop", "burst"], { stdio: "ignore" }); try { execFileSync("pm2", ["save"], { stdio: "ignore" }); } catch {} show("burst STOPPED (LIVE off, no real position). The Alchemy stream is closed."); process.exit(0); }
if (cmd === "start") { execFileSync("pm2", ["start", "burst"], { stdio: "ignore" }); try { execFileSync("pm2", ["save"], { stdio: "ignore" }); } catch {} show("burst STARTED (not armed — arming is a separate step)."); process.exit(0); }
console.log("usage: list | stop | start");
