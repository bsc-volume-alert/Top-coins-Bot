// Read-only deployment checks for the existing burst service. Publisher output
// contains no trade rows, wallet address, credentials or individual balances.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
const dir = "/root/burst", data = dir + "/data";
const read = file => readFileSync(file, "utf8").trim();
const started = Date.now();
const active = read(dir + "/COMMIT");
const armed = read(dir + "/LIVE") === "on";
let held = 0, damaged = 0;
const positions = [];
for (const file of readdirSync(data).filter(f => /^position(?:-\d+)?\.json$/.test(f))) {
  try { const p = JSON.parse(read(data + "/" + file)); if (p !== null) {
      held++;
      positions.push({ state:["buying","selling","settling","open"].includes(p.state) ? p.state : "other",
        ageMin:Math.floor((started - p.t0)/60000), exitRequested:!!p.exitWhy, attempts:p.sellSigs?.length ?? 0,
        hasEntry:p.entry > 0, hasBuy:!!p.buySig, hasHigh:p.high > 0 });
    } } catch { damaged++; }
}
let classic = 0, books = 0, malformed = 0;
for (const file of ["trades.jsonl", "orders.jsonl"]) {
  if (!existsSync(data + "/" + file)) { malformed++; continue; }
  for (const line of read(data + "/" + file).split("\n").filter(Boolean)) {
    try {
      const row = JSON.parse(line);
      if (file === "trades.jsonl") {
        if (!Number.isFinite(row.pnl)) malformed++;
        row.signal?.book ? books++ : classic++;
      }
    } catch { malformed++; }
  }
}
const procs = JSON.parse(execFileSync("pm2", ["jlist"], {encoding:"utf8", stdio:["ignore","pipe","ignore"]}))
  .filter(p => p.name === "burst");
const proc = procs.length === 1 ? procs[0] : null;
const pm2 = proc?.pm2_env;
const status = JSON.parse(read(data + "/status.json"));
const port = Number(read(dir + "/.env").match(/^\s*BURST_PORT\s*=\s*["']?(\d+)/m)?.[1] || 8791);
const h = await fetch("http://127.0.0.1:" + port + "/health", {signal:AbortSignal.timeout(3000)}).then(r => r.json()).catch(() => null);
const age = Math.round((started - status.t) / 1000);
const release = existsSync(data + "/releases.jsonl") ? JSON.parse(read(data + "/releases.jsonl").split("\n").at(-1)) : null;
const latest = existsSync(data + "/readiness.json") ? JSON.parse(read(data + "/readiness.json")) : null;
const verified = !!latest && !!proc && latest.commit === active && latest.releaseId === release?.id &&
  latest.ruleId === release?.ruleId && release?.sha === active && latest.pid === proc.pid &&
  started - latest.t < 10000 && started - latest.t >= -3000 && latest.armed === armed;
const gates = verified ? latest : null;
console.log(JSON.stringify({ at:new Date().toISOString(), active:/^[a-f0-9]{7,40}$/.test(active) ? active : null,
  armed, held, positions, damaged, malformed, classic, books, online:pm2?.status === "online", processes:procs.length,
  uptimeSec:pm2 ? Math.floor((Date.now() - pm2.pm_uptime)/1000) : null, node:process.version,
  healthy:h?.ok === true && (gates?.healthy ?? true), clock:gates?.clock ?? status.independentClock, statusAgeSec:age,
  verified, gmgn:gates?.gmgn, rendered:gates?.rendered, warm:gates?.warm, paused:gates?.paused ?? !!status.trader?.paused,
  observations:gates?.observations, slots:gates?.slots, stake:gates?.stake, activeOrders:gates?.active, verifiedHolds:gates?.held?.filter(p => p.verified).length,
  lagP95:gates?.lagP95, reconnects:gates?.reconnects, monitored:gates?.monitored,
  walletRead:gates?.walletRead ?? Number.isFinite(status.trader?.bal), aboveReserve:gates?.aboveReserve ?? status.trader?.bal >= .2685,
  lossGateOpen:gates?.lossGateOpen ?? status.trader?.dayPnl > -.1, capOpen:gates?.capOpen ?? status.data?.usd < status.data?.cap,
  mode:gates?.mode ?? status.books ?? "classic", activation:release?.at, ruleId:release?.ruleId, solUsd:release?.usd }));
