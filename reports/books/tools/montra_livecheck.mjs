// READ-ONLY dry check of the live-trading call builder (montra/live.mjs). SENDS NOTHING, HOLDS NO KEY: every step is an eth_call simulation
// against the public RPC, "from" a real address that already holds HYPE or the token, so the chain tells us whether our buy and sell calls would
// be accepted and exactly how much they would return. usage: node montra_livecheck.mjs DB
import { readFileSync } from "node:fs";
const { UR, PERMIT2, buyCall, sellCall, quoteBuy, quoteSell } = await import("/root/montra-src/montra/live.mjs"); // the recorder's own checkout (kept current by its 5-minute updater)
const RPC = process.env.ELYS_RPC || "https://rpc.elysium.kinetiq.xyz", PM = "0xe2e105d3f7209a9da11f83ccf3e7398a753823f1", T_SWAP = "0x40e9cecb9f5f1f1c5b9c97dec2917b7ee92e57ba5563708daca94dd84ad7112f";
const nap = (ms) => new Promise((r) => setTimeout(r, ms)), hex = (n) => "0x" + BigInt(n).toString(16), num = (h) => parseInt(h, 16), t0 = Date.now(); let rid = 0;
async function raw(m, p) { const r = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: ++rid, method: m, params: p }), signal: AbortSignal.timeout(15000) }); return r.json(); }
async function rpc(m, p) { for (let i = 0; i < 3; i++) { try { const j = await raw(m, p); if (j.error) throw new Error(String(j.error.message).slice(0, 140)); return j.result; } catch (e) { if (i === 2) throw e; await nap(600); } } }
const words = (d) => { const o = []; for (let i = 2; i < d.length; i += 64) o.push(d.slice(i, i + 64)); return o; }, sInt = (w) => { const v = BigInt("0x" + w); return v >> 255n ? v - (1n << 256n) : v; }, pad = (a) => a.toLowerCase().replace(/^0x/, "").padStart(64, "0");
const P = JSON.parse(readFileSync("/root/montra-data/pools.json", "utf8")).pools || [], byId = new Map(P.map((c) => [c.id, c]));
const head = num(await rpc("eth_blockNumber", [])), dl = Math.floor(Date.now() / 1000) + 600;
const sw = []; for (let b = head - 9000; b <= head; b += 3000) for (const l of await rpc("eth_getLogs", [{ address: PM, topics: [T_SWAP], fromBlock: hex(b), toBlock: hex(Math.min(head, b + 2999)) }])) { const c = byId.get(l.topics[1]); if (c) sw.push({ l, c, w: words(l.data) }); }
const cnt = new Map(); for (const s of sw) cnt.set(s.c.id, (cnt.get(s.c.id) || 0) + 1);
const state = (id) => { const s = sw.filter((x) => x.c.id === id).at(-1), p = (Number(BigInt("0x" + s.w[2])) / 2 ** 96) ** 2; return { mcH: 1e9 / p, L: Number(BigInt("0x" + s.w[3])) / 1e18, b: num(s.l.blockNumber) }; };
// simulate a call; ok = not reverted
async function sim(from, to, data, value) { const j = await raw("eth_call", [{ from, to, data, value: hex(value || 0) }, "latest"]); return j.error ? { ok: false, why: String(j.error.message).slice(0, 90) + (j.error.data ? " " + String(j.error.data).slice(0, 74) : "") } : { ok: true }; }
// largest "minimum out" the chain still accepts = exactly what the trade would return
async function exact(test, guess) { let lo = 0, hi = guess * 1.6; if (!(await test(0)).ok) return { v: null, why: (await test(0)).why }; if ((await test(hi)).ok) return { v: null, why: "accepted far above the quote" }; for (let i = 0; i < 22; i++) { const mid = (lo + hi) / 2; if ((await test(mid)).ok) lo = mid; else hi = mid; } return { v: lo }; }
const toWei = (x) => BigInt(Math.floor(x * 1e6)) * 10n ** 12n;
console.log(`head ${head} · ${sw.length} Montra trades in the last 15 min · router ${UR}`);
// ---- BUY ----
const funders = []; for (const s of sw.slice(-80).reverse()) { if (funders.length >= 1) break; if (sInt(s.w[0]) >= 0n) continue; const tx = await rpc("eth_getTransactionByHash", [s.l.transactionHash]); const bal = Number(BigInt(await rpc("eth_getBalance", [tx.from, "latest"]))) / 1e18; if (bal > 1.5) funders.push({ a: tx.from, bal }); }
if (!funders.length) console.log("no funded address found to simulate from"); else { const F = funders[0]; console.log(`\n== BUY simulations, sent "from" ${F.a} (holds ${F.bal.toFixed(2)} HYPE; nothing is sent)`);
  const ids = [...cnt.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([id]) => id);
  for (const id of ids) { const c = byId.get(id), st = state(id); for (const h of [0.2, 1]) { const q = quoteBuy(h, st.mcH, st.L, 0.03), test = (m) => sim(F.a, UR, buyCall(c.token, toWei(m), dl), toWei(h)), ex = await exact(test, q);
      let gas = "-"; try { gas = num(await rpc("eth_estimateGas", [{ from: F.a, to: UR, data: buyCall(c.token, 0n, dl), value: hex(toWei(h)) }])); } catch (e) { gas = "estimate failed: " + e.message.slice(0, 60); }
      console.log(`  ${String(c.sym || "?").padEnd(12)} mc $${Math.round(st.mcH * 62)} buy ${h} HYPE → ${ex.v == null ? "REFUSED: " + ex.why : `chain gives ${Math.round(ex.v)} tokens · our quote at 3% fee ${Math.round(q)} · chain ÷ quote ${(ex.v / q).toFixed(4)} · implied fee ${((1 - (ex.v / quoteBuy(h, st.mcH, st.L, 0))) * 100).toFixed(2)}%`} · gas ${gas}`); } } }
// ---- SELL ---- (needs a real holder who already approved Permit2 → router)
console.log(`\n== SELL simulations, "from" real holders that sold through the same router (nothing is sent)`); let done = 0;
for (const s of sw.slice().reverse()) { if (done >= 4 || Date.now() - t0 > 6 * 60000) break; if (sInt(s.w[0]) <= 0n || "0x" + s.l.topics[2].slice(26) !== UR) continue; const tx = await rpc("eth_getTransactionByHash", [s.l.transactionHash]); if ((tx.to || "").toLowerCase() !== UR) continue;
  const c = s.c, bal = BigInt(await rpc("eth_call", [{ to: c.token, data: "0x70a08231" + pad(tx.from) }, "latest"])), al = words(await rpc("eth_call", [{ to: PERMIT2, data: "0x927da105" + pad(tx.from) + pad(c.token) + pad(UR) }, "latest"])), allow = BigInt("0x" + al[0]), exp = num("0x" + al[1]), erc = BigInt(await rpc("eth_call", [{ to: c.token, data: "0xdd62ed3e" + pad(tx.from) + pad(PERMIT2) }, "latest"]));
  if (bal < 10n ** 21n) { console.log(`  ${String(c.sym || "?").padEnd(12)} seller ${tx.from.slice(0, 10)}… has no tokens left — skipped`); continue; }
  const amt = (bal < allow ? bal : allow) / 2n, tok = Number(amt) / 1e18, st = state(c.id), q = quoteSell(tok, st.mcH, st.L, 0.03); if (amt === 0n || exp < Date.now() / 1000) { console.log(`  ${String(c.sym || "?").padEnd(12)} seller's Permit2 allowance is used up or expired (allow ${allow}, expires ${exp}) — skipped`); continue; }
  const ex = await exact((m) => sim(tx.from, UR, sellCall(c.token, amt, toWei(m), dl), 0), q); done++;
  console.log(`  ${String(c.sym || "?").padEnd(12)} mc $${Math.round(st.mcH * 62)} sell ${Math.round(tok)} tokens → ${ex.v == null ? "REFUSED: " + ex.why : `chain gives ${ex.v.toFixed(5)} HYPE · our quote at 3% fee ${q.toFixed(5)} · chain ÷ quote ${(ex.v / q).toFixed(4)} · implied fee ${((1 - ex.v / quoteSell(tok, st.mcH, st.L, 0)) * 100).toFixed(2)}%`} · token→Permit2 allowance ${erc > 10n ** 30n ? "unlimited" : erc} · Permit2→router allowance ${allow > 10n ** 30n ? "unlimited" : allow}, expires ${exp > 4e9 ? "never" : new Date(exp * 1000).toISOString().slice(0, 16)}`); }
if (!done) console.log("  no usable holder found in the last 15 minutes");
console.log(`done in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
