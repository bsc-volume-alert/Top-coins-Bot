// READ-ONLY (10 Dec 2026, owner's go ~17:30 UK — "double check on him … over a longer time"): FLIPSKI77 (CyaE1Vxv…) OVER N DAYS.
// (1) Every coin he bought (own-signed trades only): first buy in exact chain order, SOL in → out, result, by UK day and by entry age.
// (2) WHO CREATED each coin (fee payer of the mint's first transaction) — repeat creators, on which days, his result on each, and whether
//     the creator mix changes every few days.
// (3) WHO BOUGHT BEFORE HIM on each coin (signed buys from the coin's first transaction up to his first buy) — repeat wallets, per day,
//     first half vs second half of the window, lead in slots; a quick reverse check on the top ones (of THEIR coins in the last 24 h, how
//     many were his).
// (4) Cross-check with the Jack Duval study (reports/books/JACKDUVAL.md): Jack's public wallet, his 7 bundle wallets and launchers — do
//     they create or front-run flipski's coins? Money links: plain SOL transfers between flipski and any creator / pre-buyer.
// Helius getTransactionsForAddress, full detail, successful only. Key from /root/older/.env — never printed.
// usage: node fl_study.mjs <database (unused)> [days = 14]
import { readFileSync } from "node:fs";
let key = null; try { const m = readFileSync("/root/older/.env", "utf8").match(/^\s*HELIUS_API_KEY\s*=\s*["']?([^"'\s#]+)/m); if (m) key = m[1]; } catch {}
const RPC = "https://mainnet.helius-rpc.com/?api-key=" + key, a = process.argv.slice(2), DAYS = Number(a.find((x) => /^\d+(\.\d+)?$/.test(x)) || 14);
const W = "CyaE1VxvBrahnPWkqm5VsdCvyS2QmNht2UFrKJHga54o", WSOL = "So11111111111111111111111111111111111111112";
const NOW = Math.floor(Date.now() / 1000), FROM = NOW - Math.round(DAYS * 86400), MID = Math.round((FROM + NOW) / 2), T0 = Date.now(), el = () => (Date.now() - T0) / 60e3;
const STABLE = new Set(["EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB"]);
const KNOWN = { BAr5csYtpWoNpwhUjixX7ZPHXkUciFZzjBp9uNxZXJPh: "JACK public", HSeCG7T2KCTuVAARGXZuxBNZg6pas1EdJdjn7Xyy1ENB: "JACK-bundle A1", "6QGRJVuAGg9AGLLSf5HvFd7KCYV1Hfb43xkGjo8eHcYx": "JACK-bundle A2",
  ENGkTtUanFtqD5avHk5jJARwZNz5DX1AZ8TGQqASw8CT: "JACK-bundle A3", "5m1GCXJqvYv9wC5qf8njetG39pBwCSTb11XwY3sQkW7a": "JACK-bundle A4", HUVgCACkyBREwS2NcCWKvPHiMEX6ifV4SQ27QGjK1qV4: "JACK-bundle B1",
  ENmPKafBRwEkXoApr3zDoZMbr3LQmo1DigxX8ib9ynHS: "JACK-bundle B2", BUNCsjq3mTPho1cnBqsz8F3tZNRewhJft5oD38m1rsEP: "JACK-bundle B3", DHr6UAXDTjY7rwdqWZy6c6mPWzeHs94btnbbNQ3v1qRr: "JACK launcher DHr6",
  "55zWLAZpsDUxGHRv1DifTUz6yBb4ZBWzJnoZRLMys6Af": "JACK launcher 55zW", "8KqruPiEAxr8prTSVkP14XG95WAVwpgey1nndpZEY4wW": "JACK launcher 8Kqr", gP9rFwXWk6imyzeCQ3HGFjSUam1H7aMrmrUBJU46PwH: "JACK launcher gP9r",
  "8YcbyX92UHTU23HZv3ccP9o13qibErQkKaUjoxqxd7SJ": "creator 8Ycb (6 Dec)", haqq6qnVBCZt97amh9VUFZRFCkD6NJxoYifacCuqqqq: "mass sniper haqq" };
const kn = (w) => (KNOWN[w] ? ` [${KNOWN[w]}]` : "");
let calls = 0, rows = 0; const rpc = async (method, params) => { for (let i = 0; i < 5; i++) { calls++; try { const r = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) }); if (r.status === 429) { await new Promise((z) => setTimeout(z, 1000 + 500 * i)); continue; } const j = await r.json(); if (j.error) { if (i === 4) console.log("rpc error", method, JSON.stringify(j.error).slice(0, 160)); await new Promise((z) => setTimeout(z, 300)); continue; } return j.result; } catch {} } return null; };
async function pool(items, n, f) { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; await f(items[k], k); } })); }
const UK = (t) => new Date(t * 1000).toLocaleString("en-GB", { timeZone: "Europe/London", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
const DAY = (t) => new Date(t * 1000).toLocaleDateString("en-GB", { timeZone: "Europe/London", day: "numeric", month: "short" });
const med = (v) => { const s = v.filter((x) => x != null && isFinite(x)).sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : null; };
const f = (x, d = 2) => (x == null || !isFinite(x) ? "—" : (x > 0 && d <= 2 && x !== 0 ? "" : "") + x.toFixed(d)), sg = (x, d = 2) => (x == null || !isFinite(x) ? "—" : (x >= 0 ? "+" : "") + x.toFixed(d)), pc = (n, d) => (d ? Math.round((100 * n) / d) + "%" : "—");
const keysOf = (tx) => (tx.transaction?.message?.accountKeys || []).map((k) => (typeof k === "string" ? { pubkey: k, signer: false } : k));

// ---------- 1. his own trades: 12-hour chunks read in parallel ----------
const coins = new Map(), sent = new Map(), got = new Map(); let nTx = 0, signed = 0, multi = 0; const chunkInfo = [];
const addT = (m, k, v, t) => { const x = m.get(k) || m.set(k, { n: 0, sol: 0, t0: t, t1: t }).get(k); x.n++; x.sol += v; x.t0 = Math.min(x.t0, t); x.t1 = Math.max(x.t1, t); };
function own(tx) { const m = tx.meta; if (!m || m.err) return; nTx++; const ks = keysOf(tx), keys = ks.map((k) => k.pubkey), wi = keys.indexOf(W); if (wi < 0 || !ks[wi].signer) return; signed++;
  const allIx = [...(tx.transaction?.message?.instructions || []), ...(m.innerInstructions || []).flatMap((x) => x.instructions || [])];
  for (const ix of allIx) if (ix.program === "system" && ix.parsed?.type === "transfer") { const i = ix.parsed.info, v = Number(i.lamports) / 1e9; if (v >= 0.05) { if (i.source === W) addT(sent, i.destination, v, tx.blockTime); else if (i.destination === W) addT(got, i.source, v, tx.blockTime); } }
  const d = new Map(); for (const b of m.preTokenBalances || []) if (b.owner === W) d.set(b.mint, (d.get(b.mint) || 0) - Number(b.uiTokenAmount.uiAmount || 0)); for (const b of m.postTokenBalances || []) if (b.owner === W) d.set(b.mint, (d.get(b.mint) || 0) + Number(b.uiTokenAmount.uiAmount || 0));
  let sol = (m.postBalances[wi] - m.preBalances[wi]) / 1e9; if (d.has(WSOL)) sol += d.get(WSOL);
  const mv = [...d].filter(([k, v]) => k !== WSOL && !STABLE.has(k) && Math.abs(v) > 1e-9); if (!mv.length) return; if (mv.length !== 1) { multi++; return; }
  const [mint, v] = mv[0], e = { slot: tx.slot, ix: tx.transactionIndex ?? null, t: tx.blockTime, sig: tx.transaction?.signatures?.[0], sol, tok: v };
  e.s = v > 0 && sol < -0.0005 ? "B" : v < 0 && sol > 0.0005 ? "S" : v > 0 ? "in" : "out"; (coins.get(mint) || coins.set(mint, []).get(mint)).push(e); }
const chunks = []; for (let t = FROM; t < NOW; t += 43200) chunks.push([t, Math.min(NOW, t + 43200)]);
await pool(chunks, 10, async ([c0, c1]) => { let tok = null, p = 0, cut = false;
  for (; p < 400; p++) { if (el() > 6) { cut = true; break; }
    const r = await rpc("getTransactionsForAddress", [W, { transactionDetails: "full", limit: 100, sortOrder: "desc", filters: { status: "succeeded", blockTime: { gte: c0, lt: c1 } }, maxSupportedTransactionVersion: 0, encoding: "jsonParsed", ...(tok ? { paginationToken: tok } : {}) }]);
    const d = r?.data || []; rows += d.length; for (const tx of d) own(tx); tok = r?.paginationToken; if (!tok || !d.length) break; }
  chunkInfo.push({ c0, pages: p + 1, cut: cut || p >= 400 }); });
const cutChunks = chunkInfo.filter((c) => c.cut);
console.log(`FLIPSKI77 ${W} — last ${DAYS} days (${UK(FROM)} → ${UK(NOW)} UK). Successful txs read ${nTx}, signed by him ${signed}; ${chunks.length} half-day chunks${cutChunks.length ? `, ${cutChunks.length} NOT fully read (time limit): ` + cutChunks.map((c) => UK(c.c0).slice(0, 13)).join(", ") : ", all fully read"}; multi-token txs skipped ${multi}; ${el().toFixed(1)} min, rpc ${calls}`);

const list = []; for (const [mint, ev] of coins) { ev.sort((x, y) => x.slot - y.slot || (x.ix ?? 0) - (y.ix ?? 0)); const buys = ev.filter((e) => e.s === "B"), sells = ev.filter((e) => e.s === "S"); if (!buys.length) continue;
  const inS = buys.reduce((s, e) => s - e.sol, 0), outS = sells.reduce((s, e) => s + e.sol, 0), inT = buys.reduce((s, e) => s + e.tok, 0), outT = ev.filter((e) => e.tok < 0).reduce((s, e) => s - e.tok, 0);
  const closed = inT > 0 && outT >= 0.98 * inT; list.push({ mint, first: buys[0], buys, sells, inS, outS, res: outS - inS, closed, hold: sells.length ? sells.at(-1).t - buys[0].t : null, day: DAY(buys[0].t) }); }
list.sort((x, y) => x.first.slot - y.first.slot);
const days = [...new Set(list.map((c) => c.day))];
const sum = (L) => { const c = L.filter((x) => x.closed); return { n: L.length, closed: c.length, won: c.filter((x) => x.res > 0).length, inS: c.reduce((s, x) => s + x.inS, 0), res: c.reduce((s, x) => s + x.res, 0), open: L.length - c.length, openIn: L.filter((x) => !x.closed).reduce((s, x) => s + x.inS, 0) }; };
const line = (L) => { const s = sum(L); return `${s.n} coins · closed ${s.closed}: won ${s.won} (${pc(s.won, s.closed)}) · ${f(s.inS, 1)} SOL in → result ${sg(s.res, 1)} SOL${s.open ? ` · not fully sold ${s.open} (${f(s.openIn, 1)} SOL in)` : ""}`; };
console.log(`\n=== 1. HIS TRADES ===\nALL: ${line(list)}`); for (const d of days) console.log(`  ${d.padEnd(7)} ${line(list.filter((c) => c.day === d))}`);
console.log(`first-buy size median ${f(med(list.map((c) => -c.first.sol)), 2)} SOL · hold (first buy → last sell) median ${med(list.filter((c) => c.closed).map((c) => c.hold))} s`);
const hrs = new Map(); for (const c of list) { const h = Number(new Date(c.first.t * 1000).toLocaleString("en-GB", { timeZone: "Europe/London", hour: "2-digit", hour12: false })) % 24, b = Math.floor(h / 3) * 3; (hrs.get(b) || hrs.set(b, []).get(b)).push(c); }
console.log("by UK hour of first buy: " + [...hrs].sort((x, y) => x[0] - y[0]).map(([h, L]) => { const s = sum(L); return `${String(h).padStart(2, "0")}–${String(h + 3).padStart(2, "0")} ${s.n} coins ${sg(s.res, 1)}`; }).join(" · "));

// ---------- 2+3. each coin from its first transaction up to his first buy ----------
function trades(tx, mint) { const m = tx.meta, ks = keysOf(tx), keys = ks.map((k) => k.pubkey), sig = new Set(ks.filter((k) => k.signer).map((k) => k.pubkey)), tk = new Map(), ws = new Map();
  for (const [arr, sgn] of [[m.preTokenBalances || [], -1], [m.postTokenBalances || [], 1]]) for (const b of arr) { const v = sgn * Number(b.uiTokenAmount.uiAmount || 0); if (b.mint === mint) tk.set(b.owner, (tk.get(b.owner) || 0) + v); else if (b.mint === WSOL) ws.set(b.owner, (ws.get(b.owner) || 0) + v); }
  const out = []; for (const [o, d] of tk) { if (Math.abs(d) < 1e-9) continue; const i = keys.indexOf(o); const sol = (i >= 0 ? (m.postBalances[i] - m.preBalances[i]) / 1e9 : 0) + (ws.get(o) || 0); out.push({ o, d, sol, signer: sig.has(o) }); } return out; }
const order = list.map((_, i) => i).sort((x, y) => ((x * 7919) % 1009) - ((y * 7919) % 1009)); let done = 0, incomplete = 0, noTx = 0, timeCut = 0;
await pool(order, 12, async (i) => { const c = list[i]; if (el() > 11.5) { timeCut++; return; } let tok = null, reached = false, firstTx = null; c.pre = new Map(); c.preSold = new Set();
  for (let p = 0; p < 4 && !reached; p++) { const r = await rpc("getTransactionsForAddress", [c.mint, { transactionDetails: "full", limit: 100, sortOrder: "asc", filters: { status: "succeeded" }, maxSupportedTransactionVersion: 0, encoding: "jsonParsed", ...(tok ? { paginationToken: tok } : {}) }]);
    const d = r?.data || []; rows += d.length; if (!d.length) break;
    for (const tx of d) { if (!firstTx) { firstTx = tx; const k0 = keysOf(tx)[0]?.pubkey; c.creator = k0; c.createT = tx.blockTime; c.createSlot = tx.slot; const dv = trades(tx, c.mint).find((x) => x.o === k0); c.devSol = dv && dv.sol < 0 ? -dv.sol : 0; }
      const ix = tx.transactionIndex ?? null; if (tx.slot > c.first.slot || (tx.slot === c.first.slot && (tx.transaction?.signatures?.[0] === c.first.sig || (ix != null && c.first.ix != null && ix >= c.first.ix)))) { reached = true; break; }
      for (const x of trades(tx, c.mint)) { if (!x.signer || x.o === W) continue; if (x.d > 0 && x.sol < -0.0005) { if (!c.pre.has(x.o)) c.pre.set(x.o, { slot: tx.slot, ix, sol: -x.sol, t: tx.blockTime }); else c.pre.get(x.o).sol += -x.sol; } else if (x.d < 0 && x.sol > 0.0005) c.preSold.add(x.o); } }
    tok = r?.paginationToken; if (!tok) { reached = reached || d.length < 100; break; } }
  if (!firstTx) { noTx++; return; } if (!reached) { incomplete++; c.inc = true; } c.age = c.first.t - c.createT; c.done = true; done++; });
const D = list.filter((c) => c.done);
console.log(`\ncoins read from launch: ${D.length} of ${list.length} (his buy not reached within 400 txs: ${incomplete}; no txs: ${noTx}; skipped for time: ${timeCut}) · ${el().toFixed(1)} min, rpc ${calls}`);
const ab = [[0, 5, "<5 s"], [5, 20, "5–20 s"], [20, 60, "20–60 s"], [60, 300, "1–5 min"], [300, 3600, "5–60 min"], [3600, 1e12, "1 h+"]];
console.log("by coin age at his first buy: " + ab.map(([x, y, l]) => { const L = D.filter((c) => c.age >= x && c.age < y); const s = sum(L); return `${l} ${s.n} (${sg(s.res, 1)}, won ${pc(s.won, s.closed)})`; }).join(" · "));

// creators
console.log(`\n=== 2. CREATORS ===`); const cr = new Map(); for (const c of D) (cr.get(c.creator) || cr.set(c.creator, []).get(c.creator)).push(c);
const rep = [...cr].filter(([, L]) => L.length >= 2).sort((x, y) => y[1].length - x[1].length);
console.log(`${D.length} coins from ${cr.size} different creators · creators with 2+ of his coins: ${rep.length}, covering ${rep.reduce((s, [, L]) => s + L.length, 0)} coins (${pc(rep.reduce((s, [, L]) => s + L.length, 0), D.length)}) · creators seen on 2+ UK days: ${rep.filter(([, L]) => new Set(L.map((c) => c.day)).size >= 2).length} · he created ${cr.get(W)?.length || 0} himself`);
console.log("creator | his coins | UK days (coins) | first → last | his result on them | won | median age at his buy | median dev buy SOL | money link with him");
for (const [w, L] of rep.slice(0, 30)) { const s = sum(L), dd = new Map(); for (const c of L) dd.set(c.day, (dd.get(c.day) || 0) + 1); const ml = [sent.has(w) ? `he sent ${f(sent.get(w).sol, 1)}` : "", got.has(w) ? `he got ${f(got.get(w).sol, 1)}` : ""].filter(Boolean).join(", ") || "none";
  console.log(`${w}${kn(w)} | ${L.length} | ${[...dd].map(([d, n]) => `${d}×${n}`).join(" ")} | ${UK(L[0].first.t).slice(0, 13)} → ${UK(L.at(-1).first.t).slice(0, 13)} | ${sg(s.res, 1)} on ${s.closed} closed | ${s.won} | ${med(L.map((c) => c.age))} s | ${f(med(L.map((c) => c.devSol)), 2)} | ${ml}`); }
console.log("TOP CREATOR PER UK DAY (share of his coins that day): " + days.map((d) => { const m = new Map(); const L = D.filter((c) => c.day === d); for (const c of L) m.set(c.creator, (m.get(c.creator) || 0) + 1); const t = [...m].sort((x, y) => y[1] - x[1])[0]; return t ? `${d} ${t[0].slice(0, 6)} ${t[1]}/${L.length}` : `${d} —`; }).join(" · "));
const singles = D.filter((c) => cr.get(c.creator).length === 1), repC = D.filter((c) => cr.get(c.creator).length >= 2);
console.log(`his result: coins from one-off creators ${line(singles)}\n             coins from repeat creators ${line(repC)}`);

// pre-buyers
console.log(`\n=== 3. WHO BOUGHT BEFORE HIM ===`); const Dc = D.filter((c) => !c.inc), pb = new Map();
for (const c of Dc) { const pre = [...c.pre].sort((x, y) => y[1].slot - x[1].slot || (y[1].ix ?? 0) - (x[1].ix ?? 0)); pre.forEach(([w, b], k) => { if (w === c.creator) return; const x = pb.get(w) || pb.set(w, { n: 0, h: [0, 0], last5: 0, lead: [], sol: [], days: new Map(), launchSlot: 0, sold: 0, res: [] }).get(w);
  x.n++; x.h[c.first.t < MID ? 0 : 1]++; if (k < 5) x.last5++; x.lead.push(c.first.slot - b.slot); x.sol.push(b.sol); x.days.set(c.day, (x.days.get(c.day) || 0) + 1); if (b.slot === c.createSlot) x.launchSlot++; if (c.preSold.has(w)) x.sold++; if (c.closed) x.res.push(c.res); }); }
const nh = [Dc.filter((c) => c.first.t < MID).length, Dc.filter((c) => c.first.t >= MID).length];
console.log(`${Dc.length} complete coins (first half ${nh[0]}, second half ${nh[1]}, split ${UK(MID).slice(0, 13)}) · distinct buyers before him per coin (creator not counted): median ${med(Dc.map((c) => [...c.pre.keys()].filter((w) => w !== c.creator).length))} · wallets seen before him at least once: ${pb.size}`);
const top = [...pb].sort((x, y) => y[1].n - x[1].n).slice(0, 30);
console.log("wallet | ahead on his coins | 1st half / 2nd half | in last 5 before him | UK days (coins) | median lead slots | median SOL | in launch slot | had sold before his buy | his result on those coins");
for (const [w, x] of top) console.log(`${w}${kn(w)} | ${x.n} (${pc(x.n, Dc.length)}) | ${x.h[0]} / ${x.h[1]} | ${x.last5} | ${[...x.days].map(([d, n]) => `${d}×${n}`).join(" ")} | ${med(x.lead)} | ${f(med(x.sol), 2)} | ${x.launchSlot} | ${x.sold} | ${sg(x.res.reduce((s, v) => s + v, 0), 1)} on ${x.res.length}`);
const leads = Dc.flatMap((c) => [...c.pre.values()].map((b) => c.first.slot - b.slot));
console.log(`lead over him (slots, ≈0.4 s each), all pre-buys: 0 ${leads.filter((x) => x === 0).length} · 1–2 ${leads.filter((x) => x >= 1 && x <= 2).length} · 3–5 ${leads.filter((x) => x >= 3 && x <= 5).length} · 6–25 ${leads.filter((x) => x >= 6 && x <= 25).length} · 26+ ${leads.filter((x) => x > 25).length}`);

// known wallets (Jack study)
console.log(`\n=== 4. JACK DUVAL CROSS-CHECK ===`);
for (const [w, l] of Object.entries(KNOWN)) { const asCr = D.filter((c) => c.creator === w).length, ahead = pb.get(w)?.n || 0, money = [sent.has(w) ? `he sent ${f(sent.get(w).sol, 1)} SOL` : "", got.has(w) ? `he got ${f(got.get(w).sol, 1)} SOL` : ""].filter(Boolean).join(", ");
  console.log(`${l.padEnd(22)} ${w.slice(0, 6)}… created ${asCr} of his coins · bought before him on ${ahead} · money link ${money || "none"}`); }
const linked = [...new Set([...cr.keys(), ...top.map(([w]) => w)])].filter((w) => sent.has(w) || got.has(w));
console.log(`creators / top pre-buyers with ANY plain SOL transfer to or from him (≥0.05 SOL): ${linked.length ? linked.map((w) => `${w}${kn(w)}`).join(", ") : "none"}`);
const tl = (m) => [...m].sort((x, y) => y[1].sol - x[1].sol).slice(0, 12).map(([k, x]) => `${k}${kn(k)} ${f(x.sol, 1)} SOL in ${x.n} (${UK(x.t0).slice(0, 13)}${x.n > 1 ? " → " + UK(x.t1).slice(0, 13) : ""})`).join("\n  ");
console.log(`HIS PLAIN SOL TRANSFERS — sent (${sent.size} addresses):\n  ${tl(sent) || "none"}\nreceived (${got.size} addresses):\n  ${tl(got) || "none"}`);

// ---------- 5. quick reverse check on the top pre-buyers (not the mass sniper) ----------
console.log(`\n=== 5. REVERSE CHECK (top pre-buyers: of the coins THEY bought in the last 24 h, how many were his) ===`); const hisMints = new Set(list.map((c) => c.mint)), FROM24 = NOW - 86400;
const rv = top.filter(([w]) => !KNOWN[w]).slice(0, 8);
await pool(rv, 4, async ([w, x]) => { if (el() > 13.5) { console.log(`${w} skipped (time)`); return; } const bought = new Set(); let tok = null, p = 0, cut = false;
  for (; p < 15; p++) { if (el() > 14) { cut = true; break; } const r = await rpc("getTransactionsForAddress", [w, { transactionDetails: "full", limit: 100, sortOrder: "desc", filters: { status: "succeeded", blockTime: { gte: FROM24 } }, maxSupportedTransactionVersion: 0, encoding: "jsonParsed", ...(tok ? { paginationToken: tok } : {}) }]);
    const d = r?.data || []; for (const tx of d) { const ks = keysOf(tx), wi = ks.findIndex((k) => k.pubkey === w); if (wi < 0 || !ks[wi].signer || !tx.meta || tx.meta.err) continue; const dd = new Map(); for (const b of tx.meta.preTokenBalances || []) if (b.owner === w) dd.set(b.mint, (dd.get(b.mint) || 0) - Number(b.uiTokenAmount.uiAmount || 0)); for (const b of tx.meta.postTokenBalances || []) if (b.owner === w) dd.set(b.mint, (dd.get(b.mint) || 0) + Number(b.uiTokenAmount.uiAmount || 0)); for (const [m, v] of dd) if (m !== WSOL && !STABLE.has(m) && v > 0) bought.add(m); }
    tok = r?.paginationToken; if (!tok || !d.length) break; if (p === 14) cut = true; }
  const his = [...bought].filter((m) => hisMints.has(m)).length, his24 = list.filter((c) => c.first.t >= FROM24).length;
  console.log(`${w} | coins it bought in 24 h: ${bought.size}${cut ? "+ (not all read)" : ""} | of those his: ${his} (${pc(his, bought.size)}) | his coins in 24 h: ${his24} | ahead of him overall ${x.n}`); });

console.log(`\nCOIN rows: first buy UK | mint | creator | age s | dev SOL | SOL in → out | result | closed | pre-buyers`);
for (const c of D) console.log(`${UK(c.first.t)} | ${c.mint} | ${c.creator}${kn(c.creator)} | ${c.age} | ${f(c.devSol, 2)} | ${f(c.inS, 2)} → ${f(c.outS, 2)} | ${sg(c.res, 2)} | ${c.closed ? "y" : "n"} | ${c.inc ? "incomplete" : [...c.pre.keys()].filter((w) => w !== c.creator).length}`);
console.log(`\ndone ${el().toFixed(1)} min · rpc calls ${calls} · full rows ${rows}`);
