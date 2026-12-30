// READ-ONLY, FREE (no Helius, no key): is the free create logger (pm2 "jd-creates") writing? Prints coins written in the last 10 / 30 / 60 minutes,
// the age of the last line, the last gap events and the process state, then one line: LOGGER OK or LOGGER PROBLEM. usage: node jd_logger.mjs <database (unused)>
import { readFileSync, readdirSync } from "node:fs"; import { execSync } from "node:child_process";
const DIR = "/root/jd/data", NOW = Date.now(), UK = (t) => new Date(t).toLocaleString("en-GB", { timeZone: "Europe/London", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
const T = []; for (const fn of readdirSync(DIR).filter((x) => /^creates-\d{4}-\d\d-\d\d\.jsonl$/.test(x)).sort().slice(-2)) for (const l of readFileSync(DIR + "/" + fn, "utf8").split("\n")) { if (!l) continue; try { const j = JSON.parse(l); if (j.t) T.push(j.t); } catch {} }
const cnt = (m) => T.filter((t) => t >= NOW - m * 60000).length, last = T.length ? Math.max(...T) : 0, age = last ? Math.round((NOW - last) / 1000) : null;
console.log(`time ${UK(NOW)} UK · coins written: last 10 min ${cnt(10)} · last 30 min ${cnt(30)} · last 60 min ${cnt(60)} · last 24 h ${cnt(1440)}`);
console.log(`last coin written ${last ? UK(last) + " UK (" + age + " s ago)" : "never"}`);
let G = []; try { G = readFileSync(DIR + "/creates-gaps.jsonl", "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean); } catch {}
const g60 = G.filter((g) => (g.at || 0) >= NOW - 3600e3 && g.event !== "connected"); console.log(`gap events in the last 60 min: ${g60.length}${g60.length ? " (" + g60.map((g) => g.event + " " + UK(g.at).slice(-8)).join(", ") + ")" : ""} · last 5 of all: ${G.slice(-5).map((g) => g.event + " " + UK(g.at)).join(" | ") || "none"}`);
let pm = "?"; try { const p = JSON.parse(execSync("pm2 jlist", { encoding: "utf8", timeout: 20000, stdio: ["ignore", "pipe", "ignore"] })).find((x) => x.name === "jd-creates"); pm = p ? `${p.pm2_env?.status}, restarts ${p.pm2_env?.restart_time}, up since ${UK(p.pm2_env?.pm_uptime)} UK, ${Math.round((p.monit?.memory || 0) / 1e6)} MB` : "NOT IN PM2"; } catch {}
console.log("process jd-creates: " + pm);
try { console.log("log tail: " + execSync("tail -4 /root/.pm2/logs/jd-creates-out.log", { encoding: "utf8", timeout: 5000 }).split("\n").filter(Boolean).map((l) => l.slice(0, 140)).join(" | ")); } catch {}
const ok = age != null && age < 120 && cnt(10) >= 5 && pm.startsWith("online"); console.log(ok ? "LOGGER OK" : "LOGGER PROBLEM");
