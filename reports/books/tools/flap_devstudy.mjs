// READ-ONLY study on FLAP (the main BNB launchpad: portal 0xe2ce6ab8…9de0, events confirmed by name 6 Dec 2026) — the same question as
// bnb_devstudy.mjs (owner 6 Dec 2026 13:24 UK: big dev buy → better chance; enter in the first 1–2 minutes; out at a loss, sell at 2x).
// Free public RPC only; no GMGN, no database, no key. Raw logs are not kept: each chunk is reduced to creations and trades at once.
//   dev buy = tokens bought inside the creation transaction, as % of the 1bn supply · entry = last trade price at 60 s / 120 s (needs MINB+ buyers)
//   outcome over the next 2 h: sell at 2x, or stop when a trade prints 30% / 50% under entry (filled at THAT trade), else the last price
// usage: node flap_devstudy.mjs DB [blocks back, default 64000 = 8 h] [min buyers, default 5]
const FLAP = "0xe2ce6ab80874fa9fa2aae65d277dd6b8e65c9de0", T0 = Date.now(), nap = (ms) => new Promise((r) => setTimeout(r, ms));
const T_CREATE = "0x504e7f360b2e5fe3", T_BUY = "0xa800a2038683844f", T_SELL = "0x03a4693e592f5e75", T_DEX = "0x6e4f47630b8745b8", T_TAX = "0x1546924f4680b1b2";
const BACK = Math.min(Number(process.argv[3]) || 64000, 200000), MINB = Number(process.argv[4]) || 5, SCAN_MS = 10 * 60e3;
const RPCS = ["https://bsc-rpc.publicnode.com", "https://bsc.drpc.org"]; let ri = 0, id = 0, calls = 0;
async function rpc(method, params) { let err; for (let i = 0; i < 4; i++) { calls++; try { const r = await fetch(RPCS[ri], { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: ++id, method, params }), signal: AbortSignal.timeout(40000) }); const j = await r.json(); if (j.error) throw new Error((j.error.message || "rpc error").slice(0, 120)); return j.result; } catch (e) { err = e; if (i % 2) ri = (ri + 1) % RPCS.length; await nap(600); } } throw err; }
const hex = (n) => "0x" + n.toString(16), num = (h) => parseInt(h, 16), W = (d, i) => d.slice(2 + 64 * i, 66 + 64 * i), A = (w) => "0x" + w.slice(24), F = (w) => Number(BigInt("0x" + w)) / 1e18;
const str = (d, i) => { try { const off = Number(BigInt("0x" + W(d, i))) * 2 + 2, len = Number(BigInt("0x" + d.slice(off, off + 64))); return Buffer.from(d.slice(off + 64, off + 64 + len * 2), "hex").toString("utf8"); } catch { return "?"; } };
const latest = num(await rpc("eth_blockNumber", [])); const creates = [], trades = [], dex = new Set(), tax = new Map(); let lo = latest + 1, step = 1000, nlogs = 0;
while (lo > latest - BACK && Date.now() - T0 < SCAN_MS) { const a = Math.max(latest - BACK, lo - step); let logs;
  try { logs = await rpc("eth_getLogs", [{ address: FLAP, fromBlock: hex(a), toBlock: hex(lo - 1) }]); } catch (e) { if (step > 50) { step = Math.floor(step / 2); continue; } console.log("scan stopped:", e.message); break; }
  lo = a; nlogs += logs.length;
  for (const l of logs) { const t0 = l.topics[0].slice(0, 18), d = l.data, b = num(l.blockNumber), li = num(l.logIndex);
    if (t0 === T_CREATE) creates.push({ tok: A(W(d, 3)), creator: A(W(d, 1)), sym: str(d, 5), b, tx: l.transactionHash });
    else if (t0 === T_BUY || t0 === T_SELL) trades.push({ tok: A(W(d, 1)), b, li, buy: t0 === T_BUY, who: A(W(d, 2)), amt: F(W(d, 3)), p: F(W(d, 6)), tx: l.transactionHash });
    else if (t0 === T_DEX) dex.add(A(W(d, 0))); else if (t0 === T_TAX) tax.set(A(W(d, 0)), Number(BigInt("0x" + W(d, 1)))); } }
const from = lo, bA = await rpc("eth_getBlockByNumber", [hex(from), false]), bB = await rpc("eth_getBlockByNumber", [hex(latest), false]);
const tA = num(bA.timestamp), tB = num(bB.timestamp), ts = (b) => tA + (b - from) * (tB - tA) / (latest - from);
console.log(`flap_devstudy · blocks ${from}–${latest} = ${((tB - tA) / 3600).toFixed(1)} h ending ${new Date(tB * 1000).toISOString().slice(0, 16)} UTC · ${nlogs} logs (${Math.round(nlogs / ((tB - tA) / 86400)).toLocaleString()} a day) · ${trades.length} trades · ${calls} RPC calls · min buyers ${MINB}`);
trades.sort((x, y) => x.b - y.b || x.li - y.li); const coins = new Map(); for (const c of creates) coins.set(c.tok, { ...c, t: ts(c.b), tr: [] });
for (const x of trades) { const c = coins.get(x.tok); if (c) { x.t = ts(x.b); c.tr.push(x); } }
const all = [...coins.values()].filter((c) => c.t <= tB - 7200);
for (const c of all) { c.dev = c.tr.filter((x) => x.buy && x.tx === c.tx).reduce((s, x) => s + x.amt, 0) / 1e7; c.grad = dex.has(c.tok); c.devSold = (at) => c.tr.some((x) => !x.buy && x.who === c.creator && x.t <= c.t + at); }
function sim(c, at, stop) { let n = 0; const buyers = new Set(); while (n < c.tr.length && c.tr[n].t <= c.t + at) { if (c.tr[n].buy) buyers.add(c.tr[n].who); n++; } if (!n || buyers.size < MINB) return null;
  const e = c.tr[n - 1].p; if (!(e > 0)) return null; let max = 1, res = null, out = "open", last = 1, secs = null;
  for (let i = n; i < c.tr.length; i++) { const x = c.tr[i]; if (x.t > c.t + at + 7200) break; const m = x.p / e; last = m; if (m > max) max = m; if (res == null) { if (m >= 2) { res = 2; out = "2x"; secs = x.t - c.t - at; } else if (m <= 1 - stop) { res = m; out = "stop"; secs = x.t - c.t - at; } } }
  if (res == null) res = last; return { res, out, max, buyers: buyers.size, secs }; }
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 0; }, pc = (n, d) => (d ? (100 * n / d).toFixed(0) + "%" : "-");
console.log(`coins created (with 2 h to follow): ${all.length} → ${(all.length / ((tB - tA - 7200) / 86400)).toFixed(0)} a day · launched to DEX ${all.filter((c) => c.grad).length} · with a dev buy ${all.filter((c) => c.dev > 0).length} · tax tokens ${all.filter((c) => tax.get(c.tok) > 0).length}`);
const B = [["dev bought 0%", (c) => c.dev === 0], ["0–1%", (c) => c.dev > 0 && c.dev < 1], ["1–3%", (c) => c.dev >= 1 && c.dev < 3], ["3–6%", (c) => c.dev >= 3 && c.dev < 6], ["6–10%", (c) => c.dev >= 6 && c.dev < 10], ["10–20%", (c) => c.dev >= 10 && c.dev < 20], ["20%+", (c) => c.dev >= 20], ["ALL", () => true], ["dev 3%+", (c) => c.dev >= 3], ["dev under 3% (incl. 0)", (c) => c.dev < 3]];
for (const [at, stop] of [[60, 0.3], [120, 0.3], [60, 0.5], [120, 0.5]]) {
  console.log(`\n== enter at ${at} s (needs ${MINB}+ buyers) · sell at 2x · stop −${stop * 100}% (filled at the trade that crossed) · 2 h limit · price only, BEFORE fees/tax and price impact ==`);
  console.log(`bucket | coins | entered | hit 2x | stopped | still open | avg result | avg after 5% round-trip costs | median best multiple | to DEX`);
  for (const [name, f] of [...B, ["dev 3%+ and dev has not sold by entry", (c) => c.dev >= 3 && !c.devSold(at)], ["dev 3%+ and dev SOLD by entry", (c) => c.dev >= 3 && c.devSold(at)]]) { const cs = all.filter(f), rs = cs.map((c) => sim(c, at, stop)).filter(Boolean), avg = rs.length ? rs.reduce((s, r) => s + r.res, 0) / rs.length : 0, w = rs.filter((r) => r.out === "2x").length, st = rs.filter((r) => r.out === "stop").length;
    console.log(`${name} | ${cs.length} | ${rs.length} | ${w} (${pc(w, rs.length)}) | ${st} (${pc(st, rs.length)}) | ${rs.length - w - st} | ${rs.length ? ((avg - 1) * 100).toFixed(1) + "%" : "-"} | ${rs.length ? ((avg * 0.95 - 1) * 100).toFixed(1) + "%" : "-"} | ${med(rs.map((r) => r.max)).toFixed(2)}x | ${cs.filter((c) => c.grad).length}`); } }
const r60 = all.map((c) => ({ c, r: sim(c, 60, 0.3) })).filter((x) => x.r), sf = r60.filter((x) => x.r.out === "stop");
console.log(`\n60 s / −30%: stop fills median ${med(sf.map((x) => x.r.res)).toFixed(2)}x, worst tenth ${(sf.map((x) => x.r.res).sort((a, b) => a - b)[Math.floor(sf.length / 10)] ?? 0).toFixed(2)}x · seconds from entry to the stop: median ${med(sf.map((x) => x.r.secs)).toFixed(0)} · to the 2x: median ${med(r60.filter((x) => x.r.out === "2x").map((x) => x.r.secs)).toFixed(0)}`);
console.log(`buyers at 60 s among entered coins: median ${med(r60.map((x) => x.r.buyers))} · entered coins that hit 2x by buyers at 60 s: 5–9: ${pc(r60.filter((x) => x.r.buyers < 10 && x.r.out === "2x").length, r60.filter((x) => x.r.buyers < 10).length)} of ${r60.filter((x) => x.r.buyers < 10).length} · 10–24: ${pc(r60.filter((x) => x.r.buyers >= 10 && x.r.buyers < 25 && x.r.out === "2x").length, r60.filter((x) => x.r.buyers >= 10 && x.r.buyers < 25).length)} of ${r60.filter((x) => x.r.buyers >= 10 && x.r.buyers < 25).length} · 25+: ${pc(r60.filter((x) => x.r.buyers >= 25 && x.r.out === "2x").length, r60.filter((x) => x.r.buyers >= 25).length)} of ${r60.filter((x) => x.r.buyers >= 25).length}`);
console.log(`\nbest 12 coins by best multiple after a 60 s entry:`);
for (const x of r60.sort((a, b) => b.r.max - a.r.max).slice(0, 12)) console.log(`  ${x.c.sym} · dev ${x.c.dev.toFixed(1)}% · buyers at 60 s ${x.r.buyers} · best ${x.r.max.toFixed(1)}x · rule ${x.r.out} ${x.r.res.toFixed(2)}x · to DEX ${x.c.grad ? "yes" : "no"} · ${new Date(x.c.t * 1000).toISOString().slice(11, 16)} UTC`);
console.log(`\ndone in ${((Date.now() - T0) / 1000).toFixed(0)} s`);
