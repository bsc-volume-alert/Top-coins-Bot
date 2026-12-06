// READ-ONLY Montra market research (owner 2 Dec 2026 15:32 UK "Montra — just focus on this"; 15:36 "we also need fees… total fees
// is very important. Volume is important"). For every Montra launch in a past window, rebuilt from the public Elysium RPC:
// market cap, holders, top 10, buys/sells, unique buyers, volume, launchpad fees at 1/5/10/15/20 min after launch; snipers at
// 1/3/10 s; creator's own launch buy; same-block buyer groups; peak market cap; whether it reached $20K/$50K/$100K.
// Layout proven by job elt1534 (BOZO): Uniswap V4 PoolManager 0xe2e1…; pool currency0 = native HYPE, currency1 = token; Montra
// hook 0x6b12…; Swap amount0 < 0 = buy (trader pays HYPE), > 0 = sell; hook event 0x15730ea8 data = [isBuy, amount, fee, share]
// with fee = 1% of the HYPE leg. Market cap (HYPE) = 1e9 supply / (sqrtPriceX96/2^96)^2. Changes nothing; GMGN ≤ 10 calls.
// usage: node montra_scan.mjs DB [hours of launches, default 2] [hours ago the window ends, default 0] [gas]
// v2 (15:50 UK): peaks/thresholds now ignore the creator's own launch-transaction buy (it alone lifts a coin to ~$5–20K); fee rate shown   (launches end 20 min before now so each has its 20 min)
import { readFileSync } from "node:fs";
try { for (const l of readFileSync("/root/older/.env", "utf8").split("\n")) { const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/); if (m && process.env[m[1]] == null) process.env[m[1]] = m[2].replace(/^["']|["']$/g, ""); } } catch {}
const RPC = process.env.ELYS_RPC || "https://rpc.elysium.kinetiq.xyz";
const PM = "0xe2e105d3f7209a9da11f83ccf3e7398a753823f1", HOOK = "0x6b1216a40b65c83e9c9e18a562c446697b8cf8ec";
const LAUNCHERS = ["0x38d3ef3a06d18fa3286fb5deafe611be725fcd15", "0xb3ff8ab07f055530aebbae8d73e03d12e6e49d94"];
const T_TRANSFER = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef", T_INIT = "0xdd466e674ea557f56295e2d0218a125ea4b4f0f6f3307b95f85e6110838d6438";
const T_SWAP = "0x40e9cecb9f5f1f1c5b9c97dec2917b7ee92e57ba5563708daca94dd84ad7112f", T_FEE = "0x15730ea868812d088dd2b9d6e2b8b49c155ac9c26e899e6041cd67fbfb9806b8";
const ZERO = "0x" + "0".repeat(40), EXCL = new Set([PM, HOOK, ZERO, ...LAUNCHERS]);
const HOURS = Math.min(Number(process.argv[3]) || 2, 6), AGO = Math.min(Number(process.argv[4]) || 0, 48), GAS = process.argv.includes("gas");
const LOOKS = [1, 5, 10, 15, 20], SNIPE = [1, 3, 10], TH = [5000, 10000, 20000, 50000, 100000];
const nap = (ms) => new Promise((r) => setTimeout(r, ms)), t0 = Date.now();
let rpcId = 0, rpcCalls = 0;
async function rpc(method, params) { rpcCalls++;
  for (let i = 0; i < 3; i++) { try { const r = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: ++rpcId, method, params }), signal: AbortSignal.timeout(30000) });
      const j = await r.json(); if (j.error) throw new Error(method + ": " + (j.error.message || JSON.stringify(j.error)).slice(0, 160)); return j.result; } catch (e) { if (i === 2) throw e; await nap(1500); } } }
const hex = (n) => "0x" + n.toString(16), num = (h) => parseInt(h, 16), tA = (t) => "0x" + t.slice(26).toLowerCase();
const sInt = (w) => { const v = BigInt("0x" + w); return v >> 255n ? v - (1n << 256n) : v; }, uInt = (w) => BigInt("0x" + w);
const words = (d) => { const o = []; for (let i = 2; i < d.length; i += 64) o.push(d.slice(i, i + 64)); return o; };
const E18 = 1e18, Q96 = 2 ** 96, mcH = (sp) => { const p = (Number(sp) / Q96) ** 2; return p > 0 ? 1e9 / p : null; };
// getLogs over a range with adaptive step; each log is reduced at once by `map` so raw JSON is never kept
async function logsRange(filter, from, to, step, map) { let n = 0, s = step;
  for (let b = from; b <= to; ) { const e = Math.min(to, b + s - 1);
    try { const got = await rpc("eth_getLogs", [{ ...filter, fromBlock: hex(b), toBlock: hex(e) }]); for (const l of got) map(l); n += got.length; b = e + 1; if (s < step) s = Math.min(step, s * 2); }
    catch (er) { if (s > 20) { s = Math.floor(s / 4); continue; } console.log(`  getLogs gave up at ${b}: ${er.message}`); break; } }
  return n; }
const ukT = (sec) => new Date(sec * 1000).toLocaleTimeString("en-GB", { timeZone: "Europe/London", hour12: false });
const ukDT = (sec) => new Date(sec * 1000).toLocaleString("en-GB", { timeZone: "Europe/London", hour12: false, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const k$ = (x) => (x == null || !isFinite(x) ? "-" : x >= 1e6 ? "$" + (x / 1e6).toFixed(2) + "M" : x >= 1000 ? "$" + (x / 1000).toFixed(1) + "K" : "$" + x.toFixed(0));
const pc = (x) => (x == null || !isFinite(x) ? "-" : (x * 100).toFixed(1) + "%");
const med = (a) => { const v = a.filter((x) => x != null && isFinite(x)).sort((x, y) => x - y); return v.length ? v[Math.floor(v.length / 2)] : null; };

// ---------- 0. chain clock ----------
const head = num(await rpc("eth_blockNumber", [])), agoB = Math.ceil((AGO * 3600) / 0.101);
const latest = head; // events are followed to the head; only the launch window moves back
const span = Math.ceil((HOURS * 3600 + 20 * 60 + 120) / 0.101);
const startB = latest - agoB - span, launchEndB = latest - agoB - Math.ceil((20 * 60 + 30) / 0.101);
const anchors = []; for (let b = startB; b < latest; b += 3000) anchors.push(b); anchors.push(latest);
const anc = []; for (const b of anchors) { const h = await rpc("eth_getBlockByNumber", [hex(b), false]); anc.push([b, num(h.timestamp)]); }
const ts = (b) => { let i = anc.findIndex((a) => a[0] >= b); if (i < 0) i = anc.length - 1; if (i === 0) i = 1; const [b0, t0_] = anc[i - 1], [b1, t1] = anc[i]; return t0_ + ((b - b0) * (t1 - t0_)) / Math.max(1, b1 - b0); };
const blockAt = (sec) => { for (let i = 1; i < anc.length; i++) if (anc[i][1] >= sec) { const [b0, s0] = anc[i - 1], [b1, s1] = anc[i]; return Math.floor(b0 + ((sec - s0) * (b1 - b0)) / Math.max(1e-9, s1 - s0)); } return latest; };
const bt = (anc.at(-1)[1] - anc[0][1]) / (anc.at(-1)[0] - anc[0][0]);
console.log(`montra_scan v2 · RPC ${RPC} · launches ${ukDT(ts(startB))} → ${ukDT(ts(launchEndB))} UK (${HOURS} h) · followed to ${ukDT(ts(latest))} · block time ${bt.toFixed(3)} s`);

// ---------- 1. HYPE/USD (Hyperliquid public 5-minute candles; GMGN WHYPE as fallback) ----------
let candles = [];
try { const r = await fetch("https://api.hyperliquid.xyz/info", { method: "POST", headers: { "content-type": "application/json" }, signal: AbortSignal.timeout(15000),
    body: JSON.stringify({ type: "candleSnapshot", req: { coin: "HYPE", interval: "5m", startTime: Math.floor(ts(startB) * 1000) - 600000, endTime: Date.now() } }) });
  const j = await r.json(); if (Array.isArray(j)) candles = j.map((c) => [Math.floor(c.t / 1000), Number(c.c)]).filter((c) => c[1] > 0); } catch (e) { console.log("Hyperliquid candles failed:", String(e.message).slice(0, 80)); }
let gcall = null; try { ({ gcall } = await import("../src/gmgn.mjs")); } catch (e) { console.log("GMGN client not loaded:", String(e.message).slice(0, 100)); }
let gmCalls = 0; async function gm(path, q) { if (!gcall || gmCalls >= 10) return { err: "skipped" }; gmCalls++; await nap(3000); try { return { ok: await gcall(path, q) }; } catch (e) { return { err: String(e.message).slice(0, 160) }; } }
let fixedUsd = null;
if (!candles.length) { const r = await gm("/v1/token/info", { chain: "elysium", address: "0xba876237b0f021a6c6d852d6c26e107997cc5e81" }); const d = r.ok?.data || r.ok; fixedUsd = Number(d?.price) || null; }
const usd = (sec) => { if (candles.length) { let best = candles[0]; for (const c of candles) { if (c[0] <= sec) best = c; else break; } return best[1]; } return fixedUsd; };
console.log(candles.length ? `HYPE/USD from Hyperliquid 5-min candles: ${candles[0][1]} → ${candles.at(-1)[1]}` : `HYPE/USD ${fixedUsd ? "fixed " + fixedUsd + " (GMGN WHYPE)" : "UNKNOWN — figures in HYPE only"}`);
if (!candles.length && !fixedUsd) process.exit(0);

// ---------- 2. Montra launches = V4 pools initialised with the Montra hook ----------
const coins = new Map(), hookCount = new Map();
await logsRange({ address: PM, topics: [T_INIT] }, startB, launchEndB, 5000, (l) => {
  const w = words(l.data), hook = "0x" + w[2].slice(24).toLowerCase(); hookCount.set(hook, (hookCount.get(hook) || 0) + 1);
  if (hook !== HOOK || l.topics[2] !== "0x" + "0".repeat(64)) return;
  const b = num(l.blockNumber); coins.set(l.topics[1], { id: l.topics[1], token: tA(l.topics[3]), block: b, t: ts(b), tx: l.transactionHash, mc0: mcH(uInt(w[3])), ev: [] }); });
console.log(`pools initialised on the PoolManager in the window, by hook: ${[...hookCount.entries()].sort((a, b) => b[1] - a[1]).map(([h, n]) => `${h === HOOK ? "MONTRA " : ""}${h} ${n}`).join(" · ")}`);
console.log(`Montra launches: ${coins.size} (${(coins.size / HOURS).toFixed(0)}/h)`);
if (!coins.size) process.exit(0);
const byToken = new Map([...coins.values()].map((c) => [c.token, c]));

// ---------- 3. events: swaps, fees, token transfers (compact tuples: [block, logIndex, kind, …]) ----------
const nSw = await logsRange({ address: PM, topics: [T_SWAP] }, startB, latest, 2000, (l) => { const c = coins.get(l.topics[1]); if (!c) return; const w = words(l.data);
  c.ev.push([num(l.blockNumber), num(l.logIndex), "s", Number(sInt(w[0])) / E18, mcH(uInt(w[2])), l.transactionHash]); });
const nFe = await logsRange({ address: HOOK, topics: [T_FEE] }, startB, latest, 2000, (l) => { const c = coins.get(l.topics[1]); if (!c) return; const w = words(l.data);
  c.ev.push([num(l.blockNumber), num(l.logIndex), "f", Number(uInt(w[2])) / E18, Number(uInt(w[3])) / E18]); });
const toks = [...byToken.keys()]; let nTr = 0;
toks.sort((a, b) => byToken.get(a).block - byToken.get(b).block);
for (let i = 0; i < toks.length; i += 80) { const chunk = toks.slice(i, i + 80), lo = Math.min(...chunk.map((a) => byToken.get(a).block)), hi = Math.min(latest, Math.max(...chunk.map((a) => byToken.get(a).block)) + Math.ceil(1260 / bt));
  nTr += await logsRange({ address: chunk, topics: [T_TRANSFER] }, lo, hi, 3000, (l) => { const c = byToken.get(l.address.toLowerCase()); if (!c) return;
    c.ev.push([num(l.blockNumber), num(l.logIndex), "t", tA(l.topics[1]), tA(l.topics[2]), (l.data.length > 2 ? Number(uInt(l.data.slice(2, 66))) : 0) / E18, l.transactionHash]); }); }
console.log(`events: swaps ${nSw} on the PoolManager (all pools) · Montra fee events ${nFe} · token transfers ${nTr} · ${((Date.now() - t0) / 1000).toFixed(0)} s so far`);

// ---------- 4. per coin ----------
for (const c of coins.values()) {
  c.ev.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const lookB = LOOKS.map((m) => blockAt(c.t + m * 60)), snipeB = SNIPE.map((s) => blockAt(c.t + s)), end20 = lookB.at(-1);
  const bal = new Map(); c.mcAfterCreator = c.mc0; let mc = c.mc0, buys = 0, sells = 0, vol = 0, fee = 0, share = 0, li = 0, peak20 = 0, peak20B = c.block, peakAll = 0, peakAllB = c.block;
  const buyers = new Set(), snipers = SNIPE.map(() => new Set()), perBlock = new Map(); c.looks = []; c.reach = {}; c.creatorBuyH = 0; c.creatorPct = 0; c.creator = null; c.txs = new Set();
  const snap = () => { const hs = [...bal.entries()].filter(([a, v]) => v > 1e-9 && !EXCL.has(a)); const top = hs.map((x) => x[1]).sort((a, b) => b - a).slice(0, 10).reduce((s, v) => s + v, 0);
    const p = usd(c.t); return { mcH: mc, mc$: mc * p, holders: hs.length, top10: top / 1e9, creator: c.creator ? (bal.get(c.creator) || 0) / 1e9 : 0, buys, sells, buyers: buyers.size, volH: vol, vol$: vol * p, feeH: fee, fee$: fee * p, shareH: share }; };
  for (const e of c.ev) {
    while (li < LOOKS.length && e[0] > lookB[li]) c.looks.push(snap()), li++;
    if (e[2] === "s") { const a0 = e[3]; if (e[4]) mc = e[4];
      if (e[5] === c.tx) { if (a0 < 0) c.creatorBuyH += -a0; } else if (a0 < 0) buys++; else sells++;
      vol += Math.abs(a0); if (e[0] <= end20) c.txs.add(e[5]); if (e[5] === c.tx) { c.mcAfterCreator = mc; continue; }
      if (mc > peakAll) { peakAll = mc; peakAllB = e[0]; } if (e[0] <= end20 && mc > peak20) { peak20 = mc; peak20B = e[0]; }
      const m$ = mc * usd(ts(e[0])); for (const th of TH) if (m$ >= th && c.reach[th] == null) c.reach[th] = ts(e[0]) - c.t; }
    else if (e[2] === "f") { fee += e[3]; share += e[4]; }
    else { const [, , , from, to, v, tx] = e; bal.set(from, (bal.get(from) || 0) - v); bal.set(to, (bal.get(to) || 0) + v);
      if (from === PM && !EXCL.has(to)) { if (tx === c.tx) { c.creator = to; c.creatorPct += v / 1e9; continue; }
        buyers.add(to); SNIPE.forEach((s, i) => { if (e[0] <= snipeB[i]) snipers[i].add(to); });
        if (e[0] <= lookB[1]) { if (!perBlock.has(e[0])) perBlock.set(e[0], new Set()); perBlock.get(e[0]).add(to); } } } }
  while (li < LOOKS.length) c.looks.push(snap()), li++;
  const p = usd(c.t); c.peak20$ = peak20 * p; c.peak20Min = (ts(peak20B) - c.t) / 60; c.peakAll$ = peakAll * p; c.peakAllMin = (ts(peakAllB) - c.t) / 60;
  c.snipers = snipers.map((s) => s.size); c.groups = [...perBlock.values()].filter((s) => s.size >= 3).length; c.groupWallets = [...perBlock.values()].filter((s) => s.size >= 3).reduce((s, x) => s + x.size, 0);
  if (!peakAll) { c.peakAll$ = c.peak20$ = (c.mcAfterCreator || c.mc0) * p; c.peakAllMin = c.peak20Min = 0; }
  c.mc0$ = (c.mc0 || 0) * p; c.mcAfterCreator$ = (c.mcAfterCreator || 0) * p; c.creatorBuy$ = c.creatorBuyH * p; c.totVol$ = vol * p; c.totFee$ = fee * p; c.ev = null; }

// ---------- 5. report ----------
const all = [...coins.values()], n = all.length;
console.log(`\n== HOW FAR MONTRA COINS GOT (peak market cap, ${n} launches) ==`);
console.log(`start market cap: median ${k$(med(all.map((c) => c.mc0$)))} (${med(all.map((c) => c.mc0))?.toFixed(1)} HYPE)`);
for (const th of TH) { const r20 = all.filter((c) => c.peak20$ >= th).length, rAll = all.filter((c) => c.peakAll$ >= th).length;
  console.log(`  reached ${k$(th).padEnd(7)} within 20 min: ${String(r20).padStart(4)} (${pc(r20 / n)}) · by now: ${String(rAll).padStart(4)} (${pc(rAll / n)})`); }
const noTrade = all.filter((c) => c.looks.at(-1).buys === 0).length;
console.log(`no buys at all after the creator in 20 min: ${noTrade} (${pc(noTrade / n)}) · creator bought in the launch tx: ${all.filter((c) => c.creatorBuyH > 0).length}`);
const tv = all.reduce((s, c) => s + c.totVol$, 0), tf = all.reduce((s, c) => s + c.totFee$, 0);
console.log(`ALL Montra launches in window: volume ${k$(tv)} · launchpad fees ${k$(tf)} (${pc(tf / tv)} of volume) · fees per hour ${k$(tf / HOURS)}`);

const groups = [["≥$100K", (c) => c.peakAll$ >= 1e5], ["$50–100K", (c) => c.peakAll$ >= 5e4 && c.peakAll$ < 1e5], ["$20–50K", (c) => c.peakAll$ >= 2e4 && c.peakAll$ < 5e4], ["$5–20K", (c) => c.peakAll$ >= 5e3 && c.peakAll$ < 2e4], ["<$5K", (c) => c.peakAll$ < 5e3]];
for (const look of [0, 1, 2]) { console.log(`\n== MEDIANS AT ${LOOKS[look]} MIN, BY HOW FAR THE COIN GOT (peak by now) ==`);
  console.log("group      coins | mcap     holders top10  buys sells buyers  volume   fees    | creator buy  creator holds  snipers≤1s/3s/10s  same-block groups");
  for (const [name, f] of groups) { const g = all.filter(f); if (!g.length) { console.log(`${name.padEnd(10)} ${"0".padStart(5)}`); continue; } const L = g.map((c) => c.looks[look]);
    console.log(`${name.padEnd(10)} ${String(g.length).padStart(5)} | ${k$(med(L.map((x) => x.mc$))).padEnd(8)} ${String(med(L.map((x) => x.holders))).padStart(6)} ${pc(med(L.map((x) => x.top10))).padStart(6)} ${String(med(L.map((x) => x.buys))).padStart(5)} ${String(med(L.map((x) => x.sells))).padStart(5)} ${String(med(L.map((x) => x.buyers))).padStart(6)}  ${k$(med(L.map((x) => x.vol$))).padEnd(8)} ${k$(med(L.map((x) => x.fee$))).padEnd(7)} | ${pc(med(g.map((c) => c.creatorPct))).padStart(6)} ${k$(med(g.map((c) => c.creatorBuy$))).padEnd(6)} ${pc(med(L.map((x) => x.creator))).padStart(8)}       ${med(g.map((c) => c.snipers[0]))}/${med(g.map((c) => c.snipers[1]))}/${med(g.map((c) => c.snipers[2]))}            ${med(g.map((c) => c.groups))}`); } }

const win = all.filter((c) => c.peakAll$ >= 2e4).sort((a, b) => b.peakAll$ - a.peakAll$);
for (const c of win.slice(0, 40)) { try { const r = await rpc("eth_call", [{ to: c.token, data: "0x95d89b41" }, "latest"]); const b = Buffer.from(r.slice(2), "hex"); c.sym = b.length >= 96 ? b.slice(64, 64 + Number(BigInt("0x" + b.slice(32, 64).toString("hex")))).toString("utf8").replace(/\0/g, "") : "?"; } catch { c.sym = "?"; } }
if (GAS) for (const c of win.slice(0, 6)) { let g = 0, k = 0; for (const h of [...c.txs].slice(0, 300)) { try { const r = await rpc("eth_getTransactionReceipt", [h]); g += num(r.gasUsed) * num(r.effectiveGasPrice) / E18; k++; } catch {} } c.gasH = g; c.gasN = k; }
console.log(`\n== COINS THAT REACHED $20K+ (${win.length}), best first — figures at each look after launch ==`);
for (const c of win.slice(0, 40)) {
  const rr = TH.filter((th) => c.reach[th] != null).map((th) => `${k$(th)} @${(c.reach[th] / 60).toFixed(1)}m`).join(" ");
  console.log(`\n${c.sym} ${c.token} · launched ${ukT(c.t)} UK · peak ${k$(c.peakAll$)} at ${c.peakAllMin.toFixed(1)} min (in first 20 min ${k$(c.peak20$)} at ${c.peak20Min.toFixed(1)}) · reached ${rr}`);
  console.log(`  creator ${c.creator} bought ${pc(c.creatorPct)} for ${c.creatorBuyH.toFixed(2)} HYPE (${k$(c.creatorBuy$)}) in the launch tx · snipers ≤1s ${c.snipers[0]} ≤3s ${c.snipers[1]} ≤10s ${c.snipers[2]} · same-block groups (3+ buyers, first 5 min) ${c.groups} (${c.groupWallets} wallets)`);
  console.log(`  start ${k$(c.mc0$)} → after creator's launch buy ${k$(c.mcAfterCreator$)} · total so far: volume ${k$(c.totVol$)} · launchpad fees ${k$(c.totFee$)} (${pc(c.totFee$ / c.totVol$)} of volume)${c.gasH != null ? ` · trader gas in first 20 min ${c.gasH.toFixed(4)} HYPE over ${c.gasN} tx` : ""}`);
  c.looks.forEach((x, i) => console.log(`  ${String(LOOKS[i]).padStart(2)} min: mcap ${k$(x.mc$).padEnd(7)} holders ${String(x.holders).padStart(4)} top10 ${pc(x.top10).padStart(6)} creator ${pc(x.creator).padStart(6)} buys ${String(x.buys).padStart(4)} sells ${String(x.sells).padStart(4)} buyers ${String(x.buyers).padStart(4)} vol ${k$(x.vol$).padEnd(7)} fees ${k$(x.fee$)}`)); }

// ---------- 6. GMGN freshness check on the top coins ----------
console.log(`\n== GMGN API vs OUR CHAIN READING (top coins) ==`);
let shownFee = false;
for (const c of win.slice(0, 5)) { const r = await gm("/v1/token/info", { chain: "elysium", address: c.token }); const d = r.ok?.data || r.ok; if (!d) { console.log(`${c.sym}: GMGN ${r.err}`); continue; }
  const s = d.stat || {}, p = Number(d.price), sup = Number(d.circulating_supply || d.total_supply || 1e9);
  console.log(`${c.sym}: GMGN holders ${d.holder_count ?? s.holder_count} · mcap ${k$(p * sup)} · top10 ${pc(Number(s.top_10_holder_rate))} · snipers ${d.wallet_tags_stat?.sniper_wallets} · status ${d.launchpad_status} progress ${d.launchpad_progress}`);
  if (!shownFee) { const flat = []; const walk = (o, pre) => { for (const [k, v] of Object.entries(o || {})) { if (v && typeof v === "object") walk(v, pre + k + "."); else if (/fee|vol/i.test(k)) flat.push(pre + k + "=" + v); } }; walk(d, ""); console.log(`  GMGN fields named fee/volume: ${flat.join(" · ") || "none"}`); shownFee = true; } }

console.log(`\n== ALL COINS ≥ $5K (csv: symbol-less) token,launch_uk,peak$,peak_min,mc5$,holders5,top10_5,buys5,sells5,vol5$,fee5$,totvol$,totfee$,creator_pct,snipers3s,groups ==`);
for (const c of all.filter((c) => c.peakAll$ >= 5000).sort((a, b) => b.peakAll$ - a.peakAll$).slice(0, 150)) { const x = c.looks[1];
  console.log([c.token, ukT(c.t), c.peakAll$.toFixed(0), c.peakAllMin.toFixed(1), x.mc$.toFixed(0), x.holders, (x.top10 * 100).toFixed(1), x.buys, x.sells, x.vol$.toFixed(0), x.fee$.toFixed(1), c.totVol$.toFixed(0), c.totFee$.toFixed(1), (c.creatorPct * 100).toFixed(1), c.snipers[1], c.groups].join(",")); }
console.log(`\ncalls: RPC ${rpcCalls} · GMGN ${gmCalls} · ${((Date.now() - t0) / 1000).toFixed(0)} s · memory ${(process.memoryUsage().rss / 1048576).toFixed(0)} MB`);
