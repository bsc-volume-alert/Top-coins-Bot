// WHOLE-MARKET SAMPLE — PILOT (18 Dec 2026, research only; brief §2). No archived market feed exists, so the market is reconstructed from
// on-chain program activity in RANDOM UTC time blocks: getTransactionsForAddress on the pump.fun and PumpSwap program ids over
// [block start − 5 min, block end] (the 5 min lets "quiet before" be checked). Every coin in the block is decoded the same way as our
// holder data (signer, token balance up, SOL down ≥ 0.05 = a buy). A CANDIDATE START (brief primary) = the 3rd distinct buyer within
// 3 s after 5 min with no such trigger on that coin; slower variant = 5 distinct buyers within 30 s. Coins younger than 30 min at the
// trigger are counted separately (our strategy trades older coins). Pilot = 2 blocks: measures transactions, credits, candidates and
// runtime per block, so the full sample size can be set from real costs. Nothing is bought; no addresses printed (mint6 only).
// FULL SAMPLE (09:35): 60 blocks = 5 days (13–17 Dec) × 4 six-hour UTC bands × 3 random 10-min starts (seeded, no overlap); inclusion
// probability per block = 3 / 36 of its band-day (logged). Page cap 1500 per program per block. Resumable; one file per block in
// /root/burst-market/blocks/. usage: burst_market.mjs DB pilot | start | status | stop | run
import { readFileSync, writeFileSync, existsSync, mkdirSync, copyFileSync, readdirSync } from "node:fs"; import { execFileSync } from "node:child_process";
const env = (f) => { try { return Object.fromEntries(readFileSync(f, "utf8").split("\n").map((l) => l.match(/^\s*([A-Z0-9_]+)\s*=\s*["']?([^"'\s#]+)/)).filter(Boolean).map((m) => [m[1], m[2]])); } catch { return {}; } };
const E = { ...env("/root/jd/.env"), ...env("/root/older/.env") }, RPC = "https://mainnet.helius-rpc.com/?api-key=" + E.HELIUS_API_KEY, RPS = 15, DIR = "/root/burst-market"; mkdirSync(DIR, { recursive: true });
const PROGS = { pumpfun: "6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P", pumpswap: "pAMMBay6oceH9fJKBRHGP5D4bD4sWpmSwMn52FMfXEA" }, WSOL = "So11111111111111111111111111111111111111112";
let last = 0, calls = 0, credits = 0, errors = 0; const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function rpc(method, params) { for (let a = 0; a < 4; a++) { const slot = Math.max(Date.now(), last + 1000 / RPS); last = slot; if (slot > Date.now()) await sleep(slot - Date.now());
    try { const r = await (await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) })).json(); calls++; if (r.error) throw new Error("rpc error " + (r.error.code ?? "")); return r.result; } catch (e) { errors++; await sleep(1000 * (a + 1)); } } return undefined; }
// deterministic random blocks for the pilot: 2 blocks, one per stratum (busy afternoon UTC / quiet early morning UTC), 13–17 Dec
const rnd = (() => { let s = 20261218; return () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648); })();
const DAY0 = Date.UTC(2026, 11, 13), blocks = [{ stratum: "busy 14–20 UTC", start: DAY0 + Math.floor(rnd() * 5) * 864e5 + (14 + Math.floor(rnd() * 6)) * 3600e3 }, { stratum: "quiet 02–08 UTC", start: DAY0 + Math.floor(rnd() * 5) * 864e5 + (2 + Math.floor(rnd() * 6)) * 3600e3 }];
const cmd = process.argv.slice(2).filter((x) => x !== "DB" && x !== "x" && !x.includes("/"))[0] || "status", NAME = "burst-market", BD = DIR + "/blocks", me = new URL(import.meta.url).pathname; mkdirSync(BD, { recursive: true });
if (cmd === "status") { let pm = "?"; try { pm = JSON.parse(execFileSync("pm2", ["jlist"], { encoding: "utf8" })).find((p) => p.name === NAME)?.pm2_env?.status || "not running"; } catch {} const F = readdirSync(BD).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(readFileSync(BD + "/" + f, "utf8")).block);
  const sum = (k) => F.reduce((s, b) => s + (b.result?.[k] || 0), 0); console.log(`process ${pm} · blocks done ${F.length}/60 · tx ${sum("tx")} · credits ~${sum("credits")} · candidates 3in3s ${sum("cand3in3s")} (older than 30 min ${sum("older30min_3in3s")}) · 5in30s ${sum("cand5in30s")} (older ${sum("older30min_5in30s")}) · truncated ${F.filter((b) => b.truncated).length} · errors ${F.reduce((s, b) => s + (b.err || 0), 0)}`); process.exit(0); }
if (cmd === "stop") { try { execFileSync("pm2", ["delete", NAME], { stdio: "ignore" }); } catch {} console.log("stopped"); process.exit(0); }
if (cmd === "start") { copyFileSync(me, DIR + "/market.mjs"); try { execFileSync("pm2", ["delete", NAME], { stdio: "ignore" }); } catch {} console.log(execFileSync("pm2", ["start", DIR + "/market.mjs", "--name", NAME, "--no-autorestart", "--", "x", "run"], { encoding: "utf8" }).slice(-160)); process.exit(0); }
if (cmd === "run") { blocks.length = 0; for (let d = 0; d < 5; d++) for (let band = 0; band < 4; band++) { const used = new Set(); while (used.size < 3) used.add(Math.floor(rnd() * 36)); for (const k of used) blocks.push({ stratum: `day ${13 + d} band ${band * 6}-${band * 6 + 6} UTC`, inclusionProb: 3 / 36, start: DAY0 + d * 864e5 + band * 6 * 3600e3 + k * 10 * 60e3 }); } }
const BLOCK = 10 * 60e3, PRE = 5 * 60e3, t0 = Date.now(); const ages = new Map(), OUT = cmd === "run" ? BD : DIR;
for (const b of blocks) { if (cmd === "run" && existsSync(`${BD}/${b.start}.json`)) continue; const from = b.start - PRE, to = b.start + BLOCK, buys = new Map(); let ntx = 0, pages = 0, bt = Date.now(); const c0 = credits;
  for (const [pname, pid] of Object.entries(PROGS)) { let tok = null, pp = 0; const seen = new Set();
    while (true) { const r = await rpc("getTransactionsForAddress", [pid, { transactionDetails: "full", sortOrder: "asc", limit: 1000, encoding: "jsonParsed", maxSupportedTransactionVersion: 1, commitment: "confirmed", filters: { blockTime: { gte: Math.floor(from / 1000), lte: Math.floor(to / 1000) }, status: "succeeded" }, ...(tok ? { paginationToken: tok } : {}) }]);
      if (r === undefined) { b.err = (b.err || 0) + 1; break; } const data = r?.data || []; pages++; credits += Math.max(10, Math.ceil(data.length / 100) * 10);
      for (const x of data) { const sig = x.transaction?.signatures?.[0]; if (seen.has(sig)) continue; seen.add(sig); ntx++; const m = x.meta, keys = x.transaction?.message?.accountKeys || []; if (!m) continue;
        const own = new Map(); const add = (q, k) => { if (!q.owner || q.mint === WSOL) return; const key = q.owner + "|" + q.mint; const o = own.get(key) || { pre: 0, post: 0, owner: q.owner, mint: q.mint }; o[k] += Number(q.uiTokenAmount?.amount || 0); own.set(key, o); };
        for (const q of m.preTokenBalances || []) add(q, "pre"); for (const q of m.postTokenBalances || []) add(q, "post");
        for (const o of own.values()) { if (o.post <= o.pre) continue; const i = keys.findIndex((k) => (k.pubkey || k) === o.owner); if (i < 0 || !keys[i].signer) continue; const sol = (m.postBalances[i] - m.preBalances[i]) / 1e9; if (-sol < 0.05) continue;
          if (!buys.has(o.mint)) buys.set(o.mint, []); buys.get(o.mint).push({ t: (x.blockTime || 0) * 1000, s: x.slot, i: x.transactionIndex ?? 0, o: o.owner, sol: -sol, prog: pname }); } }
      tok = r?.paginationToken; pp++; if (!tok || !data.length) break; if (pp >= 1500) { b.truncated = (b.truncated || "") + pname + " "; break; } } }
  // candidate starts inside the block (trigger time ≥ block start), quiet 5 min before on that coin
  const cands = []; for (const [mint, L] of buys) { L.sort((a, c) => a.s - c.s || a.i - c.i); let lastTrig = -Infinity, lastSlow = -Infinity;
    for (let k = 0; k < L.length; k++) { const now = L[k].t; const w3 = new Set(L.slice(0, k + 1).filter((e) => e.t > now - 3000).map((e) => e.o)), w30 = new Set(L.slice(0, k + 1).filter((e) => e.t > now - 30000).map((e) => e.o));
      if (w3.size >= 3) { if (now - lastTrig >= PRE && now >= b.start) cands.push({ mint, t: now, kind: "3in3s" }); lastTrig = now; }
      if (w30.size >= 5) { if (now - lastSlow >= PRE && now >= b.start) cands.push({ mint, t: now, kind: "5in30s" }); lastSlow = now; } } }
  // coin age at trigger: first transaction of the mint (1 call per new mint, cached)
  for (const m of new Set(cands.map((c) => c.mint))) { if (ages.has(m)) continue; const r = await rpc("getTransactionsForAddress", [m, { transactionDetails: "signatures", sortOrder: "asc", limit: 1 }]); credits += 10; const x = r?.data?.[0]; ages.set(m, x?.blockTime ? x.blockTime * 1000 : null); }
  const older = cands.filter((c) => ages.get(c.mint) && c.t - ages.get(c.mint) >= 30 * 60e3), unknownAge = cands.filter((c) => !ages.get(c.mint));
  b.result = { tx: ntx, pages, credits: credits - c0, secs: Math.round((Date.now() - bt) / 1000), coinsWithBuys: buys.size, buys: [...buys.values()].reduce((s, v) => s + v.length, 0),
    cand3in3s: cands.filter((c) => c.kind === "3in3s").length, cand5in30s: cands.filter((c) => c.kind === "5in30s").length, older30min_3in3s: older.filter((c) => c.kind === "3in3s").length, older30min_5in30s: older.filter((c) => c.kind === "5in30s").length, ageUnknown: unknownAge.length,
    olderMints: [...new Set(older.map((c) => c.mint.slice(0, 6)))].slice(0, 30) };
  writeFileSync(cmd === "run" ? `${BD}/${b.start}.json` : `${DIR}/pilot-${b.start}.json`, JSON.stringify({ block: b, cands: cands.map((c) => ({ ...c, age: ages.get(c.mint) })) }));
  console.log(`BLOCK ${new Date(b.start).toISOString().slice(0, 16)} UTC (${b.stratum}) · ${JSON.stringify(b.result)}${b.truncated ? " · TRUNCATED " + b.truncated : ""}${b.err ? " · errors " + b.err : ""}`); }
console.log(`pilot total · calls ${calls} · credits ~${credits} · errors ${errors} · ${Math.round((Date.now() - t0) / 1000)} s`);
