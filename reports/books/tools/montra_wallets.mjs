// READ-ONLY (owner 2 Dec 2026 15:54 UK: "I just want to have the fresh wallets, insiders… we need that data"): for chosen Montra
// coins, who the early buyers and the biggest holders are — wallet age, transactions before buying, who funded each wallet —
// and from that: FRESH wallets, INSIDERS (linked to the creator by funding or by tokens sent from the creator) and LINKED groups
// (several buyers funded by the same wallet; Axiom's "phishing" rule is unpublished, this is our closest measure).
// Sources: public Elysium RPC + the Etherscan-style explorer API (txlist / txlistinternal). Changes nothing.
// usage: node montra_wallets.mjs DB <token[-label]> … [b40 = first buyers] [t20 = top holders]   (job runner allows only letters, digits . _ -)
const RPC = process.env.ELYS_RPC || "https://rpc.elysium.kinetiq.xyz", EXP = "https://elysium.kinetiq.xyz/api";
const PM = "0xe2e105d3f7209a9da11f83ccf3e7398a753823f1", HOOK = "0x6b1216a40b65c83e9c9e18a562c446697b8cf8ec";
const LAUNCHERS = ["0x38d3ef3a06d18fa3286fb5deafe611be725fcd15", "0xb3ff8ab07f055530aebbae8d73e03d12e6e49d94"];
const T_TRANSFER = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef", ZERO_T = "0x" + "0".repeat(64), ZERO = "0x" + "0".repeat(40);
const EXCL = new Set([PM, HOOK, ZERO, ...LAUNCHERS]);
const opt = (k, d) => { const a = process.argv.find((x) => new RegExp("^" + k + "\\d+$").test(x)); return a ? Number(a.slice(k.length)) : d; };
const NB = opt("b", 40), NT = opt("t", 20), BUDGET_MS = 13 * 60 * 1000, t0 = Date.now();
const targets = process.argv.slice(3).filter((a) => /^0x[0-9a-f]{40}/i.test(a)).map((a) => { const [addr, ...lab] = a.split("-"); const label = lab.join("-"); return { addr: addr.toLowerCase(), label: label || "" }; });
const nap = (ms) => new Promise((r) => setTimeout(r, ms));
let rpcN = 0, expN = 0, exp429 = 0, rid = 0;
async function rpc(m, p) { rpcN++; for (let i = 0; i < 3; i++) { try { const r = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: ++rid, method: m, params: p }), signal: AbortSignal.timeout(30000) });
  const j = await r.json(); if (j.error) throw new Error(m + ": " + String(j.error.message).slice(0, 120)); return j.result; } catch (e) { if (i === 2) throw e; await nap(1200); } } }
let lastExp = 0, firstRaw = null;
async function exp(q) { for (let i = 0; i < 5; i++) { const w = 260 - (Date.now() - lastExp); if (w > 0) await nap(w); lastExp = Date.now(); expN++;
  try { const r = await fetch(`${EXP}?${new URLSearchParams(q)}`, { signal: AbortSignal.timeout(20000) }); if (r.status === 429) { exp429++; await nap(2000 * (i + 1)); continue; }
    const j = await r.json(); if (!firstRaw) firstRaw = JSON.stringify(j).slice(0, 400); if (Array.isArray(j.result)) return j.result; if (/no transactions/i.test(j.message || "")) return []; if (/rate/i.test(String(j.result) + j.message)) { exp429++; await nap(2000 * (i + 1)); continue; } return null; }
  catch { await nap(1500); } } return null; }
const hex = (n) => "0x" + n.toString(16), num = (h) => parseInt(h, 16), tA = (t) => "0x" + t.slice(26).toLowerCase(), low = (a) => (a || "").toLowerCase();
const pc = (x) => (x == null || !isFinite(x) ? "-" : (x * 100).toFixed(1) + "%"), ago = (s) => (s == null ? "?" : s < 3600 ? (s / 60).toFixed(0) + "m" : s < 172800 ? (s / 3600).toFixed(1) + "h" : (s / 86400).toFixed(0) + "d");
async function logsRange(filter, from, to, step) { const out = []; let s = step; for (let b = from; b <= to; ) { const e = Math.min(to, b + s - 1);
  try { out.push(...(await rpc("eth_getLogs", [{ ...filter, fromBlock: hex(b), toBlock: hex(e) }]))); b = e + 1; if (s < step) s = Math.min(step, s * 2); } catch (er) { if (s > 50) { s = Math.floor(s / 4); continue; } console.log("  getLogs gave up:", er.message); break; } } return out; }
const codeC = new Map(); async function isContract(a) { if (!codeC.has(a)) { let c = false; try { c = (await rpc("eth_getCode", [a, "latest"])) !== "0x"; } catch {} codeC.set(a, c); } return codeC.get(a); }
const blkT = new Map(); async function blockTime(b) { if (!blkT.has(b)) blkT.set(b, num((await rpc("eth_getBlockByNumber", [hex(b), false])).timestamp)); return blkT.get(b); }
// wallet profile: first activity, first funding (earliest incoming HYPE, normal or internal), nonce now
const W = new Map();
async function profile(a) { if (W.has(a)) return W.get(a);
  const n = await exp({ module: "account", action: "txlist", address: a, startblock: 0, endblock: 999999999, page: 1, offset: 25, sort: "asc" }), i = await exp({ module: "account", action: "txlistinternal", address: a, startblock: 0, endblock: 999999999, page: 1, offset: 25, sort: "asc" });
  const all = [...(n || []), ...(i || [])].map((x) => ({ t: Number(x.timeStamp), from: low(x.from), to: low(x.to), v: Number(x.value) / 1e18, ok: x.isError !== "1" })).sort((x, y) => x.t - y.t);
  const fund = all.find((x) => x.to === a && x.v > 0 && x.ok); let nonce = null; try { nonce = num(await rpc("eth_getTransactionCount", [a, "latest"])); } catch {}
  const p = { first: all[0]?.t ?? null, funder: fund?.from ?? null, fundT: fund?.t ?? null, fundV: fund?.v ?? null, nonce, known: n != null || i != null }; W.set(a, p); return p; }

console.log(`montra_wallets · ${targets.length} coins · first ${NB} buyers + top ${NT} holders each · explorer ${EXP}`);
const latest = num(await rpc("eth_blockNumber", [])), coins = [];
for (const tg of targets) { if (Date.now() - t0 > BUDGET_MS) { console.log("time budget reached — stopping before", tg.addr); break; }
  const mint = (await logsRange({ address: tg.addr, topics: [T_TRANSFER, ZERO_T] }, Math.max(0, latest - 900000), latest, 100000))[0];
  if (!mint) { console.log(`${tg.addr}: creation not found in the last ~25 h`); continue; }
  const cb = num(mint.blockNumber), ctx = await rpc("eth_getTransactionByHash", [mint.transactionHash]), creator = low(ctx.from), ct = await blockTime(cb);
  let sym = "?"; try { const r = await rpc("eth_call", [{ to: tg.addr, data: "0x95d89b41" }, "latest"]); const b = Buffer.from(r.slice(2), "hex"); sym = b.slice(64, 64 + Number(BigInt("0x" + b.slice(32, 64).toString("hex")))).toString("utf8").replace(/\0/g, ""); } catch {}
  const logs = await logsRange({ address: tg.addr, topics: [T_TRANSFER] }, cb, latest, 20000);
  const bal = new Map(), buyers = [], bought = new Map(), fromCreator = new Set();
  for (const l of logs) { const f = tA(l.topics[1]), t = tA(l.topics[2]), v = Number(BigInt(l.data.length > 2 ? l.data.slice(0, 66) : "0x0")) / 1e18;
    bal.set(f, (bal.get(f) || 0) - v); bal.set(t, (bal.get(t) || 0) + v);
    if (f === creator && !EXCL.has(t)) fromCreator.add(t);
    if (f === PM && !EXCL.has(t) && l.transactionHash !== mint.transactionHash) { if (!bought.has(t)) { bought.set(t, 0); buyers.push({ a: t, b: num(l.blockNumber) }); } bought.set(t, bought.get(t) + v); } }
  const early = buyers.slice(0, NB), top = [...bal.entries()].filter(([a, v]) => v > 1 && !EXCL.has(a)).sort((x, y) => y[1] - x[1]).slice(0, NT).map(([a]) => a);
  const set = [...new Set([creator, ...early.map((x) => x.a), ...top])];
  for (const a of set) { if (Date.now() - t0 > BUDGET_MS) break; await profile(a); }
  coins.push({ ...tg, sym, cb, ct, creator, early, top, bal, bought, fromCreator, buyersN: buyers.length });
  console.log(`  read ${sym} — ${buyers.length} buyers, ${set.length} wallets profiled · ${((Date.now() - t0) / 1000).toFixed(0)} s`); }
if (firstRaw) console.log(`explorer sample answer: ${firstRaw}`);

// hubs: funders that fund many of the wallets we looked at (bridge / exchange-like) — not evidence of a link
const fundCount = new Map(); for (const p of W.values()) if (p.funder) fundCount.set(p.funder, (fundCount.get(p.funder) || 0) + 1);
const hub = new Set(); for (const [f, n] of fundCount) if (n >= 25 || (await isContract(f))) hub.add(f);
console.log(`\nwallets profiled ${W.size} · explorer answered for ${[...W.values()].filter((p) => p.known).length} · funders seen ${fundCount.size} · hub/contract funders ${hub.size}: ${[...hub].slice(0, 6).map((h) => `${h} (${fundCount.get(h)})`).join(", ")}`);

console.log(`\n== PER COIN (early = first ${NB} buyers after the creator; supply shares are of 1B) ==`);
console.log("coin [label] | buyers | FRESH <1h / <24h / nonce≤3 (early) | INSIDERS n · bought% · hold now% | LINKED groups · wallets · bought% · hold now% | top-holder FRESH% INSIDER% LINKED% of supply | creator age & funder");
for (const c of coins) { const cp = W.get(c.creator) || {}, cf = cp.funder;
  const isIns = (a) => { const p = W.get(a); if (!p) return false; return c.fromCreator.has(a) || p.funder === c.creator || (cf && !hub.has(cf) && p.funder === cf) || a === cf; };
  const fresh = (a, s) => { const p = W.get(a); const t = c.early.find((x) => x.a === a); return p?.first != null && t ? c.ct + (t.b - c.cb) * 0.1 - p.first < s : false; };
  const groups = new Map(); for (const x of c.early) { const p = W.get(x.a); if (p?.funder && !hub.has(p.funder) && p.funder !== c.creator) { if (!groups.has(p.funder)) groups.set(p.funder, []); groups.get(p.funder).push(x.a); } }
  const linked = [...groups.values()].filter((g) => g.length >= 2), linkedSet = new Set(linked.flat());
  const sum = (arr, f) => arr.reduce((s, a) => s + (f(a) || 0), 0), B = (a) => c.bought.get(a) / 1e9, H = (a) => Math.max(0, c.bal.get(a) || 0) / 1e9;
  const ins = c.early.map((x) => x.a).filter(isIns), e = c.early.map((x) => x.a);
  const f1 = e.filter((a) => fresh(a, 3600)).length, f24 = e.filter((a) => fresh(a, 86400)).length, fn = e.filter((a) => (W.get(a)?.nonce ?? 99) <= 3).length;
  const tF = sum(c.top.filter((a) => { const p = W.get(a); return p?.first != null && c.ct - p.first < 86400; }), H), tI = sum(c.top.filter(isIns), H), tL = sum(c.top.filter((a) => linkedSet.has(a)), H);
  console.log(`${c.sym} ${c.addr.slice(0, 8)} [${c.label}] | ${c.buyersN} | ${f1}/${f24}/${fn} of ${e.length} | ${ins.length} · ${pc(sum(ins, B))} · ${pc(sum(ins, H))} | ${linked.length} · ${linkedSet.size} · ${pc(sum([...linkedSet], B))} · ${pc(sum([...linkedSet], H))} | ${pc(tF)} ${pc(tI)} ${pc(tL)} | creator ${ago(cp.first != null ? c.ct - cp.first : null)} old, nonce ${cp.nonce}, funded by ${cf ? (hub.has(cf) ? "hub " : "") + cf : "?"}${c.fromCreator.size ? ` · creator sent tokens to ${c.fromCreator.size} wallets` : ""}`);
  if (linked.length) console.log(`     linked groups: ${linked.sort((x, y) => y.length - x.length).slice(0, 4).map((g) => `${g.length} wallets ← ${W.get(g[0]).funder.slice(0, 10)}`).join(" · ")}`); }

// detail for the first coin (to compare with Axiom by eye)
const d = coins[0]; if (d) { console.log(`\n== ${d.sym}: each top holder (now) ==`);
  for (const a of d.top) { const p = W.get(a) || {}; console.log(`  ${a} holds ${pc(Math.max(0, d.bal.get(a)) / 1e9)} · wallet age at launch ${ago(p.first != null ? d.ct - p.first : null)} · nonce ${p.nonce} · funder ${p.funder || "?"}${hub.has(p.funder) ? " (hub)" : ""} ${p.fundV != null ? p.fundV.toFixed(3) + " HYPE" : ""}`); } }
console.log(`\ncalls: RPC ${rpcN} · explorer ${expN} (rate-limited ${exp429}) · ${((Date.now() - t0) / 1000).toFixed(0)} s`);
