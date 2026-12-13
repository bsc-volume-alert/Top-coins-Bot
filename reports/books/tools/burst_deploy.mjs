// Authorized upgrade of an existing burst service. No first install or arming.
// node burst_deploy.mjs <unused database> <commit> [expected previous commit prefix]
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, readFileSync, readdirSync, renameSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";
import { performance } from "node:perf_hooks";

const sha = process.argv[3], expected = process.argv[4];
const D = "/root/burst", REL = `${D}/releases/${sha}`;
const RAW = `https://raw.githubusercontent.com/bsc-volume-alert/Top-coins-Bot/${sha}/reports/books/`;
const read = file => readFileSync(file, "utf8").trim();
const commit = s => /^[0-9a-f]{7,40}$/.test(s || "");
let phase = "invalid commit or previous commit prefix", disarmed = false, attempted = false;
function requireCheck(ok, message) {
  if (!ok) {
    phase = message;
    throw new Error(message);
  }
}

function current() {
  phase = "cannot verify the installed commit";
  const active = read(D + "/COMMIT");
  requireCheck(commit(active) && (expected === undefined || active.startsWith(expected)), "previous commit mismatch");
  return active;
}

function service(restarting = false) {
  phase = "cannot verify the burst process";
  const list = JSON.parse(execFileSync("pm2", ["jlist"], {
    encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 16 << 20, timeout: 5000
  })).filter(p => p.name === "burst");
  const p = list[0], env = p?.pm2_env;
  requireCheck(list.length === 1, "need exactly one burst process");
  if (restarting && (env?.status !== "online" || !p.pid)) return null;
  requireCheck(env?.status === "online" && p.pid > 0, "need an online burst process");
  requireCheck(env.pm_exec_path === D + "/run.mjs" && (!env.BURST_DIR || env.BURST_DIR === D),
    "burst process does not use the expected installation");
  return { pid: p.pid, started: env.pm_uptime, restarts: env.restart_time };
}

function settings() {
  phase = "missing settings or wallet";
  const env = {};
  for (const line of read(D + "/.env").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*["']?([^"'\s#]+)/);
    if (m) env[m[1]] = m[2];
  }
  const wallet = statSync(env.BURST_WALLET || "/root/burst-wallet/wallet.json");
  const port = Number(env.BURST_PORT || 8791);
  requireCheck(wallet.isFile() && wallet.size > 0 && Object.keys(env).length > 0, phase);
  requireCheck(Number.isInteger(port) && port > 0 && port <= 65535, "invalid health port");
  return port;
}

function flat() {
  phase = "cannot verify position journals";
  requireCheck(read(D + "/LIVE") === "off", "LIVE changed during deployment");
  const data = D + "/data";
  return readdirSync(data).filter(f => /^position(?:-\d+)?\.json$/.test(f))
    .every(f => JSON.parse(read(data + "/" + f)) === null);
}

async function waitForExits() {
  const deadline = performance.now() + 300_000;
  let since = null;
  while (performance.now() < deadline) {
    if (flat()) {
      since ??= performance.now();
      if (performance.now() - since >= 4000) return;
    } else since = null;
    await sleep(Math.min(1000, Math.max(1, deadline - performance.now())));
  }
  requireCheck(false, "positions still pending or not flat for four seconds");
}

async function price() {
  const sources = [
    ["https://api.coinbase.com/v2/prices/SOL-USD/spot",
      j => j.data?.base === "SOL" && j.data.currency === "USD" ? Number(j.data.amount) : null],
    ["https://api.coingecko.com/api/v3/simple/price?ids=solana&vs_currencies=usd", j => j.solana?.usd]
  ];
  for (const [url, parse] of sources) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(4000), redirect: "error" });
      if (!r.ok) continue;
      const usd = parse(await r.json());
      if (Number.isFinite(usd) && usd > 0) return { usd, usdAt: Date.now() };
    } catch {}
  }
  return { usd: null, usdAt: null };
}

async function verify(port, previous) {
  const deadline = performance.now() + 60_000;
  let stable = null, since;
  while (performance.now() < deadline) {
    const p = service(true);
    if (!p || p.pid === previous.pid) {
      stable = null;
      await sleep(2000);
      continue;
    }
    if (!stable || stable.pid !== p.pid || stable.started !== p.started || stable.restarts !== p.restarts) {
      stable = p;
      since = performance.now();
    }
    if (performance.now() - since >= 15_000) {
      try {
        const r = await fetch("http://127.0.0.1:" + port + "/health", {
          signal: AbortSignal.timeout(2500), redirect: "error"
        });
        if (r.ok && (await r.json()).ok === true) {
          const check = service(true);
          if (check?.pid === p.pid && check.started === p.started && check.restarts === p.restarts) return;
        }
      } catch {}
    }
    await sleep(2000);
  }
  requireCheck(false, "service failed stability or feed health check");
}

async function stage(FILES, tests) {
  phase = "cannot stage release";
  mkdirSync(REL, { recursive: true });
  for (const [src, dst] of FILES) {
    phase = "download failed for " + src;
    const r = await fetch(RAW + src, { signal: AbortSignal.timeout(15000), redirect: "error" });
    requireCheck(r.ok, phase);
    writeFileSync(REL + "/" + dst, await r.text());
  }
  // Never change the dependencies under a running service.
  phase = "installed feed library missing or incompatible";
  requireCheck(JSON.parse(read(D + "/node_modules/@triton-one/yellowstone-grpc/package.json")).version === "10.1.0", phase);
  const run = args => execFileSync(process.execPath, args, { cwd: REL, stdio: "ignore", timeout: 240000 });
  for (const [, f] of FILES) if (f.endsWith(".mjs")) {
    phase = "syntax check failed for " + f;
    run(["--check", f]);
  }
  phase = "staged bot checks failed";
  run(["test.mjs"]);
  phase = "staged module tests failed";
  run(["--test", ...tests, "burst_levels.test.mjs"]);
  console.log("Staged files passed syntax checks and both test suites.");
}

async function upgrade() {
  const previous = current(), original = service();
  settings();
  const modules = ["engine", "decode", "tx", "trader", "run", "page", "fresh", "board", "pool", "record", "strategy", "evidence", "receipts", "release", "outcomes", "test"];
  const tests = ["strategy", "evidence", "receipts", "guard", "page", "release", "outcomes"].map(name => name + ".test.mjs");
  const FILES = [
    ...[...modules.map(name => name + ".mjs"), ...tests, "fixtures.jsonl", "orders.json"].map(f => ["burst/" + f, f]),
    ["jd/live.mjs", "jdlive.mjs"],
    ["tools/burst_levels.mjs", "burst_levels.mjs"],
    ["tools/burst_levels.test.mjs", "burst_levels.test.mjs"]
  ];
  mkdirSync(D + "/releases", { recursive: true });
  await stage(FILES, tests);
  const port = settings();
  requireCheck(service().pid === original.pid, "service changed during staging");
  requireCheck(current() === previous, "commit changed during staging");
  phase = "could not disarm";
  writeFileSync(D + "/LIVE", "off\n");
  disarmed = true;
  console.log("LIVE off. Waiting for all positions to clear.");
  await waitForExits();

  const quote = await price();
  requireCheck(settings() === port && service().pid === original.pid && current() === previous, "installation changed while waiting");
  requireCheck(flat(), "position appeared while waiting");
  phase = "cannot prepare release files";
  for (const [, f] of FILES) copyFileSync(REL + "/" + f, D + "/" + f + ".tmp");
  requireCheck(flat(), "position appeared before activation");
  phase = "release file replacement failed";
  for (const [, f] of FILES) renameSync(D + "/" + f + ".tmp", D + "/" + f);
  writeFileSync(D + "/COMMIT.tmp", sha + "\n");
  writeFileSync(D + "/ACTIVATION.json.tmp", JSON.stringify({ sha, at: Date.now(), ...quote }) + "\n");
  renameSync(D + "/COMMIT.tmp", D + "/COMMIT");
  renameSync(D + "/ACTIVATION.json.tmp", D + "/ACTIVATION.json");
  requireCheck(flat(), "position appeared before restart");
  phase = "PM2 restart failed";
  attempted = true;
  execFileSync("pm2", ["restart", "burst", "--update-env"], { stdio: "ignore", timeout: 30000 });
  await verify(port, original);
  requireCheck(read(D + "/COMMIT") === sha && flat(), "post-deploy journal check failed");
  console.log(JSON.stringify({ sha, healthy: true, stable: true, armed: false, ...quote }));
}

let locked = false;
try {
  requireCheck(commit(sha) && (expected === undefined || commit(expected)), phase);
  phase = "could not acquire deployment lock";
  writeFileSync(D + "/.deploy.lock", String(process.pid), { flag: "wx" });
  locked = true;
  await upgrade();
} catch {
  const state = !disarmed ? "LIVE unchanged." : attempted ? "Check PM2 and LIVE before further action."
    : "No restart requested. Keep LIVE off and verify the existing service.";
  console.error("Deployment halted. " + phase + ". " + state);
  process.exitCode = 1;
} finally {
  if (locked) unlinkSync(D + "/.deploy.lock");
}
