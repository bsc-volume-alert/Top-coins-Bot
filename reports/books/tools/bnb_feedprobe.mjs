// BNB PHASE 1 — FEED PROBE (owner's brief 15 Dec 2026 00:02 UK). WATCH-ONLY: no wallet, no orders, no GMGN, never touches /root/burst or any
// Solana app. Runs as its own pm2 app "bnb-probe" (niced, memory-capped, no auto-restart) so the shared job queue is only used for start/report.
// Compares, side by side over the same blocks, every feed that has credentials in /root/bnb-burst/.env (values never printed):
//   A  alc_ws_logs      Alchemy websocket eth_subscribe "logs" (topic filter, no address) — billed by bytes (0.04 CU/byte)
//   B  alc_poll1s       Alchemy eth_blockNumber + eth_getLogs once a second from a persistent cursor
//   C1 alc_head_logs    Alchemy newHeads → eth_getLogs(blockHash) per block
//   C2 alc_head_rcpts   Alchemy newHeads → eth_getBlockReceipts per block, filtered locally (time-limited window; heavy)
//   D1 cs_head_logs     Chainstack newHeads → eth_getLogs(blockHash) per block
//   D2 cs_head_rcpts    Chainstack newHeads → eth_getBlockReceipts per block (time-limited window)
// Every delivered log is keyed by (block, logIndex). Per feed: missing, duplicate, delay vs the first feed to deliver it and vs block time.
// After the run: completeness against REFERENCE re-reads of the whole range (Alchemy + Chainstack getLogs, and publicnode for the Flap and
// Four.meme contracts — an independent provider), so agreement between two live feeds is never taken as proof.
// Guards (checked every 10 s): host CPU, own memory, event-loop delay, the Solana bot's own feed delay (status.json); spend caps per provider.
// usage (jobs):  node bnb_feedprobe.mjs DB check                → 1-minute connectivity + method check of every configured provider
//                node bnb_feedprobe.mjs DB start <minutes> [k=v …]  → starts pm2 "bnb-probe" (options: alcCap=CU csCap=RU wsMin=15 rcptAt=40
//                                                                    rcptMin=5 cutAt=30 noA=1 noC2=1 noD2=1)
//                node bnb_feedprobe.mjs DB report | stop
import { readFileSync, writeFileSync, existsSync, mkdirSync, copyFileSync } from "node:fs"; import { execFileSync } from "node:child_process"; import { fileURLToPath } from "node:url";
const D = "/root/bnb-burst", P = D + "/probe", OUT = P + "/summary.json", me = fileURLToPath(import.meta.url), say = console.log;
const cmd = process.argv[3], args = process.argv.slice(4);
const env = (() => { const o = {}; try { for (const l of readFileSync(D + "/.env", "utf8").split("\n")) { const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*["']?([^"'\s#]+)/); if (m) o[m[1]] = m[2]; } } catch {} return o; })();
const ALC = env.BNB_TEST_ALC ? { http: env.BNB_TEST_ALC, ws: env.BNB_TEST_ALC.replace("http", "ws") } : env.BNB_ALCHEMY_KEY ? { http: "https://bnb-mainnet.g.alchemy.com/v2/" + env.BNB_ALCHEMY_KEY, ws: "wss://bnb-mainnet.g.alchemy.com/v2/" + env.BNB_ALCHEMY_KEY } : null;
const CS = env.CHAINSTACK_BSC_HTTPS ? { http: env.CHAINSTACK_BSC_HTTPS, ws: env.CHAINSTACK_BSC_WSS || null } : null;
const PUB = { http: env.BNB_TEST_PUB || "https://bsc-rpc.publicnode.com" }; // BNB_TEST_* = local test harness only
const FLAP = "0xe2ce6ab80874fa9fa2aae65d277dd6b8e65c9de0", FOUR = "0x5c952063c7fc8610ffdb798152d69f0b9550762b";
const T = { // full topic hashes, computed from the event signatures (prefixes match our earlier Flap / Four.meme / Pancake tools)
  flapCreate: "0x504e7f360b2e5fe33cbaaae4c593bc55305328341bf79009e43e0e3b7f699603", flapBuy: "0xa800a2038683844fac66747f771bfdfae862eb28b16bcfa387afa9fbacce8ff7",
  flapSell: "0x03a4693e592f5e75dc7c136acb39b146d2b4966c0e509c34f362dee02b3b861a", flapDex: "0x6e4f47630b8745b8cacbd44f42a8a33e7eea7cc08ef22fc7630f4f385784ff7d",
  flapQuote: "0x3ceb902d3c555c21c3415b6aa839104b18e4825b2f8324011ff979089a507a8c", flapTax: "0x1546924f4680b1b2e093fd251c437c8781d81a21ed8ad1895e1f2c9b78db0cd0",
  fourCreate: "0x396d5e902b675b032348d3d2e9517ee8f0c4a926603fbc075d3d282ff00cad20", fourBuy: "0x7db52723a3b2cdd6164364b3b766e65e540d7be48ffa89582956d8eaebe62942",
  fourSell: "0x0a5575b3648bae2210cee56bf33254cc1ddfbc7bf637c0af2ac18b14fb1bae19", fourLiq: "0xc18aa71171b358b706fe3dd345299685ba21a5316c66ffa9e319268b033c44b0",
  v2Swap: "0xd78ad95fa46c994b6551d0da85fc275fe613ce37657fb8d5e3d130840159d822", v2Pair: "0x0d3648bd0f6ba80134a33ba9275ac585d9d315f0ad8355cddefde31afa28d0e9",
  v3Swap: "0x19b47279256b2a23a1665c810c8d55a1758940ee09377d4f8d26497a3577dc83", v3Pool: "0x783cca1c0412dd0d695e784568c96da2e9c22ff989357a2e8b1d9b2b4e6b7118",
  infClSwap: "0x04206ad2b7c0f463bff3dd4f33c5735b0f2957a351e4f79763a4fa9e775dd237", infClInit: "0x426cc62fe6a33a40ba2788c2c87a9c34ee4582b95bc9fa5a7bb7ae70b750b99c",
  infBinSwap: "0xeb86ab4f63fd4367abd1e4bbf67143ed1f709e6272f9875e111755641d34081e" };
const TOPICS = Object.values(T), TSET = new Set(TOPICS), TNAME = Object.fromEntries(Object.entries(T).map(([k, v]) => [v, k]));
const CATS = ["flap_trade", "flap_other", "four_trade", "four_other", "v2_swap", "v3_swap", "inf_cl_swap", "inf_bin_swap", "pool_created", "other"];
function cat(l) { const a = l.address.toLowerCase(), t = l.topics?.[0];
  if (a === FLAP) return t === T.flapBuy || t === T.flapSell ? 0 : 1; if (a === FOUR) return t === T.fourBuy || t === T.fourSell ? 2 : 3;
  if (t === T.v2Swap) return 4; if (t === T.v3Swap) return 5; if (t === T.infClSwap) return 6; if (t === T.infBinSwap) return 7; if (t === T.v2Pair || t === T.v3Pool || t === T.infClInit) return 8; return 9; }
const hex = (n) => "0x" + n.toString(16), num = (h) => parseInt(h, 16);

// ---------------- job-side commands ----------------
if (cmd === "start") {
  mkdirSync(P, { recursive: true, mode: 0o700 }); copyFileSync(me, P + "/feedprobe.mjs");
  try { execFileSync("pm2", ["delete", "bnb-probe"], { stdio: "ignore" }); } catch {}
  execFileSync("pm2", ["start", P + "/feedprobe.mjs", "--name", "bnb-probe", "--no-autorestart", "--max-memory-restart", "450M", "--node-args=--max-old-space-size=400", "--", "DB", "run", ...args], { stdio: "ignore" });
  await new Promise((r) => setTimeout(r, 4000));
  try { const p = JSON.parse(execFileSync("pm2", ["jlist"], { encoding: "utf8" })).find((x) => x.name === "bnb-probe"); if (p?.pid) execFileSync("renice", ["-n", "10", "-p", String(p.pid)], { stdio: "ignore" }); say(`bnb-probe: ${p?.pm2_env?.status} pid ${p?.pid} (niced) · args ${args.join(" ")}`); } catch (e) { say("bnb-probe start: " + e.message.slice(0, 100)); }
  say("providers configured: Alchemy " + (ALC ? "yes" : "NO (BNB_ALCHEMY_KEY missing)") + " · Chainstack " + (CS ? (CS.ws ? "yes (http+ws)" : "http only") : "NO") + " · publicnode reference yes");
  process.exit(0);
}
if (cmd === "stop") { try { execFileSync("pm2", ["delete", "bnb-probe"], { stdio: "ignore" }); say("bnb-probe stopped and removed"); } catch { say("bnb-probe was not running"); } process.exit(0); }
if (cmd === "report") { if (!existsSync(OUT)) { say("no summary yet at " + OUT); process.exit(0); } const s = JSON.parse(readFileSync(OUT, "utf8")); say(report(s)); process.exit(0); }

// ---------------- shared RPC plumbing ----------------
const cost = { alcCU: 0, csRU: 0, pubCalls: 0, bytesIn: 0 }, ALC_CU = { eth_blockNumber: 10, eth_getLogs: 60, eth_getBlockReceipts: 20, eth_getBlockByNumber: 20, eth_subscribe: 10, eth_chainId: 0, eth_simulateV1: 40, eth_call: 26 };
let headNow = 0;
async function rpc(prov, method, params, timeout = 8000) {
  const body = JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }); const t0 = Date.now();
  const r = await fetch(prov.http, { method: "POST", headers: { "content-type": "application/json" }, body, signal: AbortSignal.timeout(timeout) });
  const txt = await r.text(); cost.bytesIn += txt.length;
  if (prov === ALC) cost.alcCU += ALC_CU[method] ?? 26; else if (prov === CS) { const fb = method === "eth_getLogs" && params[0]?.fromBlock ? num(params[0].fromBlock) : null; cost.csRU += fb != null && headNow - fb >= 127 ? 2 : 1; } else cost.pubCalls++;
  if (r.status !== 200) throw new Error(`${r.status} ${txt.slice(0, 80)}`);
  const j = JSON.parse(txt); if (j.error) throw new Error(String(j.error.message || JSON.stringify(j.error)).slice(0, 120)); return { result: j.result, ms: Date.now() - t0, bytes: txt.length };
}
class Ws { // minimal JSON-RPC websocket with resubscribe + byte counting (Node 22 global WebSocket)
  constructor(name, url, prov, subs, onNote) { Object.assign(this, { name, url, prov, subs, onNote, bytes: 0, notes: 0, drops: 0, opened: 0, downSince: 0, downMs: [], ids: {}, ws: null, closed: false }); this.open(); }
  open() { if (this.closed) return; let ws; try { ws = new WebSocket(this.url); } catch (e) { return this.retry(); } this.ws = ws;
    ws.onopen = () => { this.opened++; if (this.downSince) { this.downMs.push(Date.now() - this.downSince); this.downSince = 0; } this.subs.forEach((s, i) => ws.send(JSON.stringify({ jsonrpc: "2.0", id: 100 + i, method: "eth_subscribe", params: s }))); if (this.prov === ALC) cost.alcCU += 10 * this.subs.length; else if (this.prov === CS) cost.csRU += this.subs.length; };
    ws.onmessage = (ev) => { const s = typeof ev.data === "string" ? ev.data : ""; this.bytes += s.length; cost.bytesIn += s.length; let j; try { j = JSON.parse(s); } catch { return; }
      if (j.id >= 100 && j.result) { this.ids[j.result] = this.subs[j.id - 100][0]; return; } if (j.method !== "eth_subscription") return;
      this.notes++; if (this.prov === ALC) cost.alcCU += 0.04 * s.length; else if (this.prov === CS) cost.csRU += 1; this.onNote(this.ids[j.params.subscription], j.params.result, Date.now()); };
    ws.onclose = () => { if (this.closed) return; this.drops++; if (!this.downSince) this.downSince = Date.now(); this.retry(); }; ws.onerror = () => {}; }
  retry() { setTimeout(() => this.open(), 1000); }
  kill() { try { this.ws?.close(); } catch {} } // forced interruption (reconnects by itself)
  stop() { this.closed = true; try { this.ws?.close(); } catch {} }
}

// ---------------- connectivity check (job, ~60 s) ----------------
if (cmd === "check") {
  say("time " + new Date().toISOString() + " · Alchemy " + (ALC ? "configured" : "NOT configured") + " · Chainstack " + (CS ? "configured" + (CS.ws ? " (http + ws)" : " (http only)") : "NOT configured"));
  for (const [nm, pv] of [["alchemy", ALC], ["chainstack", CS], ["publicnode", PUB]]) { if (!pv) continue; const line = [];
    try { const c = await rpc(pv, "eth_chainId", []); line.push("chain " + num(c.result)); } catch (e) { line.push("chainId FAIL " + e.message.slice(0, 60)); }
    let h = 0; try { const b = await rpc(pv, "eth_blockNumber", []); h = num(b.result); headNow = h; line.push(`head ${h} (${b.ms} ms)`); } catch (e) { line.push("blockNumber FAIL " + e.message.slice(0, 60)); }
    if (h) { try { const b = await rpc(pv, "eth_getBlockByNumber", [hex(h - 2), false]); const x = b.result; line.push(`header fields: ts ${num(x.timestamp)}${x.milliTimestamp ? " milliTimestamp " + num(x.milliTimestamp) : ""} mixHash ${x.mixHash?.slice(0, 18)}… (${b.ms} ms)`); } catch (e) { line.push("getBlockByNumber FAIL " + e.message.slice(0, 60)); }
      try { const g = await rpc(pv, "eth_getLogs", [{ fromBlock: hex(h - 3), toBlock: hex(h - 3), topics: [TOPICS] }]); const c = {}; for (const l of g.result) c[CATS[cat(l)]] = (c[CATS[cat(l)]] || 0) + 1; line.push(`getLogs 1 block topic-only: ${g.result.length} logs ${g.bytes} B ${g.ms} ms ${JSON.stringify(c)}`); } catch (e) { line.push("getLogs topic-only FAIL " + e.message.slice(0, 80)); }
      try { const g = await rpc(pv, "eth_getLogs", [{ fromBlock: hex(h - 40), toBlock: hex(h - 3), address: [FLAP, FOUR] }]); line.push(`getLogs 38 blocks Flap+Four address filter: ${g.result.length} logs (${g.ms} ms)`); } catch (e) { line.push("getLogs address FAIL " + e.message.slice(0, 80)); }
      try { const g = await rpc(pv, "eth_getBlockReceipts", [hex(h - 3)], 15000); line.push(`getBlockReceipts: ${g.result.length} receipts ${(g.bytes / 1024).toFixed(0)} KB ${g.ms} ms`); } catch (e) { line.push("getBlockReceipts FAIL " + e.message.slice(0, 60)); }
      if (pv !== PUB) try { const g = await rpc(pv, "eth_simulateV1", [{ blockStateCalls: [{ calls: [{ from: "0x0000000000000000000000000000000000000001", to: "0x0000000000000000000000000000000000000002", value: "0x0" }] }] }, "latest"]); line.push(`eth_simulateV1: works (${g.ms} ms)`); } catch (e) { line.push("eth_simulateV1 FAIL " + e.message.slice(0, 70)); } }
    say(nm.toUpperCase() + ": " + line.join(" · ")); }
  // 20-second websocket test per provider
  for (const [nm, pv] of [["alchemy", ALC], ["chainstack", CS]]) { if (!pv?.ws) continue; const heads = []; let logs = 0;
    const w = new Ws(nm, pv.ws, pv, [["newHeads"], ["logs", { address: [FLAP, FOUR] }]], (kind, r, t) => { if (kind === "newHeads") heads.push({ n: num(r.number), t, ts: num(r.timestamp), ms: r.milliTimestamp ? num(r.milliTimestamp) : null, mix: r.mixHash }); else logs++; });
    await new Promise((r) => setTimeout(r, 20000)); w.stop();
    const gaps = heads.slice(1).map((h, i) => h.t - heads[i].t), mixOk = heads.filter((h) => h.mix && BigInt(h.mix) < 1000n).length, msOk = heads.filter((h) => h.ms).length;
    say(`${nm.toUpperCase()} WS 20 s: ${heads.length} newHeads (${(heads.length / 20).toFixed(2)}/s, gap median ${gaps.sort((a, b) => a - b)[gaps.length >> 1] ?? "—"} ms) · Flap/Four logs ${logs} · bytes ${w.bytes} · head carries milliTimestamp: ${msOk}/${heads.length}, mixHash<1000 (BEP-520 ms): ${mixOk}/${heads.length}${heads[0] ? " · sample mixHash " + String(heads[0].mix).slice(0, 20) : ""}`); }
  say(`cost of this check: Alchemy ~${Math.round(cost.alcCU)} CU · Chainstack ~${cost.csRU} RU · publicnode ${cost.pubCalls} calls`);
  process.exit(0);
}

if (typeof WebSocket === "undefined") { say("this Node has no built-in WebSocket (needs Node 22+) — " + process.version); process.exit(0); }
// ---------------- the probe run (pm2 app) ----------------
if (cmd !== "run") { say("usage: check | start <minutes> [k=v…] | report | stop"); process.exit(0); }
const MIN = Math.min(120, Number(args[0]) || 60), O = Object.fromEntries(args.slice(1).map((a) => a.split("=")).map(([k, v]) => [k, Number(v)]));
const CAP_A = O.capA ?? 2.5e6, CAP_ALC = O.alcCap ?? 8e6, CAP_CS = O.csCap ?? 150000, WS_MIN = O.wsMin ?? 15, RCPT_AT = O.rcptAt ?? 40, RCPT_MIN = O.rcptMin ?? 5, CUT_AT = O.cutAt ?? 30;
const T0 = Date.now(), el = () => (Date.now() - T0) / 60000;
const FEEDS = ["alc_ws_logs", "alc_poll1s", "alc_head_logs", "alc_head_rcpts", "cs_head_logs", "cs_head_rcpts"], NF = FEEDS.length;
const F = FEEDS.map((name) => ({ name, on: false, from: null, to: null, dup: 0, logs: 0, err: 0, lastErr: "", calls: 0, callMs: [], backfill: 0, late: 0, removed: 0, hist: new Uint32Array(10002), histB: new Uint32Array(10002), launchHist: new Uint32Array(10002), minute: {} }));
const fi = Object.fromEntries(FEEDS.map((n, i) => [n, i]));
const blocks = new Map(), done = new Map(); // live blocks; finalized blocks: bn → {lis, cats, mask}
const heads = { alc: [], cs: [] }, headTs = new Map(), headHash = new Map(); let reorgs = 0, firstBlock = 0, lastBlock = 0, msSource = { milli: 0, mix: 0, none: 0 };
const perMin = {}, guard = { log: [], stopped: [], baseSol: null, solLag: [] };
const setOn = (i, on) => { const f = F[i]; if (on && !f.on) { f.on = true; f.from = headNow ? headNow + 1 : 0; } if (!on && f.on) { f.on = false; f.to = headNow; } };
function noteHead(src, r, t) { const n = num(r.number); headNow = Math.max(headNow, n); if (!firstBlock) firstBlock = n; lastBlock = Math.max(lastBlock, n);
  if (!headTs.has(n)) { let ms = null; if (r.milliTimestamp) { ms = num(r.milliTimestamp); msSource.milli++; } else if (r.mixHash && BigInt(r.mixHash) < 1000n) { ms = num(r.timestamp) * 1000 + Number(BigInt(r.mixHash)); msSource.mix++; } else { ms = num(r.timestamp) * 1000; msSource.none++; } headTs.set(n, ms); }
  const h = headHash.get(n); if (h && h !== r.hash) reorgs++; headHash.set(n, r.hash); const ph = headHash.get(n - 1); if (ph && r.parentHash && ph !== r.parentHash) reorgs++;
  heads[src].push({ n, t, d: t - headTs.get(n) }); }
function deliver(i, l, t, backfilled = false) { const f = F[i]; if (!f.on && !backfilled) return; if (l.removed) { f.removed++; return; }
  const bn = num(l.blockNumber), li = num(l.logIndex); if (done.has(bn)) { f.late++; return; } // arrived after the block was finalized
  let b = blocks.get(bn); if (!b) { b = { t0: t, logs: new Map() }; blocks.set(bn, b); }
  let e = b.logs.get(li); if (!e) { e = { c: cat(l), arr: new Float64Array(NF).fill(NaN) }; b.logs.set(li, e); }
  if (!Number.isNaN(e.arr[i])) { f.dup++; return; } e.arr[i] = t; f.logs++; if (backfilled) f.backfill++; }
const bin = (ms) => Math.min(10001, Math.max(0, Math.round(ms)));
function finalize(force = false) { for (const [bn, b] of blocks) { if (!force && bn > headNow - 40) continue; blocks.delete(bn);
    const lis = [...b.logs.keys()].sort((x, y) => x - y), cats = new Uint8Array(lis.length), mask = new Uint8Array(lis.length), bts = headTs.get(bn), mk = Math.floor((b.t0 - T0) / 60000);
    perMin[mk] ||= { logs: 0, launch: 0 }; lis.forEach((li, k) => { const e = b.logs.get(li); cats[k] = e.c; let first = Infinity; for (let i = 0; i < NF; i++) if (!Number.isNaN(e.arr[i])) first = Math.min(first, e.arr[i]);
      perMin[mk].logs++; if (e.c === 0 || e.c === 2) perMin[mk].launch++;
      for (let i = 0; i < NF; i++) { if (Number.isNaN(e.arr[i])) continue; mask[k] |= 1 << i; const f = F[i], d = e.arr[i] - first; f.hist[bin(d)]++; if (bts) f.histB[bin(e.arr[i] - bts)]++; if (e.c === 0 || e.c === 2) f.launchHist[bin(d)]++; ((f.minute[mk] ||= new Uint32Array(252))[Math.min(251, Math.round(d / 20))])++; } });
    done.set(bn, { lis: Int32Array.from(lis), cats, mask }); } }
const pct = (h, p) => { let n = 0; for (const x of h) n += x; if (!n) return null; let c = 0, k = Math.ceil(n * p); for (let i = 0; i < h.length; i++) { c += h[i]; if (c >= k) return i; } return h.length - 1; };
const hmax = (h) => { for (let i = h.length - 1; i >= 0; i--) if (h[i]) return i; return null; };

// feed A — Alchemy logs subscription (time-limited)
let wsA = null; if (ALC && !O.noA) { setOn(0, true); wsA = new Ws("A", ALC.ws, ALC, [["logs", { topics: [TOPICS] }]], (k, r, t) => deliver(0, r, t)); setTimeout(() => { wsA.stop(); setOn(0, false); guard.log.push(`${el().toFixed(1)} min: feed A closed (planned after ${WS_MIN} min) · ${wsA.bytes} bytes · ${wsA.notes} notes`); }, WS_MIN * 60000); }
// feed B — Alchemy 1-second polling with a persistent cursor
let curB = 0; if (ALC) { setOn(1, true); setInterval(async () => { if (!F[1].on) return; try { const b = await rpc(ALC, "eth_blockNumber", []); const h = num(b.result); headNow = Math.max(headNow, h); if (!firstBlock) firstBlock = h; lastBlock = Math.max(lastBlock, h); if (!curB) curB = h - 1; if (h <= curB) return; const from = curB + 1, to = Math.min(h, curB + 50); const g = await rpc(ALC, "eth_getLogs", [{ fromBlock: hex(from), toBlock: hex(to), topics: [TOPICS] }]); const t = Date.now(); F[1].calls++; F[1].callMs.push(g.ms); for (const l of g.result) deliver(1, l, t); curB = to; } catch (e) { F[1].err++; F[1].lastErr = e.message.slice(0, 80); } }, 1000); }
// head-driven feeds (C1/C2 on Alchemy, D1/D2 on Chainstack): one cursor per feed; gaps after a reconnect are back-filled and marked
function headFeed(prov, iLogs, iRc, src) { const cur = { [iLogs]: 0, [iRc]: 0 };
  async function pull(i, n, hash, back) { const f = F[i]; try { if (i === iLogs) { const g = await rpc(prov, "eth_getLogs", [hash ? { blockHash: hash, topics: [TOPICS] } : { fromBlock: hex(n), toBlock: hex(n), topics: [TOPICS] }]); f.calls++; f.callMs.push(g.ms); const t = Date.now(); for (const l of g.result) deliver(i, l, t, back); }
      else { const g = await rpc(prov, "eth_getBlockReceipts", [hash || hex(n)], 15000); f.calls++; f.callMs.push(g.ms); f.rcptBytes = (f.rcptBytes || 0) + g.bytes; const t = Date.now(); for (const rc of g.result || []) for (const l of rc.logs || []) if (TSET.has(l.topics?.[0])) deliver(i, l, t, back); } }
    catch (e) { f.err++; f.lastErr = e.message.slice(0, 80); } }
  return new Ws(src, prov.ws, prov, [["newHeads"]], (k, r, t) => { noteHead(src, r, t); const n = num(r.number);
    for (const i of [iLogs, iRc]) { if (!F[i].on) continue; if (cur[i] && n > cur[i] + 1) for (let m = cur[i] + 1; m < n && m < cur[i] + 200; m++) pull(i, m, null, true); if (n > cur[i]) { cur[i] = n; pull(i, n, r.hash, false); } } }); }
let wsC = null, wsD = null;
if (ALC) { setOn(2, true); wsC = headFeed(ALC, 2, 3, "alc"); }
if (CS?.ws) { setOn(4, true); wsD = headFeed(CS, 4, 5, "cs"); }
// receipts windows (heavy): Alchemy at rcptAt, Chainstack straight after
if (ALC && !O.noC2) { setTimeout(() => setOn(3, true), RCPT_AT * 60000); setTimeout(() => setOn(3, false), (RCPT_AT + RCPT_MIN) * 60000); }
if (CS?.ws && !O.noD2) { setTimeout(() => setOn(5, true), (RCPT_AT + RCPT_MIN) * 60000); setTimeout(() => setOn(5, false), (RCPT_AT + 2 * RCPT_MIN) * 60000); }
// forced BNB-only interruption at cutAt: close both head sockets; they reconnect and back-fill
setTimeout(() => { guard.log.push(`${el().toFixed(1)} min: forced interruption of both head websockets`); wsC?.kill(); wsD?.kill(); }, CUT_AT * 60000);

// guards every 10 s
const cpuStat = () => { const a = readFileSync("/proc/stat", "utf8").split("\n")[0].split(/\s+/).slice(1).map(Number); return { idle: a[3] + a[4], tot: a.reduce((s, x) => s + x, 0) }; };
let c0 = cpuStat(), hot = 0, lagT = Date.now(), loopLag = []; setInterval(() => { loopLag.push(Date.now() - lagT - 1000); lagT = Date.now(); }, 1000);
const solLag = () => { try { const s = JSON.parse(readFileSync("/root/burst/data/status.json", "utf8")); return s.lagP95 ?? null; } catch { return null; } };
const cpuHist = [], rssHist = [];
function stopHeavy(why) { for (const i of [0, 3, 5]) setOn(i, false); wsA?.stop(); guard.stopped.push(`${el().toFixed(1)} min heavy feeds stopped: ${why}`); }
function stopAll(why) { guard.stopped.push(`${el().toFixed(1)} min ALL stopped: ${why}`); finish(why); }
setInterval(() => { const c1 = cpuStat(), busy = 100 * (1 - (c1.idle - c0.idle) / (c1.tot - c0.tot)); c0 = c1; const rss = process.memoryUsage().rss / 1e6, ll = Math.max(0, ...loopLag.splice(0)); cpuHist.push(busy); rssHist.push(rss);
  const sl = solLag(); if (sl != null) { guard.solLag.push(sl); if (guard.baseSol == null && guard.solLag.length >= 6) guard.baseSol = guard.solLag.slice(0, 6).sort((a, b) => a - b)[3]; }
  const solBad = guard.baseSol != null && sl != null && sl > Math.max(2 * guard.baseSol, guard.baseSol + 150);
  if (busy > 75 || rss > 380 || ll > 2000 || solBad) { hot++; guard.log.push(`${el().toFixed(1)} min pressure: cpu ${busy.toFixed(0)}% rss ${rss.toFixed(0)} MB loop ${ll} ms solana p95 ${sl}`); } else hot = 0;
  if (hot === 3) stopHeavy("resource or Solana pressure 30 s"); if (hot >= 6) stopAll("pressure persisted after stopping heavy feeds");
  if (wsA && F[0].on && wsA.bytes * 0.04 > CAP_A) { setOn(0, false); wsA.stop(); guard.stopped.push(`${el().toFixed(1)} min feed A own cap ${CAP_A} CU reached`); }
  if (cost.alcCU > CAP_ALC) { for (const i of [0, 1, 2, 3]) setOn(i, false); wsA?.stop(); wsC?.stop(); if (!guard.capA) { guard.capA = 1; guard.stopped.push(`${el().toFixed(1)} min Alchemy cap ${CAP_ALC} CU reached`); } }
  if (cost.csRU > CAP_CS) { for (const i of [4, 5]) setOn(i, false); wsD?.stop(); if (!guard.capC) { guard.capC = 1; guard.stopped.push(`${el().toFixed(1)} min Chainstack cap ${CAP_CS} RU reached`); } }
  finalize(); }, 10000);
setInterval(() => write("running"), 30000);
setTimeout(() => finish("planned end"), MIN * 60000);

// ROLLING REFERENCE: ~60 blocks behind the head (final on BSC, and inside Chainstack's 127-block non-archive window), 20 blocks a call,
// from every provider we have + publicnode for the two launchpad contracts. Union of sources = reference.
const ref = new Map(), refBy = { alc: 0, cs: 0, pubLaunch: 0 }, refErr = []; let refCur = 0, refBusy = false;
const addRef = (src, l) => { const bn = num(l.blockNumber), li = num(l.logIndex); let m = ref.get(bn); if (!m) ref.set(bn, (m = new Map())); if (!m.has(li)) m.set(li, { c: cat(l), src: 0 }); m.get(li).src |= src === "alc" ? 1 : src === "cs" ? 2 : 4; refBy[src]++; };
async function refStep(final = false) { if (refBusy || !firstBlock) return; refBusy = true; try { if (!refCur) refCur = firstBlock + 4; const top = final ? lastBlock - 3 : headNow - 60;
  while (refCur + 1 <= top) { const a = refCur + 1, b = Math.min(top, a + 19);
    if (ALC) try { (await rpc(ALC, "eth_getLogs", [{ fromBlock: hex(a), toBlock: hex(b), topics: [TOPICS] }], 20000)).result.forEach((l) => addRef("alc", l)); } catch (e) { refErr.push("alc " + a + " " + e.message.slice(0, 50)); }
    if (CS) try { (await rpc(CS, "eth_getLogs", [{ fromBlock: hex(a), toBlock: hex(b), topics: [TOPICS] }], 20000)).result.forEach((l) => addRef("cs", l)); } catch (e) { refErr.push("cs " + a + " " + e.message.slice(0, 50)); }
    try { (await rpc(PUB, "eth_getLogs", [{ fromBlock: hex(a), toBlock: hex(b), address: [FLAP, FOUR] }], 20000)).result.filter((l) => TSET.has(l.topics?.[0])).forEach((l) => addRef("pubLaunch", l)); } catch (e) { refErr.push("pub " + a + " " + e.message.slice(0, 50)); }
    refCur = b; if (!final) break; } } finally { refBusy = false; } }
setInterval(() => refStep(false), 4000);
let finishing = false;
async function finish(why) { if (finishing) return; finishing = true; for (let i = 0; i < NF; i++) setOn(i, false); wsA?.stop(); wsC?.stop(); wsD?.stop();
  await new Promise((r) => setTimeout(r, 20000)); finalize(true); write("checking against reference");
  await refStep(true); const from = firstBlock + 5, to = refCur;
  const comp = F.map(() => ({ expected: 0, missing: 0, missingLaunch: 0, extra: 0, byCat: {} })); const refOnly = { alcOnly: 0, csOnly: 0, pubOnlyLaunch: 0, total: 0, launch: 0 };
  for (const [bn, m] of ref) { if (bn < from || bn > to) continue; const d = done.get(bn); const idx = new Map(); if (d) d.lis.forEach((li, k) => idx.set(li, k));
    for (const [li, r] of m) { refOnly.total++; if (r.c === 0 || r.c === 2) refOnly.launch++; if (r.src === 1) refOnly.alcOnly++; if (r.src === 2) refOnly.csOnly++; if (r.src === 4) refOnly.pubOnlyLaunch++;
      for (let i = 0; i < NF; i++) { const f = F[i]; if (f.from == null || bn < f.from + 2 || bn > (f.to ?? lastBlock) - 3) continue; comp[i].expected++; const k = idx.get(li); if (k == null || !(d.mask[k] & (1 << i))) { comp[i].missing++; comp[i].byCat[CATS[r.c]] = (comp[i].byCat[CATS[r.c]] || 0) + 1; if (r.c === 0 || r.c === 2) comp[i].missingLaunch++; } } } }
  for (const [bn, d] of done) { if (bn < from || bn > to) continue; const m = ref.get(bn); d.lis.forEach((li, k) => { if (!m?.has(li)) for (let i = 0; i < NF; i++) if (d.mask[k] & (1 << i)) comp[i].extra++; }); }
  write("finished: " + why, { comp, refBy, refOnly, refErr: refErr.slice(0, 10), refErrN: refErr.length, refRange: [from, to] }); setTimeout(() => process.exit(0), 1000); }

function write(state, extra = {}) {
  const busiest = (() => { const ks = Object.keys(perMin).map(Number).sort((a, b) => a - b); let best = null; for (const k of ks) { let s = 0; for (let j = 0; j < 5; j++) s += perMin[k + j]?.logs || 0; if (!best || s > best.s) best = { k, s }; } return best; })();
  const feeds = F.map((f, i) => { const bw = busiest ? (() => { const h = new Uint32Array(252); for (let j = 0; j < 5; j++) { const m = f.minute[busiest.k + j]; if (m) for (let x = 0; x < 252; x++) h[x] += m[x]; } const p = pct(h, 0.95); return p == null ? null : p * 20; })() : null;
    const cm = f.callMs.slice().sort((a, b) => a - b);
    return { name: f.name, active: f.from != null ? [f.from, f.to] : null, logs: f.logs, dup: f.dup, late: f.late, removed: f.removed, backfill: f.backfill, err: f.err, lastErr: f.lastErr, calls: f.calls, callMsMed: cm[cm.length >> 1] ?? null, callMsP95: cm[Math.floor(cm.length * 0.95)] ?? null, rcptMB: f.rcptBytes ? +(f.rcptBytes / 1e6).toFixed(1) : undefined,
      vsFirst: { p50: pct(f.hist, 0.5), p95: pct(f.hist, 0.95), p99: pct(f.hist, 0.99), max: hmax(f.hist) }, vsBlock: { p50: pct(f.histB, 0.5), p95: pct(f.histB, 0.95), p99: pct(f.histB, 0.99), max: hmax(f.histB) },
      launchVsFirst: { p50: pct(f.launchHist, 0.5), p95: pct(f.launchHist, 0.95), over1500: f.launchHist.slice(1500).reduce((a, b) => a + b, 0) }, busiest5p95: bw }; });
  const hd = (a) => { const d = a.map((x) => x.d).sort((x, y) => x - y); return { n: a.length, p50: d[d.length >> 1] ?? null, p95: d[Math.floor(d.length * 0.95)] ?? null }; };
  const blockGap = (() => { const ns = [...headTs.keys()].sort((a, b) => a - b); if (ns.length < 10) return null; return +((headTs.get(ns[ns.length - 1]) - headTs.get(ns[0])) / (ns[ns.length - 1] - ns[0])).toFixed(0); })();
  const s = { state, at: new Date().toISOString(), minutes: +el().toFixed(1), plannedMin: MIN, providers: { alchemy: !!ALC, chainstack: !!CS, chainstackWs: !!CS?.ws }, blocks: [firstBlock, lastBlock], blockMsAvg: blockGap, msSource, reorgs,
    heads: { alc: hd(heads.alc), cs: hd(heads.cs) }, cost: { alcCU: Math.round(cost.alcCU), csRU: cost.csRU, pubCalls: cost.pubCalls, MBin: +(cost.bytesIn / 1e6).toFixed(1) },
    ws: { A: wsA && { bytes: wsA.bytes, notes: wsA.notes, drops: wsA.drops, downMs: wsA.downMs }, Cheads: wsC && { notes: wsC.notes, bytes: wsC.bytes, drops: wsC.drops, downMs: wsC.downMs }, Dheads: wsD && { notes: wsD.notes, bytes: wsD.bytes, drops: wsD.drops, downMs: wsD.downMs } },
    server: { cpuAvg: cpuHist.length ? +(cpuHist.reduce((a, b) => a + b, 0) / cpuHist.length).toFixed(1) : null, cpuMax: cpuHist.length ? +Math.max(...cpuHist).toFixed(0) : null, rssMax: rssHist.length ? +Math.max(...rssHist).toFixed(0) : null, solanaLagBase: guard.baseSol, solanaLagMax: guard.solLag.length ? Math.max(...guard.solLag) : null },
    guard: { log: guard.log.slice(-15), stopped: guard.stopped }, perMin, busiest: busiest && { startMin: busiest.k, logs: busiest.s }, feeds, ...extra };
  writeFileSync(OUT, JSON.stringify(s)); }

function report(s) { const L = [], f0 = (x) => (x == null ? "—" : x);
  L.push(`BNB feed probe · ${s.state} · ${s.at} · ${s.minutes}/${s.plannedMin} min · blocks ${s.blocks[0]}–${s.blocks[1]} (${s.blocks[1] - s.blocks[0] + 1}) · avg block ${f0(s.blockMsAvg)} ms · block-ms source ${JSON.stringify(s.msSource)} · reorgs ${s.reorgs}`);
  L.push(`providers: Alchemy ${s.providers.alchemy ? "yes" : "no"} · Chainstack ${s.providers.chainstack ? (s.providers.chainstackWs ? "http+ws" : "http") : "no"}`);
  L.push(`cost (our count; dashboards are the truth): Alchemy ${s.cost.alcCU} CU (≈$${(s.cost.alcCU / 1e6 * 0.5).toFixed(2)}) · Chainstack ${s.cost.csRU} RU · publicnode ${s.cost.pubCalls} calls · downloaded ${s.cost.MBin} MB`);
  L.push(`heads delay vs block time: Alchemy ${JSON.stringify(s.heads.alc)} · Chainstack ${JSON.stringify(s.heads.cs)}`);
  L.push(`websockets: ${JSON.stringify(s.ws)}`); L.push(`server: ${JSON.stringify(s.server)}`); L.push(`busiest 5 min: ${JSON.stringify(s.busiest)} · guard: ${JSON.stringify(s.guard)}`);
  L.push("feed           active blocks        logs     dup late  bfill err  | delay vs first feed p50/p95/p99/max ms | vs block p50/p95/p99 | launch trades p50/p95 >1.5s | busiest5 p95 | calls med/p95 ms");
  for (const f of s.feeds) L.push(`${f.name.padEnd(15)}${(f.active ? f.active.join("–") : "off").padEnd(20)}${String(f.logs).padStart(8)} ${String(f.dup).padStart(5)} ${String(f.late).padStart(4)} ${String(f.backfill).padStart(6)} ${String(f.err).padStart(4)} | ${[f.vsFirst.p50, f.vsFirst.p95, f.vsFirst.p99, f.vsFirst.max].map(f0).join("/")} | ${[f.vsBlock.p50, f.vsBlock.p95, f.vsBlock.p99].map(f0).join("/")} | ${f0(f.launchVsFirst.p50)}/${f0(f.launchVsFirst.p95)} ${f.launchVsFirst.over1500} | ${f0(f.busiest5p95)} | ${f0(f.callMsMed)}/${f0(f.callMsP95)}${f.rcptMB ? " · receipts " + f.rcptMB + " MB" : ""}${f.lastErr ? " · last error: " + f.lastErr : ""}`);
  if (s.comp) { L.push(`REFERENCE range ${s.refRange.join("–")} · logs per source ${JSON.stringify(s.refBy)} · seen by only one reference source ${JSON.stringify(s.refOnly)}${s.refErr.length ? " · errors " + s.refErr.join(" | ") : ""}`);
    s.comp.forEach((c, i) => { if (c.expected) L.push(`  ${s.feeds[i].name.padEnd(15)} expected ${c.expected} · missing ${c.missing} (${(100 * c.missing / c.expected).toFixed(3)}%) · missing launchpad trades ${c.missingLaunch} · not in reference ${c.extra} · missing by type ${JSON.stringify(c.byCat)}`); }); }
  const mins = Object.entries(s.perMin || {}); if (mins.length) L.push("per minute (all logs / launchpad trades): " + mins.map(([k, v]) => `${k}:${v.logs}/${v.launch}`).join(" "));
  return L.join("\n"); }
