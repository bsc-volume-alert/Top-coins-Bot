// BNB PHASE 1 — FEED PROBE v2 (15 Dec 2026; rewritten after ChatGPT's code review of 7308a7c). WATCH-ONLY: no wallet, no orders, no GMGN.
// Meant to run on a TEMPORARY separate droplet (driven by tools/bnb_remote.mjs), not on the live Solana server.
// FEEDS (same blocks compared; see SCHEDULE):
//   A  alc_ws_logs     Alchemy websocket "logs" (topic filter)            B  alc_poll1s     Alchemy blockNumber + getLogs, awaited loop, ~1 s
//   C1 alc_head_logs   Alchemy newHeads → getLogs(blockHash)               C2 alc_head_rcpts Alchemy newHeads → getBlockReceipts(blockHash)
//   D1 cs_head_logs    Chainstack newHeads → getLogs(blockHash)            D2 cs_head_rcpts  Chainstack newHeads → getBlockReceipts(blockHash)
// SCHEDULE: 0–5 min all six together · 5–60 min B, C1, D1 · outages of C1+D1 head sockets at 20 min (10 s), 30 min (45 s), 40 min (silent socket 15 s).
// PER LOG the record key is blockHash+txHash+logIndex. Each feed's delivery is LIVE (fetched because of that block's own head / poll) or RECOVERED
// (fetched by gap recovery) — recovered deliveries never count as on time. On-time = absolute age (arrival − block time in ms, BEP-520) ≤ deadline,
// over ALL reference logs (missing ones stay in the denominator). Deadlines 250/500/750/1000/1500 ms.
// REFERENCE: ~40 blocks behind the head, every block read from Alchemy + Chainstack (topic getLogs by number) and publicnode (RAW address logs of the
// Flap + Four.meme contracts — unknown topics are reported). Every block gets a coverage status; unresolved blocks make the result INCONCLUSIVE.
// BUDGETS are checked BEFORE every request (feeds and reference); a provider stops at its cap. Outputs are redacted (no URLs, no keys, error codes only).
// usage: node bnb_feedprobe.mjs DB check | run <minutes> [k=v…] | report     (bnb_remote.mjs copies this file to the droplet and runs it there)
import { readFileSync, writeFileSync, existsSync, mkdirSync, renameSync } from "node:fs"; import { execSync } from "node:child_process";
const D = process.env.BNB_DIR || "/root/bnb-burst", OUT = D + "/probe/summary.json", say = (s) => console.log(redact(String(s)));
const cmd = process.argv[3], args = process.argv.slice(4);
const env = (() => { const o = {}; try { for (const l of readFileSync(D + "/.env", "utf8").split("\n")) { const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*["']?([^"'\s#]+)/); if (m) o[m[1]] = m[2]; } } catch {} return o; })();
const SECRETS = Object.values(env).filter((v) => v.length >= 8);
function redact(s) { for (const v of SECRETS) s = s.split(v).join("[secret]"); return s.replace(/(https?|wss?):\/\/[^\s"'`)]+/g, "[url]"); }
const ALC = env.BNB_TEST_ALC ? { id: "alc", http: env.BNB_TEST_ALC, ws: env.BNB_TEST_ALC.replace("http", "ws") } : env.BNB_ALCHEMY_KEY ? { id: "alc", http: "https://bnb-mainnet.g.alchemy.com/v2/" + env.BNB_ALCHEMY_KEY, ws: "wss://bnb-mainnet.g.alchemy.com/v2/" + env.BNB_ALCHEMY_KEY } : null;
const CS = env.CHAINSTACK_BSC_HTTPS ? { id: "cs", http: env.CHAINSTACK_BSC_HTTPS, ws: env.CHAINSTACK_BSC_WSS || null } : null;
const PUB = { id: "pub", http: env.BNB_TEST_PUB || "https://bsc-rpc.publicnode.com" }; // BNB_TEST_* = local test harness only
const FLAP = "0xe2ce6ab80874fa9fa2aae65d277dd6b8e65c9de0", FOUR = "0x5c952063c7fc8610ffdb798152d69f0b9550762b";
const T = { // computed from event signatures, or (†) taken from hashes our Oct 2026 tracker saw live on the Flap Portal
  flapCreate: "0x504e7f360b2e5fe33cbaaae4c593bc55305328341bf79009e43e0e3b7f699603", flapBuy: "0xa800a2038683844fac66747f771bfdfae862eb28b16bcfa387afa9fbacce8ff7",
  flapSell: "0x03a4693e592f5e75dc7c136acb39b146d2b4966c0e509c34f362dee02b3b861a", flapDex: "0x6e4f47630b8745b8cacbd44f42a8a33e7eea7cc08ef22fc7630f4f385784ff7d",
  flapQuote: "0x3ceb902d3c555c21c3415b6aa839104b18e4825b2f8324011ff979089a507a8c", flapTax: "0x1546924f4680b1b2e093fd251c437c8781d81a21ed8ad1895e1f2c9b78db0cd0",
  flapCLPool: "0xb1acc4d02e54a5f769cd0b689d82b8b5d5be55f2557a17d9d202e227cff2d335", flapThresh: "0x6f10bbe11587431707df676556a0551025a4f66551acdddc5793389e20f0d46e",
  flapCurveV2: "0x71a10912a55f73d3cced0d1515c2b33c396c80342522bad0e295ccbede556f37", flapDexPref: "0xfaffa0863d521c9f92f81b87ff6e52ce5d5e2a4b856f15cbca113a69f0c813ee", // †
  flapMigrator: "0xcf2372b9357f0d392563d2cedb11e2b3bf0c14d2b8b75eb8bad073bbea9b0ff9", flapVersion: "0x37502bf23c59a12e1036e7580a8dc056803623dbcd0885abb882adfa069ac89e", // †
  flapAsymTax: "0x46cc246a238d1ca0951a15200994903e2d56cbb0389e63f09d66412a787aa3c0", // FlapTokenAsymmetricTaxSet(address,uint256,uint256) — unverified
  fourCreate: "0x396d5e902b675b032348d3d2e9517ee8f0c4a926603fbc075d3d282ff00cad20", fourBuy: "0x7db52723a3b2cdd6164364b3b766e65e540d7be48ffa89582956d8eaebe62942",
  fourSell: "0x0a5575b3648bae2210cee56bf33254cc1ddfbc7bf637c0af2ac18b14fb1bae19", fourLiq: "0xc18aa71171b358b706fe3dd345299685ba21a5316c66ffa9e319268b033c44b0",
  fourStop: "0x8f9ab4bd7eff0d085f91575d50cd83f97aa5258e24ded7630d4fd6739e857132", // TradeStop(address) — from the docs, unverified live
  v2Swap: "0xd78ad95fa46c994b6551d0da85fc275fe613ce37657fb8d5e3d130840159d822", v2Pair: "0x0d3648bd0f6ba80134a33ba9275ac585d9d315f0ad8355cddefde31afa28d0e9",
  v3Swap: "0x19b47279256b2a23a1665c810c8d55a1758940ee09377d4f8d26497a3577dc83", v3Pool: "0x783cca1c0412dd0d695e784568c96da2e9c22ff989357a2e8b1d9b2b4e6b7118",
  infClSwap: "0x04206ad2b7c0f463bff3dd4f33c5735b0f2957a351e4f79763a4fa9e775dd237", infClInit: "0x426cc62fe6a33a40ba2788c2c87a9c34ee4582b95bc9fa5a7bb7ae70b750b99c",
  infBinSwap: "0x3e8aae37f890eb1f9d63dd4d2062f3f0be757848a0f0760e4f3e53dad556e861", infBinInit: "0xddfde5903015c0eb1671976c6c8f760f1328bec57f15286b6bdab2f955cab9c9" };
const TOPICS = Object.values(T), TSET = new Set(TOPICS);
const FEEDS = ["alc_ws_logs", "alc_poll1s", "alc_head_logs", "alc_head_rcpts", "cs_head_logs", "cs_head_rcpts"], NF = FEEDS.length, DL = [250, 500, 750, 1000, 1500];
const CATS = ["flap_trade", "flap_other", "four_trade", "four_other", "v2_swap", "v3_swap", "inf_cl_swap", "inf_bin_swap", "pool_created", "other"];
function cat(l) { const a = String(l.address).toLowerCase(), t = l.topics?.[0];
  if (a === FLAP) return t === T.flapBuy || t === T.flapSell ? 0 : 1; if (a === FOUR) return t === T.fourBuy || t === T.fourSell ? 2 : 3;
  if (t === T.v2Swap) return 4; if (t === T.v3Swap) return 5; if (t === T.infClSwap) return 6; if (t === T.infBinSwap) return 7; if ([T.v2Pair, T.v3Pool, T.infClInit, T.infBinInit].includes(t)) return 8; return 9; }
const hex = (n) => "0x" + n.toString(16), num = (h) => parseInt(h, 16), nap = (ms) => new Promise((r) => setTimeout(r, ms));
const keyOf = (l) => `${String(l.blockHash).toLowerCase()}:${String(l.transactionHash).toLowerCase()}:${num(l.logIndex)}`;
const errCode = (e) => { const m = String(e?.message || e); const h = m.match(/^(\d{3})/); return h ? "http" + h[1] : /timeout|aborted/i.test(m) ? "timeout" : /budget/i.test(m) ? "budget" : /limit|rate|429/i.test(m) ? "rate" : /range|too many|exceed/i.test(m) ? "range" : /not found|unsupported|does not exist|method/i.test(m) ? "method" : "error"; };

// ---------------- metering with budgets checked BEFORE each request ----------------
const O = Object.fromEntries(args.slice(1).map((a) => a.split(/[=_]/)).map(([k, v]) => [k, Number(v)])); // k=v or k_v (job runner forbids "=")
const BUDGET = { alc: O.alcCap ?? 8e6, cs: O.csCap ?? 150000, pub: 1e9 }, CAP_A = O.capA ?? 2.5e6;
const spent = { alc: 0, cs: 0, pub: 0 }, byFeed = {}, stopped = { alc: false, cs: false };
const ALC_CU = { eth_blockNumber: 10, eth_getLogs: 60, eth_getBlockReceipts: 20, eth_getBlockByNumber: 20, eth_getBlockByHash: 20, eth_chainId: 0, eth_simulateV1: 40, eth_call: 26, eth_getTransactionByHash: 20, eth_subscribe: 10 };
let headNow = 0, bytesIn = 0;
const unitCost = (prov, method, params) => prov.id === "alc" ? ALC_CU[method] ?? 26 : prov.id === "cs" ? (method === "eth_getLogs" && params[0]?.fromBlock && headNow - num(params[0].fromBlock) >= 127 ? 2 : 1) : 1;
function charge(prov, units, tag) { spent[prov.id] += units; const k = prov.id + ":" + tag; byFeed[k] = (byFeed[k] || 0) + units; }
async function rpc(prov, method, params, tag, timeout = 8000) {
  const u = unitCost(prov, method, params); if (stopped[prov.id] || spent[prov.id] + u > BUDGET[prov.id]) { stopped[prov.id] = prov.id !== "pub"; throw new Error("budget"); }
  charge(prov, u, tag); const t0 = Date.now();
  const r = await fetch(prov.http, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }), signal: AbortSignal.timeout(timeout) });
  const txt = await r.text(); bytesIn += txt.length; if (r.status !== 200) throw new Error(r.status + " http");
  const j = JSON.parse(txt); if (j.error) throw new Error(String(j.error.message || "rpc error")); return { result: j.result, ms: Date.now() - t0, bytes: txt.length };
}
class Ws { // JSON-RPC websocket: subscription must be ACKed; silence watchdog; byte metering with budget
  constructor(name, prov, subs, onNote, silentMs = 4000) { Object.assign(this, { name, prov, subs, onNote, silentMs, bytes: 0, notes: 0, drops: 0, stalls: 0, ackFail: 0, downSince: 0, downMs: [], ids: {}, ws: null, closed: false, last: Date.now(), mute: 0 }); this.open(); this.wd = setInterval(() => { if (!this.closed && this.ws?.readyState === 1 && Date.now() - this.last > this.silentMs) { this.stalls++; this.drop(); } }, 1000); }
  open() { if (this.closed) return; if (stopped[this.prov.id]) return this.stop(); let ws; try { ws = new WebSocket(this.prov.ws); } catch { return setTimeout(() => this.open(), 1000); } this.ws = ws; this.last = Date.now();
    ws.onopen = () => { this.subs.forEach((s, i) => { ws.send(JSON.stringify({ jsonrpc: "2.0", id: 100 + i, method: "eth_subscribe", params: s })); charge(this.prov, this.prov.id === "alc" ? 10 : 1, this.name); }); setTimeout(() => { if (ws === this.ws && Object.keys(this.ids).length < this.subs.length) { this.ackFail++; this.drop(); } }, 5000); };
    ws.onmessage = (ev) => { if (ws !== this.ws) return; const s = typeof ev.data === "string" ? ev.data : ""; this.bytes += s.length; bytesIn += s.length; let j; try { j = JSON.parse(s); } catch { return; }
      if (j.id >= 100 && j.id < 100 + this.subs.length) { if (j.result) { this.ids[j.result] = this.subs[j.id - 100][0]; if (this.downSince) { this.downMs.push(Date.now() - this.downSince); this.downSince = 0; } } else this.ackFail++; return; }
      if (j.method !== "eth_subscription") return; if (Date.now() < this.mute) return; // muted = simulated connected-but-silent socket
      this.last = Date.now(); this.notes++; charge(this.prov, this.prov.id === "alc" ? 0.04 * s.length : 1, this.name);
      if (spent[this.prov.id] > BUDGET[this.prov.id]) { stopped[this.prov.id] = true; return this.stop(); }
      this.onNote(this.ids[j.params.subscription], j.params.result, Date.now()); };
    ws.onclose = () => { if (ws === this.ws && !this.closed) this.drop(); }; ws.onerror = () => {}; }
  drop() { if (!this.downSince) this.downSince = Date.now(); this.drops++; this.ids = {}; const old = this.ws; this.ws = null; try { old?.close(); } catch {} if (!this.closed) setTimeout(() => this.open(), 1000); }
  pause(ms) { this.downSince = Date.now(); this.drops++; this.ids = {}; const old = this.ws; this.ws = null; try { old?.close(); } catch {} setTimeout(() => this.open(), ms); }
  stop() { this.closed = true; clearInterval(this.wd); try { this.ws?.close(); } catch {} }
}

// ---------------- connectivity check: the exact production requests, PASS/FAIL per capability ----------------
if (cmd === "check") {
  const res = []; const ok = (p, name, pass, info = "") => res.push(`${pass ? "PASS" : "FAIL"} ${p} ${name}${info ? " · " + info : ""}`);
  let clock = "unknown"; try { clock = execSync("timedatectl show -p NTPSynchronized --value 2>/dev/null || echo unknown", { encoding: "utf8" }).trim(); } catch {}
  say(`time ${new Date().toISOString()} · clock synchronised: ${clock} · Alchemy ${ALC ? "configured" : "NOT configured"} · Chainstack ${CS ? (CS.ws ? "http+ws" : "http only") : "NOT configured"}`);
  const hashes = {};
  for (const pv of [ALC, CS, PUB]) { if (!pv) continue; const p = pv.id;
    try { const c = await rpc(pv, "eth_chainId", [], "check"); ok(p, "chainId 56", num(c.result) === 56); } catch (e) { ok(p, "chainId", false, errCode(e)); }
    let h = 0; try { h = num((await rpc(pv, "eth_blockNumber", [], "check")).result); headNow = Math.max(headNow, h); ok(p, "blockNumber", h > 0); } catch (e) { ok(p, "blockNumber", false, errCode(e)); }
    if (!h) continue; const n = h - 5;
    try { const b = (await rpc(pv, "eth_getBlockByNumber", [hex(n), false], "check")).result; hashes[p] = b.hash; const mix = b.mixHash ? BigInt(b.mixHash) : null; ok(p, "header", !!b.hash, `ms part ${mix != null && mix < 1000n ? String(mix) : "not in mixHash"}${b.milliTimestamp ? " · milliTimestamp field" : ""}`);
      if (p !== "pub") { try { const g = await rpc(pv, "eth_getLogs", [{ blockHash: b.hash, topics: [TOPICS] }], "check"); const c = {}; for (const l of g.result) c[CATS[cat(l)]] = (c[CATS[cat(l)]] || 0) + 1; ok(p, "getLogs by blockHash, topic-only", Array.isArray(g.result), `${g.result.length} logs ${(g.bytes / 1024).toFixed(0)} KB ${g.ms} ms ${JSON.stringify(c)}`); } catch (e) { ok(p, "getLogs by blockHash", false, errCode(e)); }
        try { const g = await rpc(pv, "eth_getBlockReceipts", [b.hash], "check", 15000); ok(p, "getBlockReceipts by hash", Array.isArray(g.result) && g.result.length > 0, `${g.result?.length} receipts ${(g.bytes / 1024).toFixed(0)} KB ${g.ms} ms`); } catch (e) { ok(p, "getBlockReceipts by hash", false, errCode(e)); }
        try { const g = await rpc(pv, "eth_simulateV1", [{ blockStateCalls: [{ calls: [{ from: "0x0000000000000000000000000000000000000001", to: "0x0000000000000000000000000000000000000002", value: "0x0" }] }] }, "latest"], "check"); ok(p, "eth_simulateV1", !!g.result, `${g.ms} ms`); } catch (e) { ok(p, "eth_simulateV1", false, errCode(e)); } }
      try { const g = await rpc(pv, "eth_getLogs", [{ fromBlock: hex(n - 30), toBlock: hex(n), address: [FLAP, FOUR] }], "check"); const unk = new Set(g.result.map((l) => l.topics[0]).filter((t) => !TSET.has(t))); ok(p, "getLogs 31 blocks Flap+Four by address", true, `${g.result.length} logs · topics not in our list: ${unk.size}`); } catch (e) { ok(p, "getLogs by address", false, errCode(e)); }
    } catch (e) { ok(p, "header", false, errCode(e)); } }
  { const n = headNow - 8, hs = {}; for (const pv of [ALC, CS, PUB]) { if (!pv) continue; try { hs[pv.id] = (await rpc(pv, "eth_getBlockByNumber", [hex(n), false], "check")).result?.hash; } catch {} } // same height for everyone
    const v = Object.values(hs).filter(Boolean); ok("all", `same hash for block ${n} from every provider`, v.length > 1 && v.every((x) => x === v[0]), `${v.length} providers`); }
  for (const pv of [ALC, CS]) { if (!pv?.ws) continue; const seen = { newHeads: 0, logs: 0 };
    const w = new Ws("check", pv, [["newHeads"], ["logs", { topics: [TOPICS] }]], (k) => { seen[k] = (seen[k] || 0) + 1; }); await nap(15000); w.stop();
    ok(pv.id, "websocket newHeads + topic-only logs subscriptions acknowledged", w.ackFail === 0 && seen.newHeads > 0, `${seen.newHeads} heads (${(seen.newHeads / 15).toFixed(2)}/s) · ${seen.logs} logs · ${(w.bytes / 15 / 1024).toFixed(0)} KB/s`); }
  res.forEach((r) => say(r)); say(`RESULT: ${res.some((r) => r.startsWith("FAIL")) ? "SOME CHECKS FAILED" : "ALL PASS"} · cost: Alchemy ~${Math.round(spent.alc)} CU · Chainstack ${spent.cs} RU · publicnode ${spent.pub} calls`);
  process.exit(0);
}
if (cmd === "report") { if (!existsSync(OUT)) { say("no summary yet"); process.exit(0); } say(report(JSON.parse(readFileSync(OUT, "utf8")))); process.exit(0); }
if (cmd !== "run") { say("usage: check | run <minutes> [k=v…] | report"); process.exit(0); }
if (typeof WebSocket === "undefined") { say("needs Node 22+ (built-in WebSocket)"); process.exit(0); }

// ---------------- the run ----------------
mkdirSync(D + "/probe", { recursive: true });
const MIN = Math.min(1500, Number(args[0]) || 60), ALLMIN = O.allMin ?? 5, T0 = Date.now(), el = () => (Date.now() - T0) / 60000;
const OUTAGES = [[O.o1At ?? 20, O.o1s ?? 10, "close"], [O.o2At ?? 30, O.o2s ?? 45, "close"], [O.o3At ?? 40, O.o3s ?? 15, "silent"]].filter((o) => o[0] < MIN);
const F = FEEDS.map((name) => ({ name, on: false, spans: [], live: 0, rec: 0, dup: 0, late: 0, removed: 0, err: {}, unresolved: new Set(), calls: 0, callMs: [] }));
const setOn = (i, on) => { const f = F[i]; if (on && !f.on) { f.on = true; f.spans.push([Date.now(), null]); } if (!on && f.on) { f.on = false; f.spans[f.spans.length - 1][1] = Date.now(); } };
const activeAt = (i, t) => F[i].spans.some(([a, b]) => t >= a + 3000 && t <= (b ?? Infinity) - 3000);
const bt = new Map(); // block number → { ms, q: "ms"|"s", hashes:Set } best header info
function noteHeader(r) { const n = num(r.number); headNow = Math.max(headNow, n); let ms = null, q = "s"; if (r.milliTimestamp) { ms = num(r.milliTimestamp); q = "ms"; } else if (r.mixHash && BigInt(r.mixHash) < 1000n) { ms = num(r.timestamp) * 1000 + Number(BigInt(r.mixHash)); q = "ms"; } else ms = num(r.timestamp) * 1000;
  const cur = bt.get(n); if (!cur) bt.set(n, { ms, q, hashes: new Set([r.hash]) }); else { cur.hashes.add(r.hash); if (cur.q !== "ms" && q === "ms") { cur.ms = ms; cur.q = q; } } }
let finishing = false;
const recs = new Map(); // block number → Map(key → { c, arr:Float64Array(NF), how:Uint8Array(NF) 1=live 2=recovered })
function deliver(i, l, t, recovered) { const f = F[i]; if (l.removed) { f.removed++; return; } const n = num(l.blockNumber); if (fin.has(n)) { f.late++; return; }
  let m = recs.get(n); if (!m) recs.set(n, (m = new Map())); const k = keyOf(l); let e = m.get(k); if (!e) m.set(k, (e = { c: cat(l), arr: new Float64Array(NF).fill(NaN), how: new Uint8Array(NF) }));
  if (e.how[i]) { f.dup++; return; } e.arr[i] = t; e.how[i] = recovered ? 2 : 1; if (recovered) f.rec++; else f.live++; }
// ---- per-feed block worker: live queue + recovery queue, bounded concurrency, retries; a block is done only after a successful, non-null answer
function blockWorker(i, prov, mode) { const f = F[i], liveQ = [], recQ = [], tries = new Map(); let busy = 0, hi = 0; const LIMIT = 3;
  const pump = () => { while (busy < LIMIT && (liveQ.length || recQ.length)) { const job = liveQ.length ? liveQ.shift() : recQ.shift(); busy++; run(job).finally(() => { busy--; pump(); }); } };
  async function run(job) { const t = tries.get(job.n) || 0; try {
      if (mode === "logs") { const g = await rpc(prov, "eth_getLogs", [job.hash ? { blockHash: job.hash, topics: [TOPICS] } : { fromBlock: hex(job.n), toBlock: hex(job.n), topics: [TOPICS] }], f.name); if (!Array.isArray(g.result)) throw new Error("null result"); f.calls++; f.callMs.push(g.ms); const now = Date.now(); for (const l of g.result) deliver(i, l, now, job.rec); }
      else { const g = await rpc(prov, "eth_getBlockReceipts", [job.hash || hex(job.n)], f.name, 15000); if (!Array.isArray(g.result)) throw new Error("null result"); f.calls++; f.callMs.push(g.ms); f.rcptKB = (f.rcptKB || 0) + g.bytes / 1024; const now = Date.now(); for (const rc of g.result) for (const l of rc.logs || []) if (TSET.has(l.topics?.[0])) deliver(i, l, now, job.rec); }
      f.unresolved.delete(job.n); tries.delete(job.n);
    } catch (e) { const c = errCode(e); f.err[c] = (f.err[c] || 0) + 1; if (c === "budget") { f.unresolved.add(job.n); return; } if (t < 5) { tries.set(job.n, t + 1); f.retries = (f.retries || 0) + 1; await nap(100 * 2 ** t); (job.rec ? recQ : liveQ).push(job); } /* a retry of a live fetch stays LIVE (its real age is measured); only gap recovery is "recovered" */ else { f.unresolved.add(job.n); tries.delete(job.n); } } }
  return { onHead(n, hash) { if (!f.on) { hi = Math.max(hi, n); return; } if (hi && n > hi + 1) for (let m = hi + 1; m < n; m++) { f.unresolved.add(m); recQ.push({ n: m, rec: true }); } if (n > hi) { hi = n; f.unresolved.add(n); liveQ.push({ n, hash, rec: false }); pump(); } else if (bt.get(n)?.hashes.size > 1) { recQ.push({ n, hash, rec: true }); pump(); } }, pump }; }
// feed A
let wsA = null; if (ALC && !O.noA) { setOn(0, true); wsA = new Ws("alc_ws_logs", ALC, [["logs", { topics: [TOPICS] }]], (k, r, t) => { if (F[0].on) deliver(0, r, t, false); if (wsA.bytes * 0.04 > CAP_A) { setOn(0, false); wsA.stop(); } }, 6000); }
// feed B — awaited loop (no overlapping polls); cursor advances only after success
if (ALC) { setOn(1, true); (async () => { let cur = 0; while (!finishing) { const t0 = Date.now(); if (F[1].on) { try { const h = num((await rpc(ALC, "eth_blockNumber", [], "alc_poll1s")).result); headNow = Math.max(headNow, h); if (!cur) cur = h - 1; if (h > cur) { const to = Math.min(h, cur + 20); const g = await rpc(ALC, "eth_getLogs", [{ fromBlock: hex(cur + 1), toBlock: hex(to), topics: [TOPICS] }], "alc_poll1s"); if (!Array.isArray(g.result)) throw new Error("null result"); F[1].calls++; F[1].callMs.push(g.ms); const now = Date.now(); for (const l of g.result) deliver(1, l, now, false); cur = to; } } catch (e) { const c = errCode(e); F[1].err[c] = (F[1].err[c] || 0) + 1; } } await nap(Math.max(50, 1000 - (Date.now() - t0))); } })(); }
// head-driven feeds
function heads(prov, iL, iR, name) { const wl = blockWorker(iL, prov, "logs"), wr = blockWorker(iR, prov, "rcpts");
  return new Ws(name, prov, [["newHeads"]], (k, r) => { noteHeader(r); const n = num(r.number); wl.onHead(n, r.hash); wr.onHead(n, r.hash); }); }
let wsC = null, wsD = null; if (ALC) { setOn(2, true); if (!O.noC2) setOn(3, true); wsC = heads(ALC, 2, 3, "alc_heads"); } if (CS?.ws) { setOn(4, true); if (!O.noD2) setOn(5, true); wsD = heads(CS, 4, 5, "cs_heads"); }
setTimeout(() => { setOn(0, false); wsA?.stop(); setOn(3, false); setOn(5, false); log(`all-six window ends`); }, ALLMIN * 60000);
const outageLog = []; for (const [at, secs, kind] of OUTAGES) setTimeout(() => { const t = Date.now(); outageLog.push({ at: +el().toFixed(1), secs, kind, t0: t, t1: t + secs * 1000 + 5000 }); log(`outage ${kind} ${secs} s on both head sockets`); for (const w of [wsC, wsD]) { if (!w) continue; if (kind === "silent") w.mute = Date.now() + secs * 1000; else w.pause(secs * 1000); } }, at * 60000);
const inOutage = (ms) => outageLog.some((o) => ms >= o.t0 && ms <= o.t1);
// ---------------- reference (rolling, ~40 blocks behind, per block, retried; coverage status per block) ----------------
const ref = new Map(), refStat = new Map(), unknownTopics = {}; let refCur = 0; const REF_LAG = 40;
async function refBlock(n) { const st = refStat.get(n) || { alc: 0, cs: 0, pub: 0, hash: {} }; refStat.set(n, st); let m = ref.get(n); if (!m) ref.set(n, (m = new Map()));
  const add = (src, l) => { const k = keyOf(l); let e = m.get(k); if (!e) m.set(k, (e = { c: cat(l), src: 0, pool: (cat(l) === 6 || cat(l) === 7) ? l.topics[1] : String(l.address).toLowerCase() })); e.src |= src; };
  for (const [pv, bit, nm] of [[ALC, 1, "alc"], [CS, 2, "cs"]]) { if (!pv || st[nm] === 1 || stopped[pv.id]) continue; try { const g = await rpc(pv, "eth_getLogs", [{ fromBlock: hex(n), toBlock: hex(n), topics: [TOPICS] }], "reference", 10000); if (!Array.isArray(g.result)) throw new Error("null"); g.result.forEach((l) => { add(bit, l); st.hash[nm] = l.blockHash; }); st[nm] = 1; } catch (e) { st[nm] = -1; } }
  if (!bt.has(n)) try { const h = (await rpc(PUB, "eth_getBlockByNumber", [hex(n), false], "reference", 8000)).result; if (h) { noteHeader(h); st.headerFrom = "pub"; } } catch {}
  if (st.pub !== 1) try { const g = await rpc(PUB, "eth_getLogs", [{ fromBlock: hex(n), toBlock: hex(n), address: [FLAP, FOUR] }], "reference", 10000); if (!Array.isArray(g.result)) throw new Error("null"); for (const l of g.result) { if (TSET.has(l.topics[0])) add(4, l); else unknownTopics[l.address.slice(0, 8) + ":" + l.topics[0]] = (unknownTopics[l.address.slice(0, 8) + ":" + l.topics[0]] || 0) + 1; } st.pub = 1; } catch { st.pub = -1; } }
let refBusy = false; const refRetry = new Set();
async function refLoop(final) { if (refBusy) return; refBusy = true; try { if (!refCur && headNow) refCur = headNow - REF_LAG; const top = final ? headNow - 3 : headNow - REF_LAG;
    const todo = [...refRetry].slice(0, 6); while (refCur < top && todo.length < 6) todo.push(++refCur);
    await Promise.all(todo.map(async (n) => { await refBlock(n); const s = refStat.get(n); const okAll = (!ALC || stopped.alc || s.alc === 1) && (!CS || stopped.cs || s.cs === 1) && s.pub === 1; if (okAll || (s.tries = (s.tries || 0) + 1) >= 5) refRetry.delete(n); else refRetry.add(n); }));
  } finally { refBusy = false; } }
setInterval(() => refLoop(false), 1000);
// ---------------- finalize blocks once their reference is settled: stats over IDENTICAL blocks per feed group ----------------
const fin = new Set(), groups = {}; let finCount = 0; const poolRecent = new Map(); const burst = { swaps: 0, burstSwaps: 0, pools: new Set(), from: null, to: null };
function groupOf(n) { const b = bt.get(n); const t = b?.ms ?? 0; const on = []; for (let i = 0; i < NF; i++) if (activeAt(i, t)) on.push(i); return (inOutage(t) ? "outage:" : "") + on.join(","); }
function finalize(force) { for (const n of [...refStat.keys()].sort((a, b) => a - b)) { if (fin.has(n)) continue; if (!force && (refRetry.has(n) || n > headNow - REF_LAG - 5)) continue;
    const s = refStat.get(n), b = bt.get(n), m = ref.get(n) || new Map(), live = recs.get(n) || new Map(), gk = groupOf(n); fin.add(n); finCount++; recs.delete(n);
    const G = (groups[gk] ||= { blocks: 0, unresolvedRef: 0, tsQ: { ms: 0, s: 0, none: 0 }, refLogs: 0, byCat: {}, onlyOne: { alc: 0, cs: 0, pub: 0 }, hashDisagree: 0, feeds: {} }); G.blocks++;
    const resolved = (!ALC || stopped.alc || s.alc === 1) && (!CS || stopped.cs || s.cs === 1) && s.pub === 1; if (!resolved) G.unresolvedRef++;
    G.tsQ[b ? b.q : "none"]++; if (s.hash.alc && s.hash.cs && s.hash.alc !== s.hash.cs) G.hashDisagree++;
    const feeds = gk.replace("outage:", "").split(",").filter(Boolean).map(Number);
    for (const i of feeds) G.feeds[i] ||= { expected: 0, onTime: DL.map(() => 0), live: 0, rec: 0, missing: 0, missingTarget: 0, extra: 0, ageHist: new Array(130).fill(0), neg: 0, targetExpected: 0, targetOnTime: DL.map(() => 0), unresolvedBlocks: 0 };
    for (const i of feeds) if (F[i].unresolved.has(n)) G.feeds[i].unresolvedBlocks++;
    if (b) { burst.from ??= b.ms; burst.to = b.ms; for (const [k, r] of m) if (r.c >= 4 && r.c <= 7) { burst.swaps++; const pk = r.pool; const q = poolRecent.get(pk) || []; while (q.length && b.ms - q[0] > 10000) q.shift(); q.push(b.ms); poolRecent.set(pk, q); if (q.length >= 6) { burst.burstSwaps++; burst.pools.add(pk); } } if (poolRecent.size > 50000) poolRecent.clear(); }
    for (const [k, r] of m) { G.refLogs++; G.byCat[CATS[r.c]] = (G.byCat[CATS[r.c]] || 0) + 1; if (r.src === 1) G.onlyOne.alc++; if (r.src === 2) G.onlyOne.cs++; if (r.src === 4) G.onlyOne.pub++; const target = r.c === 0 || r.c === 2; const e = live.get(k);
      for (const i of feeds) { const x = G.feeds[i]; x.expected++; if (target) x.targetExpected++;
        if (!e || !e.how[i]) { x.missing++; if (target) x.missingTarget++; continue; }
        if (e.how[i] === 2) { x.rec++; continue; } x.live++; const age = b ? e.arr[i] - b.ms : null; if (age == null) continue; if (age < 0) x.neg++; x.ageHist[Math.min(129, Math.max(0, Math.floor(age / 50)))]++;
        DL.forEach((d, j) => { if (age <= d) { x.onTime[j]++; if (target) x.targetOnTime[j]++; } }); } }
    for (const [k, e] of live) if (!m.has(k)) for (const i of feeds) if (e.how[i]) G.feeds[i].extra++; } }
setInterval(() => finalize(false), 5000);
// ---------------- guards on THIS machine (temporary droplet): CPU, memory, loop delay ----------------
const cpuStat = () => { const a = readFileSync("/proc/stat", "utf8").split("\n")[0].split(/\s+/).slice(1).map(Number); return { idle: a[3] + a[4], tot: a.reduce((s, x) => s + x, 0) }; };
let c0 = cpuStat(), lagT = Date.now(), loop = []; const cpuH = [], rssH = [], loopH = [], logs = []; setInterval(() => { loop.push(Date.now() - lagT - 250); lagT = Date.now(); }, 250);
function log(s) { logs.push(`${el().toFixed(1)} min ${s}`); if (logs.length > 60) logs.shift(); }
setInterval(() => { const c1 = cpuStat(), busy = 100 * (1 - (c1.idle - c0.idle) / (c1.tot - c0.tot)); c0 = c1; const rss = process.memoryUsage().rss / 1e6, ll = Math.max(0, ...loop.splice(0)); cpuH.push(busy); rssH.push(rss); loopH.push(ll);
  if (stopped.alc) for (const i of [0, 1, 2, 3]) if (F[i].on) { setOn(i, false); log(`${F[i].name} off: Alchemy budget reached`); }
  if (stopped.cs) for (const i of [4, 5]) if (F[i].on) { setOn(i, false); log(`${F[i].name} off: Chainstack budget reached`); }
  if (rss > (O.maxMB ?? 1500)) { log(`memory ${rss.toFixed(0)} MB over limit — stopping`); finish("memory limit"); } }, 10000);
setInterval(() => write("running"), 30000);
setTimeout(() => finish("planned end"), MIN * 60000);
async function finish(why) { if (finishing) return; finishing = true; for (let i = 0; i < NF; i++) setOn(i, false); wsA?.stop(); wsC?.stop(); wsD?.stop();
  if (why === "planned end") { for (let k = 0; k < 20 && (refRetry.size || refCur < headNow - 3); k++) { await refLoop(true); await nap(500); } }
  finalize(true); write("finished: " + why); setTimeout(() => process.exit(0), 500); }
const pctH = (h, p) => { const n = h.reduce((a, b) => a + b, 0); if (!n) return null; let c = 0; for (let i = 0; i < h.length; i++) { c += h[i]; if (c >= n * p) return i * 50 + 50; } return null; };
function write(state) {
  const gs = Object.fromEntries(Object.entries(groups).map(([k, G]) => [k, { ...G, verdict: G.unresolvedRef ? "INCONCLUSIVE" : "complete reference", feeds: Object.fromEntries(Object.entries(G.feeds).map(([i, x]) => [FEEDS[i], { expected: x.expected, live: x.live, recovered: x.rec, missing: x.missing, missingTarget: x.missingTarget, notInRef: x.extra, negAges: x.neg, unresolvedBlocks: x.unresolvedBlocks, onTimePct: Object.fromEntries(DL.map((d, j) => [d, x.expected ? +(100 * x.onTime[j] / x.expected).toFixed(2) : null])), targetExpected: x.targetExpected, targetOnTimePct: Object.fromEntries(DL.map((d, j) => [d, x.targetExpected ? +(100 * x.targetOnTime[j] / x.targetExpected).toFixed(2) : null])), ageP50: pctH(x.ageHist, 0.5), ageP95: pctH(x.ageHist, 0.95), ageP99: pctH(x.ageHist, 0.99) }])) }]));
  const ns = [...bt.keys()].sort((a, b) => a - b), msBlocks = ns.length > 20 ? +((bt.get(ns[ns.length - 1]).ms - bt.get(ns[0]).ms) / (ns[ns.length - 1] - ns[0])).toFixed(0) : null;
  const s = { state, at: new Date().toISOString(), minutes: +el().toFixed(1), plannedMin: MIN, blocksSeen: ns.length ? [ns[0], ns[ns.length - 1]] : null, blockMsAvg: msBlocks, finalized: finCount, refPending: refRetry.size,
    cost: { alcCU: Math.round(spent.alc), alcUSD: +(spent.alc / 1e6 * 0.5).toFixed(2), csRU: spent.cs, pubCalls: spent.pub, byFeed: Object.fromEntries(Object.entries(byFeed).map(([k, v]) => [k, Math.round(v)])), MBin: +(bytesIn / 1e6).toFixed(1), stopped },
    feeds: F.map((f) => ({ name: f.name, live: f.live, recovered: f.rec, retries: f.retries || 0, dup: f.dup, late: f.late, removed: f.removed, err: f.err, unresolvedNow: f.unresolved.size, calls: f.calls, callMsMed: f.callMs.slice().sort((a, b) => a - b)[f.callMs.length >> 1] ?? null, rcptMB: f.rcptKB ? +(f.rcptKB / 1024).toFixed(0) : undefined })),
    ws: Object.fromEntries([["A", wsA], ["alcHeads", wsC], ["csHeads", wsD]].filter(([, w]) => w).map(([k, w]) => [k, { notes: w.notes, KB: Math.round(w.bytes / 1024), drops: w.drops, stalls: w.stalls, ackFail: w.ackFail, downMs: w.downMs }])),
    machine: { cpuAvg: cpuH.length ? +(cpuH.reduce((a, b) => a + b, 0) / cpuH.length).toFixed(1) : null, cpuMax: cpuH.length ? +Math.max(...cpuH).toFixed(0) : null, rssMaxMB: rssH.length ? +Math.max(...rssH).toFixed(0) : null, loopMaxMs: loopH.length ? Math.max(...loopH) : null },
    outages: outageLog.map(({ at, secs, kind }) => ({ at, secs, kind })), buyerLookupEstimate: burst.to && burst.to > burst.from ? { swaps: burst.swaps, swapsInBursts: burst.burstSwaps, poolsWithBursts: burst.pools.size, hours: +((burst.to - burst.from) / 3.6e6).toFixed(2), perDay: Math.round(burst.burstSwaps / ((burst.to - burst.from) / 8.64e7)) } : null, unknownLaunchpadTopics: unknownTopics, log: logs.slice(-25), groups: gs };
  const tmp = OUT + ".tmp"; writeFileSync(tmp, redact(JSON.stringify(s))); renameSync(tmp, OUT); }
function report(s) { const L = [], f0 = (x) => (x == null ? "—" : x);
  L.push(`BNB feed probe v2 · ${s.state} · ${s.at} · ${s.minutes}/${s.plannedMin} min · blocks ${s.blocksSeen?.join("–")} · avg block ${f0(s.blockMsAvg)} ms · finalized ${s.finalized} · reference pending ${s.refPending}`);
  L.push(`cost (our meter; dashboards are the truth): Alchemy ${s.cost.alcCU} CU ≈ $${s.cost.alcUSD} · Chainstack ${s.cost.csRU} RU · publicnode ${s.cost.pubCalls} · ${s.cost.MBin} MB in · stopped ${JSON.stringify(s.cost.stopped)}`);
  L.push(`cost by feed: ${JSON.stringify(s.cost.byFeed)}`); L.push(`machine: ${JSON.stringify(s.machine)} · websockets: ${JSON.stringify(s.ws)}`); L.push(`buyer lookups needed if every swap in a 6-swaps-in-10-s pool burst is looked up: ${JSON.stringify(s.buyerLookupEstimate)}`); L.push(`outages: ${JSON.stringify(s.outages)} · unknown launchpad topics: ${JSON.stringify(s.unknownLaunchpadTopics)}`);
  L.push("feeds (whole run): " + s.feeds.map((f) => `${f.name} live ${f.live} rec ${f.recovered} dup ${f.dup} late ${f.late} err ${JSON.stringify(f.err)} unresolved ${f.unresolvedNow} calls ${f.calls} med ${f.callMsMed} ms${f.rcptMB ? " rcpt " + f.rcptMB + " MB" : ""}`).join(" | "));
  for (const [k, G] of Object.entries(s.groups).sort((a, b) => b[1].blocks - a[1].blocks)) { const names = k.replace("outage:", "").split(",").filter(Boolean).map((i) => FEEDS[i]).join(" + ");
    L.push(`GROUP ${k.startsWith("outage:") ? "[OUTAGE PERIOD] " : ""}${names || "none"} · ${G.blocks} identical blocks · ${G.verdict}${G.unresolvedRef ? ` (${G.unresolvedRef} unresolved)` : ""} · reference logs ${G.refLogs} ${JSON.stringify(G.byCat)} · seen by one source only ${JSON.stringify(G.onlyOne)} · hash disagreements ${G.hashDisagree} · timestamps ${JSON.stringify(G.tsQ)}`);
    for (const [n, x] of Object.entries(G.feeds)) L.push(`   ${n.padEnd(15)} expected ${x.expected} · live ${x.live} · recovered ${x.recovered} · MISSING ${x.missing} (target ${x.missingTarget}) · not in ref ${x.notInRef} · on time ≤250/500/750/1000/1500 ms: ${DL.map((d) => f0(x.onTimePct[d])).join("/")}% · launchpad trades (${x.targetExpected}): ${DL.map((d) => f0(x.targetOnTimePct[d])).join("/")}% · age p50/95/99 ${f0(x.ageP50)}/${f0(x.ageP95)}/${f0(x.ageP99)} ms · negative ages ${x.negAges} · unresolved blocks ${x.unresolvedBlocks}`); }
  L.push("log: " + s.log.join(" | ")); return L.join("\n"); }
