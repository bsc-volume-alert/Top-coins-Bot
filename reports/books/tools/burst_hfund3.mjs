// FUNDING AS OF EACH BUY (18 Dec 2026, research only — brief §7B / ChatGPT review 3 point 3). funders2.json holds each wallet's latest
// inflow before its EARLIEST observed buy; for a wallet buying several coins that is stale for the later ones. This job re-queries the
// latest incoming native-SOL transfer dated ≤ EACH (wallet, coin) first buy in −5 min … +2 min around our fill, for every coin (full and
// recap data), skipping pairs whose buy is the one funders2 was measured at, and also fills wallets funders2 never queued.
// One getTransfersByAddress call per pair (10 credits), research key, FUND_RPS default 12. Server-only cache /root/burst-holders-full/funders3.json
// keyed "wallet|mint" → { fr, tr, sr, ok }. usage: burst_hfund3.mjs DB start | status | stop | run
import { readFileSync, writeFileSync, existsSync, copyFileSync, createReadStream } from "node:fs"; import { createInterface } from "node:readline"; import { execFileSync } from "node:child_process";
const H = "/root/burst-holders-full", HR = "/root/burst-holders-recap", FJ = H + "/funders3.json", ST = H + "/fund3-state.json", me = new URL(import.meta.url).pathname;
const cmd = process.argv.slice(2).filter((x) => x !== "DB" && x !== "x" && !x.includes("/"))[0] || "status";
const st = () => { try { return JSON.parse(readFileSync(ST, "utf8")); } catch { return { wanted: 0, done: 0, credits: 0, errors: 0 }; } };
if (cmd === "status") { let pm = "?"; try { pm = JSON.parse(execFileSync("pm2", ["jlist"], { encoding: "utf8" })).find((p) => p.name === "burst-hfund3")?.pm2_env?.status || "not running"; } catch {} const s = st(); console.log(`process ${pm} · pairs wanted ${s.wanted} (new wallets ${s.newWallets ?? "?"}) · done ${s.done} · credits ~${s.credits} · errors ${s.errors} · ${s.last || ""}`); process.exit(0); }
if (cmd === "stop") { try { execFileSync("pm2", ["delete", "burst-hfund3"], { stdio: "ignore" }); } catch {} console.log("stopped"); process.exit(0); }
if (cmd === "start") { copyFileSync(me, H + "/fund3.mjs"); try { execFileSync("pm2", ["delete", "burst-hfund3"], { stdio: "ignore" }); } catch {} console.log(execFileSync("pm2", ["start", H + "/fund3.mjs", "--name", "burst-hfund3", "--no-autorestart", "--", "x", "run"], { encoding: "utf8" }).slice(-160)); process.exit(0); }
const env = (f) => { try { return Object.fromEntries(readFileSync(f, "utf8").split("\n").map((l) => l.match(/^\s*([A-Z0-9_]+)\s*=\s*["']?([^"'\s#]+)/)).filter(Boolean).map((m) => [m[1], m[2]])); } catch { return {}; } };
const E = { ...env("/root/jd/.env"), ...env("/root/older/.env") }, RPC = "https://mainnet.helius-rpc.com/?api-key=" + E.HELIUS_API_KEY, RPS = Number(process.env.FUND_RPS || 12);
const load = (f) => { try { return JSON.parse(readFileSync(f, "utf8")); } catch { return {}; } };
const S = st(), save = () => writeFileSync(ST, JSON.stringify(S)), F = load(FJ), F2 = load(H + "/funders2.json"), OWN = load(H + "/owners.json"), ME = "4C5Wc31G4YZiP4TrfhS4kWB6etpVaq3WeqvRiNgN5oy2";
const prog = (a) => OWN[a] !== undefined && OWN[a] !== "system" && OWN[a] !== "none";
const T = readFileSync("/root/burst/data/trades.jsonl", "utf8").split("\n").map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter((t) => t && !t.paper && t.fillT);
const first = new Map(); for (const t of T.sort((a, b) => a.fillT - b.fillT)) if (!first.has(t.mint)) first.set(t.mint, t.fillT);
const SF = load(H + "/state.json").done || {}, SR = load(HR + "/state.json").done || {}, pairs = []; let newW = 0;
for (const [mint, info] of Object.entries(SF)) { const fill = first.get(mint); if (!fill || info.err) continue; const src = info.capped && SR[mint] && !SR[mint].err ? HR : H, f = `${src}/ev/${mint}.jsonl`; if (!existsSync(f)) continue; const seen = new Set();
  for await (const l of createInterface({ input: createReadStream(f), crlfDelay: Infinity })) { if (!l) continue; let r; try { r = JSON.parse(l); } catch { continue; } if (r.t < fill - 300e3 || r.t >= fill + 120e3) continue;
    for (const [o, pre, post, sol, sg] of r.ev) { if (!sg || pre !== 0 || post <= 0 || prog(o) || o === ME || seen.has(o) || -(sol || 0) < 0.05) continue; seen.add(o); const k = o + "|" + mint; if (F[k]) continue;
      if (!F2[o]) newW++; /* every pair re-queried the same way (uniform method), including each wallet's earliest buy */ pairs.push([k, o, r.t]); } } }
S.wanted = pairs.length; S.newWallets = newW; save(); let qi = 0, last = 0; const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function call(params) { for (let a = 0; a < 4; a++) { const slot = Math.max(Date.now(), last + 1000 / RPS); last = slot; if (slot > Date.now()) await sleep(slot - Date.now());
    try { const r = await (await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getTransfersByAddress", params }) })).json(); S.credits += 10; if (r.error) throw new Error("rpc error"); return r.result?.data || []; } catch { S.errors++; await sleep(1000 * (a + 1)); } } return null; }
await Promise.all(Array.from({ length: 8 }, async () => { while (qi < pairs.length) { const [k, w, buyT] = pairs[qi++];
  const b = await call([w, { direction: "in", mint: "So11111111111111111111111111111111111111111", sortOrder: "desc", limit: 5, filters: { blockTime: { lte: Math.floor(buyT / 1000) } } }]);
  const fb = (b || []).find((x) => x.toUserAccount === w && x.fromUserAccount && x.fromUserAccount !== w);
  F[k] = { fr: fb?.fromUserAccount ?? null, tr: fb?.blockTime ? fb.blockTime * 1000 : null, sr: fb ? Number(fb.amount) / 1e9 : null, ok: b != null, buyT };
  S.done++; if (S.done % 500 === 0) { writeFileSync(FJ, JSON.stringify(F)); S.last = new Date().toISOString().slice(11, 16); save(); } } }));
writeFileSync(FJ, JSON.stringify(F)); S.last = "finished " + new Date().toISOString().slice(0, 16); save(); console.log("done", S.done);
