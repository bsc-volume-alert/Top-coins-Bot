// READ-ONLY market research for the BNB CONFIRM bot (owner 5 Dec 2026 16:16 UK: "Yeah… 4memes is not the only launchpad… quite a few that you need to check").
// Opens no database; changes nothing; the GMGN key is read from the server's settings file into this process only and never printed.
//   1. which free BSC RPC answers (block number + eth_getLogs) from this server
//   2. LAUNCHPAD SHARE: every token first minted in the last N blocks, grouped by the contract its creation transaction called
//   3. FOUR.MEME LOAD: every log of the Four.meme contract in the same window — events/day and bytes/day (= the RPC bill)
//   4. GMGN on chain=bsc with OUR key: ≤ 13 calls, 3 s apart (the live Solana bot shares the allowance) — raw stat / wallet tags /
//      security / any fee field for the busiest young Four.meme coins, so each card line can be matched to a field
// usage: node bnb_probe.mjs DB [blocks back, default 2000]
import { readFileSync } from "node:fs";
try { for (const l of readFileSync("/root/older/.env", "utf8").split("\n")) { const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/); if (m && process.env[m[1]] == null) process.env[m[1]] = m[2].replace(/^["']|["']$/g, ""); } } catch {}
const FOUR = "0x5c952063c7fc8610ffdb798152d69f0b9550762b";
const TRANSFER = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef", ZERO_T = "0x" + "0".repeat(64);
const BACK = Math.min(Number(process.argv[3]) || 2000, 8000), T0 = Date.now(), nap = (ms) => new Promise((r) => setTimeout(r, ms));
const hex = (n) => "0x" + n.toString(16), num = (h) => parseInt(h, 16), low = (a) => (a || "").toLowerCase();
let RPC = null, rpcId = 0, rpcCalls = 0;
async function rpcAt(url, method, params, tries = 2) { rpcCalls++;
  for (let i = 0; i < tries; i++) { try { const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: ++rpcId, method, params }), signal: AbortSignal.timeout(20000) });
      const j = await r.json(); if (j.error) throw new Error((j.error.message || JSON.stringify(j.error)).slice(0, 140)); return j.result; } catch (e) { if (i === tries - 1) throw e; await nap(1200); } } }
const rpc = (m, p) => rpcAt(RPC, m, p, 3);
// ---------- 1. which free RPC answers ----------
console.log(`bnb_probe · ${new Date().toISOString().slice(0, 19)} UTC · window ${BACK} blocks`);
for (const u of ["https://bsc-rpc.publicnode.com", "https://bsc.drpc.org", "https://1rpc.io/bnb", "https://binance.llamarpc.com", "https://bsc-dataseed.bnbchain.org", "https://rpc.ankr.com/bsc"]) {
  try { const t = Date.now(), bn = num(await rpcAt(u, "eth_blockNumber", [], 1)); let logs = "getLogs ?";
    try { const l = await rpcAt(u, "eth_getLogs", [{ address: FOUR, fromBlock: hex(bn - 20), toBlock: hex(bn) }], 1); logs = `getLogs OK (${l.length} Four.meme logs in 20 blocks)`; if (!RPC) RPC = u; } catch (e) { logs = "getLogs REFUSED: " + String(e.message).slice(0, 70); }
    console.log(`  ${u} → block ${bn} in ${Date.now() - t} ms · ${logs}`); } catch (e) { console.log(`  ${u} → no answer: ${String(e.message).slice(0, 70)}`); } }
if (!RPC) console.log("NO FREE RPC GAVE LOGS — steps 2 and 3 skipped");
async function logsRange(filter, from, to, step) { const out = []; let s = step;
  for (let b = from; b <= to; ) { const e = Math.min(to, b + s - 1);
    try { out.push(...(await rpc("eth_getLogs", [{ ...filter, fromBlock: hex(b), toBlock: hex(e) }]))); b = e + 1; }
    catch (er) { if (s > 5) { s = Math.max(5, Math.floor(s / 4)); continue; } console.log(`  getLogs gave up at block ${b}: ${er.message}`); break; } }
  return out; }
const decStr = (h) => { try { if (!h || h === "0x") return null; const b = Buffer.from(h.slice(2), "hex"); if (b.length >= 96) { const len = Number(BigInt("0x" + b.slice(32, 64).toString("hex"))); return b.slice(64, 64 + len).toString("utf8").replace(/\0/g, ""); } return b.toString("utf8").replace(/\0/g, "").trim(); } catch { return null; } };
const symbol = async (a) => { try { return decStr(await rpc("eth_call", [{ to: a, data: "0x95d89b41" }, "latest"])); } catch { return null; } };
let busiest = [];
if (RPC) { try {
  const latest = num(await rpc("eth_blockNumber", [])), from = latest - BACK;
  const b1 = await rpc("eth_getBlockByNumber", [hex(latest), false]), b0 = await rpc("eth_getBlockByNumber", [hex(from), false]);
  const secs = num(b1.timestamp) - num(b0.timestamp), perDay = 86400 / secs;
  console.log(`\nusing ${RPC} · blocks ${from}–${latest} = ${secs} s (${(secs / BACK).toFixed(3)} s a block) · ×${perDay.toFixed(0)} = one day`);
  // ---------- 3. Four.meme load (first: it is the cheap one) ----------
  const fl = await logsRange({ address: FOUR }, from, latest, 500);
  const bytes = fl.reduce((s, l) => s + JSON.stringify(l).length + 90, 0), byTopic = new Map(), byTok = new Map();
  for (const l of fl) { byTopic.set(l.topics[0], (byTopic.get(l.topics[0]) || 0) + 1); const w = l.data && l.data.length >= 66 ? "0x" + l.data.slice(26, 66) : null; if (w && !/^0x0{24}/.test(w)) byTok.set(w, (byTok.get(w) || 0) + 1); }
  console.log(`\n== FOUR.MEME CONTRACT LOAD ==\n${fl.length} logs in the window → ${Math.round(fl.length * perDay).toLocaleString()} a day · ${(bytes / Math.max(1, fl.length)).toFixed(0)} bytes each as a websocket message → ${(bytes * perDay / 1e6).toFixed(0)} MB a day`);
  console.log(`  websocket at 0.04 units a byte: ${(bytes * perDay * 0.04 / 1e6).toFixed(1)}M units a day = ${(bytes * perDay * 0.04 * 30 / 1e9).toFixed(2)} billion a month`);
  console.log(`  distinct tokens with an event: ${byTok.size} in the window → about ${Math.round(byTok.size * perDay).toLocaleString()} token-windows a day`);
  for (const [t, n] of [...byTopic.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10)) console.log(`  event ${t.slice(0, 18)}… × ${n} (${Math.round(n * perDay).toLocaleString()} a day)`);
  busiest = [...byTok.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12);
  // ---------- 2. launchpad share ----------
  const mints = (await logsRange({ topics: [TRANSFER, ZERO_T] }, from, latest, 100)).filter((l) => l.topics.length === 3);
  const first = new Map(); for (const l of mints) { const a = low(l.address); if (!first.has(a)) first.set(a, l); }
  console.log(`\n== LAUNCHPAD SHARE: ${first.size} tokens with a mint in the window (${mints.length} mint transfers); looking up the first ${Math.min(first.size, 450)} ==`);
  const byL = new Map(); let n = 0;
  for (const [a, l] of first) { if (n++ >= 450 || Date.now() - T0 > 9 * 60e3) break; try { const tx = await rpc("eth_getTransactionByHash", [l.transactionHash]); const to = low(tx.to) || "(contract creation)"; if (!byL.has(to)) byL.set(to, []); byL.get(to).push(a); } catch {} }
  const looked = [...byL.values()].reduce((s, v) => s + v.length, 0), scale = first.size / Math.max(1, looked);
  for (const [l, arr] of [...byL.entries()].sort((a, b) => b[1].length - a[1].length).slice(0, 14)) { const ex = []; for (const a of arr.slice(-2)) ex.push((await symbol(a)) + "@" + a);
    console.log(`  ${l}${l === FOUR ? " [FOUR.MEME]" : ""} · ${arr.length} tokens (${(100 * arr.length / looked).toFixed(1)}%) → about ${Math.round(arr.length * scale * perDay).toLocaleString()} a day · e.g. ${ex.join(", ")}`); }
} catch (e) { console.log("chain steps failed:", String(e.message).slice(0, 200)); } }
// ---------- 4. GMGN chain=bsc with our key ----------
console.log(`\n== GMGN chain=bsc with our key (calls 3 s apart) ==`);
let gcall, gm; try { ({ gcall, gm } = await import("../src/gmgn.mjs")); } catch (e) { console.log("cannot load the GMGN client:", e.message); }
const numsOf = (o, pre = "") => { const out = []; if (!o || typeof o !== "object") return out; for (const [k, v] of Object.entries(o)) { if (typeof v === "number" || (typeof v === "string" && v !== "" && /^[-+.\deE]+$/.test(v)) || typeof v === "boolean" || (typeof v === "string" && v.length < 14 && !/^0x/.test(v))) out.push(`${pre}${k}=${v}`); } return out; };
const feeKeys = (o, pre = "", out = []) => { if (o && typeof o === "object") for (const [k, v] of Object.entries(o)) { if (/fee|tax|priority|tip/i.test(k) && (typeof v !== "object" || v == null)) out.push(`${pre}${k}=${v}`); if (v && typeof v === "object" && !Array.isArray(v)) feeKeys(v, pre + k + ".", out); } return out; };
if (gcall) { let calls = 0; const picks = [];
  for (const [t, n] of busiest.slice(0, 4)) picks.push({ a: t, why: `${n} Four.meme events in the window` });
  try { await nap(3000); calls++; const d = await gcall("/v1/market/rank", { chain: "bsc", interval: "5m", order_by: "volume", direction: "desc", limit: "20" }); const list = d?.rank || d?.list || (Array.isArray(d) ? d : []);
    console.log(`rank (5m by volume): ${list.length} rows · row fields: ${list[0] ? Object.keys(list[0]).join(", ").slice(0, 900) : "-"}`);
    for (const r of list.slice(0, 20)) console.log(`  ${r.symbol} ${r.address} mc ${Math.round(r.market_cap ?? r.usd_market_cap ?? 0)} vol ${Math.round(r.volume ?? 0)} holders ${r.holder_count ?? "-"} launchpad ${r.launchpad ?? r.launchpad_platform ?? "-"} age ${r.creation_timestamp || r.open_timestamp ? Math.round((Date.now() / 1000 - (r.creation_timestamp || r.open_timestamp)) / 60) + " min" : "-"}`);
    for (const r of list.slice(0, 2)) if (!picks.some((p) => p.a === low(r.address))) picks.push({ a: low(r.address), why: "GMGN 5-minute volume list" });
  } catch (e) { console.log("rank error:", String(e.message).slice(0, 200)); }
  for (const p of picks.slice(0, 6)) { console.log(`\n-- ${p.a} (${p.why}) --`);
    try { await nap(3000); calls++; const t = Date.now(), d = await gcall("/v1/token/info", { chain: "bsc", address: p.a });
      console.log(`  info in ${Date.now() - t} ms: ${d?.symbol} holders ${d?.holder_count} price ${d?.price} age ${d?.creation_timestamp ? Math.round((Date.now() / 1000 - d.creation_timestamp) / 60) + " min" : "-"} launchpad ${d?.launchpad ?? d?.launchpad_platform ?? "-"}`);
      console.log(`  top-level fields: ${Object.keys(d || {}).join(", ")}`);
      for (const blk of ["stat", "wallet_tags_stat", "dev", "pool"]) console.log(`  ${blk}: ${numsOf(d?.[blk]).join(" · ") || "none"}`);
      console.log(`  fee-like fields: ${feeKeys(d).join(" · ") || "NONE"}`);
    } catch (e) { console.log("  info error:", String(e.message).slice(0, 200)); }
    try { await nap(3000); calls++; const d = await gcall("/v1/token/security", { chain: "bsc", address: p.a }); console.log(`  security: ${numsOf(d).join(" · ") || "none"}`); } catch (e) { console.log("  security error:", String(e.message).slice(0, 200)); } }
  console.log(`\nGMGN calls ${calls} · counters ${JSON.stringify({ calls: gm.calls, errors: gm.errors, limited: gm.limited, lastErr: gm.lastErr })} · limit headers ${JSON.stringify(gm.headers)}`); }
console.log(`\ndone in ${((Date.now() - T0) / 1000).toFixed(0)} s · RPC calls ${rpcCalls}`);
