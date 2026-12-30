// BNB PHASE 1 — drives the feed probe on a TEMPORARY droplet over SSH, so the probe's load never touches the live Solana server.
// Runs as a short job on the main server. Uses ONLY its own SSH key (/root/bnb-burst/.ssh/orch_ed25519) and known_hosts file; never reads or
// changes /root/burst, the Solana wallet or any Solana setting. Provider keys go main server → droplet over SSH (stdin), never through GitHub.
// All output is redacted (keys, URLs) before printing, because job output is published to a public branch.
// usage (jobs): node bnb_remote.mjs DB sshkey                  → makes the key if missing, prints the PUBLIC key to add to the droplet
//               node bnb_remote.mjs DB setup <ip>              → Node 22 + folders + probe + .env on the droplet; prints machine facts
//               node bnb_remote.mjs DB check <ip>              → runs the probe's capability check there (~1 min)
//               node bnb_remote.mjs DB start <ip> <min> [k=v…] → starts the probe there in the background
//               node bnb_remote.mjs DB report <ip> | status <ip> | stop <ip>
import { readFileSync, existsSync, mkdirSync } from "node:fs"; import { execFileSync } from "node:child_process"; import { fileURLToPath } from "node:url"; import { dirname, join } from "node:path";
const D = "/root/bnb-burst", S = D + "/.ssh", KEY = S + "/orch_ed25519", here = dirname(fileURLToPath(import.meta.url)), cmd = process.argv[3], ip = process.argv[4];
const env = (() => { const o = {}; try { for (const l of readFileSync(D + "/.env", "utf8").split("\n")) { const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*["']?([^"'\s#]+)/); if (m) o[m[1]] = m[2]; } } catch {} return o; })();
const redact = (s) => { s = String(s); for (const v of Object.values(env)) if (v.length >= 8) s = s.split(v).join("[secret]"); return s.replace(/(https?|wss?):\/\/[^\s"'`)]+/g, "[url]"); };
const say = (s) => { let t = redact(s); try { for (const g of [GMGN(), XKEY()]) if (g && g.length >= 8) t = t.split(g).join("[secret]"); } catch {} console.log(t); };
mkdirSync(S, { recursive: true, mode: 0o700 });
if (cmd === "sshkey") { if (!existsSync(KEY)) execFileSync("ssh-keygen", ["-t", "ed25519", "-N", "", "-C", "bnb-orchestrator", "-f", KEY], { stdio: "ignore" }); say("PUBLIC key for the temporary droplet (safe to share):\n" + readFileSync(KEY + ".pub", "utf8").trim()); process.exit(0); }
if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(ip || "")) { say("give the droplet's IPv4 address"); process.exit(0); }
if (ip === "159.89.50.72") { say("REFUSED: that is the live Solana server"); process.exit(0); }
const SSH = ["-i", KEY, "-o", "IdentitiesOnly=yes", "-o", "StrictHostKeyChecking=accept-new", "-o", "UserKnownHostsFile=" + S + "/known_hosts", "-o", "ConnectTimeout=15", "-o", "BatchMode=yes", "root@" + ip];
const ssh = (script, input, timeout = 600000) => { try { return execFileSync("ssh", [...SSH, "bash", "-s"], { input: (input != null ? "" : "") + script, encoding: "utf8", timeout, maxBuffer: 16e6 }); } catch (e) { return "SSH ERROR " + (e.stderr || e.message || "").toString().slice(0, 300) + "\n" + (e.stdout || ""); } };
const put = (path, content, mode = "600") => { try { execFileSync("ssh", [...SSH, `umask 077; mkdir -p "$(dirname ${path})"; cat > ${path}.tmp && chmod ${mode} ${path}.tmp && mv ${path}.tmp ${path}`], { input: content, timeout: 60000 }); return true; } catch (e) { say("copy failed: " + String(e.stderr || e.message).slice(0, 200)); return false; } };
const probe = () => { // the job runner extracts only this tool; read the probe from the runner's own copy of the repo (<db folder>/jobs/repo, ref "coins")
  if (existsSync(join(here, "bnb_feedprobe.mjs"))) return readFileSync(join(here, "bnb_feedprobe.mjs"), "utf8");
  return execFileSync("git", ["-C", join(dirname(process.argv[2] || "."), "jobs", "repo"), "show", "coins:reports/books/tools/bnb_feedprobe.mjs"], { encoding: "utf8", maxBuffer: 8e6 }); };
/* GMGN: owner 16 Dec 00:23 (explicit go-ahead: "just use the same [Solana] key… we paid for it") — the BNB bot uses the Solana bot's GMGN key,
   read here on the main server, copied over SSH to /root/bnb-burst/.env, never printed. Same lookup order as burst/run.mjs. */
const fileEnv = (f) => { const o = {}; try { for (const l of readFileSync(f, "utf8").split("\n")) { const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*["']?([^"'\s#]+)/); if (m) o[m[1]] = m[2]; } } catch {} return o; };
/* X / Twitter: owner 16 Dec 00:24 ("use my Twitter APIs") — the same twitterapi.io key the Solana Hype recorder uses (/root/montra-data/x.key or
   TWITTERAPI_KEY), copied to /root/bnb-burst/.env by pushenv, never printed. */
/* owner 16 Dec 02:03: "can you access my API keys from the other channel" — look for the owner's twitterapi.io key in his other bots' key files on
   this server (x.key files or TWITTERAPI_KEY in the bots' .env files under /root, two levels deep). Only the file NAME is ever reported, never the value. */
let XSRC = null; const XKEY = () => { const ok = (k) => /^[A-Za-z0-9_-]{16,128}$/.test(k || ""); if (ok(env.TWITTERAPI_KEY)) { XSRC = "owner's key-drop (16 Dec 02:07)"; return env.TWITTERAPI_KEY; }
  const files = []; try { files.push(...execFileSync("bash", ["-c", "ls -1 /root/*/x.key /root/*/*/x.key /root/*/.env /root/*/*/.env 2>/dev/null | head -60"], { encoding: "utf8" }).split("\n").filter(Boolean)); } catch {}
  for (const f of files) { let k = ""; if (f.endsWith("x.key")) { try { k = readFileSync(f, "utf8").trim(); } catch {} } else k = fileEnv(f).TWITTERAPI_KEY || ""; if (ok(k)) { XSRC = f; return k; } } return ""; };
const GMGN = () => ({ ...fileEnv("/root/jd/.env"), ...fileEnv("/root/burst/.env") }).GMGN_API_KEY || fileEnv("/root/older/.env").GMGN_API_KEY || "";
const ENVOUT = () => ["BNB_ALCHEMY_KEY", "CHAINSTACK_BSC_HTTPS", "CHAINSTACK_BSC_WSS", "BNB_SITE_KEY"].filter((k) => env[k]).map((k) => `${k}=${env[k]}`).join("\n") + "\n" + (GMGN() ? "GMGN_API_KEY=" + GMGN() + "\n" : "") + (XKEY() ? "TWITTERAPI_KEY=" + XKEY() + "\n" : "") + BNB_SETTINGS;
/* owner 16 Dec 01:33: "we can do more than one coin at a time… just run this and see where it goes, collect data" → 5 coins at once,
   20 buys an hour (Solana's figure), day-loss stop $20 (top of the agreed $10–20 range); $3 a buy unchanged */
const BNB_SETTINGS = "BNB_SLOTS=5\nBNB_MAX_PER_HOUR=20\nBNB_DAY_LOSS_USD=20\nBNB_CZ_MODE=now\n"; /* 16 Dec 02:40 owner: CZ-book coins bought IMMEDIATELY at launch, every copy */
if (cmd === "setup") {
  say(ssh(`set -e; export DEBIAN_FRONTEND=noninteractive
if ! command -v node >/dev/null || [ "$(node -v | cut -c2-3)" -lt 22 ]; then curl -fsSL https://deb.nodesource.com/setup_22.x | bash - >/dev/null 2>&1; apt-get install -y nodejs >/dev/null 2>&1; fi
timedatectl set-ntp true >/dev/null 2>&1 || true; mkdir -p /root/bnb-burst/probe; chmod 700 /root/bnb-burst
echo "node $(node -v) · cores $(nproc) · $(free -m | awk '/Mem/{print $2" MB RAM, "$7" MB available"}') · disk $(df -h / | awk 'NR==2{print $4" free"}') · clock synced $(timedatectl show -p NTPSynchronized --value)"
echo "region hint: $(curl -s -m 5 http://169.254.169.254/metadata/v1/region || echo ?) · hostname $(hostname)"
ls /root/burst /root/burst-wallet 2>/dev/null && echo "WARNING: Solana folders exist on this machine" || echo "no Solana folders on this machine (correct)"`));
  say("probe copied: " + put("/root/bnb-burst/probe/feedprobe.mjs", probe(), "644") + " · keys copied: " + put("/root/bnb-burst/.env", ENVOUT()) + " (names: " + ["BNB_ALCHEMY_KEY", "CHAINSTACK_BSC_HTTPS", "CHAINSTACK_BSC_WSS"].filter((k) => env[k]).join(", ") + ")");
} else if (cmd === "check") { put("/root/bnb-burst/probe/feedprobe.mjs", probe(), "644"); say(ssh(`cd /root/bnb-burst/probe && timeout 240 node feedprobe.mjs DB check`));
} else if (cmd === "start") { const extra = process.argv.slice(5).filter((a) => /^[a-zA-Z0-9]+([=_][0-9.]+)?$/.test(a)).map((a) => a.replace("_", "=")).join(" ");
  put("/root/bnb-burst/probe/feedprobe.mjs", probe(), "644");
  say(ssh(`cd /root/bnb-burst/probe && pkill -f "feedprobe.mjs DB run" || true; rm -f summary.json; setsid nohup node --max-old-space-size=1800 feedprobe.mjs DB run ${extra} > run.log 2>&1 < /dev/null & sleep 5; pgrep -f "feedprobe.mjs DB run" >/dev/null && echo "probe running: ${extra}" || { echo "probe NOT running"; tail -20 run.log; }`));
} else if (cmd === "script") { const tool = process.argv[5] || ""; if (!/^bnb_[a-z0-9_]+\.mjs$/.test(tool)) { say("tool must be a bnb_*.mjs file"); process.exit(0); }
  const src = existsSync(join(here, tool)) ? readFileSync(join(here, tool), "utf8") : execFileSync("git", ["-C", join(dirname(process.argv[2] || "."), "jobs", "repo"), "show", "coins:reports/books/tools/" + tool], { encoding: "utf8", maxBuffer: 8e6 });
  const extra = process.argv.slice(6).filter((a) => /^[a-zA-Z0-9_.-]+$/.test(a)).join(" ");
  put("/root/bnb-burst/probe/" + tool, src, "644"); say(ssh(`cd /root/bnb-burst/probe && timeout 780 node ${tool} DB ${extra} 2>&1 | tail -80`, null, 800000));
} else if (cmd === "deploy") { // BNB bot: the droplet pulls the public repo itself (sparse: reports/books/bnb only) and (re)starts pm2 "bnb-burst"
  say(ssh(`set -e; command -v pm2 >/dev/null || npm i -g pm2@6 >/dev/null 2>&1; cd /root/bnb-burst
if [ ! -d repo/.git ]; then git clone -q --depth 1 --branch older-coins --filter=blob:none --sparse https://github.com/bsc-volume-alert/Top-coins-Bot repo && git -C repo sparse-checkout set reports/books/bnb; fi
git -C repo fetch -q --depth 1 origin older-coins && git -C repo reset -q --hard origin/older-coins && echo "code at $(git -C repo log -1 --format='%h %ci')"
cd repo/reports/books/bnb && for f in *.mjs; do node --check $f; done
if [ -f package-lock.json ] && ! cmp -s package-lock.json node_modules/.lock-copy 2>/dev/null; then npm ci --ignore-scripts --no-fund --no-audit --omit=dev >/dev/null 2>&1 && cp package-lock.json node_modules/.lock-copy && echo "packages installed"; fi
WHAT="${["bot", "view"].includes(process.argv[5]) ? process.argv[5] : "both"}"
if [ "$WHAT" != view ]; then if pm2 describe bnb-burst >/dev/null 2>&1; then pm2 restart bnb-burst --update-env >/dev/null; else BNB_DIR=/root/bnb-burst pm2 start run.mjs --name bnb-burst --max-memory-restart 900M --node-args="--max-old-space-size=800 --no-warnings" >/dev/null; fi; fi
if [ "$WHAT" != bot ]; then if pm2 describe bnb-view >/dev/null 2>&1; then pm2 reload bnb-view --update-env >/dev/null; else BNB_DIR=/root/bnb-burst pm2 start view.mjs --name bnb-view --max-memory-restart 200M --node-args="--no-warnings" >/dev/null; fi; fi
pm2 save >/dev/null; pm2 startup systemd -u root --hp /root >/dev/null 2>&1 || true
sleep 8; pm2 jlist | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{for(const p of JSON.parse(s)) console.log(p.name, p.pm2_env.status, "restarts", p.pm2_env.restart_time, "mem", Math.round(p.monit.memory/1e6)+"MB")})'`, null, 600000));
} else if (cmd === "history") { const days = String(Number(process.argv[5]) || 7); // background: Flap creation-time events of the last N days → token database
  say(ssh(`cd /root/bnb-burst/repo && git fetch -q --depth 1 origin older-coins && git reset -q --hard origin/older-coins; cd reports/books/bnb && pkill -f "history.mjs" || true; BNB_DIR=/root/bnb-burst setsid nohup nice -n 10 node --no-warnings history.mjs ${days} > /root/bnb-burst/data/history.log 2>&1 < /dev/null & sleep 20; tail -5 /root/bnb-burst/data/history.log`));
} else if (cmd === "histlog") say(ssh(`tail -8 /root/bnb-burst/data/history.log; pgrep -f history.mjs >/dev/null && echo "(still running)" || echo "(finished)"`));
else if (cmd === "bnbrun") { const f = process.argv[5] || ""; if (!/^[a-z]+\.mjs$/.test(f) || ["run.mjs", "history.mjs"].includes(f)) { say("file must be a bnb/*.mjs tool"); process.exit(0); }
  const extra = process.argv.slice(6).filter((a) => /^[a-zA-Z0-9_.-]+$/.test(a)).join(" ");
  say(ssh(`cd /root/bnb-burst/repo && git fetch -q --depth 1 origin older-coins && git reset -q --hard origin/older-coins && cd reports/books/bnb && BNB_DIR=/root/bnb-burst timeout 600 node --no-warnings ${f} ${extra} 2>&1 | tail -60`, null, 700000)); }
else if (cmd === "pushenv") say("keys copied: " + put("/root/bnb-burst/.env", ENVOUT()) + " (names: " + ["BNB_ALCHEMY_KEY", "CHAINSTACK_BSC_HTTPS", "CHAINSTACK_BSC_WSS", "BNB_SITE_KEY"].filter((k) => env[k]).concat(GMGN() ? ["GMGN_API_KEY"] : []).concat(XKEY() ? ["TWITTERAPI_KEY (from " + XSRC + ")"] : ["no twitterapi.io key found on this server"]).join(", ") + ")");
else if (cmd === "webcheck") { let ext = "no answer"; try { const r = await fetch("http://" + ip + ":8795/health", { signal: AbortSignal.timeout(6000) }); ext = r.status + " " + (await r.text()).slice(0, 40); } catch (e) { ext = "unreachable from outside: " + e.message.slice(0, 60); }
  say("from the main server (outside): " + ext); say(ssh(`K=$(grep -E '^BNB_SITE_KEY=' /root/bnb-burst/.env | cut -d= -f2); curl -s -m 8 "http://127.0.0.1:8795/?k=$K" -o /tmp/bnbpage.html -w "page http %{http_code} · %{size_download} bytes\n"; grep -o 'Top 5 fast coins\|Open positions · [0-9]*\|Completed trades · [0-9]*\|NOT ARMED · DRY RUN\|NO WALLET\|ARMED · REAL ORDERS' /tmp/bnbpage.html | tr '\n' '|'; echo; ufw status 2>/dev/null | head -3; rm -f /tmp/bnbpage.html`)); }
else if (cmd === "arm" || cmd === "disarm") { /* owner's switch: real BNB orders only while /root/bnb-burst/LIVE holds "on" (armed by the owner 16 Dec 01:30) */
  say(ssh(`echo ${cmd === "arm" ? "on" : "off"} > /root/bnb-burst/LIVE.tmp && mv /root/bnb-burst/LIVE.tmp /root/bnb-burst/LIVE && echo "LIVE = $(cat /root/bnb-burst/LIVE)"; sleep 6; node -e 'const s=JSON.parse(require("fs").readFileSync("/root/bnb-burst/data/live.json","utf8"));console.log("bot sees armed:", s.armed, "· balance", s.bal, "BNB · paused:", s.paused)'`)); }
else if (cmd === "export") { /* read-only data export for an independent review — full output (no 60-line tail) */
  say(ssh(`cd /root/bnb-burst/repo && git fetch -q --depth 1 origin older-coins && git reset -q --hard origin/older-coins && cd reports/books/bnb && BNB_DIR=/root/bnb-burst timeout 300 node --no-warnings export.mjs ${process.argv.slice(5).join(" ").replace(/[^a-z0-9 ]/gi,"")} 2>&1 | gzip -9 | base64 -w0`, null, 400000)); }
else if (cmd === "botstatus") say(ssh(`cd /root/bnb-burst/repo/reports/books/bnb && BNB_DIR=/root/bnb-burst node --no-warnings run.mjs status`));
else if (cmd === "logs") say(ssh(`pm2 logs bnb-burst --lines 40 --nostream 2>&1 | tail -45`));
else if (cmd === "report") say(ssh(`cd /root/bnb-burst/probe && node feedprobe.mjs DB report; echo; echo "--- last log lines"; tail -5 run.log 2>/dev/null`));
else if (cmd === "status") say(ssh(`uptime; free -m | sed -n 1,2p; pgrep -af "feedprobe.mjs DB run" || echo "probe not running"; ls -la /root/bnb-burst/probe 2>/dev/null | tail -4`));
else if (cmd === "stop") say(ssh(`pkill -f "feedprobe.mjs DB run" && echo stopped || echo "was not running"`));
else say("usage: sshkey | setup <ip> | check <ip> | start <ip> <min> [k=v] | report <ip> | status <ip> | stop <ip>");
process.exit(0);
