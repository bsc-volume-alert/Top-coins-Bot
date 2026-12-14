// Only on explicit owner instruction. Off always permits exits. Supply an expected
// deployment hash after "on" to require the current service to pass all checks.
// node burst_flag.mjs <unused database> on [expected full commit]
import { writeFileSync, readFileSync, existsSync, readdirSync, renameSync } from "node:fs";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
const dir = "/root/burst", data = dir + "/data";
const read = file => readFileSync(file, "utf8").trim();
const on = process.argv[3] === "on", expected = process.argv[4];
if (on && existsSync(dir + "/.deploy.lock")) throw Error("Upgrade still in progress");
if (on && expected !== undefined) {
  try {
    const list = JSON.parse(execFileSync("pm2", ["jlist"], {
      encoding:"utf8", stdio:["ignore","pipe","ignore"], maxBuffer:16 << 20, timeout:5000
    })).filter(p => p.name === "burst");
    const proc = list[0], now = Date.now();
    const release = JSON.parse(read(data + "/releases.jsonl").split("\n").at(-1));
    const s = JSON.parse(read(data + "/readiness.json"));
    const saved = readdirSync(data).filter(f => /^position(?:-\d+)?\.json$/.test(f))
      .map(f => JSON.parse(read(data + "/" + f))).filter(p => p !== null);
    let safe = !saved.length && s.active === 0 && !s.held?.length;
    if (process.argv[5] === "carry-all") { /* owner approved 14 Dec 03:00: arm with held coins of any book after an update — every saved position restored, open and matched */
      safe = saved.length === s.active && Array.isArray(s.held) && s.held.length === saved.length &&
        saved.every(p => p.state === "open" && p.entry > 0 && !p.exitWhy && !p.sellSigs?.length && s.held.some(h => h.entry === p.entry && h.fillT === p.fillT && h.state === "open" && h.high > 0));
    }
    if (process.argv[5] === "carry-one" && saved.length === 1 && s.active === 1 && s.held?.length === 1) {
      const m = JSON.parse(read(dir + "/ACTIVATION.json")), p = saved[0], held = s.held[0];
      const tag = createHash("sha256").update(p.buySig + "|" + p.mint).digest("hex");
      safe = m.sha === expected && tag === m.carriedTag && held.tag === tag && held.legacy && held.verified &&
        held.state === "open" && p.state === "open" && !p.exitWhy && !p.sellSigs?.length && !p.signal?.book &&
        p.entry === held.entry && p.fillT === held.fillT && p.raw === m.carriedRaw && p.high > 0 && held.high > 0;
    }
    if (!(/^[0-9a-f]{40}$/.test(expected) && expected === read(dir + "/COMMIT") &&
      release.sha === expected && s.commit === expected && s.releaseId === release.id && s.ruleId === release.ruleId &&
      list.length === 1 && proc.pm2_env?.status === "online" && proc.pid === s.pid &&
      now - proc.pm2_env.pm_uptime >= 15000 && now >= s.t && now - s.t < 8000 &&
      safe && s.armed === false && read(dir + "/LIVE") === "off" &&
      s.paused === false && s.mode === "all" && s.stake === .05 && s.slots > 0 &&
      s.rendered && s.warm && s.healthy && s.clock && s.observations && s.walletRead &&
      s.aboveReserve && s.lossGateOpen && s.capOpen && !existsSync(dir + "/.deploy.lock"))) throw Error();
  } catch {
    console.error("Release, service or entry check failed. LIVE unchanged.");
    process.exit(1);
  }
}
writeFileSync(dir + "/LIVE." + process.pid, on ? "on\n" : "off\n");
renameSync(dir + "/LIVE." + process.pid, dir + "/LIVE");
console.log("time " + new Date().toISOString() + " · /root/burst/LIVE now says: " + read(dir + "/LIVE"));
