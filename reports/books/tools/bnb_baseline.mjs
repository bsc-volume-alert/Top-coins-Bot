// BNB PHASE 1 — SERVER BASELINE. READ-ONLY: changes nothing, starts nothing, prints no secret (only whether a setting exists).
// Owner's brief 15 Dec 2026 00:02 UK: measure CPU, memory, disk, network, pm2 apps and the Solana news-burst bot's own feed health
// BEFORE any BNB probe runs, and check that ports 8795/8796 and folder /root/bnb-burst are free.
// usage (job): node bnb_baseline.mjs DB [seconds to sample, default 30, max 120]
import { readFileSync, existsSync, readdirSync, statSync } from "node:fs"; import { execSync } from "node:child_process";
const say = console.log, SECS = Math.min(120, Math.max(5, Number(process.argv[3] || 30)));
const sh = (c) => { try { return execSync(c, { encoding: "utf8", timeout: 20000 }).trim(); } catch (e) { return "ERR " + String(e.message).split("\n")[0].slice(0, 120); } };
const cpu = () => { const a = readFileSync("/proc/stat", "utf8").split("\n")[0].split(/\s+/).slice(1).map(Number); const idle = a[3] + a[4]; return { idle, tot: a.reduce((s, x) => s + x, 0) }; };
const net = () => { const o = {}; for (const l of readFileSync("/proc/net/dev", "utf8").split("\n").slice(2)) { const m = l.trim().split(/[:\s]+/); if (m[0] && m[0] !== "lo") o[m[0]] = { rx: +m[1], tx: +m[9] }; } return o; };
const pm = () => { try { return JSON.parse(execSync("pm2 jlist", { encoding: "utf8", timeout: 20000 })); } catch { return []; } };
say("time " + new Date().toISOString() + " · host " + sh("hostname") + " · cores " + sh("nproc") + " · uptime " + sh("uptime -p"));
say("load average (1/5/15 min): " + readFileSync("/proc/loadavg", "utf8").split(" ").slice(0, 3).join(" "));
say("memory:\n" + sh("free -m"));
say("disk:\n" + sh("df -h / /root 2>/dev/null | sort -u"));
// sample CPU, network and per-app CPU over SECS seconds
const c0 = cpu(), n0 = net(), p0 = pm(), t0 = Date.now(); const samples = [];
for (let i = 0; i < SECS; i += 5) { await new Promise((r) => setTimeout(r, 5000)); samples.push(pm().map((p) => ({ n: p.name, c: p.monit?.cpu ?? 0, m: p.monit?.memory ?? 0 }))); }
const c1 = cpu(), n1 = net(), dt = (Date.now() - t0) / 1000;
say(`CPU over ${dt.toFixed(0)} s (all cores): busy ${(100 * (1 - (c1.idle - c0.idle) / (c1.tot - c0.tot))).toFixed(1)}%`);
for (const k of Object.keys(n1)) if (n0[k]) say(`network ${k}: in ${((n1[k].rx - n0[k].rx) / dt / 1024).toFixed(0)} KB/s · out ${((n1[k].tx - n0[k].tx) / dt / 1024).toFixed(0)} KB/s`);
const per = {}; for (const s of samples) for (const x of s) { (per[x.n] ||= { c: [], m: 0 }).c.push(x.c); per[x.n].m = Math.max(per[x.n].m, x.m); }
say("pm2 apps (status · restarts · CPU% avg/max over the sample · memory MB max):");
for (const p of p0) { const q = per[p.name] || { c: [0], m: 0 }; say(`  ${p.name.padEnd(22)} ${String(p.pm2_env?.status).padEnd(8)} restarts ${String(p.pm2_env?.restart_time).padEnd(4)} cpu ${(q.c.reduce((a, b) => a + b, 0) / q.c.length).toFixed(0)}/${Math.max(...q.c)}% · ${Math.round(q.m / 1e6)} MB · up since ${p.pm2_env?.pm_uptime ? new Date(p.pm2_env.pm_uptime).toISOString().slice(0, 16) : "?"}`); }
say("top processes by CPU:\n" + sh("ps -eo pid,pcpu,pmem,rss,etime,comm --sort=-pcpu | head -12"));
// Solana news-burst bot health, from its own status file (read only)
try { const s = JSON.parse(readFileSync("/root/burst/data/status.json", "utf8")); const keep = {}; for (const [k, v] of Object.entries(s)) if (typeof v !== "object" || v === null) keep[k] = v; say("SOLANA bot status.json (" + new Date(s.t).toISOString().slice(11, 19) + " UTC): " + JSON.stringify(keep).slice(0, 900)); } catch (e) { say("SOLANA bot status.json: not readable (" + e.message.slice(0, 60) + ")"); }
say("SOLANA armed flag: " + (existsSync("/root/burst/LIVE") ? readFileSync("/root/burst/LIVE", "utf8").trim().slice(0, 20) : "absent"));
// ports and folders for BNB
const listen = sh("ss -ltnp 2>/dev/null | awk 'NR>1{print $4}' | sed 's/.*://' | sort -n | uniq | tr '\\n' ' '");
say("listening ports: " + listen);
for (const p of [8795, 8796, 8797]) say(`port ${p}: ${listen.split(" ").includes(String(p)) ? "IN USE" : "free"}`);
say("/root/bnb-burst: " + (existsSync("/root/bnb-burst") ? "exists · files: " + readdirSync("/root/bnb-burst").join(", ").slice(0, 300) : "does not exist (free)"));
const env = (f) => { const o = {}; try { for (const l of readFileSync(f, "utf8").split("\n")) { const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*["']?([^"'\s#]+)/); if (m) o[m[1]] = m[2]; } } catch {} return o; };
const be = env("/root/bnb-burst/.env"); say("BNB settings present (names only): " + (Object.keys(be).join(", ") || "none"));
const se = env("/root/burst/.env"); const host = (u) => { try { return new URL(u).hostname.replace(/^[^.]*\d{3,}[^.]*\./, "…."); } catch { return u ? "set" : "not set"; } };
say("SOLANA bot uses (hosts only): feed " + host(se.BURST_GRPC_URL) + " · RPC " + (se.BURST_RPC_URL ? host(se.BURST_RPC_URL) : "Helius (default)") + " · names: " + Object.keys(se).join(", "));
say("node " + process.version + " · pm2 " + sh("pm2 -v") + " · region hint: " + sh("curl -s -m 5 http://169.254.169.254/metadata/v1/region || echo ?"));
process.exit(0);
