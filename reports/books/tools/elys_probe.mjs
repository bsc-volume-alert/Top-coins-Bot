// v3 (15:30 UK): every launch looked up (no 400 cap), launches per hour, GMGN launchpad name per launcher, raw GMGN stat fields.
// READ-ONLY market research (owner 2 Dec 2026 15:13 UK: "go ahead… market research… very important we get this data"): Elysium
// (Kinetiq L2, chain 99901). v2 (15:25 UK): the explorer API was not where the docs said, so everything comes from the free
// public RPC (https://rpc.elysium.kinetiq.xyz), which answered. Steps:
//   0. try the explorer API at several addresses (only to learn where it is — nothing depends on it)
//   1. LAUNCH SCAN: every new token minted in the last N blocks (an ERC-20 Transfer from the zero address), the contract its creation
//      transaction called (= the launchpad's launcher), its symbol — and a count per launcher = which launchpads are busy
//   2. for each coin asked for (ticker, 0x address, or a pattern like 0xda..c435): our own readings from its Transfer history —
//      holders, top-10 share with and without contracts (pools/curves), creator's share, buyers in the first 10/30/100 blocks
//      (snipers), blocks where 3+ wallets bought together (bundle-like), fresh wallets among the first 30 buyers
//   3. GMGN's API answer for the same coins, trying the chain names GMGN might use for Elysium (≤ 12 calls, 3 s apart, so the
//      live bot's allowance on the shared key is not starved)
// Opens no database; changes nothing; keys are read from the server's settings file into this process only and never printed.
// usage: node elys_probe.mjs DB <blocks back> <coin> [<coin> ...]
import { readFileSync } from "node:fs";
try { for (const l of readFileSync("/root/older/.env", "utf8").split("\n")) { const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/); if (m && process.env[m[1]] == null) process.env[m[1]] = m[2].replace(/^["']|["']$/g, ""); } } catch {}
const RPC = process.env.ELYS_RPC || "https://rpc.elysium.kinetiq.xyz";
const TRANSFER = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
const ZERO_T = "0x" + "0".repeat(64), zero = "0x" + "0".repeat(40);
const nap = (ms) => new Promise((r) => setTimeout(r, ms));
const BACK = Math.min(Number(process.argv[3]) || 30000, 60000), want = process.argv.slice(4);
let rpcId = 0, rpcCalls = 0, gmCalls = 0; const t0 = Date.now();
async function rpc(method, params) { rpcCalls++;
  for (let i = 0; i < 3; i++) { try { const r = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: ++rpcId, method, params }), signal: AbortSignal.timeout(25000) });
      const j = await r.json(); if (j.error) throw new Error(method + ": " + (j.error.message || JSON.stringify(j.error)).slice(0, 160)); return j.result; } catch (e) { if (i === 2) throw e; await nap(1500); } } }
const hex = (n) => "0x" + n.toString(16), num = (h) => parseInt(h, 16), low = (a) => (a || "").toLowerCase();
const pc = (x) => (x == null || !isFinite(x) ? "-" : (x * 100).toFixed(2) + "%");
const tAddr = (t) => "0x" + t.slice(26).toLowerCase();
function decStr(h) { try { if (!h || h === "0x") return null; const b = Buffer.from(h.slice(2), "hex"); if (b.length >= 96) { const len = Number(BigInt("0x" + b.slice(32, 64).toString("hex"))); return b.slice(64, 64 + len).toString("utf8").replace(/\0/g, ""); } return b.toString("utf8").replace(/\0/g, "").trim(); } catch { return null; } }
const symCache = new Map(); async function symbol(a) { if (symCache.has(a)) return symCache.get(a); let s = null; try { s = decStr(await rpc("eth_call", [{ to: a, data: "0x95d89b41" }, "latest"])); } catch {} symCache.set(a, s); return s; }
const codeCache = new Map(); async function isContract(a) { if (codeCache.has(a)) return codeCache.get(a); let c = false; try { c = (await rpc("eth_getCode", [a, "latest"])) !== "0x"; } catch {} codeCache.set(a, c); return c; }
async function logsRange(filter, from, to, step) { const out = []; let s = step;
  for (let b = from; b <= to; ) { const e = Math.min(to, b + s - 1);
    try { out.push(...(await rpc("eth_getLogs", [{ ...filter, fromBlock: hex(b), toBlock: hex(e) }]))); b = e + 1; if (s < step) s = Math.min(step, s * 2); }
    catch (er) { if (s > 50) { s = Math.floor(s / 4); continue; } console.log(`  getLogs gave up at ${b}: ${er.message}`); break; } }
  return out; }
console.log(`elys_probe v2 · RPC ${RPC} · scanning the last ${BACK} blocks · coins: ${want.join(", ") || "(none)"}`);
let latest; try { latest = num(await rpc("eth_blockNumber", [])); const cid = num(await rpc("eth_chainId", [])); const b = await rpc("eth_getBlockByNumber", [hex(latest), false]); const bo = await rpc("eth_getBlockByNumber", [hex(latest - 10000), false]);
  console.log(`chain ${cid} · latest block ${latest} · block time ≈ ${((num(b.timestamp) - num(bo.timestamp)) / 10000).toFixed(3)} s`); } catch (e) { console.log("RPC NOT REACHABLE:", e.message); process.exit(0); }
// ---------- 0. explorer API location ----------
for (const u of ["https://elysium.kinetiq.xyz/api?module=block&action=eth_block_number", "https://elysium.kinetiq.xyz/explorer/api?module=block&action=eth_block_number", "https://explorer.elysium.kinetiq.xyz/api/v2/stats", "https://elysium-explorer.kinetiq.xyz/api/v2/stats", "https://elysium.kinetiq.xyz/api/v2/stats", "https://elysium.blockscout.com/api/v2/stats"]) {
  try { const r = await fetch(u, { signal: AbortSignal.timeout(8000) }); const ct = r.headers.get("content-type") || ""; console.log(`explorer try ${u.split("?")[0]} → HTTP ${r.status} ${ct.split(";")[0]}${ct.includes("json") ? " ✓ JSON" : ""}`); } catch (e) { console.log(`explorer try ${u.split("?")[0]} → ${String(e.message).slice(0, 60)}`); } }
// ---------- 1. launch scan ----------
const from = latest - BACK; const mints = (await logsRange({ topics: [TRANSFER, ZERO_T] }, from, latest, 2000)).filter((l) => l.topics.length === 3);
const firstMint = new Map(); for (const l of mints) { const a = low(l.address); if (!firstMint.has(a)) firstMint.set(a, l); }
console.log(`\n== LAUNCH SCAN: ${firstMint.size} tokens minted in the last ${BACK} blocks (${mints.length} mint transfers) ==`);
const launched = []; const needSym = want.some((w) => !/^0x/i.test(w));
for (const [a, l] of firstMint) { let to = null, sender = null; try { const tx = await rpc("eth_getTransactionByHash", [l.transactionHash]); to = low(tx.to); sender = low(tx.from); } catch {}
  launched.push({ addr: a, block: num(l.blockNumber), tx: l.transactionHash, launcher: to, sender, sym: needSym ? await symbol(a) : null }); }
for (const x of launched.slice(-60)) if (!x.sym) x.sym = await symbol(x.addr);
const byL = new Map(); for (const x of launched) byL.set(x.launcher, (byL.get(x.launcher) || 0) + 1);
const hours = (latest - from) * 0.101 / 3600; console.log(`launches per contract called (launcher = launchpad) — ${(firstMint.size / hours).toFixed(0)} launches/hour overall:`);
const topL = [...byL.entries()].sort((a, b) => b[1] - a[1]).slice(0, 15);
for (const [l, n] of topL) { const ex = launched.filter((x) => x.launcher === l).slice(-3); for (const x of ex) if (!x.sym) x.sym = await symbol(x.addr); console.log(`  ${l} · ${n} tokens (${(n / hours).toFixed(1)}/h) · e.g. ${ex.map((x) => x.sym + "@" + x.addr).join(", ")}`); }
// ---------- 2. per coin ----------
const pickers = want.map((w) => { const m = w.match(/^(0x[0-9a-f]+)\.\.([0-9a-f]+)$/i); if (m) return (x) => x.addr.startsWith(low(m[1])) && x.addr.endsWith(low(m[2]));
  if (/^0x[0-9a-fA-F]{40}$/.test(w)) return (x) => x.addr === low(w); return (x) => (x.sym || "").toUpperCase() === w.toUpperCase(); });
const targets = []; want.forEach((w, i) => { const hits = launched.filter(pickers[i]); if (/^0x[0-9a-fA-F]{40}$/.test(w) && !hits.length) hits.push({ addr: low(w), block: null, sym: null });
  console.log(`\n"${w}": ${hits.length} match(es)` + hits.slice(0, 5).map((x) => ` ${x.sym}@${x.addr}`).join(";")); targets.push(...hits.slice(0, 3)); });
for (const t of targets.slice(0, 6)) {
  console.log(`\n==================== ${t.sym || "?"} ${t.addr} ====================`);
  if (t.block == null) { console.log("creation block unknown (outside the scan) — skipped"); continue; }
  const age = latest - t.block; console.log(`created block ${t.block} (${age} blocks ago) · launched via ${t.launcher} · creator (tx sender) ${t.sender}`);
  const logs = await logsRange({ address: t.addr, topics: [TRANSFER] }, t.block, latest, 5000);
  const bal = new Map(); let supply = 0n; for (const l of logs) { const f = tAddr(l.topics[1]), to = tAddr(l.topics[2]), v = BigInt(l.data);
    if (f === zero) supply += v; else bal.set(f, (bal.get(f) || 0n) - v); if (to === zero) supply -= v; else bal.set(to, (bal.get(to) || 0n) + v); }
  const holders = [...bal.entries()].filter(([, v]) => v > 0n).sort((a, b) => (b[1] > a[1] ? 1 : -1));
  const share = (v) => (supply > 0n ? Number((v * 1000000n) / supply) / 1e6 : null);
  const top = holders.slice(0, 25); for (const h of top) h.c = await isContract(h[0]);
  const t10 = (arr) => share(arr.slice(0, 10).reduce((s, h) => s + h[1], 0n));
  console.log(`transfers ${logs.length} · holders ${holders.length} · top 10 incl. contracts ${pc(t10(top))} · top 10 wallets only ${pc(t10(top.filter((h) => !h.c)))} · creator holds ${pc(share(bal.get(t.sender) || 0n))}`);
  for (const h of top.slice(0, 12)) console.log(`  ${h[0]} ${h.c ? "[contract]" : ""} ${pc(share(h[1]))}`);
  const firstBuy = new Map(); for (const l of logs) { const f = tAddr(l.topics[1]), to = tAddr(l.topics[2]), blk = num(l.blockNumber); if (f === zero || to === zero || firstBuy.has(to) || blk > t.block + 3000) continue;
    if (!(await isContract(f)) || (await isContract(to))) continue; firstBuy.set(to, blk - t.block); }
  const rel = [...firstBuy.entries()], within = (n) => rel.filter(([, d]) => d <= n).length, perB = new Map(); for (const [, d] of rel) perB.set(d, (perB.get(d) || 0) + 1);
  const groups = [...perB.entries()].filter(([, n]) => n >= 3).sort((a, b) => a[0] - b[0]);
  console.log(`OUR READING (first 3,000 blocks after creation): buyer wallets ${rel.length} · within 10 blocks ${within(10)} · within 30 ${within(30)} · within 100 ${within(100)}`);
  console.log(`blocks where 3+ wallets bought together: ${groups.length}` + (groups.length ? " — " + groups.slice(0, 8).map(([d, n]) => `+${d}: ${n}`).join(", ") : ""));
  let fresh = 0; const early = rel.sort((a, b) => a[1] - b[1]).slice(0, 30); for (const [w] of early) { try { if (num(await rpc("eth_getTransactionCount", [w, "latest"])) <= 3) fresh++; } catch {} }
  console.log(`fresh wallets among the first ${early.length} buyers (≤ 3 transactions ever): ${fresh}`);
  t.ours = { holders: holders.length, top10w: t10(top.filter((h) => !h.c)), early10: within(10), early30: within(30), groups: groups.length, fresh };
}
// ---------- 3. GMGN ----------
let gcall = null, parseInfo = null; try { ({ gcall } = await import("../src/gmgn.mjs")); ({ parseInfo } = await import("../src/gates.mjs")); } catch (e) { console.log("GMGN client not loaded:", String(e.message).slice(0, 120)); }
async function gm(path, q) { if (!gcall || gmCalls >= 12) return { err: "skipped" }; gmCalls++; await nap(3000); try { return { ok: await gcall(path, q) }; } catch (e) { return { err: String(e.message).slice(0, 160) }; } }
const probe = targets[0] || launched[launched.length - 1]; let gmChain = null;
if (probe) { console.log(`\n== GMGN API test on ${probe.sym} ${probe.addr} ==`);
  for (const ch of ["elysium", "elys", "ely", "kinetiq", "99901", "hyperevm"]) { const r = await gm("/v1/token/info", { chain: ch, address: probe.addr }); console.log(`chain="${ch}": ` + (r.ok ? "ANSWERED" : r.err)); if (r.ok) { gmChain = ch; break; } } }
if (gmChain) { console.log("\n== GMGN launchpad name per launcher (one recent token each) ==");
  for (const [l] of topL.slice(0, 6)) { const x = launched.filter((y) => y.launcher === l).slice(-1)[0]; if (!x) continue; const r = await gm("/v1/token/info", { chain: gmChain, address: x.addr });
    console.log(`  ${l} → ${r.ok ? `launchpad "${r.ok.launchpad ?? "-"}" platform "${r.ok.launchpad_platform ?? "-"}" status ${r.ok.launchpad_status ?? "-"} progress ${r.ok.launchpad_progress ?? "-"} (${x.sym})` : r.err}`); } }
if (gmChain) for (const t of targets.slice(0, 2)) { const r = await gm("/v1/token/info", { chain: gmChain, address: t.addr }); if (!r.ok) { console.log(`${t.sym}: GMGN ${r.err}`); continue; }
  let g = null; try { g = parseInfo(r.ok, null, false); } catch {}
  console.log(`${t.sym}: GMGN top10 ${pc(g?.top10)} · bundlers ${pc(g?.bundlers)} · snipers ${pc(g?.snipers)} · insiders ${pc(g?.insiders)} · phishing ${pc(g?.phishing)} · fresh ${pc(g?.fresh_wallets)} · dev ${pc(g?.dev_hold)} · holders ${g?.holders ?? "-"} · sniper wallets ${g?.sniper_wallets ?? "-"} · bundler wallets ${g?.bundler_wallets ?? "-"} · launchpad ${g?.launchpad ?? "-"}`);
  if (t.ours) console.log(`${t.sym}: OURS  top10 wallets ${pc(t.ours.top10w)} · holders ${t.ours.holders} · buyers ≤10 blocks ${t.ours.early10} · ≤30 ${t.ours.early30} · 3+ same-block groups ${t.ours.groups} · fresh ${t.ours.fresh}/30`);
  if (t === targets[0]) { const J = (v) => JSON.stringify(v ?? null).slice(0, 900); console.log("GMGN stat: " + J(r.ok.stat)); console.log("GMGN wallet_tags_stat: " + J(r.ok.wallet_tags_stat)); console.log("GMGN dev: " + J(r.ok.dev)); console.log(`GMGN launchpad ${r.ok.launchpad} · platform ${r.ok.launchpad_platform} · status ${r.ok.launchpad_status} · progress ${r.ok.launchpad_progress} · holders ${r.ok.holder_count} · liquidity ${r.ok.liquidity} · price ${r.ok.price?.price ?? JSON.stringify(r.ok.price).slice(0,120)} · supply ${r.ok.total_supply} · circ ${r.ok.circulating_supply}`); } }
console.log(`\ncalls: RPC ${rpcCalls} · GMGN ${gmCalls} · ${((Date.now() - t0) / 1000).toFixed(0)} s`);
