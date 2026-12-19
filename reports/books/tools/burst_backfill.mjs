// READ-ONLY BACKFILL (owner 16 Dec 19:41): for our top 15 runners (best price while held ÷ our buy), WHO bought the pump?
// For each coin: (a) the burst buyers in the 2 min before our buy (from the chain), (b) the pump buyers from our buy to the coin's peak
// (from the bot's own trade log path.jsonl when it has them, else from the chain between our buy and our sale). Each buyer (all burst buyers +
// the 50 biggest pump buyers) is classed at the pump start:
//   EXISTING  = its token account for this coin had activity before the pump (held / traded it before, incl. sold out and came back)
//   FRESH     = its first ever transaction was under 1 day before the pump
//   OLDER-NEW = not existing, 1 day+ old (or 2,000+ transactions — busy, old)
//   UNKNOWN   = could not tell
//   CONNECTED = shares a first funder with another buyer of this pump (not a hub that funds 10+ of them), or funded / was funded by one
// Plus timing: our buy time (UK), coin age at our buy, market cap at our buy, the peak, minutes from our buy to the peak, and sellers into the pump.
// Runs as a one-shot pm2 process (it takes a while): node burst_backfill.mjs <db> start | show
import { readFileSync, writeFileSync, appendFileSync, mkdirSync, copyFileSync, existsSync } from "node:fs"; import { execFileSync } from "node:child_process"; import { fileURLToPath } from "node:url";
const me = fileURLToPath(import.meta.url), cmd = process.argv[3], OUT = "/root/burst/data/backfill.txt", DATA = "/root/burst/data/";
if (cmd === "start") { mkdirSync("/root/burst-backfill", { recursive: true }); copyFileSync(me, "/root/burst-backfill/bf.mjs"); try { execFileSync("pm2", ["delete", "burst-backfill"], { stdio: "ignore" }); } catch {}
  console.log(execFileSync("pm2", ["start", "/root/burst-backfill/bf.mjs", "--name", "burst-backfill", "--no-autorestart", "--", "x", "run", process.argv[4] || "runners"], { encoding: "utf8" }).slice(-200)); process.exit(0); }
if (cmd === "show") { try { console.log(readFileSync(OUT, "utf8")); } catch { console.log("no output yet"); } try { console.log(execFileSync("pm2", ["logs", "burst-backfill", "--nostream", "--lines", "6"], { encoding: "utf8" }).replace(/api-key=[^\s&"]+/g, "api-key=…").slice(-800)); } catch {} process.exit(0); }
if (cmd !== "run") { console.log("usage: start | show"); process.exit(0); }
const { canonicalPool, bondingCurve } = await import("/root/burst/pda.mjs");
const env = (f) => { const o = {}; try { for (const l of readFileSync(f, "utf8").split("\n")) { const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*["']?([^"'\s#]+)/); if (m) o[m[1]] = m[2]; } } catch {} return o; };
const E = { ...env("/root/jd/.env"), ...env("/root/burst/.env") }, RPC = E.BURST_RPC_URL || (E.HELIUS_API_KEY ? "https://mainnet.helius-rpc.com/?api-key=" + E.HELIUS_API_KEY : null);
const OURS = "4C5Wc31G4YZiP4TrfhS4kWB6etpVaq3WeqvRiNgN5oy2", RPS = 2, TOPN = 15, MODE = process.argv[4] === "losers" ? "losers" : "runners";
const out = (s) => { appendFileSync(OUT, s + "\n"); }; writeFileSync(OUT, `BACKFILL started ${new Date().toISOString()} — ${MODE === "losers" ? "15 most recent coins that DIED (sold on no trades for 60 s, never above 1.2x)" : "top " + TOPN + " runners"}\n`);
let next = 0, calls = 0; const rpc = async (method, params) => { for (let a = 0; a < 4; a++) { const w = next - Date.now(); if (w > 0) await new Promise((r) => setTimeout(r, w)); next = Date.now() + 1000 / RPS; calls++;
  try { const r = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }), signal: AbortSignal.timeout(15000) });
    if (r.status === 429) { await new Promise((x) => setTimeout(x, 30e3)); continue; } const j = await r.json(); if (j.error) { if (/rate|limit/i.test(j.error.message || "")) { await new Promise((x) => setTimeout(x, 30e3)); continue; } return null; } return j.result; } catch { await new Promise((x) => setTimeout(x, 3e3)); } } return null; };
const A58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const { createHash } = await import("node:crypto"); const { onCurve } = await import("/root/burst/pda.mjs"); const { unb58, b58 } = await import("/root/burst/jdlive.mjs");
const ata = (owner, mint, prog) => { const pr = unb58("ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL"); for (let bump = 255; bump >= 0; bump--) { const h = createHash("sha256"); for (const s of [unb58(owner), unb58(prog), unb58(mint)]) h.update(s); h.update(Buffer.from([bump])); h.update(pr); h.update(Buffer.from("ProgramDerivedAddress")); const d = h.digest(); if (!onCurve(d)) return b58(d); } return null; };
const rd = (f) => { try { return readFileSync(DATA + f, "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean); } catch { return []; } };
const uk = (t) => new Date(t).toLocaleString("en-GB", { timeZone: "Europe/London", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
const usd = 54, money = (p) => "$" + (p * usd >= 1e6 ? (p * usd / 1e6).toFixed(2) + "M" : (p * usd / 1e3).toFixed(1) + "K");
// ---- choose coins: best x while held, one row per coin
const T = rd("trades.jsonl").filter((t) => !t.paper && t.entry > 0 && t.high > 0 && t.buySig);
const best = new Map(); for (const t of T) { const x = t.high / t.entry; if (!best.has(t.mint) || x > best.get(t.mint).high / best.get(t.mint).entry) best.set(t.mint, t); }
const picks = MODE === "losers" ? [...new Map(T.filter((t) => /no trades/.test(t.why || "") && t.high / t.entry < 1.2 && t.pnl < 0).sort((a, b) => b.fillT - a.fillT).map((t) => [t.mint, t])).values()].slice(0, TOPN) : [...best.values()].sort((a, b) => b.high / b.entry - a.high / a.entry).slice(0, TOPN);
out("coins: " + picks.map((t) => `${t.sym} ${(t.high / t.entry).toFixed(1)}x`).join(", "));
const pathIds = new Set(picks.map((t) => t.buySig)), PATH = new Map(); { const txt = readFileSync(DATA + "path.jsonl", "utf8"); for (const l of txt.split("\n")) { if (!l) continue; const i = l.indexOf('"id":"'); if (i < 0) continue; const id = l.slice(i + 6, l.indexOf('"', i + 6)); if (!pathIds.has(id)) continue; try { const r = JSON.parse(l); if (!PATH.has(id)) PATH.set(id, []); PATH.get(id).push(r); } catch {} } }
const parseTx = (tx, mint) => { if (!tx?.meta || tx.meta.err) return null; const keys = tx.transaction.message.accountKeys.map((k) => typeof k === "string" ? k : k.pubkey), who = keys[0];
  const tok = (arr) => (arr || []).filter((b) => b.mint === mint && b.owner === who).reduce((s, b) => s + Number(b.uiTokenAmount?.uiAmount || 0), 0);
  const dTok = tok(tx.meta.postTokenBalances) - tok(tx.meta.preTokenBalances), dSol = (tx.meta.postBalances[0] - tx.meta.preBalances[0]) / 1e9; if (!dTok) return null;
  return { owner: who, buy: dTok > 0, sol: Math.abs(dSol), tok: Math.abs(dTok), t: (tx.blockTime || 0) * 1000, price: Math.abs(dTok) > 0 ? Math.abs(dSol) / Math.abs(dTok) * 1e9 : null }; };
async function chainTrades(acct, mint, opts, maxTx) { const sigs = []; let before = opts.before; for (let p = 0; p < 6 && sigs.length < 3000; p++) { const page = await rpc("getSignaturesForAddress", [acct, { limit: 1000, ...(before ? { before } : {}), ...(opts.until ? { until: opts.until } : {}) }]); if (!page?.length) break; sigs.push(...page.filter((s) => !s.err && (!opts.fromT || (s.blockTime || 0) * 1000 >= opts.fromT))); before = page.at(-1).signature; if (opts.fromT && (page.at(-1).blockTime || 0) * 1000 < opts.fromT) break; if (page.length < 1000) break; }
  const step = Math.max(1, Math.ceil(sigs.length / maxTx)), pick = sigs.filter((_, i) => i % step === 0), rows = [];
  for (const s of pick) { const tx = await rpc("getTransaction", [s.signature, { encoding: "jsonParsed", maxSupportedTransactionVersion: 0 }]); const r = parseTx(tx, mint); if (r) rows.push(r); }
  return { rows, total: sigs.length, sampled: pick.length }; }
const WC = new Map(); async function wallet(w) { if (WC.has(w)) return WC.get(w); let before, txs = 0, oldest = null, exact = false;
  for (let p = 0; p < 2; p++) { const page = await rpc("getSignaturesForAddress", [w, { limit: 1000, ...(before ? { before } : {}) }]); if (!page?.length) { exact = true; break; } txs += page.length; oldest = page.at(-1); before = oldest.signature; if (page.length < 1000) { exact = true; break; } }
  let funder = null; if (exact && oldest) { const tx = await rpc("getTransaction", [oldest.signature, { encoding: "jsonParsed", maxSupportedTransactionVersion: 0 }]); const ixs = [...(tx?.transaction?.message?.instructions || []), ...(tx?.meta?.innerInstructions || []).flatMap((x) => x.instructions || [])];
    funder = ixs.find((ix) => ix.program === "system" && /transfer/i.test(ix.parsed?.type || "") && ix.parsed?.info?.destination === w)?.parsed?.info?.source || null; if (!funder) { const k0 = tx?.transaction?.message?.accountKeys?.[0]; const fp = typeof k0 === "string" ? k0 : k0?.pubkey; if (fp && fp !== w) funder = fp; } }
  const o = { txs, exact, firstT: oldest?.blockTime ? oldest.blockTime * 1000 : null, oldestSeenT: oldest?.blockTime ? oldest.blockTime * 1000 : null, funder }; WC.set(w, o); return o; }
async function heldBefore(w, mint, prog, t) { const a = ata(w, mint, prog); if (!a) return null; const s = await rpc("getSignaturesForAddress", [a, { limit: 1000 }]); if (!s) return null; if (!s.length) return 0; return s.some((x) => (x.blockTime || 0) * 1000 < t) ? 1 : (s.length === 1000 ? null : 0); }
const SUM = [];
for (const tr of picks) { try {
  const mint = tr.mint, x = tr.high / tr.entry, acct = tr.venue === "amm" ? canonicalPool(mint) : bondingCurve(mint), prog = (await rpc("getAccountInfo", [mint, { encoding: "base64", dataSlice: { offset: 0, length: 0 } }]))?.value?.owner;
  const fillT = tr.fillT || tr.t, start = fillT - 120e3;
  // burst: 2 min before our buy
  const pre = await chainTrades(acct, mint, { before: tr.buySig, fromT: start }, 150);
  // pump: our buy → peak (path log if present, else chain between our buy and our sale)
  let pump = (PATH.get(tr.buySig) || []).filter((r) => r.owner && r.owner !== OURS).map((r) => ({ owner: r.owner, buy: r.buy, sol: r.sol, t: r.t ?? r.ev, price: r.price })), src = "bot trade log";
  if (pump.length < 20 && tr.sellSig) { const c = await chainTrades(acct, mint, { before: tr.sellSig, until: tr.buySig }, 300); pump = c.rows.filter((r) => r.owner !== OURS); src = `chain (${c.sampled} of ${c.total} trades sampled)`; }
  pump.sort((a, b) => a.t - b.t); let peakT = fillT, pk = 0; const px = []; for (const r of pump) { if (!(r.price > 0)) continue; px.push(r.price); if (px.length > 5) px.shift(); const m = [...px].sort((a, b) => a - b)[px.length >> 1]; if (m > pk) { pk = m; peakT = r.t; } }
  const run = pump.filter((r) => r.t <= peakT), agg = new Map(); for (const r of run) { const a = agg.get(r.owner) || { b: 0, s: 0 }; if (r.buy) a.b += r.sol; else a.s += r.sol; agg.set(r.owner, a); }
  const burst = new Map(); for (const r of pre.rows) if (r.buy && r.owner !== OURS) burst.set(r.owner, (burst.get(r.owner) || 0) + r.sol);
  const pumpBuyers = [...agg].filter(([, a]) => a.b > 0).sort((a, b) => b[1].b - a[1].b).slice(0, 50).map(([w, a]) => [w, a.b]);
  const all = new Map([...burst].map(([w, s]) => [w, { burst: s, pump: 0 }])); for (const [w, s] of pumpBuyers) { const o = all.get(w) || { burst: 0, pump: 0 }; o.pump = s; all.set(w, o); }
  for (const [w, o] of all) { o.held = await heldBefore(w, mint, prog, start); const wi = await wallet(w); o.funder = wi.funder; o.exact = wi.exact; o.ageD = wi.exact && wi.firstT ? (start - wi.firstT) / 864e5 : null; o.busy = !wi.exact; }
  const fan = new Map(); for (const [w, o] of all) if (o.funder) fan.set(o.funder, (fan.get(o.funder) || 0) + 1); const ws = new Set(all.keys());
  for (const [w, o] of all) { const f = o.funder, hubby = f && fan.get(f) >= 10; o.conn = !!((f && !hubby && fan.get(f) > 1) || (f && ws.has(f)) || [...all.values()].some((p) => p.funder === w));
    o.cls = o.held === 1 ? "existing" : o.ageD != null && o.ageD < 1 ? "fresh" : (o.ageD != null && o.ageD >= 1) || o.busy ? "older-new" : "unknown"; }
  const split = (key) => { const g = {}; let tot = 0; for (const [, o] of all) { const s = o[key]; if (!(s > 0)) continue; tot += s; g[o.cls] ??= [0, 0]; g[o.cls][0]++; g[o.cls][1] += s; } const c = [...all.values()].filter((o) => o[key] > 0 && o.conn);
    return { tot, txt: ["existing", "older-new", "fresh", "unknown"].map((k) => `${k} ${g[k]?.[0] || 0} wallets ${tot ? Math.round(100 * (g[k]?.[1] || 0) / tot) : 0}% of SOL`).join(" · ") + ` · CONNECTED ${c.length} wallets ${tot ? Math.round(100 * c.reduce((s, o) => s + o[key], 0) / tot) : 0}% of SOL`, g, connPct: tot ? c.reduce((s, o) => s + o[key], 0) / tot : 0 }; };
  const B = split("burst"), P = split("pump");
  const sellers = [...agg].filter(([, a]) => a.s > 0), soldOld = sellers.filter(([w]) => !(agg.get(w)?.b > 0) && !burst.has(w)).reduce((s, [, a]) => s + a.s, 0), soldRound = sellers.filter(([w]) => agg.get(w)?.b > 0 || burst.has(w)).reduce((s, [, a]) => s + a.s, 0);
  const ageMin = tr.created ? Math.round((fillT - tr.created) / 60e3) : null;
  out(`\n=== ${tr.sym} (${mint}) · best ${x.toFixed(2)}x while held · result ${tr.pnl >= 0 ? "+" : ""}${tr.pnl.toFixed(4)} SOL · sold: ${tr.why}`);
  out(`TIMING: bought ${uk(fillT)} UK · coin age at our buy ${ageMin == null ? "?" : ageMin >= 1440 ? (ageMin / 1440).toFixed(1) + " days" : ageMin >= 60 ? (ageMin / 60).toFixed(1) + " h" : ageMin + " min"} · market cap at our buy ${money(tr.entry)} · peak ${money(tr.high)} at ${uk(peakT)} · ${Math.round((peakT - fillT) / 60e3)} min from our buy to the peak`);
  out(`BURST (2 min before our buy, ${burst.size} buyers, ${B.tot.toFixed(1)} SOL): ${B.txt}`);
  out(`PUMP (our buy → peak, top ${pumpBuyers.length} buyers by SOL of ${[...agg].filter(([, a]) => a.b > 0).length}, ${P.tot.toFixed(1)} SOL; source: ${src}): ${P.txt}`);
  out(`SELLING INTO THE PUMP: ${soldOld.toFixed(1)} SOL by wallets that did not buy in the burst or pump (earlier holders exiting) · ${soldRound.toFixed(1)} SOL by burst/pump buyers taking profit`);
  SUM.push({ sym: tr.sym, x, bought: uk(fillT), ageMin, mcap: money(tr.entry), peakMin: Math.round((peakT - fillT) / 60e3), B, P, soldOld, soldRound, pnl: tr.pnl });
  out(`(rpc calls so far ${calls})`);
} catch (e) { out(`\n=== ${tr.sym}: failed — ${String(e.message || e).slice(0, 100)}`); } }
const pct = (S, k, key) => S[key].tot ? Math.round(100 * (S[key].g[k]?.[1] || 0) / S[key].tot) : 0;
out(`\nSUMMARY (share of buying SOL) — coin | x | bought UK | coin age | mcap at buy | min to peak | BURST existing/older-new/fresh/connected | PUMP existing/older-new/fresh/connected | sold by earlier holders | result`);
for (const s of SUM) out(`${s.sym} | ${s.x.toFixed(1)}x | ${s.bought} | ${s.ageMin >= 1440 ? (s.ageMin / 1440).toFixed(1) + "d" : s.ageMin >= 60 ? (s.ageMin / 60).toFixed(1) + "h" : s.ageMin + "m"} | ${s.mcap} | ${s.peakMin} | ${pct(s, "existing", "B")}/${pct(s, "older-new", "B")}/${pct(s, "fresh", "B")}/${Math.round(100 * s.B.connPct)} | ${pct(s, "existing", "P")}/${pct(s, "older-new", "P")}/${pct(s, "fresh", "P")}/${Math.round(100 * s.P.connPct)} | ${s.soldOld.toFixed(1)} SOL | ${s.pnl >= 0 ? "+" : ""}${s.pnl.toFixed(3)}`);
out(`\nDONE ${new Date().toISOString()} · rpc calls ${calls}`);
setTimeout(() => process.exit(0), 500);
