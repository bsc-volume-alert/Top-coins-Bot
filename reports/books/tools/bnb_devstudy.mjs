// READ-ONLY study (owner 6 Dec 2026 13:24 UK: "if the dev invests bigger in the project, you've got a better chance… we come in the first 1 to 2
// minutes… come out if it's a loss, and if we get the 2x…"). Four.meme only (its events are decoded; Flap's are not yet). Free public RPC, no GMGN,
// no database, no key. For every coin created in the window (and at least 2 h before its end):
//   dev buy  = tokens bought inside the creation transaction, as % of supply
//   entry    = price of the last trade at 60 s (and 120 s) after creation, only if at least MINB different wallets had bought by then
//   outcome  = over the next 2 h: sell at 2x, or stop when a trade prints 30% (50%) under entry (filled at THAT trade's price), else the last price
// usage: node bnb_devstudy.mjs DB [blocks back, default 192000 = 24 h] [min buyers, default 5]
const FOUR = "0x5c952063c7fc8610ffdb798152d69f0b9550762b", T0 = Date.now(), nap = (ms) => new Promise((r) => setTimeout(r, ms));
const T_CREATE = "0x396d5e902b675b03", T_BUY = "0x7db52723a3b2cdd6", T_SELL = "0x0a5575b3648bae22";
const BACK = Math.min(Number(process.argv[3]) || 192000, 400000), MINB = Number(process.argv[4]) || 5, SCAN_MS = 9.5 * 60e3;
const RPCS = ["https://bsc-rpc.publicnode.com", "https://bsc.drpc.org"]; let ri = 0, id = 0, calls = 0;
async function rpc(method, params) { let err; for (let i = 0; i < 4; i++) { calls++; try { const r = await fetch(RPCS[ri], { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: ++id, method, params }), signal: AbortSignal.timeout(25000) }); const j = await r.json(); if (j.error) throw new Error((j.error.message || "rpc error").slice(0, 120)); return j.result; } catch (e) { err = e; if (i % 2) ri = (ri + 1) % RPCS.length; await nap(600); } } throw err; }
const hex = (n) => "0x" + n.toString(16), num = (h) => parseInt(h, 16), W = (d, i) => d.slice(2 + 64 * i, 66 + 64 * i), A = (w) => "0x" + w.slice(24), F = (w) => Number(BigInt("0x" + w)) / 1e18;
const str = (d, i) => { try { const off = Number(BigInt("0x" + W(d, i))) * 2 + 2, len = Number(BigInt("0x" + d.slice(off, off + 64))); return Buffer.from(d.slice(off + 64, off + 64 + len * 2), "hex").toString("utf8"); } catch { return "?"; } };
const latest = num(await rpc("eth_blockNumber", []));
const logs = []; let lo = latest + 1, step = 2000;
while (lo > latest - BACK && Date.now() - T0 < SCAN_MS) { const a = Math.max(latest - BACK, lo - step);
  try { logs.push(...(await rpc("eth_getLogs", [{ address: FOUR, fromBlock: hex(a), toBlock: hex(lo - 1) }]))); lo = a; } catch (e) { if (step > 100) step = Math.floor(step / 2); else { console.log("scan stopped:", e.message); break; } } }
const from = lo, bA = await rpc("eth_getBlockByNumber", [hex(from), false]), bB = await rpc("eth_getBlockByNumber", [hex(latest), false]);
const tA = num(bA.timestamp), tB = num(bB.timestamp), ts = (b) => tA + (b - from) * (tB - tA) / (latest - from);
console.log(`bnb_devstudy · Four.meme · blocks ${from}–${latest} = ${((tB - tA) / 3600).toFixed(1)} h ending ${new Date(tB * 1000).toISOString().slice(0, 16)} UTC · ${logs.length} logs · ${calls} RPC calls · min buyers ${MINB}`);
logs.sort((x, y) => num(x.blockNumber) - num(y.blockNumber) || num(x.logIndex) - num(y.logIndex));
const coins = new Map();
for (const l of logs) { const t0 = l.topics[0].slice(0, 18), d = l.data, b = num(l.blockNumber);
  if (t0 === T_CREATE) { const tok = A(W(d, 1)); coins.set(tok, { tok, creator: A(W(d, 0)), sym: str(d, 4), supply: F(W(d, 5)), b, t: ts(b), tx: l.transactionHash, tr: [] }); }
  else if (t0 === T_BUY || t0 === T_SELL) { const c = coins.get(A(W(d, 0))); if (!c) continue; c.tr.push({ t: ts(b), buy: t0 === T_BUY, who: A(W(d, 1)), p: F(W(d, 2)), amt: F(W(d, 3)), offers: F(W(d, 6)), tx: l.transactionHash }); } }
const all = [...coins.values()].filter((c) => c.t <= tB - 7200);
function sim(c, at, stop) { const pre = c.tr.filter((x) => x.t <= c.t + at); if (!pre.length) return null; const buyers = new Set(pre.filter((x) => x.buy).map((x) => x.who)); if (buyers.size < MINB) return null;
  const e = pre[pre.length - 1].p; if (!(e > 0)) return null; let max = 1, res = null, out = "open";
  for (const x of c.tr) { if (x.t <= c.t + at) continue; if (x.t > c.t + at + 7200) break; const m = x.p / e; if (m > max) max = m; if (res == null) { if (m >= 2) { res = 2; out = "2x"; } else if (m <= 1 - stop) { res = m; out = "stop"; } } }
  if (res == null) { const after = c.tr.filter((x) => x.t > c.t + at && x.t <= c.t + at + 7200); res = after.length ? after[after.length - 1].p / e : 1; }
  return { res, out, max, buyers: buyers.size, e }; }
for (const c of all) { const devAmt = c.tr.filter((x) => x.buy && x.tx === c.tx).reduce((s, x) => s + x.amt, 0); c.dev = c.supply > 0 ? 100 * devAmt / c.supply : 0; c.devSold60 = c.tr.some((x) => !x.buy && x.who === c.creator && x.t <= c.t + 60); c.grad = c.tr.some((x) => x.buy && x.offers === 0); }
const B = [["dev bought 0%", (d) => d === 0], ["0–1%", (d) => d > 0 && d < 1], ["1–3%", (d) => d >= 1 && d < 3], ["3–6%", (d) => d >= 3 && d < 6], ["6–10%", (d) => d >= 6 && d < 10], ["10–20%", (d) => d >= 10 && d < 20], ["20%+", (d) => d >= 20]];
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 0; }, pc = (n, d) => (d ? (100 * n / d).toFixed(0) + "%" : "-");
console.log(`coins created (with 2 h to follow): ${all.length} → ${(all.length / ((tB - tA - 7200) / 86400)).toFixed(0)} a day · graduated ${all.filter((c) => c.grad).length} · with a dev buy ${all.filter((c) => c.dev > 0).length}`);
for (const [at, stop] of [[60, 0.3], [120, 0.3], [60, 0.5], [120, 0.5]]) {
  console.log(`\n== enter at ${at} s (needs ${MINB}+ buyers) · sell at 2x · stop −${stop * 100}% (filled at the trade that crossed) · 2 h limit · results are price only, BEFORE tax and price impact ==`);
  console.log(`bucket | coins | entered | hit 2x | stopped | still open | avg result | avg after 5% round-trip tax | median best multiple | graduated`);
  for (const [name, f] of [...B, ["ALL", () => true], ["dev 3%+", (d) => d >= 3], ["dev under 3% (incl. 0)", (d) => d < 3]]) { const cs = all.filter((c) => f(c.dev)), rs = cs.map((c) => sim(c, at, stop)).filter(Boolean);
    const avg = rs.length ? rs.reduce((s, r) => s + r.res, 0) / rs.length : 0;
    console.log(`${name} | ${cs.length} | ${rs.length} | ${rs.filter((r) => r.out === "2x").length} (${pc(rs.filter((r) => r.out === "2x").length, rs.length)}) | ${rs.filter((r) => r.out === "stop").length} (${pc(rs.filter((r) => r.out === "stop").length, rs.length)}) | ${rs.filter((r) => r.out === "open").length} | ${rs.length ? ((avg - 1) * 100).toFixed(1) + "%" : "-"} | ${rs.length ? ((avg * 0.95 - 1) * 100).toFixed(1) + "%" : "-"} | ${med(rs.map((r) => r.max)).toFixed(2)}x | ${cs.filter((c) => c.grad).length}`); } }
const stopFill = all.map((c) => sim(c, 60, 0.3)).filter((r) => r && r.out === "stop").map((r) => r.res);
console.log(`\nstop fills at 60 s / −30%: median ${med(stopFill).toFixed(2)}x of entry · worst ${Math.min(1, ...stopFill).toFixed(2)}x (n ${stopFill.length})`);
console.log(`dev sold inside 60 s: ${all.filter((c) => c.devSold60).length} of ${all.filter((c) => c.dev > 0).length} coins with a dev buy`);
console.log(`\nbest 15 coins by best multiple after a 60 s entry:`);
for (const x of all.map((c) => ({ c, r: sim(c, 60, 0.3) })).filter((x) => x.r).sort((a, b) => b.r.max - a.r.max).slice(0, 15)) console.log(`  ${x.c.sym} · dev ${x.c.dev.toFixed(1)}% · buyers at 60 s ${x.r.buyers} · best ${x.r.max.toFixed(1)}x · rule result ${x.r.out} ${x.r.res.toFixed(2)}x · graduated ${x.c.grad ? "yes" : "no"} · ${new Date(x.c.t * 1000).toISOString().slice(11, 16)} UTC`);
console.log(`\ndone in ${((Date.now() - T0) / 1000).toFixed(0)} s`);
