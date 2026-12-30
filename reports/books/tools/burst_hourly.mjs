// READ-ONLY HOURLY REPORT (owner 16 Dec 2026 23:37 / 23:47): the top Solana coins of the last full hour (pump.fun / PumpSwap, every age, from the
// bot's own feed via hourtop.jsonl) — top 5 by BUY VOLUME, by RISE, by BUYERS and by BUY TRANSACTIONS — and for the top 3 of each (one write-up per coin):
//   • did WE catch it — when we bought against the start of its run (early / mid / late, % of the move already gone), which rules passed, how it was sold;
//     or WHY NOT — every refusal, or which book's numbers it never met, or the 30-min age rule
//   • top 10 holders % (now), bundle share (biggest buyers whose first buy landed in the same slot as another's)
//   • WHO CREATED THE BURST (first buys from 1 min before the low to 3 min after) and WHO KEPT IT GOING (later): on-chain (Helius) —
//     existing holders (held/traded it before the run) · older wallets NEW to the coin · fresh wallets (<1 day) · connected (same first funder / funded each other)
// usage: node burst_hourly.mjs <db> start [2026-12-16T23] | show [2026-12-16T23]   (runs as a one-shot pm2 process: ~1,000 RPC calls)
import { readFileSync, writeFileSync, appendFileSync, existsSync, mkdirSync, copyFileSync } from "node:fs"; import { execFileSync } from "node:child_process"; import { fileURLToPath } from "node:url";
const D = "/root/burst/data/", USD = 54, me = fileURLToPath(import.meta.url), cmd = process.argv[3];
const arg = process.argv.find((x) => /^\d{4}-\d\d-\d\dT\d\d$/.test(x)), H0 = arg ? Date.parse(arg + ":00:00Z") : Math.floor(Date.now() / 3600e3) * 3600e3 - 3600e3, H1 = H0 + 3600e3, tag = new Date(H0).toISOString().slice(0, 13), OUTF = `${D}hourly/${tag}.txt`;
if (cmd === "start") { mkdirSync("/root/burst-hourly", { recursive: true }); copyFileSync(me, "/root/burst-hourly/h.mjs"); try { execFileSync("pm2", ["delete", "burst-hourly"], { stdio: "ignore" }); } catch {}
  console.log(execFileSync("pm2", ["start", "/root/burst-hourly/h.mjs", "--name", "burst-hourly", "--no-autorestart", "--", "x", "run", tag], { encoding: "utf8" }).slice(-160)); process.exit(0); }
if (cmd === "show") { try { console.log(readFileSync(OUTF, "utf8")); } catch { console.log("no report yet for " + tag); } process.exit(0); }
if (cmd !== "run") { console.log("usage: start|show [hour]"); process.exit(0); }
mkdirSync(D + "hourly", { recursive: true }); writeFileSync(OUTF, ""); const say = (s = "") => appendFileSync(OUTF, s + "\n");
const rd = (f, pick) => { if (!existsSync(D + f)) return []; const out = []; for (const l of readFileSync(D + f, "utf8").split("\n")) { if (!l || (pick && !pick(l))) continue; try { out.push(JSON.parse(l)); } catch {} } return out; };
const uk = (t) => new Date(t).toLocaleTimeString("en-GB", { timeZone: "Europe/London", hour: "2-digit", minute: "2-digit" });
const $ = (p) => { const v = p * USD; return v >= 1e6 ? "$" + (v / 1e6).toFixed(2) + "M" : "$" + (v / 1e3).toFixed(1) + "K"; };
const age = (ms) => ms == null || !Number.isFinite(ms) ? "unknown" : ms < 3600e3 ? Math.round(ms / 60e3) + " min" : ms < 86400e3 ? (ms / 3600e3).toFixed(1) + " h" : (ms / 86400e3).toFixed(1) + " days";
const env = (f) => { const o = {}; try { for (const l of readFileSync(f, "utf8").split("\n")) { const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*["']?([^"'\s#]+)/); if (m) o[m[1]] = m[2]; } } catch {} return o; };
const EV = { ...env("/root/jd/.env"), ...env("/root/burst/.env") }, RPC = EV.BURST_RPC_URL || (EV.HELIUS_API_KEY ? "https://mainnet.helius-rpc.com/?api-key=" + EV.HELIUS_API_KEY : null);
let nextT = 0, calls = 0; const rpc = async (method, params) => { if (!RPC) return null; for (let a = 0; a < 3; a++) { const w = nextT - Date.now(); if (w > 0) await new Promise((r) => setTimeout(r, w)); nextT = Date.now() + 220; calls++;
  try { const r = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }), signal: AbortSignal.timeout(12000) }); if (r.status === 429) { await new Promise((x) => setTimeout(x, 8000)); continue; } const j = await r.json(); return j.error ? null : j.result; } catch { await new Promise((x) => setTimeout(x, 1500)); } } return null; };
const { onCurve } = await import("/root/burst/pda.mjs"), { unb58, b58 } = await import("/root/burst/jdlive.mjs"), { createHash } = await import("node:crypto");
const ataOf = (owner, mint, prog) => { const pr = unb58("ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL"); for (let bump = 255; bump >= 0; bump--) { const h = createHash("sha256"); for (const s of [unb58(owner), unb58(prog), unb58(mint)]) h.update(s); h.update(Buffer.from([bump])); h.update(pr); h.update(Buffer.from("ProgramDerivedAddress")); const d = h.digest(); if (!onCurve(d)) return b58(d); } return null; };
const isPda = (w) => { try { return !onCurve(unb58(w)); } catch { return false; } };
const WC = new Map(); async function walletInfo(w) { if (WC.has(w)) return WC.get(w); let before, txs = 0, oldest = null, exact = false;
  for (let p = 0; p < 2; p++) { const pg = await rpc("getSignaturesForAddress", [w, { limit: 1000, ...(before ? { before } : {}) }]); if (!pg?.length) { exact = true; break; } txs += pg.length; oldest = pg.at(-1); before = oldest.signature; if (pg.length < 1000) { exact = true; break; } }
  let funder = null; if (exact && oldest) { const tx = await rpc("getTransaction", [oldest.signature, { encoding: "jsonParsed", maxSupportedTransactionVersion: 0 }]); const ixs = [...(tx?.transaction?.message?.instructions || []), ...(tx?.meta?.innerInstructions || []).flatMap((x) => x.instructions || [])];
    funder = ixs.find((ix) => ix.program === "system" && /transfer/i.test(ix.parsed?.type || "") && ix.parsed?.info?.destination === w)?.parsed?.info?.source || null; }
  const o = { exact, firstT: exact && oldest?.blockTime ? oldest.blockTime * 1000 : null, funder, txs }; WC.set(w, o); return o; }
async function whoBought(c, prog) { const rows = [];
  for (const [w, sol, t, slot] of (c.riseBuyers || []).slice(0, 40)) { const o = { w, sol, t, slot }, a = ataOf(w, c.mint, prog), s = a ? await rpc("getSignaturesForAddress", [a, { limit: 1000 }]) : null;
    o.held = !s ? null : s.some((x) => (x.blockTime || 0) * 1000 < c.loT - 120e3) ? 1 : s.length === 1000 ? null : 0; const wi = await walletInfo(w); o.funder = wi.funder; o.ageD = wi.firstT ? (c.loT - wi.firstT) / 864e5 : null; o.exact = wi.exact;
    o.cls = o.held === 1 ? "existing" : o.ageD != null && o.ageD < 1 ? "fresh" : (o.ageD != null && o.ageD >= 1) || !wi.exact ? "oldernew" : "unknown"; rows.push(o); }
  const fan = new Map(); for (const o of rows) if (o.funder) fan.set(o.funder, (fan.get(o.funder) || 0) + 1); const ws = new Set(rows.map((o) => o.w));
  for (const o of rows) o.conn = !!((o.funder && fan.get(o.funder) > 1 && fan.get(o.funder) < 10) || (o.funder && ws.has(o.funder)) || rows.some((p) => p.funder === o.w));
  const slots = new Map(); for (const o of rows) if (o.slot != null) slots.set(o.slot, (slots.get(o.slot) || 0) + 1); for (const o of rows) o.bundle = o.slot != null && slots.get(o.slot) > 1;
  return rows; }
async function top10(mint) { const la = await rpc("getTokenLargestAccounts", [mint]), sup = await rpc("getTokenSupply", [mint]); const accts = (la?.value || []).slice(0, 20), total = Number(sup?.value?.uiAmount || 0); if (!accts.length || !total) return null;
  const info = await rpc("getMultipleAccounts", [accts.map((a) => a.address), { encoding: "jsonParsed" }]); const own = accts.map((a, i) => ({ amt: Number(a.uiAmount || 0), owner: info?.value?.[i]?.data?.parsed?.info?.owner })).filter((x) => x.owner && !isPda(x.owner));
  return Math.round(1000 * own.slice(0, 10).reduce((s, x) => s + x.amt, 0) / total) / 10; }
const split = (rows) => { const tot = rows.reduce((s, o) => s + o.sol, 0), p = (f) => { const a = rows.filter(f); return `${a.length} (${tot ? Math.round(100 * a.reduce((s, o) => s + o.sol, 0) / tot) : 0}%)`; };
  return { tot, txt: `existing holders ${p((o) => o.cls === "existing")} · older wallets NEW to the coin ${p((o) => o.cls === "oldernew")} · fresh <1 day ${p((o) => o.cls === "fresh")} · unknown ${p((o) => o.cls === "unknown")} · CONNECTED ${p((o) => o.conn)} · same-slot (bundle) ${p((o) => o.bundle)}`,
    share: (k) => tot ? rows.filter((o) => (k === "conn" ? o.conn : o.cls === k)).reduce((s, o) => s + o.sol, 0) / tot : 0 }; };
const NEED = { momentum: "6+ wallets in 3 s, then 10+ wallets, net +20 SOL, price +10% within 3–60 s", momentum5: "3+ wallets in 3 s, then 5+ wallets, net +20 SOL, price +10% within 3–60 s", slow: "10+ wallets, net +15 SOL, price +10% over 5 min (coins under 24 h)", classic: "switched off" };
const HT = rd("hourtop.jsonl").find((r) => Date.parse(r.hour) === H0);
say(`TOP SOLANA COINS · ${uk(H0)}–${uk(H1)} UK (${tag}h UTC) · pump.fun + PumpSwap, every age, trades of 0.05 SOL+`);
if (!HT) { say("no hour-top record for this hour (the logger writes it when the hour ends)"); process.exit(0); }
const broken = HT.top.filter((c) => c.rise > 200 || c.hi * USD > 50e6); /* 17 Dec 05:17: single bad price prints (e.g. 351,000,000x, $10.9K → $3.5M on several coins at once) — left out */
const all = HT.top.filter((c) => !broken.includes(c)), mints = new Set(all.map((x) => x.mint)), has = (l) => { for (const m of mints) if (l.includes(m)) return true; return false; };
const TR = rd("trades.jsonl", has), EN = rd("engine.jsonl", (l) => l.includes('"signal') && has(l)), RC = rd("record.jsonl", (l) => l.includes('"symbol"') && has(l)), SP = rd("sigpath.jsonl", has);
const symOf = (m) => TR.find((t) => t.mint === m)?.sym || EN.find((e) => e.mint === m && e.sym)?.sym || (() => { for (const r of RC) if (r.mint === m) { const s = r.info?.symbol || r.info?.token?.symbol; if (s) return s; } return null; })() || m.slice(0, 6);
const ours = (m) => TR.filter((t) => t.mint === m && !t.paper && (t.fillT || t.t) >= H0 - 1800e3 && (t.fillT || t.t) < H1);
const caught = (c) => ours(c.mint).length ? "✅ bought" : "❌ no";
say(`coins traded this hour: ${HT.coins}${broken.length ? ` · ${broken.length} coins left out for impossible price jumps (bad prints)` : ""}`);
for (const [k, lab] of [["buySol", "BUY VOLUME"], ["rise", "RISE (low → later high)"], ["buyers", "DIFFERENT BUYERS"], ["buyTx", "BUY TRANSACTIONS"]]) { say(`\nTOP 5 BY ${lab}:`);
  for (const c of [...all].sort((a, b) => b[k] - a[k]).slice(0, 5)) say(`  ${symOf(c.mint)} · ${c.buySol} SOL bought · ${c.rise.toFixed(2)}x · ${c.buyers} buyers · ${c.buyTx ?? "?"} buy txs · ${$(c.lo)}→${$(c.hi)} · age ${age(c.created ? c.loT - c.created : null)} · ${caught(c)}`); }
const pick = []; for (const k of ["buySol", "rise", "buyers", "buyTx"]) for (const c of [...all].sort((a, b) => b[k] - a[k]).slice(0, 3)) if (!pick.includes(c)) pick.push(c);
let i = 0;
for (const c of pick.slice(0, 8)) { i++; const m = c.mint, sym = symOf(m), created = c.created;
  say(`\n${"=".repeat(4)} ${i}. ${sym} — ${c.rise.toFixed(2)}x · ${$(c.lo)} at ${uk(c.loT)} → ${$(c.hi)} at ${uk(c.hiT)} UK · ${c.buySol} SOL bought / ${c.sellSol} sold · ${c.buyers} buyers · ${c.buyTx ?? "?"} buy txs · busiest minute ${c.maxBuyers1m} buyers at ${uk(c.maxBuyers1mT)} · coin age at the start of the run: ${age(created ? c.loT - created : null)}`);
  say(`   https://gmgn.ai/sol/token/${m}`);
  const prog = (await rpc("getAccountInfo", [m, { encoding: "base64", dataSlice: { offset: 0, length: 0 } }]))?.value?.owner;
  const t10 = await top10(m).catch(() => null);
  const tr = ours(m), sigs = EN.filter((e) => e.mint === m && (e.recv ?? e.t) >= H0 - 600e3 && (e.recv ?? e.t) < H1).sort((a, b) => (a.recv ?? a.t) - (b.recv ?? b.t));
  if (tr.length) for (const t of tr) { const s = t.signal || {}, ev = s.evidence || {}, bt = t.fillT || t.t, gone = c.hi > c.lo ? Math.max(0, (t.entry - c.lo) / (c.hi - c.lo)) : 0;
    say(`   ✅ CAUGHT — bought ${uk(bt)} UK at ${$(t.entry)}, ${Math.round((bt - c.loT) / 60e3)} min after the run started · ${Math.round(gone * 100)}% of the hour's move already gone → ${gone < 0.2 ? "EARLY" : gone < 0.6 ? "MID-MOVE" : "LATE"}`);
    say(`      rules passed: ${s.book} — ${s.buyers} wallets in ${s.windowS} s, net ${(+s.net).toFixed(1)} SOL, price +${Math.round((s.move || 0) * 100)}% (needs ${NEED[s.book] || "?"}) · coin age ${age(created ? bt - created : null)} (needs 30 min+) · market cap under ~$1M ✓ · ${ev.newlySeen ?? "?"} newly-seen wallets (needs 2+) ✓ · buy ${s.buyNo || 1} of 3 today`);
    say(`      sold ${uk(t.exitT ?? t.t)} UK at ${(t.sellPrice ?? t.exit) ? ((t.sellPrice ?? t.exit) / t.entry).toFixed(2) + "x" : "?"} — ${t.why || "?"} · best while held ${t.high ? (t.high / t.entry).toFixed(2) + "x" : "?"} · result ${t.pnl >= 0 ? "+" : ""}${(+t.pnl).toFixed(4)} SOL · the hour's high was ${(c.hi / t.entry).toFixed(2)}x our buy`); }
  else { say(`   ❌ NOT CAUGHT.`);
    if (!sigs.length) { const young = created && c.loT - created < 1800e3; say(`      no buy signal at all — ${young ? `the run started when the coin was ${age(c.loT - created)} old: the bot never buys under 30 min (owner rule) — a baby coin we are blind to` : `no book's numbers were met (busiest minute ${c.maxBuyers1m} buyers). Needs momentum: ${NEED.momentum}; momentum5: ${NEED.momentum5}${created && c.loT - created < 86400e3 ? "; slow: " + NEED.slow : ""} — a steady climb without a sharp 3-second burst never triggers`}`); }
    else { const by = new Map(); for (const e of sigs) { const k = (e.why || "?").replace(/\d+(\.\d+)?/g, "N"); const o = by.get(k) || { n: 0, ex: e.why, t: e.recv ?? e.t, p: e.price }; o.n++; by.set(k, o); }
      const f = sigs[0]; say(`      ${sigs.length} buy signal(s); first ${uk(f.recv ?? f.t)} UK at ${$(f.price)} — ${Math.round(((f.recv ?? f.t) - c.loT) / 60e3)} min after the run started (${f.book}, ${f.buyers} wallets in ${f.windowS} s, net ${(+f.net).toFixed(1)} SOL, +${Math.round((f.move || 0) * 100)}%)`);
      for (const [, o] of by) say(`      refused ${o.n}× — ${o.ex || "?"} (first at ${uk(o.t)} at ${$(o.p)})`); } }
  const wb = prog ? await whoBought(c, prog).catch(() => null) : null;
  say(`   HOLDERS: top 10 hold ${t10 == null ? "?" : t10 + "%"} of supply now (pools excluded)`);
  if (wb?.length) { const burst = wb.filter((o) => o.t <= c.loT + 180e3), kept = wb.filter((o) => o.t > c.loT + 180e3), B = split(burst), K = split(kept), A = split(wb);
    say(`   WHO CREATED THE BURST (biggest buyers whose first buy came by ${uk(c.loT + 180e3)}, ${burst.length} wallets, ${B.tot.toFixed(1)} SOL): ${burst.length ? B.txt : "—"}`);
    say(`   WHO KEPT IT GOING (biggest buyers after that, ${kept.length} wallets, ${K.tot.toFixed(1)} SOL): ${kept.length ? K.txt : "—"}`);
    const ex = A.share("existing"), nw = A.share("oldernew"), fr = A.share("fresh"), cn = A.share("conn");
    say(`   → READING: ${cn >= 0.25 ? "CONNECTED — a quarter+ of the SOL from linked wallets (coordinated)" : ex >= 0.5 ? "OLD HOLDERS pumping it — half+ of the SOL from wallets that already held it (exit-liquidity risk)" : nw + fr >= 0.66 ? `NEW MONEY — ${Math.round(100 * (nw + fr))}% from wallets that never held it (${Math.round(100 * fr)}% fresh)` : "MIXED — new and existing money together"}`); }
  else say(`   WHO BOUGHT: no on-chain check (${!c.riseBuyers ? "hour logged before the buyer list existed" : "RPC unavailable"})`);
  const sp = SP.filter((r) => r.mint === m && r.t >= H0 && r.t < H1 && r.bNew != null); if (sp.length) { const s = (k) => sp.reduce((a, r) => a + (r[k] || 0), 0).toFixed(1); say(`   MONEY AFTER OUR SIGNAL (trades 0.05 SOL+): new buyers ${s("bNew")} SOL · repeat buyers ${s("bAgain")} · old holders selling ${s("sOld")} · in-and-out ${s("sRound")}`); } }
say(`\n(on-chain lookups: ${calls})`); setTimeout(() => process.exit(0), 300);
