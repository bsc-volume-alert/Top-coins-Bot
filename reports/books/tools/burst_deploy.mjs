// Authorized upgrade of an existing burst service. No first install or arming.
// node burst_deploy.mjs <unused database> <commit> [expected previous commit prefix] [carry-one]
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, readFileSync, readdirSync, renameSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";
import { performance } from "node:perf_hooks";

const sha = process.argv[3], expected = process.argv[4], carryBook = process.argv[5] === "carry-book", carryAll = process.argv[5] === "carry-all" || process.argv[5] === "carry-exiting" || process.argv[5] === "carry-settling", carrySettling = process.argv[5] === "carry-settling" /* 16 Dec 13:45: a slot stuck in "settling" (sale landed, receipt chain incomplete) is carried; it settles again on start */, carryExiting = process.argv[5] === "carry-exiting" /* 15 Dec 11:40 owner go: also carry a coin whose sale is DECIDED but was never sent (stuck behind a refusing check) — the restart retries the sale */, carry = process.argv[5] === "carry-one" || carryBook; /* carry-all: owner approved 14 Dec 03:00 — keep trading through updates; every held coin of any book is carried and restored from its position file */ /* carry-book: owner approved 14 Dec 02:16 — carry one held book coin (BEAT) through the upgrade so the new Sell button can sell it */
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

function positions() {
  phase = "cannot verify position journals";
  requireCheck(read(D + "/LIVE") === "off", "LIVE changed during deployment");
  const data = D + "/data";
  return readdirSync(data).filter(f => /^position(?:-\d+)?\.json$/.test(f))
    .map(f => JSON.parse(read(data + "/" + f))).filter(p => p !== null);
}

const positive = n => Number.isFinite(n) && n > 0;
const tag = p => createHash("sha256").update(p.buySig + "|" + p.mint).digest("hex");
const history = name => read(D + "/data/" + name + ".jsonl").split("\n").filter(Boolean).map(line => JSON.parse(line));
const matches = (r, p) => r.id === p.buySig || r.buySig === p.buySig;
const same = (p, before) => p && p.mint === before.mint && p.buySig === before.buySig &&
  p.entry === before.entry && p.t0 === before.t0 && p.fillT === before.fillT &&
  p.raw === before.raw && p.buySlot === before.buySlot && p.high >= before.high && p.state === before.state;

function plain(p) {
  return p?.state === "open" && (carryBook || !p.signal?.book) && !p.paper &&
    typeof p.mint === "string" && p.mint.trim() && typeof p.buySig === "string" && p.buySig.trim() &&
    typeof p.raw === "string" && /^[1-9]\d{0,19}$/.test(p.raw) && BigInt(p.raw) < 2n ** 64n &&
    Number.isSafeInteger(p.buySlot) && p.buySlot > 0 &&
    positive(p.entry) && positive(p.high) && Number.isSafeInteger(p.t0) && p.t0 > 0 &&
    Number.isSafeInteger(p.fillT) && p.fillT >= p.t0 && Date.now() - p.fillT >= 300_000 &&
    !p.exitWhy && !p.why && !p.exitT && !p.exitRef && !p.sellSentT && !p.sellErr && !p.sellSig &&
    !p.saleSeenAt && !p.tries && !p.failedTx && Array.isArray(p.sellSigs) && !p.sellSigs.length;
}

// The old service writes status once per minute. Cross-check its single holding
// against the journal and confirmed buy. No unresolved recent orders may remain.
function eligible(list) {
  if (list.length !== 1 || !plain(list[0])) return null;
  phase = "cannot verify Classic position history";
  const p = list[0], now = Date.now(), status = JSON.parse(read(D + "/data/status.json"));
  const trader = status.trader, open = trader?.opens?.[0];
  if (!Number.isSafeInteger(status.t) || status.t > now || now - status.t > 90_000 ||
      status.up !== true || status.independentClock !== true || !(status.tx > 0) ||
      !trader || (trader.paused !== null && trader.paused !== false) ||
      trader.opens?.length !== 1 || open?.state !== "open" || open.mint !== p.mint ||
      open.entry !== p.entry || open.fillT !== p.fillT || open.t !== p.t0 ||
      (positive(open.high) && open.high > p.high) || (p.high < p.entry && p.high !== open.high)) return null;
  const trades = history("trades"), orders = history("orders");
  if (trades.some(r => matches(r, p)) ||
      !orders.some(o => o.action === "buy" && o.mint === p.mint && o.sig === p.buySig && o.result === "confirmed" && o.slot === p.buySlot) ||
      orders.some(o => o.action === "sell" && o.mint === p.mint && o.t >= p.t0)) return null;
  const resolved = new Set(orders.filter(o => o.action === "buy" && (o.result === "confirmed" || o.cost != null)).map(o => o.sig));
  for (const r of trades) {
    resolved.add(r.buySig || r.id);
    if (r.sellSig) resolved.add(r.sellSig);
    for (const sig of r.sellSigs || []) resolved.add(sig);
  }
  if (orders.some(o => o.result === "submitted" && now - o.t < 300_000 && (!o.sig || !resolved.has(o.sig)))) return null;
  return p;
}

async function waitForExits() {
  if (carryAll) {
    const deadline = performance.now() + 300_000, key = l => l.map(p => p.mint + "|" + p.buySig + "|" + p.entry).sort().join(",");
    let since = null, last = null;
    while (performance.now() < deadline) {
      const list = positions(), now = Date.now(), orders = history("orders");
      const settled = list.every(p => (carrySettling && p?.state === "settling" && typeof p.buySig === "string" && p.sellSigs?.length) || (carryExiting && p?.state === "selling" && typeof p.buySig === "string" && p.entry > 0 && !p.sellSentT && !p.sellSig && !p.sellSigs?.length) /* 16 Dec 18:25: a sale refused before ANY order was sent (nothing in flight) may be carried — restore() re-sells it */ || p?.state === "open" && typeof p.buySig === "string" && p.entry > 0 && (carryExiting || !p.exitWhy) && !p.sellSentT && !p.sellSigs?.length) &&
        !orders.some(o => o.result === "submitted" && now - o.t < 120_000);
      const k = settled ? key(list) : null;
      if (k != null && k === last) { if (performance.now() - since >= 4000) return list.length ? list : null; } else { last = k; since = performance.now(); }
      await sleep(1000);
    }
    requireCheck(false, "held coins were mid-order for 5 minutes");
  }
  const deadline = performance.now() + 300_000;
  let since = null, hold = null, flatOnly = !carry;
  while (performance.now() < deadline) {
    const list = positions();
    if (!list.length) {
      if (hold) since = null;
      hold = null;
      flatOnly = true;
      since ??= performance.now();
    } else {
      const next = flatOnly ? null : eligible(list);
      if (next && (!hold || same(next, hold))) {
        hold = next;
        since ??= performance.now();
      } else {
        // Never swap in another holding or resume carrying after a pending order.
        flatOnly = true;
        hold = since = null;
      }
    }
    if (since != null && performance.now() - since >= 4000) return hold;
    await sleep(Math.min(1000, Math.max(1, deadline - performance.now())));
  }
  requireCheck(false, "positions still pending or unstable");
}

// Recheck after every slow operation and capture the most recent trailing high.
function recheck(hold) {
  if (carryAll) { const list = positions(); requireCheck(list.every(p => (carrySettling && p?.state === "settling" && p.sellSigs?.length) || (carryExiting && p?.state === "selling" && !p.sellSentT && !p.sellSig && !p.sellSigs?.length) || (p?.state === "open" && (carryExiting || !p.exitWhy) && !p.sellSigs?.length)), "a held coin started selling before restart"); return list.length ? list : null; }
  const list = positions(), latest = hold && eligible(list);
  requireCheck(hold ? same(latest, hold) : !list.length, "position changed before restart");
  return latest;
}

function restored(pid, hold, at) {
  const list = positions();
  if (carryAll) {
    const s = JSON.parse(read(D + "/data/readiness.json")), now = Date.now();
    return s.pid === pid && s.commit === sha && Number.isSafeInteger(s.t) && s.t >= at && now - s.t <= 10_000 && s.paused === false &&
      s.armed === false && s.healthy === true && Array.isArray(s.held) && s.held.length === list.length && s.active === list.length &&
      list.every(p => (carrySettling && p.state === "settling") || s.held.some(h => h.entry === p.entry && h.fillT === p.fillT && (h.state === "open" || h.state === "selling")));
  }
  if (!hold) return !list.length;
  const s = JSON.parse(read(D + "/data/readiness.json")), now = Date.now();
  if (s.pid !== pid || s.commit !== sha || !Number.isSafeInteger(s.t) || s.t < at ||
      s.t > now || now - s.t > 10_000 || s.paused !== false || s.armed !== false ||
      s.healthy !== true || !Array.isArray(s.held)) return false;
  const closed = history("trades").filter(r => matches(r, hold));
  if (!list.length) {
    const r = closed[0];
    return s.active === 0 && !s.held.length && closed.length === 1 && r.mint === hold.mint &&
      r.entry === hold.entry && r.fillT === hold.fillT && Number.isFinite(r.pnl) &&
      (r.settledT ?? r.exitT) >= at && (r.sellSig || r.sellSigs?.length > 0);
  }
  const h = s.held[0];
  return s.active === 1 && s.held.length === 1 && !closed.length && list.length === 1 &&
    plain(list[0]) && same(list[0], hold) && (carryBook || h?.legacy === true) && h.verified === true &&
    h.state === "open" && h.tag === tag(hold) && h.entry === hold.entry &&
    h.fillT === hold.fillT && positive(h.high) && h.high >= hold.high;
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

async function verify(port, previous, hold, at) {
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
          if (check?.pid === p.pid && check.started === p.started && check.restarts === p.restarts &&
              restored(p.pid, hold, at)) return p.pid;
        }
      } catch {}
    }
    await sleep(2000);
  }
  requireCheck(false, "service failed stability, feed health or handover check");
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
  const modules = ["engine", "decode", "tx", "trader", "run", "page", "fresh", "board", "pool", "record", "strategy", "evidence", "receipts", "release", "outcomes", "missed", "hype", "pda", "aftermath", "sigwatch", "hourtop", "afterbuy", "walletage", "holdflow", "xbook", "test"]; /* 18 Dec 2.2: xbook (ChatGPT review: was missing) */
  const tests = ["strategy", "evidence", "receipts", "guard", "page", "release", "outcomes", "missed", "gmgn", "hype", "aftermath", "sigwatch", "hourtop", "afterbuy", "holdflow", "xbook"].map(name => name + ".test.mjs");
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
  console.log(carryAll ? "LIVE off. Carrying every held coin through the restart." : carry ? "LIVE off. Checking Classic handover or flat state." : "LIVE off. Waiting for all positions to clear.");
  let hold = await waitForExits();

  const quote = await price();
  requireCheck(settings() === port && service().pid === original.pid && current() === previous, "installation changed while waiting");
  hold = recheck(hold);
  phase = "cannot prepare release files";
  for (const [, f] of FILES) copyFileSync(REL + "/" + f, D + "/" + f + ".tmp");
  hold = recheck(hold);
  phase = "release file replacement failed";
  for (const [, f] of FILES) renameSync(D + "/" + f + ".tmp", D + "/" + f);
  writeFileSync(D + "/COMMIT.tmp", sha + "\n");
  const at = Date.now(), carriedTag = hold && !carryAll ? tag(hold) : null, carriedRaw = carryAll ? null : hold?.raw ?? null;
  writeFileSync(D + "/ACTIVATION.json.tmp", JSON.stringify({ sha, at, ...quote, carriedTag, carriedRaw }) + "\n", { mode: 0o600 });
  renameSync(D + "/COMMIT.tmp", D + "/COMMIT");
  renameSync(D + "/ACTIVATION.json.tmp", D + "/ACTIVATION.json");
  hold = recheck(hold);
  phase = "PM2 restart failed";
  attempted = true;
  execFileSync("pm2", ["restart", "burst", "--update-env"], { stdio: "ignore", timeout: 30000 });
  const pid = await verify(port, original, hold, at);
  requireCheck(read(D + "/COMMIT") === sha && restored(pid, hold, at), "post-deploy journal check failed");
  console.log(JSON.stringify({ sha, healthy: true, stable: true, armed: false, carried: !!hold, ...quote }));
}

let locked = false;
try {
  requireCheck(commit(sha) && (expected === undefined || commit(expected)) &&
    (process.argv[5] === undefined || ((carry || carryAll) && commit(expected))), phase);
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
