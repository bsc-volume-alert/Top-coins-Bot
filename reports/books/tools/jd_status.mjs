// READ-ONLY status of the Jack Duval paper books (pm2 app "jd"): health, book totals, last trades, log tail. Prints no keys.
// usage: node jd_status.mjs <database (unused)>
import { execSync } from "node:child_process"; import { readFileSync } from "node:fs";
const sh = (c) => { try { return execSync(c, { encoding: "utf8", timeout: 20000, stdio: ["ignore", "pipe", "pipe"] }); } catch (e) { return "ERR " + String(e.message).slice(0, 160); } };
console.log("time " + new Date().toISOString()); console.log("health: " + sh("curl -s -m 5 localhost:8792/health"));
try { const j = JSON.parse(sh(`curl -s -m 8 "localhost:8792/api?k=$(cat /root/jd/.key)"`)); console.log("feed: " + JSON.stringify({ ...j.st, ackMs: j.st.ackMs?.slice(-10) })); console.log("engine: " + JSON.stringify(j.eng)); for (const b of ["A", "B", "D"]) console.log(`book ${b}: ` + JSON.stringify(j.books[b]));
  for (const t of j.trades.slice(-25)) console.log(`${new Date(t.t).toISOString().slice(11, 19)} ${t.book} ${t.sym || t.mint.slice(0, 8)} ${t.skip ? "SKIP" : (t.pct >= 0 ? "+" : "") + t.pct.toFixed(1) + "%"} · ${t.why} · entry ${t.entryMs} ms / ${t.entrySlots} slots · hold ${t.holdMs} · cluster ${t.clusterMs} (${t.clusterN}) · jack ${t.jackMs} · outs ${t.outsiders} · txs ${t.txs} · state age ${t.stateAgeMs}`);
  if (j.live) { console.log("live: " + JSON.stringify(j.live.status)); for (const t of j.live.trades.slice(-15)) console.log("REAL " + JSON.stringify(t)); }
  for (const a of j.alerts.slice(-8)) console.log(`alert ${new Date(a.t).toISOString().slice(11, 19)} ${a.kind}: ${a.text}`); } catch (e) { console.log("api read failed: " + String(e.message).slice(0, 100)); }
try { console.log("pm2: " + JSON.parse(sh("pm2 jlist")).map((p) => `${p.name}=${p.pm2_env?.status}(${Math.round((p.monit?.memory || 0) / 1e6)}MB,restarts ${p.pm2_env?.restart_time})`).join(" · ")); } catch {}
console.log("log: " + sh("tail -12 /root/.pm2/logs/jd-out.log").split("\n").map((l) => l.replace(/api-key=\S+/g, "").slice(0, 180)).join(" | ")); console.log("errors: " + sh("tail -5 /root/.pm2/logs/jd-error.log").replace(/api-key=\S+/g, "").slice(0, 500));
