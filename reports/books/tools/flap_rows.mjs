// READ-ONLY (owner 6 Dec 2026 16:11 UK: "find a profitable strategy… within the first 60 seconds… with a 20% stop loss"). One day of FLAP coins
// per job, printed as one compact row per coin and entry time (30 s and 60 s), so a rule can be searched over several days off the server and
// checked on days it was not built from. Free public RPC only; no GMGN, no database, no key.
// usage: node flap_rows.mjs DB [window end, blocks back from now, default 0] [window length in blocks, default 240000 = 30 h → 24 h of coins]
// row: at,hourUTC,dev%,devSold,devHold%,buyers,buys,sells,buyersLast10s,sameBlockBuys,inflow,quoteIsBNB,priceVsFirst,top1%,top10%,curveSold%,tax%,dex,
//      r15,r2,r3,rh,rd,rc50,best,secsToExit15,sym   — results are price multiples of entry BEFORE costs:
//      r15/r2 = sell at 1.5x/2x · stop −20% · 2 h | r3 = 3x · stop −20% · 6 h | rh = stop −20% else last price in 6 h | rd = half at 2x, rest 50% trail
//      (stop −20% before the 2x) | rc50 = stop −50% else last price in 6 h. Stops fill at the trade that crossed.
const FLAP = "0xe2ce6ab80874fa9fa2aae65d277dd6b8e65c9de0", T0 = Date.now(), nap = (ms) => new Promise((r) => setTimeout(r, ms));
const T_CREATE = "0x504e7f360b2e5fe3", T_BUY = "0xa800a2038683844f", T_SELL = "0x03a4693e592f5e75", T_DEX = "0x6e4f47630b8745b8", T_TAX = "0x1546924f4680b1b2", T_QUOTE = "0x3ceb902d3c555c21";
const OFF = Number(process.argv[3]) || 0, BACK = Math.min(Number(process.argv[4]) || 240000, 260000), SCAN_MS = 9 * 60e3, HOLD = 21600;
const RPCS = ["https://bsc-rpc.publicnode.com", "https://bsc.drpc.org"]; let ri = 0, id = 0, calls = 0;
async function rpc(method, params) { let err; for (let i = 0; i < 4; i++) { calls++; try { const r = await fetch(RPCS[ri], { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: ++id, method, params }), signal: AbortSignal.timeout(40000) }); const j = await r.json(); if (j.error) throw new Error((j.error.message || "rpc error").slice(0, 120)); return j.result; } catch (e) { err = e; if (i % 2) ri = (ri + 1) % RPCS.length; await nap(600); } } throw err; }
const hex = (n) => "0x" + n.toString(16), num = (h) => parseInt(h, 16), W = (d, i) => d.slice(2 + 64 * i, 66 + 64 * i), A = (w) => "0x" + w.slice(24), F = (w) => Number(BigInt("0x" + w)) / 1e18;
const str = (d, i) => { try { const off = Number(BigInt("0x" + W(d, i))) * 2 + 2, len = Number(BigInt("0x" + d.slice(off, off + 64))); return Buffer.from(d.slice(off + 64, off + 64 + len * 2), "hex").toString("utf8"); } catch { return ""; } };
const wid = new Map(), W_ID = (a) => { let v = wid.get(a); if (v == null) { v = wid.size; wid.set(a, v); } return v; };
const top = num(await rpc("eth_blockNumber", [])) - OFF, bottom = top - BACK; const coins = new Map(), orphan = new Map(), dex = new Set(), tax = new Map(), quote = new Map(); let lo = top + 1, step = 1000, nlogs = 0;
while (lo > bottom && Date.now() - T0 < SCAN_MS) { const a = Math.max(bottom, lo - step); let logs;
  try { logs = await rpc("eth_getLogs", [{ address: FLAP, fromBlock: hex(a), toBlock: hex(lo - 1) }]); } catch (e) { if (step > 50) { step = Math.floor(step / 2); continue; } console.log("scan stopped:", e.message); break; }
  lo = a; nlogs += logs.length; const ctx = new Set();
  for (const l of logs) if (l.topics[0].slice(0, 18) === T_CREATE) { const d = l.data, tok = A(W(d, 3)); ctx.add(l.transactionHash); coins.set(tok, { tok, cr: W_ID(A(W(d, 1))), sym: str(d, 5).replace(/[,\s]/g, "_").slice(0, 14), meta: str(d, 6).slice(0, 160), b: num(l.blockNumber), tr: orphan.get(tok) || [] }); orphan.delete(tok); }
  for (const l of logs) { const t0 = l.topics[0].slice(0, 18), d = l.data;
    if (t0 === T_BUY || t0 === T_SELL) { const tok = A(W(d, 1)), x = { b: num(l.blockNumber), li: num(l.logIndex), buy: t0 === T_BUY, w: W_ID(A(W(d, 2))), amt: F(W(d, 3)), eth: F(W(d, 4)), p: F(W(d, 6)), dev: t0 === T_BUY && ctx.has(l.transactionHash) }; const c = coins.get(tok); if (c) c.tr.push(x); else { if (!orphan.has(tok)) orphan.set(tok, []); orphan.get(tok).push(x); } }
    else if (t0 === T_DEX) dex.add(A(W(d, 0))); else if (t0 === T_TAX) tax.set(A(W(d, 0)), Number(BigInt("0x" + W(d, 1)))); else if (t0 === T_QUOTE) quote.set(A(W(d, 0)), /^0+$/.test(W(d, 1)) ? 1 : 0); } }
orphan.clear(); const from = lo, bA = await rpc("eth_getBlockByNumber", [hex(from), false]), bB = await rpc("eth_getBlockByNumber", [hex(top), false]);
const tA = num(bA.timestamp), tB = num(bB.timestamp), ts = (b) => tA + (b - from) * (tB - tA) / (top - from);
const all = []; for (const c of coins.values()) { c.t = ts(c.b); if (c.t > tB - HOLD) continue; c.tr.sort((x, y) => x.b - y.b || x.li - y.li); for (const x of c.tr) x.t = ts(x.b); all.push(c); }
console.log(`flap_rows · offset ${OFF} · ${new Date(tA * 1000).toISOString().slice(0, 16)} → ${new Date(tB * 1000).toISOString().slice(0, 16)} UTC (${((tB - tA) / 3600).toFixed(1)} h) · ${nlogs} logs · scan ${((Date.now() - T0) / 1000).toFixed(0)} s · coins with 6 h to follow ${all.length} · to DEX ${all.filter((c) => dex.has(c.tok)).length} · any trade by 60 s ${all.filter((c) => c.tr.some((x) => x.t <= c.t + 60)).length}`);
const r3 = (v) => (Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 10 ? v.toFixed(1) : v.toFixed(2)); let rows = 0; const cand = [];
for (const c of all) for (const at of [30, 60]) { const tr = c.tr; let n = 0, sold = 0, nbuy = 0, nsell = 0, infl = 0, b0 = 0, nb10 = new Set(); const bs = new Set(), bal = new Map();
  while (n < tr.length && tr[n].t <= c.t + at) { const x = tr[n]; bal.set(x.w, (bal.get(x.w) || 0) + (x.buy ? x.amt : -x.amt)); if (x.buy) { nbuy++; bs.add(x.w); infl += x.eth; if (x.b === c.b && !x.dev) b0++; if (x.t > c.t + at - 10) nb10.add(x.w); } else { nsell++; infl -= x.eth; if (x.w === c.cr) sold = 1; } n++; }
  if (bs.size < (at === 30 ? 3 : 4)) continue; while (n < tr.length && tr[n].t <= c.t + at + 2) n++;
  const e = tr[n - 1].p, p0 = tr[0].p; if (!(e > 0)) continue; const T = c.t + at + 2, dev = tr.reduce((s, x) => s + (x.dev ? x.amt : 0), 0) / 1e7, bv = [...bal.values()].sort((a, b) => b - a), held = bv.reduce((s, v) => s + Math.max(0, v), 0) / 1e7;
  let a15 = null, a2 = null, a3 = null, h = null, d = null, c50 = null, half = false, peak = 1, last = 1, last2 = 1, max = 1, t15 = 0;
  for (let i = n; i < tr.length; i++) { const x = tr[i]; if (x.t > T + HOLD) break; const m = x.p / e, in2 = x.t <= T + 7200; last = m; if (in2) last2 = m; if (m > max) max = m;
    if (in2) { if (a15 == null) { if (m >= 1.5) { a15 = 1.5; t15 = x.t - T; } else if (m <= 0.8) { a15 = m; t15 = x.t - T; } } if (a2 == null) { if (m >= 2) a2 = 2; else if (m <= 0.8) a2 = m; } }
    if (a3 == null) { if (m >= 3) a3 = 3; else if (m <= 0.8) a3 = m; } if (h == null && m <= 0.8) h = m; if (c50 == null && m <= 0.5) c50 = m;
    if (d == null) { if (!half) { if (m >= 2) { half = true; peak = m; } else if (m <= 0.8) d = m; } else { if (m > peak) peak = m; if (m <= peak * 0.5) d = 1 + 0.5 * m; } } }
  if (a15 == null) a15 = last2; if (a2 == null) a2 = last2; if (a3 == null) a3 = last; if (h == null) h = last; if (c50 == null) c50 = last; if (d == null) d = half ? 1 + 0.5 * last : last;
  if (at === 30 && b0 === 0 && e / p0 >= 1.2 && nsell >= 2) cand.push({ c, hour: new Date(c.t * 1000).getUTCHours(), rh: h, rc50: c50, best: max, dev, nb: bs.size, k: (1 - (tax.get(c.tok) || 0) / 10000) ** 2 * 0.99 ** 2 });
  rows++; console.log([at, new Date(c.t * 1000).getUTCHours(), r3(dev), sold, r3(Math.max(0, bal.get(c.cr) || 0) / 1e7), bs.size, nbuy, nsell, nb10.size, b0, r3(infl), quote.get(c.tok) ?? 1, r3(e / p0), r3(Math.max(0, bv[0] || 0) / 1e7), r3(bv.slice(0, 10).reduce((s, v) => s + Math.max(0, v), 0) / 1e7), r3(held), r3((tax.get(c.tok) || 0) / 100), dex.has(c.tok) ? 1 : 0, r3(a15), r3(a2), r3(a3), r3(h), r3(d), r3(c50), r3(max), t15.toFixed(0), max >= 3 ? c.sym : ""].join(",")); }
// Twitter link of the candidate-rule coins (owner 6 Dec 2026 22:21 UK: "How about the ones that have Twitter accounts? Did you include that?")
const GW = ["https://ipfs.io/ipfs/", "https://dweb.link/ipfs/", "https://gateway.pinata.cloud/ipfs/", "https://w3s.link/ipfs/", "https://nftstorage.link/ipfs/"], M_END = Math.min(T0 + 13.2 * 60e3, Date.now() + 4 * 60e3); let got = 0;
async function meta(x) { const m = x.c.meta.trim(), cid = (m.match(/(baf[a-z0-9]{40,}|Qm[1-9A-HJ-NP-Za-km-z]{44})/) || [])[1]; const urls = cid ? GW.map((g) => g + cid) : /^https?:/.test(m) ? [m] : []; x.tw = -1; x.kind = "unread"; x.handle = "";
  for (let i = 0; i < urls.length * 2 && Date.now() < M_END; i++) { try { const r = await fetch(urls[(i + x.nb) % urls.length], { signal: AbortSignal.timeout(6000) }); if (!r.ok) continue; const t = (await r.text()).slice(0, 5000); got++; const u = (t.match(/https?:\/\/(?:www\.|mobile\.)?(?:twitter|x)\.com\/[^"\\\s]{1,120}/i) || [])[0] || "";
      x.tw = u ? 1 : 0; x.kind = !u ? "none" : /\/status\//.test(u) ? "tweet" : /\/communities\//.test(u) ? "community" : /\/search/.test(u) ? "search" : "account"; x.handle = u ? (u.match(/\.com\/([A-Za-z0-9_]{1,20})/) || [])[1] || "" : ""; x.web = /"website"\s*:\s*"[^"]{6,}/.test(t) ? 1 : 0; x.tg = /t\.me\//.test(t) ? 1 : 0; return; } catch {} } }
{ let i = 0; await Promise.all(Array.from({ length: 10 }, async () => { while (i < cand.length && Date.now() < M_END) await meta(cand[i++]); })); }
console.log(`TWHEAD candidate-rule coins ${cand.length} · launch details read ${got}`);
for (const x of cand) console.log(["TW", x.hour, r3(x.rh), r3(x.rc50), r3(x.best), x.k.toFixed(3), x.tw ?? -1, x.kind || "unread", x.handle || "", x.web ?? "", x.tg ?? "", r3(x.dev), x.nb, x.c.sym].join(","));
console.log(`END rows=${rows} · ${((Date.now() - T0) / 1000).toFixed(0)} s · ${(process.memoryUsage().rss / 1e6).toFixed(0)} MB`);
