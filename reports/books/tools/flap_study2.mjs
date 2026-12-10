// READ-ONLY grid study on FLAP (owner 6 Dec 2026 14:52 UK: "test everything before we run it… dev buying in big is important, Twitter link is
// important, and all the other parameters"). Free public RPC + public IPFS gateways; no GMGN, no database, no key.
// For every coin created in the window with 6 h to follow: entry at 10/20/30/60/120 s (price of the last trade 2 s later), by buyers so far and
// by the dev's buy (tokens bought inside the creation transaction, % of the 1bn supply), dev not having sold. Four exits, all at trade prices:
//   A  sell at 2x · stop −30% · 2 h        B  sell at 2x · stop −50% · 2 h
//   C  hold: stop −50%, else the last curve price inside 6 h (= the DEX-launch price if it launched)
//   D  half at 2x, rest on a 50% trail from the peak (before the 2x: stop −50%) · 6 h
// "net" = after the coin's own tax both ways + 1% fee both ways (tax unit printed below to check).
// usage: node flap_study2.mjs DB [blocks back, default 576000 = 72 h]
const FLAP = "0xe2ce6ab80874fa9fa2aae65d277dd6b8e65c9de0", T0 = Date.now(), nap = (ms) => new Promise((r) => setTimeout(r, ms));
const T_CREATE = "0x504e7f360b2e5fe3", T_BUY = "0xa800a2038683844f", T_SELL = "0x03a4693e592f5e75", T_DEX = "0x6e4f47630b8745b8", T_TAX = "0x1546924f4680b1b2";
const BACK = Math.min(Number(process.argv[3]) || 576000, 600000), SCAN_MS = 8 * 60e3, HOLD = 21600;
const RPCS = ["https://bsc-rpc.publicnode.com", "https://bsc.drpc.org"]; let ri = 0, id = 0, calls = 0;
async function rpc(method, params) { let err; for (let i = 0; i < 4; i++) { calls++; try { const r = await fetch(RPCS[ri], { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: ++id, method, params }), signal: AbortSignal.timeout(40000) }); const j = await r.json(); if (j.error) throw new Error((j.error.message || "rpc error").slice(0, 120)); return j.result; } catch (e) { err = e; if (i % 2) ri = (ri + 1) % RPCS.length; await nap(600); } } throw err; }
const hex = (n) => "0x" + n.toString(16), num = (h) => parseInt(h, 16), W = (d, i) => d.slice(2 + 64 * i, 66 + 64 * i), A = (w) => "0x" + w.slice(24), F = (w) => Number(BigInt("0x" + w)) / 1e18;
const str = (d, i) => { try { const off = Number(BigInt("0x" + W(d, i))) * 2 + 2, len = Number(BigInt("0x" + d.slice(off, off + 64))); return Buffer.from(d.slice(off + 64, off + 64 + len * 2), "hex").toString("utf8"); } catch { return ""; } };
const wid = new Map(), W_ID = (a) => { let v = wid.get(a); if (v == null) { v = wid.size; wid.set(a, v); } return v; };
const latest = num(await rpc("eth_blockNumber", [])); const coins = new Map(), orphan = new Map(), dex = new Set(), tax = new Map(); let lo = latest + 1, step = 1000, nlogs = 0, ntr = 0;
const addTr = (tok, x) => { const c = coins.get(tok); if (c) c.tr.push(x); else { if (!orphan.has(tok)) orphan.set(tok, []); orphan.get(tok).push(x); } };
while (lo > latest - BACK && Date.now() - T0 < SCAN_MS) { const a = Math.max(latest - BACK, lo - step); let logs;
  try { logs = await rpc("eth_getLogs", [{ address: FLAP, fromBlock: hex(a), toBlock: hex(lo - 1) }]); } catch (e) { if (step > 50) { step = Math.floor(step / 2); continue; } console.log("scan stopped:", e.message); break; }
  lo = a; nlogs += logs.length; const ctx = new Set();
  for (const l of logs) if (l.topics[0].slice(0, 18) === T_CREATE) { const d = l.data, tok = A(W(d, 3)); ctx.add(l.transactionHash); coins.set(tok, { tok, cr: W_ID(A(W(d, 1))), sym: str(d, 5).slice(0, 24), meta: str(d, 6).slice(0, 200), b: num(l.blockNumber), tr: orphan.get(tok) || [] }); orphan.delete(tok); }
  for (const l of logs) { const t0 = l.topics[0].slice(0, 18), d = l.data;
    if (t0 === T_BUY || t0 === T_SELL) { ntr++; addTr(A(W(d, 1)), { b: num(l.blockNumber), li: num(l.logIndex), buy: t0 === T_BUY, w: W_ID(A(W(d, 2))), amt: F(W(d, 3)), p: F(W(d, 6)), dev: t0 === T_BUY && ctx.has(l.transactionHash) }); }
    else if (t0 === T_DEX) dex.add(A(W(d, 0))); else if (t0 === T_TAX) tax.set(A(W(d, 0)), Number(BigInt("0x" + W(d, 1)))); } }
orphan.clear(); const from = lo, bA = await rpc("eth_getBlockByNumber", [hex(from), false]), bB = await rpc("eth_getBlockByNumber", [hex(latest), false]);
const tA = num(bA.timestamp), tB = num(bB.timestamp), ts = (b) => tA + (b - from) * (tB - tA) / (latest - from);
console.log(`flap_study2 · ${((tB - tA) / 3600).toFixed(1)} h: ${new Date(tA * 1000).toISOString().slice(0, 16)} → ${new Date(tB * 1000).toISOString().slice(0, 16)} UTC · ${nlogs} logs · ${ntr} trades · scan ${((Date.now() - T0) / 1000).toFixed(0)} s · ${calls} RPC calls`);
const all = []; for (const c of coins.values()) { c.t = ts(c.b); if (c.t > tB - HOLD) continue; c.tr.sort((x, y) => x.b - y.b || x.li - y.li); for (const x of c.tr) x.t = ts(x.b); c.dev = c.tr.reduce((s, x) => s + (x.dev ? x.amt : 0), 0) / 1e7; c.grad = dex.has(c.tok); const tv = tax.get(c.tok) || 0; c.tax = tv / 10000; c.k = (1 - c.tax) ** 2 * 0.99 ** 2; all.push(c); }
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 0; }, pc = (n, d) => (d ? (100 * n / d).toFixed(0) + "%" : "-"), pct = (v) => ((v - 1) * 100).toFixed(0) + "%", avg = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 1);
const tv = all.map((c) => tax.get(c.tok) || 0), tc = new Map(); for (const v of tv) tc.set(v, (tc.get(v) || 0) + 1);
console.log(`coins with 6 h to follow: ${all.length} (${(all.length / ((tB - tA - HOLD) / 86400)).toFixed(0)} a day) · launched to DEX ${all.filter((c) => c.grad).length} · raw tax values (value × coins): ${[...tc.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([v, n]) => `${v}×${n}`).join(", ")} · treated as hundredths of a percent → median tax ${(med(all.map((c) => c.tax)) * 100).toFixed(1)}% each way`);
function sim(c, at) { const tr = c.tr; let n = 0, sold = false; const bs = new Set(); while (n < tr.length && tr[n].t <= c.t + at) { const x = tr[n]; if (x.buy) bs.add(x.w); else if (x.w === c.cr) sold = true; n++; } while (n < tr.length && tr[n].t <= c.t + at + 2) n++;
  if (!n) return null; const e = tr[n - 1].p; if (!(e > 0)) return null; const T = c.t + at + 2; let a = null, b = null, cc = null, d = null, half = false, peak = 1, last = 1, last2 = 1, max = 1;
  for (let i = n; i < tr.length; i++) { const x = tr[i]; if (x.t > T + HOLD) break; const m = x.p / e, in2 = x.t <= T + 7200; last = m; if (in2) last2 = m; if (m > max) max = m;
    if (in2) { if (a == null) { if (m >= 2) a = 2; else if (m <= 0.7) a = m; } if (b == null) { if (m >= 2) b = 2; else if (m <= 0.5) b = m; } }
    if (cc == null && m <= 0.5) cc = m;
    if (d == null) { if (!half) { if (m >= 2) { half = true; peak = m; } else if (m <= 0.5) d = m; } else { if (m > peak) peak = m; if (m <= peak * 0.5) d = 1 + 0.5 * m; } } }
  if (a == null) a = last2; if (b == null) b = last2; if (cc == null) cc = last; if (d == null) d = half ? 1 + 0.5 * last : last;
  return { buyers: bs.size, sold, a, b, c: cc, d, max, k: c.k }; }
const R = new Map(); for (const at of [10, 20, 30, 60, 120]) R.set(at, all.map((c) => ({ c, r: sim(c, at) })).filter((x) => x.r));
const row = (name, xs) => { const n = xs.length; if (!n) return `${name} | 0`; const w = xs.filter((x) => x.r.a === 2).length, st = xs.filter((x) => x.r.a <= 0.7).length;
  return `${name} | ${n} | ${pc(w, n)} / ${pc(st, n)} | ${pct(avg(xs.map((x) => x.r.a)))} → ${pct(avg(xs.map((x) => x.r.a * x.r.k)))} | ${pct(avg(xs.map((x) => x.r.b * x.r.k)))} | ${pct(avg(xs.map((x) => x.r.c * x.r.k)))} (med ${pct(med(xs.map((x) => x.r.c * x.r.k)))}) | ${pct(avg(xs.map((x) => x.r.d * x.r.k)))} | ${pc(xs.filter((x) => x.c.grad).length, n)} | ${pc(xs.filter((x) => x.r.max >= 5).length, n)}`; };
const HEAD = `rule | entered | A: hit 2x / stopped | A avg gross → net | B avg net | C avg net (median) | D avg net | launched to DEX | reached 5x+`;
for (const at of [10, 20, 30, 60, 120]) { console.log(`\n== ENTRY AT ${at} s ==\n${HEAD}`);
  for (const mb of at <= 30 ? [3, 5, 10] : [5, 10, 20]) for (const [dn, df] of [["any dev", () => true], ["dev 3%+ not sold", (x) => x.c.dev >= 3 && !x.r.sold], ["dev 10%+ not sold", (x) => x.c.dev >= 10 && !x.r.sold], ["dev 20%+ not sold", (x) => x.c.dev >= 20 && !x.r.sold], ["dev 3–10% not sold", (x) => x.c.dev >= 3 && x.c.dev < 10 && !x.r.sold]])
    console.log(row(`${mb}+ buyers · ${dn}`, R.get(at).filter((x) => x.r.buyers >= mb && df(x)))); }
// ---- by day, for one middle rule ----
console.log(`\n== BY DAY (UTC) · entry 60 s · 5+ buyers · dev 3%+ not sold ==\n${HEAD}`); const byDay = new Map();
for (const x of R.get(60).filter((x) => x.r.buyers >= 5 && x.c.dev >= 3 && !x.r.sold)) { const k = new Date(x.c.t * 1000).toISOString().slice(0, 10) + (new Date(x.c.t * 1000).getUTCHours() < 12 ? " am" : " pm"); if (!byDay.has(k)) byDay.set(k, []); byDay.get(k).push(x); }
for (const [k, xs] of [...byDay.entries()].sort()) console.log(row(k, xs));
// ---- Twitter link (launch details on IPFS) for coins with 5+ buyers at 60 s ----
const cand = R.get(60).filter((x) => x.r.buyers >= 5), GW = ["https://ipfs.io/ipfs/", "https://gateway.pinata.cloud/ipfs/", "https://dweb.link/ipfs/", "https://4everland.io/ipfs/"]; let gi = 0, got = 0, tried = 0; const M_END = Math.min(T0 + 13 * 60e3, Date.now() + 3.5 * 60e3);
console.log(`\n== TWITTER LINK · ${cand.length} coins with 5+ buyers at 60 s · sample launch-detail strings: ${cand.slice(0, 3).map((x) => JSON.stringify(x.c.meta.slice(0, 70))).join(" ")} ==`);
async function meta(x) { const m = x.c.meta.trim(); if (!m) return; tried++; const urls = /^https?:/.test(m) ? [m] : [GW[gi++ % GW.length] + m.replace(/^ipfs:\/\//, ""), GW[gi++ % GW.length] + m.replace(/^ipfs:\/\//, "")];
  for (const u of urls) { if (Date.now() > M_END) return; try { const r = await fetch(u, { signal: AbortSignal.timeout(7000) }); if (!r.ok) continue; const t = (await r.text()).slice(0, 4000); got++; x.tw = /(twitter\.com|x\.com)\/[A-Za-z0-9_]/i.test(t); x.web = /"website"\s*:\s*"[^"]{4,}/i.test(t); x.tg = /t\.me\//i.test(t); if (got === 1) console.log(`  first details file: ${t.slice(0, 400).replace(/\s+/g, " ")}`); return; } catch {} } }
{ let i = 0; await Promise.all(Array.from({ length: 12 }, async () => { while (i < cand.length && Date.now() < M_END) await meta(cand[i++]); })); }
console.log(`  details read for ${got} of ${tried} tried\n${HEAD}`); const known = cand.filter((x) => x.tw != null);
for (const [n, f] of [["Twitter link", (x) => x.tw], ["no Twitter link", (x) => !x.tw], ["Twitter + dev 3%+ not sold", (x) => x.tw && x.c.dev >= 3 && !x.r.sold], ["no Twitter + dev 3%+ not sold", (x) => !x.tw && x.c.dev >= 3 && !x.r.sold], ["Twitter + dev 3%+ not sold + 10+ buyers", (x) => x.tw && x.c.dev >= 3 && !x.r.sold && x.r.buyers >= 10], ["Telegram link", (x) => x.tg], ["website", (x) => x.web]]) console.log(row(n, known.filter(f)));
// ---- the runners ----
console.log(`\n== 20 biggest runners after a 30 s entry (what they looked like at 30 s) ==`);
for (const x of [...R.get(30)].sort((a, b) => b.r.max - a.r.max).slice(0, 20)) console.log(`  ${x.c.sym} · best ${x.r.max.toFixed(1)}x · dev ${x.c.dev.toFixed(1)}%${x.r.sold ? " SOLD" : ""} · buyers at 30 s ${x.r.buyers} · tax ${(x.c.tax * 100).toFixed(0)}% · DEX ${x.c.grad ? "yes" : "no"} · A ${x.r.a.toFixed(2)} C ${x.r.c.toFixed(2)} D ${x.r.d.toFixed(2)} · ${new Date(x.c.t * 1000).toISOString().slice(5, 16)}`);
const big = R.get(30).filter((x) => x.r.max >= 5); console.log(`coins that reached 5x+ after a 30 s entry: ${big.length} of ${R.get(30).length} with any trade by 30 s · of those: dev 3%+ ${pc(big.filter((x) => x.c.dev >= 3).length, big.length)} (all coins ${pc(all.filter((c) => c.dev >= 3).length, all.length)}) · dev 10%+ ${pc(big.filter((x) => x.c.dev >= 10).length, big.length)} (all ${pc(all.filter((c) => c.dev >= 10).length, all.length)}) · 5+ buyers at 30 s ${pc(big.filter((x) => x.r.buyers >= 5).length, big.length)} · 10+ ${pc(big.filter((x) => x.r.buyers >= 10).length, big.length)} · dev sold by 30 s ${pc(big.filter((x) => x.r.sold).length, big.length)}`);
console.log(`\ndone in ${((Date.now() - T0) / 1000).toFixed(0)} s · memory ${(process.memoryUsage().rss / 1e6).toFixed(0)} MB`);
