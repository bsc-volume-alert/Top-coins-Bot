// READ-ONLY FULL BACKFILL (owner 16 Dec 2026 23:55: "do the full one… every coin from 66… same features… top 10 over 14%, bundles over 3%,
// fresh wallet %, holder count, Asian token… get the full analysis, then ChatGPT"). Helius, one coin at a time, resumable.
// Coins: ALL our runners (best ≥2x while held, one trade per coin) + 66 random DEAD (never above 1.2x, lost) + 66 random MIDDLE (1.2–2x).
// Per coin:
//   timing — buy time (UK), coin age, market cap at buy, book, best x, minutes to peak, result, exit reason
//   GMGN at our signal (bot's own snapshot) — top 10 %, bundlers %, holder count, fresh wallets among top holders, snipers %, insiders %
//   Asian token — name/symbol with Chinese / Japanese / Korean characters
//   BURST MAKERS — buyers in the 2 min before our buy (from the chain: every transaction touching the coin's mint, up to 100)
//   MAINTAINERS — buyers in the 5 min after our buy (bot's own trade log; chain if missing)
//   each group's 30 biggest wallets checked on-chain: EXISTING (token account active before the burst) · OLDER-NEW (1 day+ old or 2,000+ txs, never
//   held it) · FRESH (first tx <1 day before) · UNKNOWN · CONNECTED (same first funder as another buyer of this coin — not a hub funding 10+ — or funded
//   one another) · SAME-SLOT (bundle sign) — as wallet counts and % of SOL; plus SOL sold in those 5 min by wallets not seen buying (earlier holders).
// usage: node burst_backfill2.mjs <db> start | show | csv          output: /root/burst/data/backfill2.jsonl
import { readFileSync, appendFileSync, existsSync, mkdirSync, copyFileSync, writeFileSync } from "node:fs"; import { execFileSync } from "node:child_process"; import { fileURLToPath } from "node:url";
const me = fileURLToPath(import.meta.url), cmd = process.argv[3], DATA = "/root/burst/data/", OUT = DATA + "backfill2c.jsonl", LOG = DATA + "backfill2c.log", OURS = "4C5Wc31G4YZiP4TrfhS4kWB6etpVaq3WeqvRiNgN5oy2";
const rdj = (f) => { if (!existsSync(f)) return []; return readFileSync(f, "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean); };
const med = (a) => { const v = a.filter(Number.isFinite).sort((x, y) => x - y); return v.length ? v[v.length >> 1] : NaN; };
if (cmd === "start") { mkdirSync("/root/burst-backfill2", { recursive: true }); copyFileSync(me, "/root/burst-backfill2/bf.mjs"); try { execFileSync("pm2", ["delete", "burst-backfill2"], { stdio: "ignore" }); } catch {}
  console.log(execFileSync("pm2", ["start", "/root/burst-backfill2/bf.mjs", "--name", "burst-backfill2", "--no-autorestart", "--", "x", "run"], { encoding: "utf8" }).slice(-160)); process.exit(0); }
if (cmd === "csv") { const R = rdj(OUT); const pc = (g, k) => g?.pct?.[k] ?? ""; const H = ["group", "ticker", "mint", "buy_utc", "book", "coin_age_min", "mcap_usd_buy", "best_x", "min_to_peak", "pnl_sol", "exit", "asian", "gmgn_top10_pct", "gmgn_bundlers_pct", "gmgn_holders", "gmgn_fresh_top", "gmgn_snipers_pct", "gmgn_insiders_pct",
    ...["burst", "kept"].flatMap((s) => [`${s}_buyers_found`, `${s}_sol`, `${s}_existing_pct`, `${s}_oldernew_pct`, `${s}_fresh_pct`, `${s}_unknown_pct`, `${s}_connected_pct`, `${s}_sameslot_pct`]), "kept_old_holder_sell_sol", "kept_buy_sol_all", "kept_sell_sol_all", "kept_buyers_all"];
  console.log("CSV_START\n" + H.join(","));
  for (const r of R) console.log([r.group, JSON.stringify(r.sym || ""), r.mint, r.buyT ? new Date(r.buyT).toISOString().slice(0, 19) : "", r.book, r.ageMin ?? "", r.mcapUsd ?? "", r.best?.toFixed(2), r.peakMin ?? "", r.pnl?.toFixed(5), JSON.stringify(r.why || ""), r.asian ? 1 : 0, r.g?.top10 ?? "", r.g?.bundlers ?? "", r.g?.holders ?? "", r.g?.freshTop ?? "", r.g?.snipers ?? "", r.g?.insiders ?? "",
    ...["burst", "kept"].flatMap((s) => [r[s]?.n ?? "", r[s]?.sol?.toFixed(2) ?? "", pc(r[s], "existing"), pc(r[s], "oldernew"), pc(r[s], "fresh"), pc(r[s], "unknown"), pc(r[s], "conn"), pc(r[s], "slot")]), r.kept?.oldSell?.toFixed(2) ?? "", r.kept?.buyAll?.toFixed(2) ?? "", r.kept?.sellAll?.toFixed(2) ?? "", r.kept?.buyersAll ?? ""].join(","));
  console.log("CSV_END"); process.exit(0); }
if (cmd === "show") { const R = rdj(OUT); let st = ""; try { st = readFileSync(LOG, "utf8").split("\n").filter(Boolean).slice(-3).join("\n"); } catch {} console.log(`done ${R.length} coins · ` + ["RUNNER", "MIDDLE", "DEAD"].map((g) => `${g} ${R.filter((r) => r.group === g).length}`).join(" · ") + "\n" + st);
  const G = ["RUNNER", "MIDDLE", "DEAD"], col = (f) => G.map((g) => { const v = med(R.filter((r) => r.group === g).map(f)); return Number.isFinite(v) ? (Math.abs(v) >= 100 ? v.toFixed(0) : v.toFixed(1)) : "-"; }).join(" | ");
  console.log("\nMEDIANS — RUNNER | MIDDLE | DEAD");
  for (const [lab, f] of [["coin age (h)", (r) => r.ageMin / 60], ["mcap at buy ($K)", (r) => r.mcapUsd / 1e3], ["GMGN top 10 %", (r) => r.g?.top10], ["GMGN bundlers %", (r) => r.g?.bundlers], ["GMGN holders", (r) => r.g?.holders], ["GMGN fresh among top holders", (r) => r.g?.freshTop], ["GMGN snipers %", (r) => r.g?.snipers],
    ...["burst", "kept"].flatMap((s) => [[`${s}: buyers found`, (r) => r[s]?.n], [`${s}: SOL`, (r) => r[s]?.sol], [`${s}: existing % SOL`, (r) => r[s]?.pct?.existing], [`${s}: older-new % SOL`, (r) => r[s]?.pct?.oldernew], [`${s}: fresh % SOL`, (r) => r[s]?.pct?.fresh], [`${s}: connected % SOL`, (r) => r[s]?.pct?.conn], [`${s}: same-slot % SOL`, (r) => r[s]?.pct?.slot]]),
    ["kept: all buy SOL (5 min)", (r) => r.kept?.buyAll], ["kept: all sell SOL (5 min)", (r) => r.kept?.sellAll], ["kept: old-holder sell SOL", (r) => r.kept?.oldSell], ["kept: all buyers", (r) => r.kept?.buyersAll]]) console.log(`${lab.padEnd(30)} ${col(f)}`);
  const share = (lab, f) => console.log(`${lab.padEnd(40)} ` + G.map((g) => { const a = R.filter((r) => r.group === g), k = a.filter(f).length; return `${g} ${k}/${a.length} (${a.length ? Math.round(100 * k / a.length) : 0}%)`; }).join(" · "));
  console.log("\nSHARES");
  share("GMGN top 10 over 14%", (r) => r.g?.top10 > 14); share("GMGN bundlers over 3%", (r) => r.g?.bundlers > 3); share("Asian token", (r) => r.asian);
  share("burst: existing ≥50% of SOL", (r) => r.burst?.pct?.existing >= 50); share("burst: connected ≥25%", (r) => r.burst?.pct?.conn >= 25); share("burst: fresh ≥20%", (r) => r.burst?.pct?.fresh >= 20);
  share("kept: older-new ≥60% of SOL", (r) => r.kept?.pct?.oldernew >= 60); share("kept: existing ≥50%", (r) => r.kept?.pct?.existing >= 50); share("kept: connected ≥25%", (r) => r.kept?.pct?.conn >= 25); share("kept: 30+ SOL bought in 5 min", (r) => r.kept?.buyAll >= 30);
  process.exit(0); }
if (cmd !== "run") { console.log("usage: start | show | csv"); process.exit(0); }
// ---------------- run ----------------
const log = (s) => appendFileSync(LOG, new Date().toISOString().slice(11, 19) + " " + s + "\n");
const env = (f) => { const o = {}; try { for (const l of readFileSync(f, "utf8").split("\n")) { const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*["']?([^"'\s#]+)/); if (m) o[m[1]] = m[2]; } } catch {} return o; };
const E = { ...env("/root/jd/.env"), ...env("/root/burst/.env") }, RPC = E.BURST_RPC_URL || (E.HELIUS_API_KEY ? "https://mainnet.helius-rpc.com/?api-key=" + E.HELIUS_API_KEY : null), RPS = 3;
let next = 0, calls = 0; const rpc = async (method, params) => { for (let a = 0; a < 4; a++) { const w = next - Date.now(); if (w > 0) await new Promise((r) => setTimeout(r, w)); next = Date.now() + 1000 / RPS; calls++;
  try { const r = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }), signal: AbortSignal.timeout(15000) });
    if (r.status === 429) { log("rate limited — 60 s pause"); await new Promise((x) => setTimeout(x, 60e3)); continue; } const j = await r.json(); if (j.error) { if (/rate|limit/i.test(j.error.message || "")) { await new Promise((x) => setTimeout(x, 60e3)); continue; } return null; } return j.result; } catch { await new Promise((x) => setTimeout(x, 3e3)); } } return null; };
const { onCurve } = await import("/root/burst/pda.mjs"), { unb58, b58 } = await import("/root/burst/jdlive.mjs"), { createHash } = await import("node:crypto"); const isPda = (w) => { try { return !onCurve(unb58(w)); } catch { return false; } };
const ataOf = (owner, mint, prog) => { const pr = unb58("ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL"); for (let bump = 255; bump >= 0; bump--) { const h = createHash("sha256"); for (const s of [unb58(owner), unb58(prog), unb58(mint)]) h.update(s); h.update(Buffer.from([bump])); h.update(pr); h.update(Buffer.from("ProgramDerivedAddress")); const d = h.digest(); if (!onCurve(d)) return b58(d); } return null; };
const T = rdj(DATA + "trades.jsonl").filter((t) => !t.paper && t.entry > 0 && t.buySig && Number.isFinite(t.pnl));
const best = new Map(); for (const t of T) { const x = (t.high || t.entry) / t.entry; t._x = x; const b = best.get(t.mint); if (!b || x > b._x) best.set(t.mint, t); }
const coins = [...best.values()]; let seed = 20261216; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648; const shuffle = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const runners = coins.filter((t) => t._x >= 2).sort((a, b) => b._x - a._x), N = Math.max(66, runners.length);
const dead = shuffle(coins.filter((t) => t._x < 1.2 && t.pnl < 0)).slice(0, N), middle = shuffle(coins.filter((t) => t._x >= 1.2 && t._x < 2)).slice(0, N);
const done = new Set(rdj(OUT).map((r) => r.mint)); const plan = [...runners.map((t) => ["RUNNER", t]), ...dead.map((t) => ["DEAD", t]), ...middle.map((t) => ["MIDDLE", t])].filter(([, t]) => !done.has(t.mint));
log(`plan: ${runners.length} runners, ${dead.length} dead, ${middle.length} middle — ${plan.length} still to do`);
const PATH = new Map(), ids = new Set(plan.map(([, t]) => t.buySig)); for (const l of readFileSync(DATA + "path.jsonl", "utf8").split("\n")) { const i = l.indexOf('"id":"'); if (i < 0) continue; const id = l.slice(i + 6, l.indexOf('"', i + 6)); if (!ids.has(id)) continue; try { const r = JSON.parse(l); (PATH.get(id) || PATH.set(id, []).get(id)).push(r); } catch {} }
const REC = new Map(); { const ms = new Set(plan.map(([, t]) => t.mint)); for (const l of readFileSync(DATA + "record.jsonl", "utf8").split("\n")) { if (!l.includes('"kind":"gmgn"')) continue; const i = l.indexOf('"mint":"'); if (i < 0) continue; const m = l.slice(i + 8, l.indexOf('"', i + 8)); if (!ms.has(m)) continue; try { const r = JSON.parse(l); if (!r.err) (REC.get(m) || REC.set(m, []).get(m)).push(r); } catch {} } }
const parseTx = (tx, mint, slot) => { if (!tx?.meta || tx.meta.err) return null; const keys = tx.transaction.message.accountKeys.map((k) => typeof k === "string" ? k : k.pubkey);
  /* 17 Dec 00:04 fix: the token RECEIVER is the buyer (bots/relayers often pay the fee) — take the non-pool owner whose balance of this coin changed most */
  const d = new Map(); for (const [arr, sg] of [[tx.meta.preTokenBalances, -1], [tx.meta.postTokenBalances, 1]]) for (const b of arr || []) if (b.mint === mint && b.owner) d.set(b.owner, (d.get(b.owner) || 0) + sg * Number(b.uiTokenAmount?.uiAmount || 0));
  let who = null, dTok = 0; for (const [o, v] of d) { if (!v || isPda(o)) continue; if (Math.abs(v) > Math.abs(dTok)) { who = o; dTok = v; } } if (!who) return null;
  const i = keys.indexOf(who), j = i >= 0 ? i : 0, sol = Math.abs((tx.meta.postBalances[j] - tx.meta.preBalances[j]) / 1e9);
  return { owner: who, buy: dTok > 0, sol: sol > 0.0005 ? sol : Math.abs((tx.meta.postBalances[0] - tx.meta.preBalances[0]) / 1e9), t: (tx.blockTime || 0) * 1000, slot }; };
/* 17 Dec 00:12: real swaps only — Helius parsed history (type SWAP); the raw history is flooded with bot transactions that trade nothing */
const HKEY = E.HELIUS_API_KEY || null;
async function chain(mint, before, until, fromT, toT) { const rows = []; let b = before, total = 0;
  for (let p = 0; p < 8 && HKEY; p++) { const w = next - Date.now(); if (w > 0) await new Promise((r) => setTimeout(r, w)); next = Date.now() + 1000 / RPS; calls++;
    let pg = null; try { const r = await fetch(`https://api.helius.xyz/v0/addresses/${mint}/transactions?api-key=${HKEY}&type=SWAP&limit=100${b ? "&before=" + b : ""}${until ? "&until=" + until : ""}`, { signal: AbortSignal.timeout(20000) }); if (r.status === 429) { await new Promise((x) => setTimeout(x, 30e3)); p--; continue; } pg = await r.json(); } catch { pg = null; }
    if (!Array.isArray(pg) || !pg.length) break;
    for (const tx of pg) { const t = (tx.timestamp || 0) * 1000; if (t < fromT || t > toT || tx.transactionError) continue; total++;
      const d = new Map(); for (const tt of tx.tokenTransfers || []) if (tt.mint === mint) { if (tt.toUserAccount && !isPda(tt.toUserAccount)) d.set(tt.toUserAccount, (d.get(tt.toUserAccount) || 0) + Number(tt.tokenAmount || 0)); if (tt.fromUserAccount && !isPda(tt.fromUserAccount)) d.set(tt.fromUserAccount, (d.get(tt.fromUserAccount) || 0) - Number(tt.tokenAmount || 0)); }
      let who = null, dt = 0; for (const [o, v] of d) if (Math.abs(v) > Math.abs(dt)) { who = o; dt = v; } if (!who || who === OURS) continue;
      const nb = (tx.accountData || []).find((a) => a.account === who)?.nativeBalanceChange, wsol = (tx.tokenTransfers || []).filter((x) => x.mint === "So11111111111111111111111111111111111111112" && (x.fromUserAccount === who || x.toUserAccount === who)).reduce((s, x) => s + Number(x.tokenAmount || 0), 0);
      rows.push({ owner: who, buy: dt > 0, sol: Math.max(Math.abs((nb || 0) / 1e9), wsol), t, slot: tx.slot }); }
    b = pg.at(-1).signature; if ((pg.at(-1).timestamp || 0) * 1000 < fromT) break; }
  return { rows, total, sampled: total }; }
const WC = new Map(); async function wallet(w) { if (WC.has(w)) return WC.get(w); let before, oldest = null, exact = false;
  for (let p = 0; p < 2; p++) { const pg = await rpc("getSignaturesForAddress", [w, { limit: 1000, ...(before ? { before } : {}) }]); if (!pg?.length) { exact = true; break; } oldest = pg.at(-1); before = oldest.signature; if (pg.length < 1000) { exact = true; break; } }
  let funder = null; if (exact && oldest) { const tx = await rpc("getTransaction", [oldest.signature, { encoding: "jsonParsed", maxSupportedTransactionVersion: 0 }]); const ixs = [...(tx?.transaction?.message?.instructions || []), ...(tx?.meta?.innerInstructions || []).flatMap((x) => x.instructions || [])];
    funder = ixs.find((ix) => ix.program === "system" && /transfer/i.test(ix.parsed?.type || "") && ix.parsed?.info?.destination === w)?.parsed?.info?.source || null; if (!funder) { const k0 = tx?.transaction?.message?.accountKeys?.[0]; const fp = typeof k0 === "string" ? k0 : k0?.pubkey; if (fp && fp !== w) funder = fp; } }
  const o = { exact, firstT: exact && oldest?.blockTime ? oldest.blockTime * 1000 : null, funder }; WC.set(w, o); if (WC.size > 100000) WC.delete(WC.keys().next().value); return o; }
async function classify(list, mint, prog, refT) { const top = [...list].sort((a, b) => b.sol - a.sol).slice(0, 30), rows = [];
  for (const x of top) { const a = ataOf(x.owner, mint, prog), s = a ? await rpc("getSignaturesForAddress", [a, { limit: 1000 }]) : null, held = !s ? null : s.some((y) => (y.blockTime || 0) * 1000 < refT) ? 1 : s.length === 1000 ? null : 0, wi = await wallet(x.owner), ageD = wi.firstT ? (refT - wi.firstT) / 864e5 : null;
    rows.push({ ...x, funder: wi.funder, cls: held === 1 ? "existing" : ageD != null && ageD < 1 ? "fresh" : (ageD != null && ageD >= 1) || !wi.exact ? "oldernew" : "unknown" }); }
  return rows; }
const summarise = (rows, all) => { const fan = new Map(); for (const o of all) if (o.funder) fan.set(o.funder, (fan.get(o.funder) || 0) + 1); const ws = new Set(all.map((o) => o.owner)), slots = new Map(); for (const o of all) if (o.slot != null) slots.set(o.slot, (slots.get(o.slot) || 0) + 1);
  for (const o of rows) { o.conn = !!((o.funder && fan.get(o.funder) > 1 && fan.get(o.funder) < 10) || (o.funder && ws.has(o.funder)) || all.some((p) => p.funder === o.owner)); o.bslot = o.slot != null && slots.get(o.slot) > 1; }
  const sol = rows.reduce((s, o) => s + o.sol, 0), pct = (f) => sol ? Math.round(100 * rows.filter(f).reduce((s, o) => s + o.sol, 0) / sol) : null;
  return { n: rows.length, sol, pct: { existing: pct((o) => o.cls === "existing"), oldernew: pct((o) => o.cls === "oldernew"), fresh: pct((o) => o.cls === "fresh"), unknown: pct((o) => o.cls === "unknown"), conn: pct((o) => o.conn), slot: pct((o) => o.bslot) } }; };
const asian = (s) => /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af]/.test(s || "");
for (const [group, t] of plan) { try {
  const mint = t.mint, fill = t.fillT || t.t, prog = (await rpc("getAccountInfo", [mint, { encoding: "base64", dataSlice: { offset: 0, length: 0 } }]))?.value?.owner; if (!prog) { log(`${t.sym}: no mint info, skipped`); continue; }
  const pre = await chain(mint, t.buySig, null, fill - 120e3, fill + 2e3);
  let post = (PATH.get(t.buySig) || []).filter((r) => r.owner && r.owner !== OURS && (r.t ?? r.ev) >= fill && (r.t ?? r.ev) <= fill + 300e3).map((r) => ({ owner: r.owner, buy: r.buy, sol: r.sol, t: r.t ?? r.ev, slot: r.slot ?? null })), src = "log";
  if (post.length < 5 && t.sellSig) { const c = await chain(mint, t.sellSig, t.buySig, fill, fill + 300e3); post = c.rows; src = "chain"; }
  const agg = (rows) => { const m = new Map(); for (const r of rows) if (r.buy) { const o = m.get(r.owner) || { owner: r.owner, sol: 0, slot: r.slot, t: r.t }; o.sol += r.sol; m.set(r.owner, o); } return [...m.values()]; };
  const preB = agg(pre.rows), postB = agg(post), refT = fill - 120e3;
  const cb = await classify(preB, mint, prog, refT), ck = await classify(postB, mint, prog, refT), allC = [...cb, ...ck];
  const burst = summarise(cb, allC), kept = summarise(ck, allC), seen = new Set([...preB, ...postB].map((o) => o.owner));
  kept.oldSell = post.filter((r) => !r.buy && !seen.has(r.owner)).reduce((s, r) => s + r.sol, 0); kept.buyAll = post.filter((r) => r.buy).reduce((s, r) => s + r.sol, 0); kept.sellAll = post.filter((r) => !r.buy).reduce((s, r) => s + r.sol, 0); kept.buyersAll = postB.length; kept.src = src; burst.found = preB.length; burst.txs = pre.total;
  const gm = (REC.get(mint) || []).filter((r) => Math.abs(r.t - fill) < 20 * 60e3).sort((a, b) => Math.abs(a.t - fill) - Math.abs(b.t - fill))[0], st = gm?.info?.stat || {}, h = gm?.hold || {};
  const g = gm ? { top10: st.top_10_holder_rate != null ? Math.round(1000 * Number(st.top_10_holder_rate)) / 10 : null, bundlers: st.top_bundler_trader_percentage != null ? Math.round(1000 * Number(st.top_bundler_trader_percentage)) / 10 : null, holders: st.holder_count ?? h.holder_count ?? null, freshTop: h.n_fresh ?? null, snipers: h.sniper ?? null, insiders: h.insider ?? null } : null;
  const P = (PATH.get(t.buySig) || []).filter((r) => (r.t ?? r.ev) >= fill); let pk = 0, pkT = fill; const px = []; for (const r of P) { px.push(r.price); if (px.length > 5) px.shift(); const m = [...px].sort((a, b) => a - b)[px.length >> 1]; if (m > pk) { pk = m; pkT = r.t ?? r.ev; } }
  const row = { group, sym: t.sym, mint, buyT: fill, book: t.signal?.book ?? null, ageMin: t.created ? Math.round((fill - t.created) / 60e3) : null, mcapUsd: Math.round(t.entry * 54), best: t._x, peakMin: Math.round((pkT - fill) / 60e3), pnl: t.pnl, why: t.why, asian: asian((t.sym || "") + (gm?.info?.name || "")), g, burst, kept, calls };
  appendFileSync(OUT, JSON.stringify(row) + "\n"); log(`${group} ${t.sym} ${t._x.toFixed(1)}x done · burst ${preB.length} buyers · kept ${postB.length} · calls ${calls}`);
} catch (e) { log(`${t.sym}: failed ${String(e.message || e).slice(0, 80)}`); } }
log(`ALL DONE · calls ${calls}`); setTimeout(() => process.exit(0), 500);
