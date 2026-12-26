// v2 (05:55): uses Helius getTransfersByAddress (native SOL, direction in) — v1 parsed only 10/20 raw tx and missed 39–66% of funders.
// CONNECTED-WALLET RESEARCH — who FUNDED each new holder (18 Dec 2026, research only; ChatGPT: shared funding sources is priority 1).
// Wallets: everyone who became a new holder (signed, 0 → >0, not pool) from 5 min before to 5 min after our first buy of each coin.
// Per wallet, two Helius getTransactionsForAddress calls (full, jsonParsed, research key):
//   FIRST funder  = sender of the first SOL transfer the wallet ever received (oldest 10 tx)
//   RECENT funder = sender of the last SOL transfer it received BEFORE its buy (newest 20 tx before the buy)
// SOL transfers = System Program transfer instructions (top level and inner) with destination = the wallet. Server-only cache (addresses):
// /root/burst-holders-full/funders.json. Resumable. usage: burst_hfund.mjs DB start | status | run
import { readFileSync, writeFileSync, existsSync, copyFileSync, createReadStream } from "node:fs"; import { createInterface } from "node:readline"; import { execFileSync } from "node:child_process";
const H = "/root/burst-holders-full", FJ = H + "/funders2.json", ST = H + "/fund2-state.json", me = new URL(import.meta.url).pathname;
const cmd = process.argv.slice(2).filter((x) => x !== "DB" && x !== "x" && !x.includes("/"))[0] || "status";
const st = () => { try { return JSON.parse(readFileSync(ST, "utf8")); } catch { return { wanted: 0, done: 0, credits: 0, errors: 0 }; } };
if (cmd === "status") { let pm = "?"; try { pm = JSON.parse(execFileSync("pm2", ["jlist"], { encoding: "utf8" })).find((p) => p.name === "burst-hfund2")?.pm2_env?.status || "not running"; } catch {} const s = st(); console.log(`process ${pm} · wallets wanted ${s.wanted} · done ${s.done} · credits ~${s.credits} · errors ${s.errors} · ${s.last || ""}`); process.exit(0); }
if (cmd === "stop") { for (const n of ["burst-hfund", "burst-hfund2"]) try { execFileSync("pm2", ["delete", n], { stdio: "ignore" }); } catch {} console.log("stopped"); process.exit(0); }
if (cmd === "start") { copyFileSync(me, H + "/fund2.mjs"); try { execFileSync("pm2", ["delete", "burst-hfund2"], { stdio: "ignore" }); } catch {} console.log(execFileSync("pm2", ["start", H + "/fund2.mjs", "--name", "burst-hfund2", "--no-autorestart", "--", "x", "run"], { encoding: "utf8" }).slice(-160)); process.exit(0); }
const env = (f) => { try { return Object.fromEntries(readFileSync(f, "utf8").split("\n").map((l) => l.match(/^\s*([A-Z0-9_]+)\s*=\s*["']?([^"'\s#]+)/)).filter(Boolean).map((m) => [m[1], m[2]])); } catch { return {}; } };
const E = { ...env("/root/jd/.env"), ...env("/root/older/.env") }, RPC = "https://mainnet.helius-rpc.com/?api-key=" + E.HELIUS_API_KEY, RPS = Number(process.env.FUND_RPS || 12);
const S = st(), save = () => writeFileSync(ST, JSON.stringify(S));
const F = (() => { try { return JSON.parse(readFileSync(FJ, "utf8")); } catch { return {}; } })();
const T = readFileSync("/root/burst/data/trades.jsonl", "utf8").split("\n").map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter((t) => t && !t.paper && t.fillT);
const first = new Map(); for (const t of T.sort((a, b) => a.fillT - b.fillT)) if (!first.has(t.mint)) first.set(t.mint, t.fillT);
const done = JSON.parse(readFileSync(H + "/state.json", "utf8")).done, want = new Map(); // wallet → earliest buy time seen
for (const mint of Object.keys(done)) { const fill = first.get(mint), f = `${H}/ev/${mint}.jsonl`; if (!fill || !existsSync(f)) continue; const R = [], cnt = new Map();
  for await (const l of createInterface({ input: createReadStream(f), crlfDelay: Infinity })) { if (!l) continue; let r; try { r = JSON.parse(l); } catch { continue; } R.push(r); for (const e of r.ev) cnt.set(e[0], (cnt.get(e[0]) || 0) + 1); }
  for (const r of R) { if (r.t < fill - 300e3 || r.t > fill + 300e3) continue; for (const [o, pre, post, , sg] of r.ev) if (sg && pre === 0 && post > 0 && (cnt.get(o) || 0) <= R.length * 0.2 && !F[o]) want.set(o, Math.min(want.get(o) ?? Infinity, r.t)); } }
S.wanted = want.size; save(); const L = [...want]; let qi = 0, last = 0; const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function call(params) { for (let a = 0; a < 4; a++) { const slot = Math.max(Date.now(), last + 1000 / RPS); last = slot; if (slot > Date.now()) await sleep(slot - Date.now());
    try { const r = await (await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getTransfersByAddress", params }) })).json(); S.credits += 10; if (r.error) throw new Error(r.error.message); return r.result?.data || []; } catch { S.errors++; await sleep(1000 * (a + 1)); } } return null; }
const inflows = (txs, w) => { const out = []; for (const x of txs) { const ins = [...(x.transaction?.message?.instructions || []), ...((x.meta?.innerInstructions || []).flatMap((i) => i.instructions || []))];
    for (const i of ins) { const p = i.parsed; if (i.program === "system" && p && (p.type === "transfer" || p.type === "transferWithSeed") && p.info?.destination === w && p.info?.source && p.info.source !== w) out.push({ t: (x.blockTime || 0) * 1000, from: p.info.source, sol: (p.info.lamports || 0) / 1e9 }); } } return out; };
const SOLM = "So11111111111111111111111111111111111111111";
await Promise.all(Array.from({ length: 8 }, async () => { while (qi < L.length) { const [w, buyT] = L[qi++];
  const pick = (rows) => (rows || []).find((x) => x.toUserAccount === w && x.fromUserAccount && x.fromUserAccount !== w);
  const a = await call([w, { direction: "in", mint: SOLM, sortOrder: "asc", limit: 5 }]); const b = await call([w, { direction: "in", mint: SOLM, sortOrder: "desc", limit: 5, filters: { blockTime: { lte: Math.floor(buyT / 1000) } } }]);
    const fa = pick(a), fb = pick(b);
    F[w] = { f0: fa?.fromUserAccount ?? null, t0: fa?.blockTime ? fa.blockTime * 1000 : null, s0: fa ? Number(fa.amount) / 1e9 : null, fr: fb?.fromUserAccount ?? null, tr: fb?.blockTime ? fb.blockTime * 1000 : null, sr: fb ? Number(fb.amount) / 1e9 : null, ok: a != null && b != null };
    S.done++; if (S.done % 500 === 0) { writeFileSync(FJ, JSON.stringify(F)); S.last = new Date().toISOString().slice(11, 16); save(); } } }));
writeFileSync(FJ, JSON.stringify(F)); S.last = "finished " + new Date().toISOString().slice(0, 16); save(); console.log("done", S.done);
