// DEPLOY the Jack Duval paper books (fresh project, owner's go 10 Dec 2026 17:43 UK). PAPER ONLY — the program holds no wallet.
// Downloads engine.mjs and run.mjs at one exact commit of this public repo into /root/jd, checks them, and (re)starts them as pm2 app "jd"
// on port 8793 (memory cap 400 MB). The page key is copied from the old bot's own setting into /root/jd/.key (never printed; only a
// short fingerprint is shown so the link can be confirmed). usage: node jd_deploy.mjs <database (unused)> <commit>
import { execSync } from "node:child_process"; import { mkdirSync, writeFileSync, readFileSync, existsSync, chmodSync, renameSync } from "node:fs"; import { createHash } from "node:crypto";
const sha = process.argv[3]; if (!/^[0-9a-f]{7,40}$/.test(sha || "")) { console.log("need a commit id"); process.exit(1); }
const sh = (c, t = 30000) => { try { return execSync(c, { encoding: "utf8", timeout: t, stdio: ["ignore", "pipe", "pipe"] }); } catch (e) { return "ERR " + String(e.stderr || e.message).slice(0, 300); } };
const fp = (s) => (s ? createHash("sha256").update(s).digest("hex").slice(0, 8) : "none");
mkdirSync("/root/jd/data", { recursive: true }); console.log("time " + new Date().toISOString() + " · commit " + sha);
for (const f of ["engine.mjs", "live.mjs", "run.mjs"]) { const r = await fetch(`https://raw.githubusercontent.com/bsc-volume-alert/Top-coins-Bot/${sha}/reports/books/jd/${f}`); if (!r.ok) { console.log(`download ${f} failed: ${r.status}`); process.exit(1); } const t = await r.text(); writeFileSync(`/root/jd/new.${f}`, t); const chk = sh(`node --check /root/jd/new.${f}`); if (chk.startsWith("ERR")) { console.log(`${f} does not parse: ${chk}`); process.exit(1); } console.log(`${f}: ${t.length} bytes ok`); }
for (const f of ["engine.mjs", "live.mjs", "run.mjs"]) renameSync(`/root/jd/new.${f}`, `/root/jd/${f}`);
if (!existsSync("/root/jd/.key")) { let k = null, src = ""; try { const p = JSON.parse(sh("pm2 jlist")).find((x) => x.name === "older"); k = p?.pm2_env?.OLDER_SITE_KEY || p?.pm2_env?.env?.OLDER_SITE_KEY || null; if (k) src = "old bot's page key"; } catch {}
  if (!k) { try { const t = readFileSync("/root/older/.env", "utf8"); const m = t.match(/^\s*OLDER_SITE_KEY\s*=\s*["']?([^"'\s#]+)/m) || t.match(/^\s*WEB_KEY\s*=\s*["']?([^"'\s#]+)/m); if (m) { k = m[1]; src = "key from the old bot's settings file"; } } catch {} }
  if (k) { writeFileSync("/root/jd/.key", k); chmodSync("/root/jd/.key", 0o600); console.log(`page key: ${src} · fingerprint ${fp(k)}`); } else console.log("page key: NONE FOUND — page would be open, so not starting"), process.exit(1);
} else console.log("page key: kept · fingerprint " + fp(readFileSync("/root/jd/.key", "utf8").trim()));
if (!existsSync("/root/jd/.env")) { const m = readFileSync("/root/older/.env", "utf8").match(/^\s*HELIUS_API_KEY\s*=.*$/m); if (!m) { console.log("no Helius key to copy"); process.exit(1); } writeFileSync("/root/jd/.env", m[0].trim() + "\n"); chmodSync("/root/jd/.env", 0o600); console.log("own settings file /root/jd/.env written (one-off copy of the Helius key; value not shown)"); } else console.log("own settings file: kept");
const has = sh("pm2 jlist").includes('"name":"jd"');
console.log((has ? "restart: " : "start: ") + (sh(has ? "JD_PORT=8792 pm2 restart jd --update-env" : "cd /root/jd && JD_PORT=8792 pm2 start run.mjs --name jd --max-memory-restart 400M --time").startsWith("ERR") ? "FAILED" : "ok")); console.log("save: " + (sh("pm2 save").startsWith("ERR") ? "FAILED" : "ok"));
await new Promise((r) => setTimeout(r, 25000));
console.log("health: " + sh("curl -s -m 5 localhost:8792/health")); console.log("page without key: HTTP " + sh("curl -s -m 5 -o /dev/null -w '%{http_code}' localhost:8792/")); console.log("page with key: HTTP " + sh(`curl -s -m 5 -o /dev/null -w '%{http_code}' "localhost:8792/?k=$(cat /root/jd/.key)"`));
try { console.log("pm2: " + JSON.parse(sh("pm2 jlist")).map((p) => `${p.name}=${p.pm2_env?.status}(${Math.round((p.monit?.memory || 0) / 1e6)}MB,restarts ${p.pm2_env?.restart_time})`).join(" · ")); } catch {}
console.log("log: " + sh("tail -15 /root/.pm2/logs/jd-out.log").split("\n").map((l) => l.replace(/api-key=\S+/g, "").slice(0, 200)).join(" | ")); console.log("errors: " + sh("tail -5 /root/.pm2/logs/jd-error.log").replace(/api-key=\S+/g, "").slice(0, 600));
