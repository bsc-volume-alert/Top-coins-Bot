// READ-ONLY market research (owner 2 Dec 2026 15:13 UK: "go ahead… market research… very important we get this data"): Elysium
// (Kinetiq L2, chain 99901). For each coin given (0x address or a ticker to look up), print:
//   1. where it came from: creator, creation tx, the contract that launched it (= the launchpad's launcher/factory)
//   2. the explorer's reading: holders, supply, top-10 share (with and without contracts/pools), creator's balance
//   3. OUR OWN reading from the chain: buyers in the first 10 / 30 / 100 blocks (snipers), blocks where 3+ wallets bought
//      together (bundle-like), how many early buyers are fresh wallets (≤ 3 transactions ever)
//   4. GMGN's answer for the same coin — trying the chain names GMGN might use for Elysium — so the two can be compared
// Free sources only: Kinetiq public RPC and the Kinetiq Blockscout explorer API; GMGN with the server's existing key (≤ 12 calls,
// paced 3 s apart so the live bot's allowance is not starved). Opens no database; changes nothing; keys are never printed.
// usage: node elys_probe.mjs DB <coin> [<coin> ...]      (DB is ignored; a coin is 0x… or a ticker such as BOZO)
import { readFileSync } from "node:fs";
try { for (const l of readFileSync("/root/older/.env", "utf8").split("\n")) { const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/); if (m && process.env[m[1]] == null) process.env[m[1]] = m[2].replace(/^["']|["']$/g, ""); } } catch {}
const RPC = process.env.ELYS_RPC || "https://rpc.elysium.kinetiq.xyz";
const EXPS = ["https://elysium.kinetiq.xyz/api/v2", "https://elysium.kinetiq.xyz/explorer/api/v2"];
const TRANSFER = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
const nap = (ms) => new Promise((r) => setTimeout(r, ms));
const args = process.argv.slice(3).length ? process.argv.slice(3) : ["BOZO"];
let rpcId = 0, rpcCalls = 0, expCalls = 0, gmCalls = 0;
async function rpc(method, params) { rpcCalls++;
  const r = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: ++rpcId, method, params }), signal: AbortSignal.timeout(20000) });
  const j = await r.json(); if (j.error) throw new Error(method + ": " + (j.error.message || JSON.stringify(j.error)).slice(0, 160)); return j.result; }
let EXP = null;
async function exp(path) { expCalls++;
  for (const base of EXP ? [EXP] : EXPS) { try { const r = await fetch(base + path, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(20000) });
      if (r.ok) { const ct = r.headers.get("content-type") || ""; if (ct.includes("json")) { EXP = base; return await r.json(); } } else if (EXP) throw new Error("HTTP " + r.status); } catch (e) { if (EXP) throw e; } }
  throw new Error("explorer API not reachable at " + EXPS.join(" or ")); }
const hex = (n) => "0x" + n.toString(16), num = (h) => parseInt(h, 16), low = (a) => (a || "").toLowerCase();
const pc = (x) => (x == null ? "-" : (x * 100).toFixed(2) + "%");
const t0 = Date.now(); console.log(`elys_probe · RPC ${RPC} · coins: ${args.join(", ")}`);
try { const cid = await rpc("eth_chainId", []), bn = await rpc("eth_blockNumber", []); console.log(`RPC ok · chain id ${num(cid)} · latest block ${num(bn)}`); }
catch (e) { console.log("RPC NOT REACHABLE:", e.message); }
// ---------- GMGN (shared key: few calls, slow) ----------
let gcall = null, parseInfo = null; try { ({ gcall } = await import("../src/gmgn.mjs")); ({ parseInfo } = await import("../src/gates.mjs")); } catch (e) { console.log("GMGN client not loaded:", e.message.slice(0, 120)); }
const GM_CHAINS = ["elysium", "elys", "ely", "kinetiq", "99901"]; let gmChain = null;
async function gm(path, q) { if (!gcall || gmCalls >= 12) return { err: "skipped (call budget)" }; gmCalls++; await nap(3000);
  try { return { ok: await gcall(path, q) }; } catch (e) { return { err: String(e.message).slice(0, 160) }; } }
// ---------- per coin ----------
const found = [];
for (const arg of args) {
  console.log("\n==================== " + arg + " ====================");
  let addr = /^0x[0-9a-fA-F]{40}$/.test(arg) ? arg : null;
  if (!addr) { try { const s = await exp("/search?q=" + encodeURIComponent(arg)); const items = (s.items || []).filter((x) => x.type === "token" || x.token_type);
      console.log(`explorer search "${arg}": ${items.length} token result(s)` + items.slice(0, 6).map((x) => `\n  ${x.address_hash || x.address} · ${x.name} (${x.symbol}) · holders ${x.holder_count ?? x.holders_count ?? "-"}`).join(""));
      const exact = items.find((x) => (x.symbol || "").toUpperCase() === arg.toUpperCase()) || items[0]; addr = exact && (exact.address_hash || exact.address); }
    catch (e) { console.log("explorer search failed:", e.message); } }
  if (!addr) { console.log("no address — skipped"); continue; }
  console.log("address " + addr);
  // 1) origin
  let creator = null, ctx = null, cblock = null, launcher = null, supply = null, decimals = 18, holdersN = null;
  try { const a = await exp("/addresses/" + addr); creator = a.creator_address_hash; ctx = a.creation_transaction_hash || a.creation_tx_hash; console.log(`creator ${creator ?? "-"} · creation tx ${ctx ?? "-"} · is contract ${a.is_contract}`); } catch (e) { console.log("address info failed:", e.message); }
  try { const t = await exp("/tokens/" + addr); supply = t.total_supply ? BigInt(t.total_supply) : null; decimals = Number(t.decimals || 18); holdersN = t.holders_count ?? t.holders;
    console.log(`token ${t.name} (${t.symbol}) · decimals ${decimals} · supply ${supply != null ? Number(supply / 10n ** BigInt(decimals)).toLocaleString() : "-"} · holders (explorer) ${holdersN ?? "-"} · type ${t.type}`); } catch (e) { console.log("token info failed:", e.message); }
  if (ctx) { try { const tx = await exp("/transactions/" + ctx); launcher = tx.to?.hash || null; cblock = tx.block_number ?? tx.block;
      console.log(`launched by contract ${launcher ?? "-"} (${tx.to?.name || "unnamed"}) · method ${tx.method || tx.decoded_input?.method_call || "-"} · block ${cblock} · time ${tx.timestamp} · tx sender ${tx.from?.hash}`); } catch (e) { console.log("creation tx failed:", e.message); } }
  if (cblock == null && ctx) { try { const r = await rpc("eth_getTransactionReceipt", [ctx]); cblock = num(r.blockNumber); launcher = launcher || r.to; } catch {} }
  // 2) holders / top 10
  try { const h = await exp("/tokens/" + addr + "/holders"); const items = h.items || [];
    const val = (x) => BigInt(x.value || "0"), tot = supply || items.reduce((s, x) => s + val(x), 0n);
    const isC = (x) => !!(x.address?.is_contract), share = (arr) => (tot > 0n ? Number(arr.slice(0, 10).reduce((s, x) => s + val(x), 0n) * 1000000n / tot) / 1e6 : null);
    console.log(`top 10 incl. contracts ${pc(share(items))} · top 10 wallets only (no pools/curves/contracts) ${pc(share(items.filter((x) => !isC(x))))}`);
    for (const x of items.slice(0, 12)) console.log(`  ${x.address?.hash} ${isC(x) ? "[contract " + (x.address?.name || "") + "]" : ""} ${pc(tot > 0n ? Number(val(x) * 1000000n / tot) / 1e6 : null)}`);
    if (creator) { const c = items.find((x) => low(x.address?.hash) === low(creator)); console.log(`creator holds ${c ? pc(Number(val(c) * 1000000n / tot) / 1e6) : "0% (not in the top holders page)"}`); } }
  catch (e) { console.log("holders failed:", e.message); }
  // 3) our own early-buyer reading from Transfer logs
  if (cblock != null) {
    const pad = (a) => "0x" + "0".repeat(24) + a.slice(2).toLowerCase(), topicAddr = (t) => "0x" + t.slice(26);
    const logs = []; let ok = true;
    for (let b = cblock; b < cblock + 3000 && ok; b += 500) { try { const r = await rpc("eth_getLogs", [{ address: addr, topics: [TRANSFER], fromBlock: hex(b), toBlock: hex(b + 499) }]); logs.push(...r); } catch (e) { console.log("getLogs failed at block " + b + ": " + e.message); ok = false; } }
    const zero = "0x0000000000000000000000000000000000000000", codeCache = new Map();
    const isContract = async (a) => { if (codeCache.has(a)) return codeCache.get(a); let c = false; try { c = (await rpc("eth_getCode", [a, "latest"])) !== "0x"; } catch {} codeCache.set(a, c); return c; };
    const firstBuy = new Map(); // wallet -> block
    for (const l of logs) { const to = topicAddr(l.topics[2]), from = topicAddr(l.topics[1]), blk = num(l.blockNumber); if (from === zero || to === zero || firstBuy.has(to)) continue;
      if (!(await isContract(from))) continue; // a buy = tokens leaving a contract (curve/pool) to someone
      if (await isContract(to)) continue; firstBuy.set(to, blk); }
    const rel = [...firstBuy.entries()].map(([w, b]) => [w, b - cblock]);
    const within = (n) => rel.filter(([, d]) => d <= n).length, perBlock = new Map(); for (const [, d] of rel) perBlock.set(d, (perBlock.get(d) || 0) + 1);
    const groups = [...perBlock.entries()].filter(([, n]) => n >= 3).sort((a, b) => a[0] - b[0]);
    console.log(`OUR READING (first 3,000 blocks ≈ 5 min after creation; ${logs.length} transfers): distinct buyer wallets ${rel.length} · bought within 10 blocks (~1 s) ${within(10)} · within 30 (~3 s) ${within(30)} · within 100 (~10 s) ${within(100)}`);
    console.log(`blocks where 3+ wallets bought together: ${groups.length}` + (groups.length ? " — " + groups.slice(0, 8).map(([d, n]) => `+${d} blocks: ${n} wallets`).join(", ") : ""));
    const early = rel.sort((a, b) => a[1] - b[1]).slice(0, 30); let fresh = 0;
    for (const [w] of early) { try { const n = num(await rpc("eth_getTransactionCount", [w, "latest"])); if (n <= 3) fresh++; } catch {} }
    console.log(`fresh wallets among the first ${early.length} buyers (≤ 3 transactions ever): ${fresh}`);
  } else console.log("no creation block — early-buyer reading skipped");
  // 4) GMGN
  if (!gmChain) { for (const ch of GM_CHAINS) { const r = await gm("/v1/token/info", { chain: ch, address: addr });
      console.log(`GMGN token info chain="${ch}": ` + (r.ok ? "ANSWERED" : r.err)); if (r.ok) { gmChain = ch; found.push([arg, r.ok]); break; } } }
  else { const r = await gm("/v1/token/info", { chain: gmChain, address: addr }); console.log(`GMGN token info chain="${gmChain}": ` + (r.ok ? "ANSWERED" : r.err)); if (r.ok) found.push([arg, r.ok]); }
  const last = found.length && found[found.length - 1][0] === arg ? found[found.length - 1][1] : null;
  if (last) { let g = null; try { g = parseInfo ? parseInfo(last, null, false) : null; } catch {}
    if (g) console.log(`GMGN: top 10 ${pc(g.top10)} · bundlers ${pc(g.bundlers)} · snipers ${pc(g.snipers)} · insiders ${pc(g.insiders)} · phishing ${pc(g.phishing)} · fresh ${pc(g.fresh_wallets)} · dev holds ${pc(g.dev_hold)} · holders ${g.holders ?? "-"} · sniper wallets ${g.sniper_wallets ?? "-"} · bundler wallets ${g.bundler_wallets ?? "-"} · launchpad ${g.launchpad ?? "-"}`);
    console.log("GMGN raw field names: " + Object.keys(last).slice(0, 60).join(", ")); }
}
if (gmChain) { const r = await gm("/v1/market/rank", { chain: gmChain, interval: "1h", limit: "20" });
  console.log("\nGMGN 1h rank on " + gmChain + ": " + (r.ok ? (Array.isArray(r.ok) ? r.ok : r.ok.rank || r.ok.list || []).slice(0, 20).map((x) => `${x.symbol}:${x.address}`).join(" ") : r.err)); }
console.log(`\ncalls: RPC ${rpcCalls} · explorer ${expCalls} · GMGN ${gmCalls} · ${((Date.now() - t0) / 1000).toFixed(0)} s`);
