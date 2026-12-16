// With strategy enabled, render only live order records. The older age-book layout below
// remains available for saved snapshots that predate per-strategy attribution.
// NEWS-BURST BOOKS — the web page (owner 12 Dec 2026 17:59 UK: "a website with all the new coins that we buy… divided between 0 to 6 hours,
// 6 hours to 24 hours, and 24 hours onwards"). Format copied from the old bot's book page (older/src/page.mjs): same colours and type, one card
// per book with its rule line, four boxes (today · last 6 hours · last 24 hours · total), what is held now, then the trades newest first.
// A book here = the coin's AGE when we bought it. Every number is REAL money: wallet after the sale minus wallet before the buy, all fees inside.
// Pure function: render(state) → HTML. No network, no secrets.
export const BANDS = [["0–6 H", "coins under 6 hours old when we bought"], ["6–24 H", "coins 6 to 24 hours old when we bought"], ["24 H+", "coins a day old or more when we bought — the Punch kind"], ["AGE NOT KNOWN", "the coin's creation time could not be read"]];
export const band = (created, t) => { if (!created || !t) return "AGE NOT KNOWN"; const h = (t - created) / 3600e3; return h < 6 ? "0–6 H" : h < 24 ? "6–24 H" : "24 H+"; };
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const CSS = `:root{--card:rgba(14,10,40,.72);--line:#3a2a6a;--tx:#e9e6ff;--mut:#9a8fd0;--up:#39ff9c;--dn:#ff4d7a;--acc:#4ad8ff;--mag:#ff3ea5;--amb:#ffb84d}
*{box-sizing:border-box}html{background:#071a3f;-webkit-text-size-adjust:100%}body{margin:0;min-height:100vh;width:100%;max-width:100vw;overflow-x:clip;font-variant-numeric:tabular-nums;background:linear-gradient(180deg,#1b0b3a 0%,#2a0f5a 30%,#0e1f5a 70%,#071a3f 100%);color:var(--tx);font:14px/1.45 ui-monospace,'SF Mono',Menlo,Consolas,'Cascadia Mono','JetBrains Mono',monospace}
header{padding:14px 16px;border-bottom:1px solid var(--line);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;position:sticky;top:0;background:rgba(18,10,42,.85);backdrop-filter:blur(8px);z-index:2}
h1{font-size:24px;margin:0;color:var(--mag);letter-spacing:.02em;font-weight:800;text-shadow:0 0 18px rgba(255,62,165,.35)}#sub{font-size:12px;margin-top:2px;color:var(--mut)}
main{padding:12px 16px;max-width:1280px;margin:0 auto}.mut{color:var(--mut)}.up{color:var(--up)}.dn{color:var(--dn)}
.card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:14px;box-shadow:0 0 0 1px rgba(255,62,165,.08),0 10px 30px rgba(0,0,0,.35);margin-bottom:12px}
.rule{font-size:12px;color:var(--mut);min-height:16px;margin:2px 0 6px}
.mode{display:inline-block;padding:2px 9px;border-radius:6px;font-size:11px;font-weight:800;letter-spacing:.08em;margin-left:8px;vertical-align:middle}.mode.sim{background:#ffb84d;color:#1a0f00}.mode.warn{background:#ff4d4d;color:#fff}.mode.live{background:#39ff9c;color:#04140a}
.grid4{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:8px 0 4px}.lab{font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--mut)}.big{font-size:26px;font-weight:800;line-height:1.15;margin:2px 0 0}.big.ok{color:var(--up)}.big.bad{color:var(--dn)}.small{font-size:12px;opacity:.8}
.bookhead{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px}.bookrow{display:flex;align-items:center;gap:6px;flex-wrap:wrap}.rk{color:var(--mut);font-size:12px}
table{width:100%;border-collapse:collapse;font-size:12.5px}th,td{text-align:left;padding:6px 8px;border-bottom:1px solid var(--line);white-space:nowrap}th{color:var(--mag);font-weight:500}
.tbl{overflow-x:auto;-webkit-overflow-scrolling:touch;overscroll-behavior-x:contain;max-width:100%;background:rgba(0,0,0,.18);border:1px solid var(--line);border-radius:10px;margin-top:4px}.tbl.scroll{max-height:46vh;overflow:auto}.tbl.scroll thead th{position:sticky;top:0;background:#1a1040;z-index:1}
.pill{display:inline-block;padding:2px 8px;border-radius:4px;font-weight:700;font-size:12px}.pill.win{background:#5fff87;color:#04140a}.pill.loss{background:#ff5f6f;color:#1a0008}.pill.hold{border:1px solid #5fd7ff;color:#5fd7ff}.pill.na{color:#6c6ca0;border:1px solid #3a3a6a}
a.coin{color:var(--tx);text-decoration:none;border-bottom:1px dotted var(--acc)}.kp{display:flex;gap:6px 16px;flex-wrap:wrap;font-size:12px}.kp b{color:#fff}footer{padding:16px;color:var(--mut);font-size:12px;text-align:center}.lk{font-size:12px;white-space:nowrap}.lk a{color:var(--acc);text-decoration:none;border-bottom:1px dotted var(--acc)}.lk a.x{color:#fff;border-bottom-color:#fff}`;
/** state: { now, trades[], signals[], open, status{armed,paused,bal,dayPnl}, feed{up,lastMsgAgo,swapsMin,lagP95,over500,reconnects,coins}, usd, cfg{stake,buyers,netSol,move,windowS,holdS,stop,dayLoss,maxPerHour}, alerts[], wallet, sample } */
export function render(s) { const now = s.now, usd = s.usd, uk = (t, o) => new Date(t).toLocaleString("en-GB", { timeZone: "Europe/London", hour12: false, ...(o || { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit" }) }), hms = (t) => uk(t, { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  const sl = (x) => (x >= 0 ? "+" : "−") + Math.abs(x).toFixed(4) + " SOL" + (usd ? ` <span class="small mut">(${x >= 0 ? "+" : "−"}$${Math.abs(x * usd).toFixed(2)})</span>` : ""), MC = (cap) => (cap == null || !isFinite(cap) || cap <= 0 ? "—" : usd ? "$" + (cap * usd >= 1e6 ? (cap * usd / 1e6).toFixed(2) + "M" : Math.round(cap * usd / 1000) + "K") : Math.round(cap).toLocaleString("en-GB") + " SOL"), secs = (ms) => (ms == null ? "—" : (ms / 1000).toFixed(1) + " s"), dur = (ms) => (ms == null ? "—" : ms < 120e3 ? (ms / 1000).toFixed(1) + " s" : ms < 7200e3 ? Math.round(ms / 60e3) + " min" : (ms / 3600e3).toFixed(1) + " h"), age = (t) => { if (!t.created) return "?"; const h = (t.t - t.created) / 3600e3; return h < 1 ? Math.round(h * 60) + " min" : h < 48 ? h.toFixed(1) + " h" : Math.round(h / 24) + " days"; };
  const coin = (t) => `<a class="coin" href="https://gmgn.ai/sol/token/${esc(t.mint)}" target="_blank" rel="noopener noreferrer">${esc(t.sym || String(t.mint || "").slice(0, 4) + "…" + String(t.mint || "").slice(-4))}</a>`, links = (t) => `<span class="lk"><a href="https://fomo.family/tokens/solana/${esc(t.mint)}" target="_blank" rel="noopener noreferrer">FOMO</a> · <a href="https://axiom.trade/t/${esc(t.mint)}" target="_blank" rel="noopener noreferrer">Axiom</a> · ${safeSocial(t.twitter) ? `<a class="x" href="${esc(t.twitter)}" target="_blank" rel="noopener noreferrer">X</a>` : `<a href="https://x.com/search?q=${esc(t.mint)}&amp;f=live" target="_blank" rel="noopener noreferrer" title="no X account in the coin's details — searches X for its address">X search</a>`}</span>`, exitTxt = c0 => (c0.holdS ? `sold at ${c0.holdS} s or ` : "no timed sale · ") + (c0.trail ? `sold when the price falls ${Math.round(c0.stop * 100)}% from its highest point since we bought` : `${Math.round(c0.stop * 100)}% stop`), dayStart = Date.parse(new Date(now).toLocaleDateString("en-CA", { timeZone: "Europe/London" }) + "T00:00:00Z"), box = (v) => ({ n: v.length, won: v.filter((t) => t.pnl > 0).length, net: v.reduce((a, t) => a + t.pnl, 0) });
  const cell = (lab, o) => `<div><div class="lab">${lab}</div><div class="big ${o.n ? (o.net >= 0 ? "ok" : "bad") : ""}">${o.n ? sl(o.net) : "—"}</div><div class="small">${o.n} trades${o.n ? " · " + Math.round((100 * o.won) / o.n) + "% won" : ""}</div></div>`;
  const boardCard = () => s.top ? `<div class="card"><div class="bookhead"><div class="bookrow"><b style="font-size:16px">BUSIEST COINS — LAST 30 MINUTES</b><span class="mode sim">DISPLAY ONLY</span></div><span class="mut small">from the trades the bot reads · pump.fun + PumpSwap · SOL-priced trades of 0.05 SOL or more</span></div><div class="rule">Ranked by SOL traded. The list does not trigger orders.</div>${s.top.length ? `<div class="tbl"><table><tr><th>#</th><th>coin</th><th>links</th><th>coin's age</th><th>SOL traded, 30 min</th><th>last 5 min</th><th>net buying, 5 min</th><th>buyers</th><th>trades</th><th>price, 30 min</th><th>market cap</th><th>where</th></tr>${s.top.map((x, i) => `<tr><td class="mut">${i + 1}</td><td>${coin(x)}</td><td>${links(x)}</td><td>${x.created ? age({ t: now, created: x.created }) : "?"}</td><td><b>${x.vol.toFixed(0)}</b></td><td>${x.vol5.toFixed(0)}</td><td class="${x.net5 >= 0 ? "up" : "dn"}">${(x.net5 >= 0 ? "+" : "−") + Math.abs(x.net5).toFixed(0)}</td><td>${x.buyers}</td><td>${x.trades}</td><td class="${x.move >= 0 ? "up" : "dn"}">${(x.move >= 0 ? "+" : "−") + Math.abs(x.move * 100).toFixed(0)}%</td><td>${MC(x.price)}</td><td class="mut">${x.venue === "amm" ? "PumpSwap" : x.venue === "curve" ? "bonding curve" : "—"}</td></tr>`).join("")}</table></div>` : '<div class="small mut" style="margin:6px 0 2px">no trades read yet</div>'}</div>` : "";
  if (s.strategy) return strategyPage(s, { MC, dur, age, coin, links, boardCard });
  const T = s.trades.map((t) => ({ ...t, band: band(t.created, t.fillT ?? t.t) })), st = s.status || {}, f = s.feed || {}, c = s.cfg, mode = st.paused ? `<span class="mode warn">PAUSED</span>` : st.armed ? `<span class="mode live">LIVE</span>` : `<span class="mode sim">WATCHING ONLY</span>`, all = box(T), H = [];
  H.push(`<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>News-burst books</title><style>${CSS}</style><header><div><h1>NEWS-BURST BOOKS</h1><div id=sub>pump.fun + PumpSwap · every coin, any age · real ${c.stake} SOL buys · UK time ${uk(now)}${s.sample ? ' · <b style="color:var(--amb)">SAMPLE DATA — NOT REAL TRADES</b>' : ""}</div></div><div>${mode}</div></header><main>`);
  { const prof = all.net, vsIn = st.bal == null || s.putIn == null ? null : st.bal - s.putIn, today = box(T.filter((t) => t.t >= dayStart)), d = s.data;
    H.push(`<div class="card"><div class="bookhead"><div class="bookrow"><b style="font-size:16px">WALLET &amp; PROFIT</b>${mode}</div><span class="mut small">bot wallet <a class="coin" href="https://solscan.io/account/${esc(s.wallet || "")}" target="_blank" rel="noopener noreferrer">${esc((s.wallet || "").slice(0, 4))}…${esc((s.wallet || "").slice(-4))}</a></span></div><div class="grid4"><div><div class="lab">wallet balance now</div><div class="big">${st.bal == null ? "?" : st.bal.toFixed(4) + " SOL"}</div><div class="small">${usd && st.bal != null ? "$" + (st.bal * usd).toFixed(2) : ""}${s.open ? " · plus the coin held now" : ""}</div></div><div><div class="lab">money put in</div><div class="big">${s.putIn == null ? "?" : s.putIn.toFixed(4) + " SOL"}</div><div class="small">0.5 SOL from the Jack Duval wallet + 1.73 SOL from you, 13 Dec</div></div><div><div class="lab">profit from trades (current rules)</div><div class="big ${all.n ? (prof >= 0 ? "ok" : "bad") : ""}">${all.n ? sl(prof) : "—"}</div><div class="small">${all.n} trades${all.n ? " · " + all.won + " won (" + Math.round((100 * all.won) / all.n) + "%)" : ""} · today ${today.n ? sl(today.net) : "—"}</div></div><div><div class="lab">wallet against money put in</div><div class="big ${vsIn == null ? "" : vsIn >= 0 ? "ok" : "bad"}">${vsIn == null ? "?" : sl(vsIn)}</div><div class="small">everything: trades, fees, failed orders${s.open ? " (a coin is held — its value is not counted yet)" : ""}</div></div></div>${s.archived ? `<div class="small mut" style="margin-top:4px">earlier, before the 30-minute rule (launch coins, ${uk(s.archived.from)}–${hms(s.archived.to)}): ${s.archived.n} trades, ${s.archived.won} won, ${sl(s.archived.net)} — not in the boxes below; it is inside the wallet figures</div>` : ""}${d ? `<div class="kp"><span>feed data today (UTC) <b>${(d.bytes / 1e9).toFixed(1)} GB ≈ $${d.usd.toFixed(2)}</b> of the $${d.cap} daily limit${d.measured ? "" : " (estimated)"}</span>${d.capped ? '<span><b class="dn">LIMIT REACHED — feed closed until midnight UTC</b></span>' : ""}</div>` : ""}</div>`); }
  { const P = (s.paper || []).map((t) => ({ ...t, band: band(t.created, t.fillT ?? t.t) })), po = s.paperOpen; if (false && (P.length || po || !st.armed)) { /* 13 Dec 18:30: owner — paper test card removed from the page */ const pb = box(P), rows = P.slice().sort((x, y) => y.t - x.t).slice(0, 80);
    H.push(`<div class="card" style="border-color:var(--amb)"><div class="bookhead"><div class="bookrow"><b style="font-size:16px">PAPER TEST</b><span class="mode sim">NOT REAL MONEY</span></div><span class="mut small">${P.length} paper trades · ${po ? "1 open" : "none open"}</span></div><div class="rule">while the bot is not armed it trades on paper with the exact same rules: entry = the first trade 0.25 s after the signal (our real buys landed in 0.14–0.28 s), sale = the latest trade 0.3 s after the exit decision, result = 0.05 SOL × price change − 0.0016 SOL fees. Real sales in a crash can land lower than this.</div><div class="grid4">${cell("today (UK)", box(P.filter((t) => t.t >= dayStart)))}${cell("last 6 hours", box(P.filter((t) => t.t >= now - 6 * 3600e3)))}${cell("last 24 hours", box(P.filter((t) => t.t >= now - 86400e3)))}${cell("total", pb)}</div>${po ? `<div class="lab" style="margin-top:6px">open on paper now</div><div class="tbl"><table><tr><th>coin</th><th>links</th><th>coin's age</th><th>since</th><th>entry (market cap)</th><th>now</th><th>highest</th></tr><tr><td>${coin(po)}</td><td>${links(po)}</td><td>${age({ ...po, t: now })}</td><td>${uk(po.t)}</td><td><b>${MC(po.entry)}</b></td><td>${MC(po.last)}</td><td>${MC(po.high)}</td></tr></table></div>` : ""}${rows.length ? `<div class="lab" style="margin-top:8px">${rows.length} paper trades · newest first</div><div class="tbl scroll"><table><thead><tr><th>coin</th><th>links</th><th>coin's age</th><th>bought → sold</th><th>bought at (market cap)</th><th>highest</th><th>sold at (market cap)</th><th>result</th><th>SOL</th><th>held</th><th>sold because</th></tr></thead><tbody>${rows.map((t) => `<tr><td>${coin(t)}</td><td>${links(t)}</td><td>${age(t)}</td><td>${uk(t.t)} <span class="mut">→</span> ${hms(t.exitT)}</td><td><b>${MC(t.entry)}</b></td><td>${MC(t.high)}</td><td>${MC(t.sellPrice)}</td><td><span class="pill ${t.pnl > 0 ? "win" : "loss"}">${t.pct >= 0 ? "+" : "−"}${Math.abs(t.pct).toFixed(1)}%</span></td><td class="${t.pnl >= 0 ? "up" : "dn"}">${(t.pnl >= 0 ? "+" : "−") + Math.abs(t.pnl).toFixed(5)}</td><td>${dur(t.heldMs)}</td><td>${esc(t.why)}</td></tr>`).join("")}</tbody></table></div>` : '<div class="small mut" style="margin:6px 0 2px">no paper trades yet</div>'}</div>`); } }
  H.push(`<div class="card"><div class="bookhead"><div class="bookrow"><b style="font-size:16px">ALL BOOKS TOGETHER</b>${mode}</div><span class="mut small">wallet ${esc((s.wallet || "").slice(0, 4))}…${esc((s.wallet || "").slice(-4))} holds ${st.bal == null ? "?" : st.bal.toFixed(4)} SOL</span></div>${st.paused ? `<div class="rule" style="color:var(--dn)"><b>PAUSED:</b> ${esc(st.paused)}</div>` : ""}<div class="grid4">${cell("today (UK)", box(T.filter((t) => t.t >= dayStart)))}${cell("last 6 hours", box(T.filter((t) => t.t >= now - 6 * 3600e3)))}${cell("last 24 hours", box(T.filter((t) => t.t >= now - 86400e3)))}${cell("total", all)}</div>
<div class="kp"><span>feed <b class="${f.up ? "up" : "dn"}">${f.up ? "connected" : "DOWN"}</b></span><span>last data <b>${f.lastMsgAgo == null ? "none yet" : (f.lastMsgAgo / 1000).toFixed(1) + " s ago"}</b></span><span>trades read last minute <b>${f.swapsMin ?? "—"}</b></span><span>feed delay, 95% under <b>${f.lagP95 == null ? "—" : Math.round(f.lagP95) + " ms"}</b></span><span>over half a second late <b>${f.over500 ?? "—"}</b></span><span>reconnects <b>${f.reconnects ?? 0}</b></span><span>coins being watched <b>${f.coins ?? "—"}</b></span><span>independent clock <b class="${f.clock === false ? "dn" : "up"}">${f.clock === false ? "MISSING — buys blocked" : "ok"}</b></span>${f.startingUp ? '<span><b style="color:var(--amb)">warming up — no buys for the first 10 s after a start or reconnect</b></span>' : ""}<span>today's tally for the loss stop <b class="${(st.dayPnl || 0) >= 0 ? "up" : "dn"}">${(st.dayPnl || 0).toFixed(4)} SOL</b> of −${c.dayLoss}</span></div></div>`);
  if (s.alerts?.length) H.push(`<div class="card" style="border-color:var(--dn)"><div class="lab" style="color:var(--dn)">alerts · newest first</div>${s.alerts.slice(-8).reverse().map((a) => `<div class="small"><span class="mut">${uk(a.t)}</span> · ${esc(a.text)}</div>`).join("")}</div>`);
  H.push(boardCard());
  BANDS.forEach(([name, what], i) => { const b = T.filter((t) => t.band === name); if (name === "AGE NOT KNOWN" && !b.length && !(s.opens || (s.open ? [s.open] : [])).some((o) => band(o.created, o.t) === name)) return; const opens = (s.opens || (s.open ? [s.open] : [])).filter((o) => band(o.created, o.t) === name), open = opens[0] || null, sig = (s.signals || []).filter((x) => band(x.created, x.t) === name);
    H.push(`<div class="card"><div class="bookhead"><div class="bookrow"><span class="rk">#${i + 1}</span><b style="font-size:16px">${name}</b>${mode}<span class="mut small"> real fills · ${c.stake} SOL a buy · ${c.trail ? "trailing " : ""}${Math.round(c.stop * 100)}% stop${c.holdS ? " · sold at " + c.holdS + " s" : " · no timed sale"}</span></div><span class="mut small">${sig.length} signals · ${open ? 1 : 0} open · ${b.length} closed</span></div><div class="rule">${what} · only coins ${c.minAgeMin ?? 30}+ minutes old · buy when one coin gets ${c.buyers}+ different buyers, +${c.netSol} SOL net and +${c.move * 100}% inside ${c.windowS} s · ${exitTxt(c)} (until it rises, that is ${Math.round(c.stop * 100)}% under our entry), or after ${c.quietS ?? 60} s with no trades on the coin · the same coin at most ${c.perCoinDay ?? 2} times a day, 30 min after the last sale · up to ${c.slots ?? 10} coins held at once across all books${(name === "6–24 H" ? c.f624 : name === "0–6 H" ? c.f06 : null) ? ((f) => ` · <b>GMGN filter (owner 13 Dec):</b> buys only if top 10 holders hold ${Math.round(f.top10 * 100)}%+, bundlers ${Math.round(f.bundle * 100)}%+ and total fees ${f.fees}+ SOL — skipped if GMGN does not answer`)(name === "6–24 H" ? c.f624 : c.f06) : ""}</div>`);
    H.push(`<div class="grid4">${cell("today (UK)", box(b.filter((t) => t.t >= dayStart)))}${cell("last 6 hours", box(b.filter((t) => t.t >= now - 6 * 3600e3)))}${cell("last 24 hours", box(b.filter((t) => t.t >= now - 86400e3)))}${cell("total", box(b))}</div>`);
    H.push(opens.length ? opens.map((open, oi) => `${oi === 0 ? `<div class="lab" style="margin-top:6px">open now (${opens.length})</div>` : ""}<div class="tbl"><table><tr><th>coin</th><th>links</th><th>coin's age</th><th>bought</th><th>bought at (market cap)</th><th>now</th><th>highest since we bought</th><th>sells below</th><th>state</th></tr><tr><td>${coin(open)}</td><td>${links(open)}</td><td>${age(open)}</td><td>${uk(open.t)} <span class="mut">(${Math.round((now - (open.fillT || open.t)) / 60000)} min ago)</span></td><td><b>${MC(open.entry)}</b></td><td class="${open.last != null && open.entry ? (open.last >= open.entry ? "up" : "dn") : ""}">${MC(open.last)}${open.last != null && open.entry ? ` <span class="small">(${open.last >= open.entry ? "+" : "−"}${Math.abs((open.last / open.entry - 1) * 100).toFixed(0)}%)</span>` : ""}</td><td>${MC(open.high)}</td><td>${open.entry ? MC((c.trail ? Math.max(open.entry, open.high || open.entry) : open.entry) * (1 - c.stop)) : "—"}</td><td><span class="pill hold">${esc(open.state)}</span></td></tr></table></div>`).join("") : `<div class="small mut" style="margin:6px 0 2px">nothing held right now</div>`);
    const rows = b.slice().sort((x, y) => y.t - x.t).slice(0, 120); if (rows.length) H.push(`<div class="lab" style="margin-top:8px">${rows.length} trades · newest first</div><div class="tbl scroll"><table><thead><tr><th>coin</th><th>links</th><th>coin's age</th><th>bought → sold</th><th>bought at (market cap)</th><th>sold at (market cap)</th><th>result</th><th>SOL</th><th>buy → sell</th><th>signal → buy landed</th><th>sold because</th><th>where</th></tr></thead><tbody>${rows.map((t) => `<tr><td>${coin(t)}</td><td>${links(t)}</td><td>${age(t)}</td><td>${uk(t.t)}${t.exitT ? ' <span class="mut">→</span> ' + hms(t.exitT) : ""}</td><td><b>${MC(t.entry)}</b></td><td>${MC(t.sellPrice)}</td><td><span class="pill ${t.pnl > 0 ? "win" : "loss"}">${t.pct >= 0 ? "+" : "−"}${Math.abs(t.pct).toFixed(1)}%</span></td><td class="${t.pnl >= 0 ? "up" : "dn"}">${(t.pnl >= 0 ? "+" : "−") + Math.abs(t.pnl).toFixed(5)}</td><td>${dur(t.heldMs)}</td><td class="mut">${secs(t.landMs)}${t.slotsAfterTrigger != null ? " · " + t.slotsAfterTrigger + " blocks" : ""}</td><td>${esc(t.why)}${t.tries > 1 ? ` <span class="mut">(${t.tries} sell tries)</span>` : ""}</td><td class="mut">${t.venue === "amm" ? "PumpSwap" : t.venue === "curve" ? "bonding curve" : "—"}</td></tr>`).join("")}</tbody></table></div>`); else H.push(`<div class="small mut" style="margin:8px 0 2px">no trades in this book yet</div>`);
    H.push(`</div>`); });
  const miss = (s.signals || []).filter((x) => x.skipped || x.armed === false).slice(-40).reverse(); if (miss.length) H.push(`<div class="card"><div class="bookhead"><b style="font-size:16px">SIGNALS NOT BOUGHT</b><span class="mut small">last ${miss.length} · newest first</span></div><div class="rule">the rule fired but no order went out — and why</div><div class="tbl scroll"><table><thead><tr><th>time</th><th>coin</th><th>links</th><th>book</th><th>price at signal</th><th>buyers</th><th>net SOL</th><th>move</th><th>why not</th></tr></thead><tbody>${miss.map((x) => `<tr><td class="mut">${uk(x.t)}</td><td>${coin(x)}</td><td>${links(x)}</td><td>${band(x.created, x.t)}</td><td>${MC(x.price)}</td><td>${x.buyers}</td><td>${x.net?.toFixed(1)}</td><td>+${Math.round((x.move || 0) * 100)}%</td><td>${esc(x.skipped || (x.armed === false ? "not armed (watching only)" : ""))}</td></tr>`).join("")}</tbody></table></div></div>`);
  H.push(`</main><footer>Results are the wallet's SOL after each sale minus its SOL before the buy — network fees, tips, the 0.5% order fee and failed orders are inside. Market caps are from trade prices${usd ? " at $" + usd.toFixed(0) + " a SOL" : ""}. New buys stop for the day at −${c.dayLoss} SOL and at ${c.maxPerHour} buys an hour. Page updates itself every 1.5 s.</footer><script>/* 13 Dec 18:37 owner: no jumping, update every 1.5 s — swap the content in place, keep every table's scroll position */
(function(){var busy=false;function tick(){if(busy||document.hidden)return;busy=true;fetch(location.href,{cache:"no-store"}).then(function(r){return r.ok?r.text():null}).then(function(t){if(!t)return;var d=new DOMParser().parseFromString(t,"text/html"),m=document.querySelector("main"),nm=d.querySelector("main"),sb=document.getElementById("sub"),ns=d.getElementById("sub");if(!m||!nm)return;var tb=[].map.call(m.querySelectorAll(".tbl"),function(e){return[e.scrollLeft,e.scrollTop]});var y=window.scrollY;m.innerHTML=nm.innerHTML;if(sb&&ns)sb.innerHTML=ns.innerHTML;[].forEach.call(m.querySelectorAll(".tbl"),function(e,i){if(tb[i]){e.scrollLeft=tb[i][0];e.scrollTop=tb[i][1]}});if(Math.abs(window.scrollY-y)>1)window.scrollTo(0,y)}).catch(function(){}).then(function(){busy=false})}setInterval(tick,1500)})();</script>`); return H.join("\n"); }

function safeSocial(value) {
  if (typeof value !== "string" || !value) return false;
  try {
    const u = new URL(value);
    return u.protocol === "https:" && /^(www\.)?(x|twitter)\.com$/.test(u.hostname);
  } catch { return false; }
}

const BOOKS = { momentum: "Momentum", independent: "Independent Growth", classic: "Classic", slow: "Slow climb", momentum5: "Momentum 5" };
const bookName = key => Object.hasOwn(BOOKS, key) ? BOOKS[key] : key ? "Unattributed" : "Classic";
const numeric = Number.isFinite;
const num = (n, places = 0) => numeric(n) ? n.toFixed(places) : "—";
const change = (n, places = 1) => numeric(n) ? (n > 0 ? "+" : n < 0 ? "−" : "") + num(Math.abs(n), places) : "—";
const pct = n => numeric(n) ? num(n * 100, 1).replace(/\.0$/, "") + "%" : "—";
const score = n => numeric(n) ? `<span class="${n > 0 ? "up" : n < 0 ? "dn" : ""}">${change(n, 5)} SOL</span>` : "—";
const bookOf = r => r.signal?.book ?? r.book;
const stamp = r => r.exitT ?? r.fillT ?? r.t;
const realRows = rows => (rows || []).filter(r => r && !r.paper && !r.signal?.paper);
const stats = rows => {
  const priced = rows.filter(r => numeric(r.pnl));
  return {
    net: priced.length ? priced.reduce((sum, r) => sum + r.pnl, 0) : null,
    won: priced.filter(r => r.pnl > 0).length,
    priced: priced.length,
    missing: rows.length - priced.length
  };
};
const STRATEGY_CSS = `
body{--mut:#b7aedb;font-variant-numeric:tabular-nums}
h2,h3,p{margin:0}h2{font-size:17px}h3{font-size:14px}p{margin:6px 0}
header{z-index:4}section{scroll-margin-top:90px}
.name{font-size:20px;color:var(--accent);letter-spacing:-.04em}
.pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.pair article{min-width:0;border-top:3px solid var(--accent)}
@media(min-width:801px){.pair article>p{min-height:3.2em}}
.pair .grid4{grid-template-columns:repeat(2,minmax(0,1fr));gap:12px 8px}
.stat{padding:8px 0;border-top:1px solid var(--line)}
.amount{font-size:clamp(14px,1.65vw,21px);font-weight:700;letter-spacing:-.04em}
.momentum{--accent:var(--acc)}.independent{--accent:#ff94ca}.slow{--accent:#7ee0a1}.momentum5{--accent:#ffb84d}
.booktag{display:inline-block;color:var(--accent,var(--mut));font-weight:bold}
.milestones{display:flex;flex-wrap:wrap;gap:6px 15px;margin-top:6px}
.milestones b{color:var(--accent)}
.caption{font-size:12px;color:var(--mut);line-height:1.6}
.track{display:flex;flex-wrap:wrap;gap:6px 16px;align-items:center}
.track b,.settings b{color:var(--tx)}
.settings{font-size:12px;color:var(--mut);line-height:1.55}
.settings h3{border-top:1px solid var(--line);margin-top:12px;padding-top:10px;color:var(--accent)}
.settings p{margin:5px 0}
.release,.settings,.versions{overflow-wrap:anywhere}
.release summary{margin-top:8px}.release ul{margin:6px 0;padding-left:18px}
.release code{color:var(--acc);font:inherit}
.release .tbl td{white-space:normal;min-width:130px;max-width:400px}
.versions{font-size:12px;color:var(--mut);margin-top:8px}
.versions b{color:var(--tx)}
.classic{--accent:var(--amb)}
.check{display:block;color:var(--amb);font-size:11px}
@media(min-width:1100px){.pair{grid-template-columns:repeat(3,minmax(0,1fr))}.pair .amount{font-size:17px}.pair article>p{min-height:4.8em}}
@media(min-width:801px) and (max-width:1099px){.pair .classic{grid-column:1/-1}}
a.jump{color:var(--accent);text-decoration:underline;text-underline-offset:4px}
summary{cursor:pointer;color:var(--acc)}
.tbl td,.tbl th{padding:9px 10px}
.tbl tr:hover{background:#ffffff07}
.tbl th:first-child,.tbl td:first-child{position:sticky;left:0;background:#1a1040}
.tbl.scroll thead th:first-child{z-index:2}
.tbl td:first-child{max-width:180px;overflow:hidden;text-overflow:ellipsis}
.evidence{display:block;width:280px;white-space:normal}
.guard{border-color:var(--amb);color:var(--amb)}
.gmgn{border-top:3px solid var(--amb)}
.gmgn h2,.gmgn .amount{color:var(--amb)}
.gmgn .tbl{margin-top:9px;max-height:460px;overflow:auto}
.gmgn .tbl td{vertical-align:top}
.gmgn .tbl td,.gmgn .tbl th{padding:9px 6px}
.gmgn .tbl th{color:#ff9ad4}
.gmgn .reason{display:block;white-space:normal;min-width:140px;max-width:220px;overflow-wrap:anywhere}
.gmgn .checks{display:flex;gap:6px}
.gmgn .checks span{display:inline-block;padding:2px 5px;background:#ffffff0b;border-radius:4px;font-size:12px}
.gmgn .checks .up{background:#39ff9c18;font-weight:700}
.gmgn-label{display:none}
.gmgn-missing{color:#221605;background:var(--amb);text-decoration:none}
.gmgn-threshold{color:#ddd5ff;border:1px solid #7665bd}
.gmgn-count{display:inline-block;margin-top:6px;font-size:12px}
#gmgn-download{padding:6px 10px;font:inherit;font-size:12px;font-weight:700;color:var(--acc);border:1px solid currentColor;border-radius:6px;background:transparent;cursor:pointer}
#gmgn-download:hover,#gmgn-download:focus-visible{color:#061525;background:var(--acc)}
@media(max-width:800px){
.gmgn table,.gmgn tbody{display:block}
.gmgn thead{position:absolute;clip-path:inset(50%);width:1px;height:1px;overflow:hidden}
.gmgn tr{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));border-bottom:1px solid var(--line);padding:6px}
.gmgn .tbl td,.gmgn .tbl td:first-child{position:static;min-width:0;max-width:none;white-space:normal;overflow-wrap:anywhere;padding:5px 6px;border:0;background:transparent}
.gmgn .tbl td:nth-child(3),.gmgn .tbl td:nth-child(8){grid-column:1/-1}
.gmgn .reason{min-width:0;max-width:none}
.gmgn-label{display:block;font-size:11px;color:var(--mut);margin-bottom:2px}
.gmgn .tbl.scroll{max-height:65vh}
}
.stack{display:block;font-size:12px;color:var(--mut);margin-top:2px}
.note{margin:8px 0 0;color:var(--mut);font-size:12px;overflow-wrap:anywhere}
@media(max-width:800px){.pair{grid-template-columns:1fr;gap:0}header{position:static}main{padding:9px}.card{padding:12px}h1{font-size:19px}.amount{font-size:17px}.name{font-size:18px}.grid4{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:400px){.amount{font-size:15px}.tbl td:first-child{max-width:115px}.grid4{gap:4px}}
`;

function evidence(e) {
  if (!e) return "—";
  if (e.truncated) return "Buyer evidence incomplete";
  const parts = [
    ["Groups", e.groups], ["Established groups", e.establishedGroups], ["Established buyers", e.established],
    ["Linked", e.linked], ["Newly seen", e.newlySeen], ["Unknown", e.unknown],
    ["Funding observed", e.fundingObserved], ["Shared funding", e.fundingLinked], ["Repeated co-buying", e.coBuyLinked],
    ["Net holders", e.holderNet], ["Retained", e.retained], ["Retained established groups", e.establishedRetainedGroups],
    ["Missing balances", e.holderUnknown], ["Largest share", e.largestShare, pct]
  ].filter(([, n]) => numeric(n)).map(([label, n, fmt]) => `${label} ${(fmt || num)(n)}`);
  return parts.length ? `<span class="evidence">${parts.join(" · ")}</span>` : "—";
}
function entryInfo(sig) {
  if (!sig) return "—";
  const trade = [numeric(sig.windowS) && `${sig.windowS} s`, numeric(sig.buyers) && `${sig.buyers} buyers`,
    numeric(sig.net) && `${change(sig.net)} SOL`, numeric(sig.move) && `${change(sig.move * 100)}%`].filter(Boolean);
  const shared = sig.matches?.includes("momentum") && sig.matches?.includes("independent");
  const earlier = sig.book !== "classic" && sig.matches?.includes("classic") && sig.classicStats;
  const classic = earlier ? `<span class="stack">✓ Classic · ${num(earlier.buyers)} buyers · ${change(earlier.net)} SOL · ${pct(earlier.move)}</span>` : "";
  return (trade.join(" · ") || "—") + classic + (shared ? '<span class="stack">Both rules matched · Momentum + Independent Growth</span>' : "");
}
function exitInfo(exit) {
  if (!exit) return "—";
  if (numeric(exit.floorStop)) return [`${pct(exit.floorStop)} fixed stop below our buy, then ${pct(exit.liveStop ?? exit.stop)} trailing once ${exit.trailFrom}x`, numeric(exit.timeMs) && exit.timeMs > 0 && `sold at ${exit.timeMs / 60000} min if never ${exit.timeArm ?? 2}x`, numeric(exit.flowRatio) && exit.flowRatio > 0 && `sold when ${Math.round((exit.flowWinMs ?? 120e3) / 60000)}-min selling is ${Math.round(exit.flowRatio * 100)}%+ over buying`, numeric(exit.quietMs) && exit.quietMs > 0 && `${exit.quietMs / 1000} s quiet exit`].filter(Boolean).join(" · "); /* 15 Dec 15:11 owner */
  return [numeric(exit.stop) && `${pct(exit.stop)} ${exit.trail ? "trailing" : "fixed"} stop`,
    numeric(exit.quietMs) && exit.quietMs > 0 && `${exit.quietMs / 1000} s quiet exit`].filter(Boolean).join(" · ") || "—";
}
function table(headers, rows, empty) {
  if (!rows.length) return `<p class="caption">${empty}</p>`;
  return `<div class="tbl scroll" tabindex="0"><table><thead><tr>${headers.map(h => `<th scope="col">${h}</th>`).join("")}</tr></thead>
    <tbody>${rows.map(cells => `<tr>${cells.map(html => `<td>${html}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
}

const identifier = v => typeof v === "string" && v.trim() ? v : null;
const releaseOf = r => identifier(r.signal?.releaseId ?? r.releaseId);
const ruleOf = r => identifier(r.signal?.ruleId ?? r.ruleId);
const positive = v => numeric(v) && v > 0;
const tokenFormat = new Intl.NumberFormat("en-US", { useGrouping: false, maximumSignificantDigits: 10 });
const token = n => positive(n) ? tokenFormat.format(n / 1e9) : "—";
const entryPrice = r => r.entryFromPrint === false ? "— (signal fallback)" : token(r.entry);
const boughtAt = r => r.fillT ?? r.t;
const createdAt = r => r.created ?? r.signal?.created;
const ageBand = r => band(createdAt(r), boughtAt(r));
const londonDay = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London" });
// The runner also processes orders. Avoid constructing one formatter per cell.
const londonTime = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", hour12: false,
  day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit" });
const activation = t => positive(t) && t < 8.64e15 ? new Date(t).toISOString().slice(0, 19).replace("T", " ") + " UTC" : "—";
const units = (n, divisor = 1) => numeric(n) ? String(n / divisor) : "—";
const slips = a => Array.isArray(a) ? a.filter(numeric).map(x => x + "%").join(" → ") : "—";

// Keep the recorded types in comparisons. A missing setting and an explicit
// null or false have different meanings, and arrays retain their order.
function parameters(rules, prefix = "", out = new Map()) {
  if (rules && typeof rules === "object" && !Array.isArray(rules)) {
    for (const [key, value] of Object.entries(rules)) parameters(value, prefix ? prefix + "." + key : key, out);
  } else if (prefix) out.set(prefix, JSON.stringify(rules));
  return out;
}

function releasePanel(current, history) {
  if (!current) return "";
  const past = history.filter(r => r && r.id !== current.id && (!current.at || r.at <= current.at)).sort((a, b) => b.at - a.at);
  const previous = past[0];
  const label = r => esc(identifier(r.id) ?? "Unlabelled");
  const price = r => positive(r.usd) ? `$${num(r.usd, 2)} per SOL · quoted ${activation(r.usdAt)}` : "Quote unavailable";
  const changes = r => Array.isArray(r.changes) ? r.changes.map(x => esc(x)).join(" · ") : "";
  const before = parameters(previous?.rules), after = parameters(current.rules);
  const fields = [...new Set([...after.keys(), ...before.keys()])];
  const rows = fields.map(k => [esc(k), esc(before.get(k) ?? "—"), esc(after.get(k) ?? "—"),
    !before.size ? "—" : before.get(k) !== after.get(k) ? "Changed" : "Same"]);
  return `<section class="card release" id="release">
    <div class="bookhead"><h2>Current release · ${label(current)}</h2><span class="caption">${activation(current.at)}</span></div>
    <p class="caption">Rules <code>${esc(current.ruleId || "—")}</code> · Commit ${esc(current.sha || "—")} · Deployment SOL/USD · ${price(current)}</p>
    ${changes(current) ? `<p>${changes(current)}</p>` : ""}
    ${rows.length ? `<details id="parameter-history"><summary>${previous ? "Previous vs current parameters · " + label(previous) + " → " + label(current) : "Recorded parameters · no earlier version available"}</summary>
      ${table(["Parameter", "Previous", "Current", "Status"], rows)}</details>` : ""}
    ${past.length ? `<details id="release-history"><summary>Earlier releases · ${past.length}</summary>
      ${table(["Release", "Activated", "Rules", "Commit", "Deployment SOL/USD", "Changes"],
        past.map(r => [label(r), activation(r.at), esc(r.ruleId || "—"), esc(r.sha || "—"), price(r), changes(r)]))}</details>` : ""}
  </section>`;
}

function settings(book, strategy, c) {
  const q = strategy.criteria || {};
  const windows = (book === "classic" ? [{seconds: c.windowS, buyers: c.buyers, netSol: c.netSol, move: c.move}]
    : strategy.windows || []).map(w => `<span><b>${units(w.seconds)} s</b> · ≥ ${units(w.buyers)} buyers · ≥ +${units(w.netSol)} SOL net · ≥ +${pct(w.move)}</span>`).join("");
  const baseline = `<h3>Entry · any one complete window</h3>
    <div class="track">${windows}</div>
    <p>Count distinct buyer addresses and measure price from the first qualifying trade. The trigger must be a buy. Count swaps of at least <b>${units(c.minSol)} SOL</b> on pump.fun or PumpSwap.</p>
    ${book === "classic" ? "<p>Classic has no additional three-second requirement.</p>" :
      `<p><b>Last 3 s</b> · At least ${units(q.buyers3s)} buyers, positive net buying and a price rise are required even for longer windows.</p>`}
    <p><b>Coin age</b> · At least ${units(c.minAgeMin)} minutes. Unknown age blocks entry.</p>
    ${c.f06 ? `<p><b>Under 6 h</b> · GMGN must report top 10 holders ≥ ${pct(c.f06.top10)}, bundlers ≥ ${pct(c.f06.bundle)} and total fees ≥ ${units(c.f06.fees)} SOL. Missing answers block entry.</p>` : ""}
    ${c.f624 ? `<p><b>6–24 h</b> · From 6 to under 24 hours, GMGN must report top 10 holders ≥ ${pct(c.f624.top10)}, bundlers ≥ ${pct(c.f624.bundle)} and total fees ≥ ${units(c.f624.fees)} SOL. Allow up to 1.5 s for an answer, cached for up to 60 s. Missing answers block entry.</p>` : ""}`;
  const extra = book === "independent" ? `<h3>Additional buyer checks</h3>
    <p>Estimated groups must number at least <b>${pct(q.minGroups)}</b> of buyers. No group may buy over <b>${pct(q.maxShare)}</b> of gross SOL buying.</p>
    <p>At least <b>${pct(q.retained)}</b> of buyers must enter from zero and still hold. After subtracting exits to zero, net growth must reach <b>${pct(q.netGrowth)}</b> of buyers. Ambiguous balances or incomplete group analysis block entry.</p>
    <p>At least <b>${units(q.establishedGroups)} groups</b> must each have a retained buyer first observed ≥ ${units(q.establishedMinutes)} min ago with activity on ≥ ${units(q.otherMints)} other coins ≥ ${units(q.priorMinutes)} min ago. Required counts round up.</p>
    <p>Include smaller trades when checking exits to zero. Shared funding and repeated co-buying can link addresses. The feed sees only some accounts and transactions. Groups estimate independent activity and cannot prove identity.</p>` :
    `<p>Buyer links and holder growth do not gate ${bookName(book)}.</p>`;
  const sellWait = numeric(c.retrySellMs) ? ` Retry cycles wait ${c.retrySellMs / 1000} s, then ${c.retrySellMs * 3 / 1000} s, then ${c.retrySellMs * 6 / 1000} s each.` : "";
  return `<div class="settings">${baseline}${extra}
    <h3>Shared wallet limits</h3>
    <p><b>${units(c.stake)} SOL per buy</b> · ${units(c.slots)} slots · One position per coin. Up to ${units(c.maxPerHour)} submissions per rolling hour and ${units(c.perCoinDay)} per coin per UTC day. The ${units(c.cooldownMs, 60000)} min cooldown restarts after a sale.</p>
    <p>At <b>−${units(c.dayLoss)} SOL</b> on the UTC daily tally, new buys stop. Open positions can still lose more. Pending orders and unresolved settlements can block new buys.</p>
    <p>Pause entries after ${units(c.staleMs, 1000)} s of feed silence. Require an independent clock, ${units(c.windowS)} clean seconds after recovery and a signal younger than ${units(c.lateMs, 1000)} s. Build deadline <b>${units(c.entryDeadlineMs)} ms</b> after the GMGN check. That check still counts toward signal age.</p>
    <p>Check the balance before and after unsigned simulation. Keep a <b>${units(c.minBalance)} SOL</b> reserve. Requested buy slippage ${units(c.buySlip)}%.</p>
    <h3>Exit · ${exitInfo(strategy.exit)}</h3>
    <p>Track the highest median of up to five qualifying trades, starting at entry. Wait for three trades after the fill before testing the stop. The quiet exit needs a working feed and no qualifying trade in the coin. No profit target forces a sale.</p>
    <p>Requested sell slippage ${slips(c.sellSlips)}. Retries ${slips(c.retrySlips)}.${sellWait} Execution prices and maximum losses are not guaranteed.</p>
  </div>`;
}

function signalDecision(signal) {
  const missing = identifier(signal.gmgnMissing);
  if (missing) return `<a class="pill gmgn-missing" href="#gmgn-blocked">GMGN missing</a><span class="stack">${esc(missing)}</span>`;
  const reason = signal.skipped || (signal.armed === false ? "Disarmed" : "Signal recorded");
  // These are numeric GMGN refusals returned by the age filter. A timeout,
  // missing field or unrelated wallet refusal must not be counted as one.
  if (/(?:^|filter: )(?:top 10 hold|bundlers|fees) [0-9.]+(?:%| SOL) \(needs /i.test(reason)) {
    return `<span class="pill gmgn-threshold">GMGN threshold failed</span><span class="stack">${esc(reason)}</span>`;
  }
  return esc(reason);
}

const coverage = { watching: "Watching", complete: "Complete", incomplete: "Incomplete", unknown: "Unknown" };
// Truncate to keep an observed 1.499× from displaying as a 1.50× hit.
const multipleFormat = new Intl.NumberFormat("en-GB", {
  minimumFractionDigits: 2, maximumFractionDigits: 2, roundingMode: "trunc"
});
function gmgnPanel(g, { metric, markedCoin, tag, time }) {
  if (!g) return "";
  const entries = Array.isArray(g.rows) ? g.rows.slice(0, 5) : []; /* 14 Dec 00:08: 150 rows made the page 381 KB and crashed the iPad on 1.5 s refreshes — full list stays in the JSON download */
  const headers = ["Coin", "Book", "Why blocked", "Signal · UK", "Signal SOL/token", "Peak · 5 min", "Coverage", "Milestones", "Bought later · UK"];
  const rows = entries.map(r => {
    const status = Object.hasOwn(coverage, r.status) ? r.status : "unknown";
    const observed = t => positive(t) && t >= r.t && t <= r.t + 300000 && (!positive(r.boughtAt) || t < r.boughtAt);
    const peak = positive(r.price) && positive(r.peak) && (r.peakT == null || observed(r.peakT)) ? r.peak / r.price : null;
    // A late fill can invalidate the final high while preserving an earlier 1.5× observation.
    const hit = positive(r.price) && observed(r.hitT);
    const valid = positive(peak);
    const marks = [1.5, 2, 3, 4].map(level => {
      const reached = (valid && peak >= level) || (level === 1.5 && hit);
      const icon = reached ? "✓" : valid && status === "complete" ? "–" : "?";
      return `<span class="${reached ? "up" : "mut"}">${icon} ${level}×</span>`;
    }).join("");
    const mint = String(r.mint || "");
    const short = mint.length > 10 ? mint.slice(0, 4) + "…" + mint.slice(-4) : mint;
    const cells = [
      markedCoin(r) + (r.sym ? `<span class="stack" title="${esc(mint)}">${esc(short)}</span>` : ""),
      r.book ? tag(r.book) : "Unknown",
      `<span class="reason">${esc(identifier(r.reason) || "GMGN data unavailable")}</span>`,
      `<span title="Release ${esc(releaseOf(r) || "—")} · Rules ${esc(ruleOf(r) || "—")}">${time(r.t)}</span>`,
      token(r.price),
      valid ? `<b class="${peak >= 1.5 ? "up" : ""}">${multipleFormat.format(peak)}×</b>` : hit ? "≥1.5×" : "—",
      `<span class="${status === "incomplete" ? "guard" : status === "watching" ? "booktag momentum" : ""}">${coverage[status]}</span>` +
        (r.historical || r.backfilled ? '<span class="stack">Historical</span>' : ""),
      `<div class="checks">${marks}</div>` + (hit ? `<span class="stack">1.5× at ${time(r.hitT)} UK</span>` : ""),
      positive(r.boughtAt) ? `Yes<span class="stack">${time(r.boughtAt)}</span>` : "None recorded"
    ];
    return cells.map((html, i) => `<span class="gmgn-label">${headers[i]}</span>${html}`);
  });
  return `<section class="card gmgn" id="gmgn-blocked">
    <div class="bookhead"><h2>Blocked · GMGN data unavailable</h2><span class="caption">Since current rules began · newest first</span>
      <button type="button" id="gmgn-download">Download all entries (JSON)</button></div>
    ${g.error ? '<p role="alert" class="guard">The GMGN tracker could not read or save all records. Counts and coverage may be incomplete.</p>' : ""}
    <div class="grid4">${metric("Blocked entries", num(g.attempts ?? g.total))}${metric("Distinct coins", num(g.coins))}
      ${metric("Potential runners · 1.5×", num(g.runners), "Distinct coins")}${metric("Bought later", num(g.laterBought), "Distinct coins")}${metric("Unknown or incomplete", num(g.unknown))}</div>
    <p class="caption">Each row is a separate entry blocked by missing GMGN data. Threshold failures are excluded.</p>
    ${g.historical > 0 || entries.some(r => r.historical || r.backfilled) ? '<p class="guard caption">Historical entries came from earlier records. Their five-minute price coverage is unavailable.</p>' : ""}
    ${table(headers, rows, g.error ? "No records available." : "No GMGN data blocks recorded under the current rules.")}
    <p class="note">The peak compares the highest observed median with that signal’s price over the next five minutes. A buy during that window ends the watch early. Each median uses three to five fresh trades of at least 0.05 SOL, excluding this wallet. Each coin reaching 1.5× counts once. Complete coverage requires at least three trades per minute and no feed gaps.</p>
    <p class="note">✓ Observed · – Not observed with complete coverage · ? Still watching or missing data. These price observations do not establish an achievable fill or profit. Showing the 5 most recent entries.</p>
  </section>`;
}

function strategyPage(s, { MC, dur, age, coin, links, boardCard }) {
  const { strategy, status: st = {}, cfg: c = {}, now, feed = {}, data, archived } = s;
  const trades = realRows(s.trades);
  const opens = realRows(s.opens ?? st.opens ?? (s.open || st.open ? [s.open || st.open] : []));
  const signals = realRows(s.signals).sort((a, b) => b.t - a.t);
  const assigned = trades.filter(r => Object.hasOwn(BOOKS, bookOf(r)));
  const legacy = trades.filter(r => !bookOf(r));
  const unknown = trades.filter(r => bookOf(r) && !Object.hasOwn(BOOKS, bookOf(r)));
  const classic = [...legacy, ...assigned.filter(r => bookOf(r) === "classic")];
  const currentRule = identifier(s.release?.ruleId);
  // Never infer a rule from the sale date. An older position can close after deployment.
  const sameRules = r => currentRule ? ruleOf(r) === currentRule
    : s.release ? releaseOf(r) != null && releaseOf(r) === s.release.id : !ruleOf(r) && !releaseOf(r);
  const current = assigned.filter(sameRules);
  const mode = strategy.mode ?? "all";
  const active = key => mode === key || mode === "all" || (mode === "both" && key !== "classic");
  const selected = Object.keys(BOOKS).filter(active).map(bookName).join(" + ") || "Off";
  const time = t => positive(t) && t < 8.64e15 ? londonTime.format(t) : "—";
  const classicMatch = r => (r.signal?.matches ?? r.matches)?.includes("classic") || bookOf(r) === "classic";
  const markedCoin = r => coin(r) + (classicMatch(r) ? '<span class="check">✓ Classic</span>' : "");
  const version = r => `${esc(releaseOf(r) ?? "—")}<span class="stack">${esc(ruleOf(r) ?? "—")}</span>`;
  const tag = key => `<span class="booktag ${Object.hasOwn(BOOKS, key) ? key : ""}">${bookName(key)}</span>`;
  const metric = (label, value, caption = "") => `<div class="stat"><div class="lab">${label}</div><div class="amount">${value}</div><div class="caption">${caption}</div></div>`;
  const result = (label, rows) => {
    const o = stats(rows);
    const info = o.priced ? `${o.won}/${o.priced} won · ${pct(o.won / o.priced)}` : "No results";
    return metric(label, score(o.net), info + (o.missing ? ` · ${o.missing} unresolved` : ""));
  };
  const stale = numeric(c.staleMs) && (feed.lastMsgAgo == null || feed.lastMsgAgo >= c.staleMs);
  const capped = data?.capped || (numeric(data?.cap) && numeric(data?.usd) && data.usd >= data.cap);
  const noEntry = !st.armed ? "Disarmed" : st.paused ? "Paused" : selected === "Off" ? "Strategies off"
    : capped ? "Armed · data limit" : feed.up === false || stale || feed.clock === false ? "Armed · feed blocked"
    : feed.startingUp ? "Armed · warming up"
    : positive(c.dayLoss) && numeric(st.dayPnl) && st.dayPnl <= -c.dayLoss ? "Armed · loss limit" : null;
  const head = `<header><div><h1>NEWS-BURST BOOKS</h1><div id="sub">pump.fun + PumpSwap · UK time ${time(now)}</div></div>
    <div><span class="mode ${noEntry ? "sim" : "live"}">${noEntry ? noEntry.toUpperCase() + " · NO NEW BUYS" : "ARMED · REAL ORDERS"}</span></div></header>`;
  const alerts = (s.alerts || []).slice(-8).reverse().map(a => `<p>${time(a.t)} · ${esc(a.text)}</p>`).join("");
  const closed = stats(current);
  const delta = numeric(st.bal) && numeric(s.putIn) ? st.bal - s.putIn : null;
  const dayUTC = Math.floor(now / 86400e3) * 86400e3;
  const wallet = `<section class="card"><div class="bookhead"><h2>Selected strategies · ${selected}</h2>
    ${s.wallet ? `<a class="coin" href="https://solscan.io/account/${esc(s.wallet)}" target="_blank" rel="noopener noreferrer">Wallet ${esc(s.wallet.slice(0,4))}…${esc(s.wallet.slice(-4))}</a>` : ""}</div>
    <div class="grid4">
    ${metric("Wallet SOL", num(st.bal, 4), `${opens.length}${numeric(s.slots) ? " / " + s.slots : ""} active positions or orders`)}
    ${metric("Cash vs deposits", score(delta), numeric(s.putIn) ? `${num(s.putIn,4)} SOL deposited · excludes tokens held` : "Deposit total unavailable")}
    ${metric("Current rules · closed", score(closed.net), `${current.length} trades · ${closed.missing} unresolved · each fill counted once`)}
    ${metric("Loss tally · UTC", score(st.dayPnl), numeric(c.dayLoss) ? `New buys stop at −${c.dayLoss} SOL` : "Shared wallet")}
    </div>
    <div class="track caption"><span>Stake <b>${num(c.stake ?? st.stake, 3)} SOL</b></span>
    ${numeric(c.minAgeMin) ? `<span>Min age <b>${c.minAgeMin} min</b></span>` : ""}
    ${numeric(c.maxPerHour) ? `<span>Buy limit <b>${c.maxPerHour}/hour</b></span>` : ""}
    ${numeric(c.perCoinDay) ? `<span>Per coin <b>${c.perCoinDay}/day</b></span>` : ""}
    <span>Feed <b>${feed.up ? "connected" : "down"}</b></span>
    <span>Last transaction <b>${numeric(feed.lastMsgAgo) ? dur(feed.lastMsgAgo) + " ago" : "—"}</b></span>
    <span>Slot lag p95 <b>${num(feed.lagP95)} ms</b></span>
    <span>Clock <b>${feed.clock == null ? "—" : feed.clock ? "available" : "missing"}</b></span></div>
    ${data ? `<p class="caption">Feed estimate today (UTC) · ${num(data.bytes / 1e9, 2)} GB · $${num(data.usd, 2)} of $${num(data.cap)}${data.capped ? " · Limit reached" : ""}</p>` : ""}
    <p class="caption">Priority among selected books · Independent Growth → Momentum → Classic. One purchase per trigger. <a class="coin" href="#comparison">Compare matches</a> · <a class="coin" href="#classic-age">Classic age books</a></p>
    ${noEntry ? '<p class="caption">No new purchases. Existing positions remain subject to their exit rules.</p>' : ""}
    ${st.paused ? `<p class="dn">${esc(st.paused)}</p>` : ""}
    ${feed.startingUp || feed.clock === false || !feed.up || stale || capped ? '<p class="guard">Check the feed before relying on prices. Entry checks still apply when armed.</p>' : ""}
    </section>`;
  const milestones = key => {
    const eligible = current.filter(r => bookOf(r) === key && positive(r.entry) && r.entryFromPrint !== false && numeric(r.high));
    const levels = (strategy.levels || []).filter(level => level.book === key).map(l => s.release || assigned.length !== current.length
      ? { ...l, reached: eligible.filter(r => r.high >= l.multiple * r.entry).length, total: eligible.length } : l);
    return levels.length ? `<div class="lab">Price milestones</div><div class="milestones">${levels.map(l =>
      `<span><b>${numeric(l.multiple) ? l.multiple : "—"}×</b> ${num(l.reached)}/${num(l.total)}</span>`).join("")}</div>` : "";
  };
  const summary = key => {
    const rows = current.filter(r => bookOf(r) === key);
    const nOpen = opens.filter(r => bookOf(r) === key).length;
    const nSignals = signals.filter(r => bookOf(r) === key).length;
    const description = key === "classic" ? "The original single-window entry. New strategies have priority when they also qualify." : key === "momentum" ? "Fast burst: 6+ buyers in 3 s, then in 3 s/10 s/30 s/1 min: 10+ buyers, +20 SOL net, +10% price." : key === "slow" ? "Slow climb, coins under 24 h: 3+ buyers in 3 s, then over 5 min: 10+ buyers, +15 SOL net, +10% price." : key === "momentum5" ? "Looser fast burst: 3+ buyers in 3 s, then in 3 s/10 s/30 s/1 min: 5+ buyers, +20 SOL net, +10% price. Lowest priority." :
      "Adds checks for buyer groups and growth in observed holders. Group estimates cannot prove identity.";
    const byAge = BANDS.map(([name]) => {
      const subset = rows.filter(r => ageBand(r) === name);
      if (!subset.length) return "";
      return `<span>${name} · ${subset.length} · ${score(stats(subset).net)}</span>`;
    }).join("");
    return `<article class="card ${key}" id="${key}-summary">
      <div class="bookhead"><h2 class="name">${bookName(key)}</h2><span class="pill ${active(key) ? "hold" : "na"}">${active(key) ? "SELECTED" : "OFF"}</span></div>
      <p class="caption">${description}</p>
      <div class="versions">Current rules · <b>${esc(currentRule ?? "Unversioned")}</b></div>
      <div class="track"><a class="jump" href="#${key}">${rows.length} closed</a> <span>${nOpen} active</span><span>${nSignals} recent signal${nSignals === 1 ? "" : "s"}</span></div>
      ${s.gmgn ? `<a class="jump gmgn-count" href="#gmgn-blocked">${num(s.gmgn.counts?.[key])} blocked · GMGN data unavailable</a>` : ""}
      <div class="grid4">${result("Today · UTC", rows.filter(r => stamp(r) >= dayUTC))}
        ${result("Last 6 hours", rows.filter(r => stamp(r) >= now - 21600e3))}
        ${result("Last 24 hours", rows.filter(r => stamp(r) >= now - 86400e3))}
        ${result("All closed", rows)}</div>${milestones(key)}
      <div class="lab" style="margin-top:6px">Closed results by coin age</div><div class="track caption">${byAge || "No closed trades"}</div>
      ${settings(key, strategy, c)}
      </article>`;
  };
  const rules = `<section class="card"><h2>Reading the results</h2>
    <p class="note">Each fill belongs to the highest priority selected match. ✓ Classic means the original rule matched that trigger. Active orders can predate this version. The three cards use closed trades with the current rule ID, including earlier releases that kept the same settings.</p>
    <p class="note">A milestone counts a median price reaching that multiple of entry before the exit decision. It includes closed trades with a recorded high and excludes signal-price fallbacks. A milestone does not trigger a sale or guarantee a fill.</p>
  </section>`;
  const comparisonLabels = { new: "New · either", classic: "✓ Classic", shared: "Shared · both", newOnly: "New only", classicOnly: "Classic only" };
  const comparisons = new Map((s.comparison || []).map(r => [r.key, r]));
  const comparisonRows = Object.keys(comparisonLabels).filter(k => comparisons.has(k)).map(k => comparisons.get(k)).map(r => [
    comparisonLabels[r.key], num(r.n), num(r.coins), num(r.wins), r.n ? score(r.pnl) : "—",
    num(r.crashes), num(r.clear), num(r.pending), num(r.unknown)
  ]);
  const comparison = `<section class="card" id="comparison"><h2>New strategies vs Classic · current rules</h2>
    <p class="caption">New covers Momentum or Independent Growth. Shared fills appear in both first rows. Do not add those rows. The last three groups are separate. These are results for actual purchases, grouped by rules matched at the same trigger.</p>
    ${table(["Matched", "Trades", "Coins", "Won", "Net SOL", "80% drop", "Clear", "Pending", "Unknown"], comparisonRows, "No comparison data yet.")}
    <p class="note">An 80% drop means the median of up to five qualifying trades, with at least three observations, fell at least 80% below entry within five minutes. It can flag a possible rug but cannot establish fraud. Clear requires a known fill, no feed gaps and at least three qualifying trades each minute without that drop. Pending and unknown are inconclusive.</p></section>`;
  const outcome = r => {
    const id = r.buySig ?? r.id;
    const status = id && s.outcomes && Object.hasOwn(s.outcomes, id) ? s.outcomes[id] : null;
    return status === "crash" ? '<span class="dn">80% drop</span>' : status === "clear" ? "Clear"
      : status === "pending" ? "Pending" : "Unknown";
  };
  const groups = new Map();
  for (const r of assigned.slice().sort((a, b) => stamp(b) - stamp(a))) {
    const id = JSON.stringify([bookOf(r), ruleOf(r), releaseOf(r)]);
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push(r);
  }
  const versions = `<section class="card" id="versions"><h2>Results by release and coin age</h2>
    <p class="caption">Each fill stays with its assigned book and original entry rules. Age is measured at purchase.</p>
    ${table(["Book", "Release / rules", "Closed", "Won", "Net SOL", ...BANDS.map(([name]) => name)],
      [...groups.values()].map(rows => {
        const first = rows[0], total = stats(rows);
        return [tag(bookOf(first)), version(first), num(rows.length), num(total.won), score(total.net),
          ...BANDS.map(([name]) => {
            const subset = rows.filter(r => ageBand(r) === name);
            return subset.length ? `${subset.length} · ${score(stats(subset).net)}` : "—";
          })];
      }), "No closed trades assigned to a version yet.")}
  </section>`;
  const openRows = opens.map(o => {
    const exit = o.exit ?? o.signal?.exit ?? (Object.hasOwn(BOOKS, bookOf(o)) ? strategy.exit : null);
    const stop = exit && numeric(exit.stop) && o.entry > 0 ?
      (exit.trail ? Math.max(o.entry, o.high ?? 0) : o.entry) * (1 - exit.stop) : null;
    // 14 Dec 00:56 owner: simple row — coin with its links underneath, book, entry, now with % (green/red), highest, age at buy, sell.
    const pctOf = (v) => o.entry > 0 && numeric(v) ? (v / o.entry - 1) * 100 : null, pNow = pctOf(o.last), pHigh = pctOf(o.high);
    const col = (p) => p == null ? "" : `<b class="${p >= 0 ? "up" : "dn"}" style="font-size:1.1em">${change(p)}%</b>`;
    void stop;
    return [`${markedCoin(o)}<div class="mut" style="font-size:.85em;margin-top:2px">${links(o)}</div>`, `${tag(bookOf(o))}<div class="mut" style="font-size:.8em">${exitInfo(exit)}</div>`,
      o.entryFromPrint === false ? "—" : MC(o.entry), `${MC(o.last)} ${col(pNow)}`, `${MC(o.high)} ${col(pHigh)}`,
      age({ t: boughtAt(o), created: createdAt(o) }), '<span class="mut" title="Sell button is being added">Sell — coming</span>'];
  });
  const openPanel = `<section class="card" id="active"><h2>Open positions and pending orders · ${opens.length}</h2>
    ${table(["Coin", "Book", "Bought at", "Now", "Highest", "Age at buy", ""],
      openRows, "No open positions or pending orders.")}</section>`;
  const history = (key, records, id = key, title = tag(key) + " · Closed trades · all versions", totals = "") => {
    const shown = records.slice().sort((a, b) => stamp(b) - stamp(a)).slice(0, 120);
    const rows = shown.map(r => [
      markedCoin(r), score(r.pnl), numeric(r.pct) ? change(r.pct) + "%" : "—",
      `${esc(r.why || "—")}${r.tries > 1 ? ` · ${num(r.tries)} attempts` : ""}`,
      dur(r.heldMs), age({ t: boughtAt(r), created: createdAt(r) }), version(r), outcome(r),
      token(r.signal?.price), entryPrice(r), token(r.sellPrice),
      entryInfo(r.signal), time(boughtAt(r)), time(r.exitT),
      r.entryFromPrint === false ? "—" : MC(r.entry), MC(r.sellPrice),
      r.venue === "amm" ? "PumpSwap" : r.venue === "curve" ? "Bonding curve" : "—",
      numeric(r.landMs) ? num(r.landMs) + " ms" : "—", links(r), exitInfo(r.signal?.exit),
      r.pnlFrom === "confirmed receipts" ? "Confirmed receipts" : r.pnlFrom === "transactions" ? "Transactions" : r.pnlFrom === "wallet" ? "Wallet" : "—", evidence(r.signal?.evidence)
    ]);
    return `<section class="card ${key}" id="${id}">
      <div class="bookhead"><h2>${title}</h2><span class="caption">${shown.length} of ${records.length} · latest sales first</span></div>
      ${totals}
      ${table(["Coin", "Net SOL", "Return", "Exit reason", "Held", "Age at buy", "Release / rules", "First 5 min",
        "Signal SOL/token", "Entry SOL/token", "Sale SOL/token", "Signal", "Entry (UK)", "Exit (UK)", "Entry cap", "Exit cap",
        "Venue", "Signal to fill", "Links", "Exit rules", "P&L source", "Buyer evidence"], rows, "No closed trades in this book.")}</section>`;
  };
  const signalRows = signals.slice(0, 60).map(x => [
    markedCoin(x), tag(x.book), signalDecision(x),
    time(x.recv ?? x.t), entryInfo(x), token(x.price), MC(x.price), version(x), evidence(x.evidence), esc(x.independentReasons?.join?.(" · ") || "—"), links(x)
  ]);
  // Preserve the historical bands and their original UK purchase-time periods.
  // The pre-age-filter archive only has aggregate data, so keep it separate.
  const today = londonDay.format(now);
  const legacyStats = rows => `<div class="grid4">
    ${result("Today · UK", rows.filter(r => positive(r.t) && londonDay.format(r.t) === today))}
    ${result("Last 6 hours", rows.filter(r => r.t >= now - 21600e3))}
    ${result("Last 24 hours", rows.filter(r => r.t >= now - 86400e3))}
    ${result("Total", rows)}</div>`;
  const ageBooks = BANDS.map(([name], i) => {
    const subset = legacy.filter(r => ageBand(r) === name);
    const all = classic.filter(r => ageBand(r) === name);
    if (!all.length && name === "AGE NOT KNOWN") return "";
    return history("classic", subset, "legacy-" + i, `Classic · ${name} · earlier trades`,
      legacyStats(subset) + `<p class="caption">Including assigned Classic fills · ${all.length} closed · ${score(stats(all).net)}</p>`);
  }).join("");
  const archive = `<section class="card classic" id="classic-age"><h2>Classic · original age books</h2>
    <p class="caption">The original totals and tables below use earlier purchases, grouped by age at entry and UK purchase time. Combined figures add only fills assigned to Classic, across all versions. Purchases assigned to the two new books never enter these totals.</p>
    <p>Classic and unattributed historical trades · ${legacy.length} closed · ${score(stats(legacy).net)}</p>
    ${legacyStats(legacy)}
    <p>Classic combined · ${classic.length} closed · ${score(stats(classic).net)}</p>
    ${archived ? `<p class="caption">Archived separately · ${time(archived.from)} to ${time(archived.to)} · ${num(archived.n)} trades · ${num(archived.won)} won · ${score(archived.net)}</p>` : ""}
    </section>${ageBooks}${unknown.length ? history("", unknown, "unassigned", "Other book identifiers · excluded from totals") : ""}`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <meta name="referrer" content="no-referrer"><title>News-burst · Real orders</title>
    <style>${CSS}${STRATEGY_CSS}</style></head><body>${head}<main>
    ${alerts ? `<section class="card guard"><h2>Latest alerts</h2>${alerts}</section>` : ""}
    ${wallet}${opens.length ? openPanel : ""}${releasePanel(s.release, s.releases || [])}
    ${gmgnPanel(s.gmgn, { metric, markedCoin, tag, time })}
    <div class="pair">${Object.keys(BOOKS).map(summary).join("")}</div>
    ${rules}${comparison}${versions}${opens.length ? "" : openPanel}
    ${Object.keys(BOOKS).map(key => history(key, assigned.filter(r => bookOf(r) === key))).join("")}
    <section class="card" id="signals"><h2>Recent signals</h2><p class="caption">Only recorded fills count toward trade results. Signals can be skipped or fail.</p>
    ${table(["Coin", "Book", "Decision or reason", "Time (UK)", "Signal", "SOL/token", "Market cap", "Release / rules", "Buyer evidence", "Independent Growth checks missed", "Links"], signalRows, "No recent signals.")}</section>
    ${archive}${boardCard()}</main>
    <footer>Strategy periods use sale time. SOL/token divides the recorded price by one billion. An unavailable trade price is shown as a dash. Results use the recorded SOL profit or loss for each closed trade. The wallet also reflects failed orders and other cash flows. Market caps are estimates from trade prices${numeric(s.usd) ? " at $" + num(s.usd, 2) + " per SOL" : ""}. Refreshes in place every 1.5 seconds.</footer>
    <script type="text/javascript">
    // The controls refresh in place. Keep the page credentials out of the markup.
    document.addEventListener("click", event => {
      if (event.target.closest("#gmgn-download")) location.assign("/gmgn-blocks.json" + location.search);
    });
    // Preserve the scroll positions inside the separate tables and the archive.
    let refreshing = false;
    setInterval(async () => {
      if (refreshing || document.hidden) return;
      refreshing = true;
      try {
        const r = await fetch(location.href, {cache:"no-store",signal:AbortSignal.timeout(10000)});
        if (!r.ok) return;
        const text = await r.text();
        if (text === window.__lastPage) return;
        window.__lastPage = text;
        const next = new DOMParser().parseFromString(text, "text/html");
        if (!next.querySelector("#momentum-summary")) return;
        const y = scrollY;
        const tableKey = el => el.closest("details[id],section[id]")?.id || "board";
        const positions = new Map([...document.querySelectorAll(".tbl")].map(el => [tableKey(el), [el.scrollLeft, el.scrollTop]]));
        document.querySelectorAll("details[open][id]").forEach(el => next.getElementById(el.id)?.setAttribute("open", ""));
        for (const name of ["header","main","footer"]) document.querySelector(name).replaceWith(next.querySelector(name));
        document.querySelectorAll(".tbl").forEach(el => { const at = positions.get(tableKey(el)); if (at) el.scrollTo(...at); });
        scrollTo(0, y);
      } catch {} finally { refreshing = false; }
    }, 1500);
    </script>
    </body></html>`;
}
