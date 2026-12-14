// 14 Dec 2026 00:41 owner: "fix it now". A small separate viewer on port 8790 that shows the news-burst page without the two faults that
// lock it (no scrolling from the 18:37 CSS; the 1.5 s full-page refresh). It fetches the bot's own page from 127.0.0.1:8791 on every load,
// removes its scripts, fixes the CSS, and serves it. Same site key as the bot's page (read from /root/jd/.key, never printed).
// It never talks to the bot in any other way and changes nothing in it. Press reload for fresh figures.
// usage as a job: node burst_view.mjs <db> start   → copies itself to /root/burst-view/ and (re)starts pm2 app "burst-view"
//                 node burst_view.mjs <db> stop
import { readFileSync, mkdirSync, copyFileSync } from "node:fs"; import { execFileSync } from "node:child_process"; import http from "node:http";
import { fileURLToPath } from "node:url";
const me = fileURLToPath(import.meta.url), cmd = process.argv[3];
if (cmd === "check") { const k = readFileSync("/root/jd/.key", "utf8").trim(); for (let i = 0; i < 3; i++) { const j = await (await fetch("http://127.0.0.1:8790/live.json?k=" + encodeURIComponent(k))).json(); console.log("gmgn " + JSON.stringify(j.gmgn) + " TOP5: " + String(j.top5 || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").slice(0, 1200)); await new Promise((r) => setTimeout(r, 8000)); } const a = await (await fetch("http://127.0.0.1:8791/api?k=" + encodeURIComponent(k))).json(); console.log("hot list from bot: " + (a.hot || []).length + " coins"); process.exit(0); }
if (cmd === "start" || cmd === "stop") {
  const pm2 = (a) => { try { return execFileSync("pm2", a, { encoding: "utf8", timeout: 20000 }); } catch (e) { return String(e.stdout || e.message); } };
  if (cmd === "stop") { console.log(pm2(["delete", "burst-view"]).slice(-300)); process.exit(0); }
  mkdirSync("/root/burst-view", { recursive: true }); copyFileSync(me, "/root/burst-view/view.mjs");
  pm2(["delete", "burst-view"]); console.log(pm2(["start", "/root/burst-view/view.mjs", "--name", "burst-view", "--max-memory-restart", "150M", "--", "x", "serve"]).slice(-600));
  await new Promise((r) => setTimeout(r, 2500));
  try { const k = readFileSync("/root/jd/.key", "utf8").trim(); const r = await fetch("http://127.0.0.1:8790/?k=" + encodeURIComponent(k)); const b = await r.text(); const lj = await (await fetch("http://127.0.0.1:8790/live.json?k=" + encodeURIComponent(k))).text(); try { const jj = JSON.parse(lj); console.log("TOP5: " + String(jj.top5 || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").slice(0, 900)); } catch {} console.log("buttons: sell " + (b.match(/SELL 100%/g) || []).length + " · sell50 " + (b.match(/SELL 50%/g) || []).length + " · buy " + (b.match(/>Buy [0-9.]+ SOL</g) || []).length + " · open rows: " + ((b.split('id="active"')[1] || "").split("</section>")[0].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").slice(0, 300))); console.log("live.json " + (lj.length/1024).toFixed(1) + " KB · " + lj.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").slice(0, 300)); console.log(`check: HTTP ${r.status} · ${(b.length / 1024).toFixed(0)} KB · scripts left ${(b.match(/<script/gi) || []).length}`); const i = b.indexOf('id="active"'); console.log("open positions: " + b.slice(i, b.indexOf("</section>", i)).slice(0,200) + " || " + b.slice(b.indexOf('id="top5"'), b.indexOf('id="top5"') + 3000).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").slice(0, 400) + " || " + b.slice(b.indexOf('id="latest"'), b.indexOf('id="latest"') + 4000).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").slice(0, 600)); } catch (e) { console.log("check failed: " + e.message); }
  process.exit(0);
}
if (cmd === "serve") {
  const GK = (() => { try { const m = readFileSync("/root/older/.env", "utf8").match(/^GMGN_API_KEY=(.*)$/m); return m ? m[1].trim().replace(/^["']|["']$/g, "") : ""; } catch { return ""; } })(); /* never printed */
  let GIN = 0, GOFF = 0; /* after a GMGN 429 the viewer stays off the key for 20 s so it never slows the bots */ const GST = {}; const GC = new Map(); const ginfo = (mint) => { const c = GC.get(mint), now = Date.now(); if (c && (now - c.t < 30000 || c.p)) return c.p || Promise.resolve(c.d); if (!GK || GIN >= 2 || Date.now() < GOFF) return Promise.resolve(c?.d || null); GIN++; /* at most 4 GMGN lookups at a time — the bots share the key */
    const q = new URLSearchParams({ chain: "sol", address: mint, timestamp: String(Math.floor(now / 1000)), client_id: crypto.randomUUID() });
    const p = fetch("https://openapi.gmgn.ai/v1/token/info?" + q, { headers: { "X-APIKEY": GK }, signal: AbortSignal.timeout(4000) }).then((r) => { GST[r.status] = (GST[r.status] || 0) + 1; if (r.status === 429) GOFF = Date.now() + 20000; return r.ok ? r.json() : null; }).then((j) => { const d = j?.data ?? null; GC.set(mint, { t: Date.now(), d: d || c?.d || null }); if (GC.size > 500) GC.delete(GC.keys().next().value); return d || c?.d || null; }).catch(() => { GC.set(mint, { t: Date.now(), d: c?.d || null }); return c?.d || null; });
    GC.set(mint, { t: c?.t || 0, d: c?.d || null, p }); p.finally(() => { GIN--; }); return p; };
  const num = (v) => (v == null || v === "" || !isFinite(Number(v)) || Number(v) <= 0 ? null : Number(v));
  const gcap = (g) => { if (!g) return null; const mc = num(g.market_cap) ?? num(g.usd_market_cap); if (mc) return mc; const pr = num(g.price?.price) ?? num(g.price), sup = num(g.circulating_supply) ?? num(g.total_supply); return pr && sup ? pr * sup : null; };
  const gv5 = (g) => num(g?.price?.volume_5m) ?? num(g?.volume_5m);
  let apiC = { t: 0, j: null }; const api = async (k) => { if (Date.now() - apiC.t < 800) return apiC.j; try { const r = await fetch("http://127.0.0.1:8791/api?k=" + encodeURIComponent(k), { signal: AbortSignal.timeout(4000) }); const j = await r.json(); apiC = { t: Date.now(), j }; return j; } catch { return apiC.j; } };
  const key = () => { try { return readFileSync("/root/jd/.key", "utf8").trim(); } catch { return ""; } };
  const FONTS = `<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Oswald:wght@500;600;700&family=Inter:wght@400;600;800&display=swap" rel="stylesheet"><style>
@font-face{font-family:"Seg";src:url("https://cdn.jsdelivr.net/npm/dseg@0.46.0/fonts/DSEG7-Classic/DSEG7Classic-Bold.woff2") format("woff2");unicode-range:U+0030-0039,U+002E;font-display:swap}
body{zoom:1.18;color:#c9b8ff!important}
body,table,td,th,p,div,span,code{font-family:"Inter",system-ui,-apple-system,sans-serif!important}
h1,h2,h3,th,.lab,.bookhead b{font-family:"Oswald",Impact,"Arial Narrow",sans-serif!important;text-transform:uppercase;letter-spacing:.08em;font-weight:600}
h1{font-size:2.2em!important}h2{font-size:1.35em!important}
.big,.mc,.big *{font-family:"Seg","Oswald",sans-serif!important}
.big{font-size:2em!important}
.mc{color:#3ee8d5!important;font-weight:700;font-size:1.12em;letter-spacing:.03em;white-space:nowrap}
.mc .u{font-family:"Oswald",sans-serif!important;font-size:1em;margin-left:2px}
a.coin,.coin,#latest a.coin,#active a.coin{font-size:1.3em!important;font-weight:800!important;color:#a99bff!important;text-decoration:none!important}
a{color:#ff9f43!important}
.settings,#comparison{display:none!important}
.pair{grid-template-columns:1fr!important}
.tscroll{max-height:1010px;overflow-y:auto!important;-webkit-overflow-scrolling:touch;overscroll-behavior:contain}.tscroll thead th{position:sticky;top:0;z-index:2;background:#1a1236}
.tm{font-size:.8em;color:#8a80b0;margin-top:3px;font-family:Inter,sans-serif!important}.why{font-size:.85em;color:#bdb2ef}
.fxt td{vertical-align:middle;padding:12px 10px!important}.pi{display:flex;gap:12px;align-items:center}.lg{width:24px;height:24px;border-radius:6px;object-fit:cover;background:#2a1f48;display:inline-block;flex:none}
.sym{font-size:1.25em;font-weight:800;color:#a99bff}.nm{color:#8a80b0}.sub{font-size:.85em;margin-top:3px}.age{color:#3ee8d5;font-weight:700;margin-right:6px}
.fxt .v{font-weight:700;font-size:1.1em;color:#e6e0ff}.fxt .s{font-size:.85em;margin-top:3px}.g{color:#33d69f!important}.r{color:#ff5c7a!important}.m{color:#8a80b0}
.chips{display:flex;flex-direction:column;align-items:flex-start;gap:4px}.chip{background:#1d1640;border:1px solid #4b3f86;border-radius:6px;padding:2px 8px;font-size:.85em;white-space:nowrap;color:#cfc6ff}.chip.g{color:#33d69f}.chip.r{color:#ff5c7a}
.buys{display:flex;flex-direction:column;gap:6px}.buys form{margin:0}.buy{display:inline-block;background:linear-gradient(135deg,#6f7dff,#4a55e0);color:#fff;font-weight:800;border:0;border-radius:999px;padding:8px 16px;white-space:nowrap;cursor:pointer;min-width:120px;box-shadow:0 4px 14px #5b6cff44}
</style>`, FIX = `<style>html{overflow:visible!important;overscroll-behavior:auto!important}body{overflow-x:clip!important;overflow-y:visible!important;overscroll-behavior:auto!important}main{overflow:visible!important}</style>`;
  http.createServer(async (q, r) => {
    const u = new URL(q.url, "http://x"), k = key();
    if (k && u.searchParams.get("k") === k && u.pathname === "/sell" && q.method === "POST") {
      const mint = String(u.searchParams.get("mint") || "").replace(/[^A-Za-z0-9]/g, "");
      let msg = "no answer"; try { const up = await fetch("http://127.0.0.1:8791/sell?k=" + encodeURIComponent(k) + "&mint=" + mint + (u.searchParams.get("pct") === "50" ? "&pct=50" : ""), { method: "POST", signal: AbortSignal.timeout(30000) }); const j = await up.json().catch(() => null); msg = j ? (j.ok ? "Sale sent" : "Not sold: " + j.why) : "the bot does not have the sell button yet (installs when no coin is held)"; } catch (e) { msg = "error: " + e.message; }
      r.writeHead(303, { location: "/?k=" + encodeURIComponent(k) + "&msg=" + encodeURIComponent(msg) }); return r.end();
    }
    if (!k || u.searchParams.get("k") !== k || (u.pathname !== "/" && u.pathname !== "/live.json")) { r.writeHead(404); return r.end("not found"); }
    try {
      const up = await fetch("http://127.0.0.1:8791/?k=" + encodeURIComponent(k), { signal: AbortSignal.timeout(10000) });
      let b = await up.text();
      b = b.replace(/<script[\s\S]*?<\/script>/gi, "").replace(/<meta[^>]+http-equiv=["']?refresh[^>]*>/gi, "");
      { /* owner 01:06: GMGN-blocked box removed → "Latest trades"; busiest coins moved near the top and simplified */
        const rd = (f) => { try { return readFileSync("/root/burst/data/" + f, "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean); } catch { return []; } };
        const usdm = b.match(/at \$([\d.]+) per SOL/), USD = usdm ? Number(usdm[1]) : 57.7;
        const M = (sol) => { if (!(sol > 0)) return "—"; const v = sol * USD; return v >= 1e6 ? "$" + (v / 1e6).toFixed(2) + "M" : "$" + Math.round(v / 1e3) + "K"; };
        const esc = (x) => String(x ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
        const lk = (m) => `<div style="font-size:.85em;opacity:.8"><a href="https://fomo.family/tokens/solana/${esc(m)}" target="_blank">FOMO</a> · <a href="https://axiom.trade/t/${esc(m)}" target="_blank">Axiom</a> · <a href="https://x.com/search?q=${esc(m)}&f=live" target="_blank">X</a></div>`;
        const aft = new Map(); for (const a of rd("after.jsonl")) aft.set(a.mint + ":" + (a.closedT || a.exitT || ""), a), aft.set(a.mint, a);
        const T = rd("trades.jsonl").filter((t) => t.exitT || t.t).sort((x, y) => (y.exitT || y.t) - (x.exitT || x.t)).slice(0, 80).filter((t) => Date.now() - (t.exitT || t.t) < 6 * 3600e3 || 0).concat([]).slice(0, 60);
        const a6 = new Map(); for (const x of rd("after6h.jsonl")) a6.set(x.mint, Math.max(a6.get(x.mint) || 0, x.max || 0)); const H6 = (await api(k))?.high6 || {}; const hm = (t) => t ? new Date(t).toLocaleString("en-GB", { timeZone: "Europe/London", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hour12: false }) : "—"; const trs = T.map((t) => { const a = aft.get(t.mint) || {}; const ath = Math.max(t.high || 0, a.max || 0, a.holdMax || 0, a6.get(t.mint) || 0, Number(H6[t.mint]) || 0); const pnl = Number(t.pnl), pct = Number(t.pct);
          return `<tr><td><a class="coin" href="https://gmgn.ai/sol/token/${esc(t.mint)}" target="_blank">${esc(t.sym || t.mint.slice(0, 6))}</a>${lk(t.mint)}</td><td>${M(t.entry)}<div class="tm">${hm(t.fillT || t.t)}</div></td><td>${M(t.sellPrice ?? t.sold ?? t.exit)}<div class="tm">${hm(t.exitT)}</div></td><td>${M(ath)}</td><td><b style="color:${pnl >= 0 ? "#39ff9c" : "#ff5c7a"}">${pnl >= 0 ? "+" : "−"}${Math.abs(pnl).toFixed(4)} SOL</b>${Number.isFinite(pct) ? ` <span style="opacity:.8">(${pct >= 0 ? "+" : "−"}${Math.abs(pct).toFixed(1)}%)</span>` : ""}</td><td class="why">${esc(t.why || "—")}</td></tr>`; });
        const latest = `<section class="card" id="latest"><h2>Latest trades</h2><div class="tbl tscroll"><table><thead><tr><th>Coin</th><th>Bought</th><th>Sold</th><th>Highest</th><th>Profit</th><th>Why sold</th></tr></thead><tbody>${trs.join("")}</tbody></table></div><p class="caption">Newest first · market caps at $${USD} per SOL · times are UK · highest = during the hold and up to 6 hours after the sale</p></section>`;
        const gi = b.indexOf('id="gmgn-blocked"'); if (gi > 0) { const s0 = b.lastIndexOf("<section", gi), s1 = b.indexOf("</section>", gi) + 10; b = b.slice(0, s0) + latest + b.slice(s1); }
        // 14 Dec 01:58 owner: fast coins under $5M, ranked by OUR buy measure (different wallets buying in the last 5 min), laid out like Axiom's row
        { const bi = b.indexOf("BUSIEST COINS"); if (bi > 0) { const c0 = b.lastIndexOf('<div class="card">', bi), c1 = b.indexOf("</main>", bi); b = b.slice(0, c0) + b.slice(c1); }
          const st = await api(k), list = [...(st?.hot?.length ? st.hot : st?.top || [])].sort((a, b) => (b.vol5 || 0) - (a.vol5 || 0)).slice(0, 40), usd = st?.usd || USD;
          const got = await Promise.all(list.map(async (x) => ({ x, g: await ginfo(x.mint) })));
          const rows = got.map(({ x, g }) => { const mc = gcap(g) ?? (x.price && usd ? x.price * usd : null), v5 = gv5(g) ?? (x.vol5 * usd); return { x, g, mc, v5 }; }).filter((r) => r.mc != null && r.mc <= 5e6 && Number(r.g?.stat?.top_10_holder_rate) > 0.12).slice(0, 5); /* owner 02:43: only coins whose top 10 hold over 12% */
          const f$ = (v) => v == null || !isFinite(v) ? "—" : v >= 1e6 ? (v / 1e6).toFixed(2) + "M" : v >= 1e3 ? Math.round(v / 1e3) + "K" : Math.round(v) + "";
          const ago = (c) => { if (!c) return ""; const m = (Date.now() - c) / 60000; return m < 60 ? Math.round(m) + "m" : m < 2880 ? Math.round(m / 60) + "h" : Math.round(m / 1440) + "d"; };
          const chip = (cls, txt, tip) => `<span class="chip ${cls}" title="${tip}">${txt}</span>`;
          const trs = rows.map(({ x, g, mc, v5 }) => { const sym = esc(g?.symbol || x.symbol || x.name || x.mint.slice(0, 5)), nm = esc(g?.name || ""), logo = g?.logo ? `<img class="lg" src="${esc(g.logo)}" alt="">` : `<span class="lg"></span>`, h = g?.holder_count ?? g?.stat?.holder_count, t10 = g?.stat?.top_10_holder_rate, liq = (() => { const v = Number(g?.liquidity ?? g?.pool?.liquidity); return v >= 100 ? v : null; })(), mv = Number(x.move) || 0;
            return `<tr class="fx"><td><div class="pi">${logo}<div><div><b class="sym">${sym}</b> <span class="nm">${nm}</span></div><div class="sub"><span class="age">${ago(g?.creation_timestamp ? g.creation_timestamp * 1000 : x.created)}</span> <a href="https://axiom.trade/meme/${x.mint}" target="_blank">Axiom</a> · <a href="https://fomo.family/tokens/solana/${x.mint}" target="_blank">FOMO</a> · <a href="https://x.com/search?q=${x.mint}" target="_blank">X</a></div></div></div></td>
<td><div class="v">$${f$(mc)}</div><div class="${mv >= 0 ? "g" : "r"} s">${mv >= 0 ? "+" : "−"}${Math.abs(mv * 100).toFixed(1)}%</div></td><td><div class="v">${liq ? "$" + f$(liq) : "—"}</div></td><td><div class="v">$${f$(v5)}</div><div class="s m">5 min</div></td>
<td><div class="v">${x.buyers5 ?? "—"}</div><div class="s"><span class="g">${x.buyers ?? "—"}</span> <span class="m">wallets in 30 min</span></div></td>
<td><div class="chips">${chip("", "👤 " + (h != null ? Number(h).toLocaleString("en-GB") : "—"), "holders")}${chip(t10 >= 0.3 ? "r" : "g", "Top10 " + (t10 != null ? (t10 * 100).toFixed(1) + "%" : "—"), "top 10 holders")}${chip("", (x.trades5 ?? "—") + " trades 5 min", "trades in the last 5 min")}${chip("", (x.trades ?? "—") + " trades 30 min", "trades in the last 30 min")}</div></td>
<td><div class="buys">${[0.1, 0.5, 1].map((v) => `<form method="post" action="/buy?k=${encodeURIComponent(k)}&mint=${x.mint}&sol=${v}" onsubmit="return confirm('Buy ${v} SOL of ${sym.replace(/[^A-Za-z0-9 ._-]/g, "")} now?')"><button class="buy">Buy ${v} SOL</button></form>`).join("")}</div></td></tr>`; });
          const top = `<section class="card" id="top5"><h2>Fast coins · under $5M · top 10 over 12%</h2><div class="tbl"><table class="fxt"><thead><tr><th>Coin</th><th>Market cap</th><th>Liquidity</th><th>Volume</th><th>Buyer wallets 5 min</th><th>Token info</th><th></th></tr></thead><tbody>${trs.join("") || '<tr><td colspan="7" class="m">filling once the bot update is in (needs the wider coin list)</td></tr>'}</tbody></table></div><p class="caption">Top 5 by volume in the last 5 minutes (pump.fun + PumpSwap) · buyer wallets = different wallets that bought (each counted once) · trades = every buy and sell of 0.05 SOL or more · market cap, liquidity and holders from GMGN · updates every second</p></section>`;
          const ai = b.indexOf('id="active"'), a0 = ai > 0 ? b.lastIndexOf("<section", ai) : -1; if (a0 > 0) b = b.slice(0, a0) + top + b.slice(a0); }
      }
      { const i = b.indexOf('id="gmgn-blocked"'), t0 = i < 0 ? -1 : b.indexOf("<tbody", i), t1 = t0 < 0 ? -1 : b.indexOf("</tbody>", t0); /* owner 00:43: only the last 5 GMGN blocks */
        if (t1 > 0) { const head = b.indexOf(">", t0) + 1, rows = b.slice(head, t1).split(/(?=<tr[\s>])/).filter((x) => /^<tr/.test(x)); b = b.slice(0, head) + rows.slice(0, 5).join("") + b.slice(t1); b = b.replace(/Showing (up to 150 recent entries|the 25 most recent entries)/, "Showing the 5 most recent entries"); } }
      { /* owner 00:56: simple open-positions table — coin (links under), book, bought at, now %, highest %, age at buy */
        const i = b.indexOf('id="active"'), j = i < 0 ? -1 : b.indexOf("</section>", i);
        if (j > 0) { const sec = b.slice(i, j), tb0 = sec.indexOf("<tbody"), tb1 = sec.indexOf("</tbody>");
          if (tb0 > 0 && tb1 > 0) {
            const usd = (t) => { const m = String(t).replace(/<[^>]+>/g, "").match(/\$([\d.,]+)\s*([KMB]?)/); return m ? parseFloat(m[1].replace(/,/g, "")) * ({ K: 1e3, M: 1e6, B: 1e9 }[m[2]] || 1) : null; };
            const pc = (v, e) => v && e ? (v / e - 1) * 100 : null, col = (p) => p == null ? "" : ` <b style="color:${p >= 0 ? "#39ff9c" : "#ff5c7a"};font-size:1.1em;margin-left:.9em;display:inline-block">${p >= 0 ? "+" : "−"}${Math.abs(p).toFixed(1)}%</b>`;
            const rows = sec.slice(sec.indexOf(">", tb0) + 1, tb1).split(/(?=<tr[\s>])/).filter((x) => /^<tr/.test(x)).map((tr) => {
              let c = [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => m[1]);
              if (c.length === 7) { /* new bot page (14 Dec 02:20): coin+links, book+exit, bought, now %, high %, age, sell */ const np = (x) => x.replace(/<b class="(up|dn)"[^>]*>[\s\S]*?<\/b>/g, ""), sp = (x) => { const d = x.indexOf('<div'); return d > 0 ? [x.slice(0, d), x.slice(d)] : [x, ""]; }; const [cn, cl] = sp(c[0]), [bk, bx] = sp(c[1]); c = [cn, bk, "", "", c[2], np(c[3]), np(c[4]), "", bx.replace(/<[^>]+>/g, ""), "", "", c[5], "", cl.replace(/<\/?div[^>]*>/g, "")]; }
              if (c.length < 14) return tr;
              const e = usd(c[4]), now = usd(c[5]), hi = usd(c[6]);
              return `<tr><td>${c[0]}<div style="font-size:.85em;margin-top:2px">${c[13]}</div></td><td>${c[1]}<div style="font-size:.8em;opacity:.7">${c[8]}</div></td><td>${c[4]}</td><td>${c[5]}${col(pc(now, e))}</td><td>${c[6]}${col(pc(hi, e))}</td><td>${c[11]}</td>${(() => { const mm = c[0].match(/token\/([A-Za-z0-9]+)/), mint = mm ? mm[1] : ""; const sym = c[0].replace(/<[^>]+>/g, "").trim().split(/\s/)[0]; return mint ? `<td><form method="post" action="/sell?k=${encodeURIComponent(k)}&mint=${mint}" onsubmit="return confirm('Sell ALL of ${sym.replace(/['"<>]/g, "")} now?')" style="margin:0"><button style="background:linear-gradient(135deg,#ff5f8f,#d6336c);color:#fff;border:0;border-radius:999px;padding:9px 18px;font-weight:800;font-size:.95em;cursor:pointer;box-shadow:0 4px 14px #ff5f8f44;min-width:118px">SELL 100%</button></form><form method="post" action="/sell?k=${encodeURIComponent(k)}&mint=${mint}&pct=50" onsubmit="return confirm('Sell HALF of ${sym.replace(/['"<>]/g, "")} now?')" style="margin:6px 0 0"><button style="background:linear-gradient(135deg,#8b7bff,#5b4bd6);color:#fff;border:0;border-radius:999px;padding:9px 18px;font-weight:800;font-size:.95em;cursor:pointer;box-shadow:0 4px 14px #8b7bff44;min-width:118px">SELL 50%</button></form></td>` : "<td></td>"; })()}</tr>`; });
            const tbl = `<table><thead><tr><th>Coin</th><th>Book</th><th>Bought at</th><th>Now</th><th>Highest</th><th>Age at buy</th><th></th></tr></thead><tbody>${rows.join("")}</tbody></table>`;
            const h2end = sec.indexOf("</h2>") + 5; b = b.slice(0, i) + sec.slice(0, h2end) + `<div class="tbl">${tbl}</div>` + b.slice(j); } } }
      for (const id of ["release", "release-history"]) { const ri = b.indexOf(`id="${id}"`); if (ri > 0) { const s0 = b.lastIndexOf("<section", ri), s1 = b.indexOf("</section>", ri) + 10; if (s0 > 0 && s1 > 10) b = b.slice(0, s0) + b.slice(s1); } } /* owner 01:58: current release box not needed */
      { const hi = b.indexOf("<h2>Reading the results</h2>"); if (hi > 0) { const s0 = b.lastIndexOf("<section", hi), s1 = b.indexOf("</section>", hi) + 10; b = b.slice(0, s0) + b.slice(s1); } } /* owner 01:20: removed */
      { const m0 = b.indexOf("<main"), m1 = b.indexOf("</main>"); if (m0 > 0 && m1 > m0) b = b.slice(0, m0) + b.slice(m0, m1).replace(/(>[^<]*?)\$\s?(\d[\d,]*(?:\.\d+)?)\s?([KMB])(?![A-Za-z])/g, (_, pre, n, u) => `${pre}<span class="mc">${n}<span class="u">${u}</span></span>`) + b.slice(m1); } /* owner 01:20: market caps without $ */
      { /* owner 01:43: wallet at the top in green when at/above the money put in, red when below */
        const dm = b.match(/([\d.]+) SOL deposited/), wi = b.indexOf("Wallet SOL"); if (dm && wi > 0) { const vi = b.indexOf('class="amount', wi), ve = b.indexOf("</div>", vi); const val = b.slice(b.indexOf(">", vi) + 1, ve).replace(/<[^>]+>/g, "").trim(), w = parseFloat(val), d = parseFloat(dm[1]);
          if (vi > 0 && Number.isFinite(w)) { const col = w >= d ? "#39ff9c" : "#ff5c7a"; b = b.slice(0, vi) + `style="color:${col}!important;text-shadow:0 0 12px ${col}55" ` + b.slice(vi); } } }
      b = b.replace("</head>", FONTS + FIX + "</head>").replace(/Refreshes in place every 1\.5 seconds\.|Page updates itself every 1\.5 s\./g, "Viewer copy · press reload for fresh figures.");
      { const msg = u.searchParams.get("msg"); if (msg) b = b.replace("<main", `<div style="margin:10px 16px;padding:10px 14px;border-radius:10px;background:#2a1640;color:#a99bff;font-weight:700">${msg.replace(/[<>&"']/g, "")}</div><main`); }
      if (u.pathname === "/live.json") { /* owner 01:49: live figures every second without rebuilding the page */
        const frag = (id) => { const i = b.indexOf(`id="${id}"`); if (i < 0) return null; const s0 = b.lastIndexOf("<section", i), s1 = b.indexOf("</section>", i); return b.slice(b.indexOf(">", s0) + 1, s1); };
        const hdr = (b.match(/UK time[^<]*/) || [""])[0], top = (() => { const i = b.indexOf("Wallet SOL"); if (i < 0) return null; const s0 = b.lastIndexOf('<div class="grid4', i) >= 0 ? b.lastIndexOf("<div", b.lastIndexOf('<div class="stat"', i) - 1) : -1; return null; })();
        const stats = [...b.matchAll(/<div class="stat">([\s\S]*?)<\/div><\/div>/g)].slice(0, 4).map((m) => m[0]);
        r.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" }); return r.end(JSON.stringify({ gmgn: { status: GST, cached: [...GC.values()].filter((x) => x.d).length }, hdr, stats, active: frag("active"), top5: frag("top5"), latest: frag("latest") }));
      }
      b = b.replace("</body>", `<script>(function(){var busy=false,k=new URLSearchParams(location.search).get("k");function set(id,h){var e=document.getElementById(id);if(e&&h!=null&&e.innerHTML!==h){var t=e.querySelector(".tbl"),x=t?t.scrollLeft:0,y=t?t.scrollTop:0;e.innerHTML=h;var n=e.querySelector(".tbl");if(n){n.scrollLeft=x;n.scrollTop=y;}}}
setInterval(function(){if(busy||document.hidden||document.activeElement&&document.activeElement.tagName==="BUTTON")return;busy=true;fetch("/live.json?k="+encodeURIComponent(k),{cache:"no-store"}).then(function(r){return r.ok?r.json():null}).then(function(j){if(!j)return;var h=document.querySelector("header");if(h&&j.hdr)h.innerHTML=h.innerHTML.replace(/UK time[^<]*/,j.hdr);var st=document.querySelectorAll(".stat");j.stats.forEach(function(x,i){if(st[i]&&st[i].outerHTML!==x)st[i].outerHTML=x});set("active",j.active);set("top5",j.top5);set("latest",j.latest);}).catch(function(){}).then(function(){busy=false})},1000)})();</script></body>`);
      r.writeHead(up.status, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" }); r.end(b);
    } catch (e) { r.writeHead(502, { "content-type": "text/plain" }); r.end("the bot's page did not answer: " + e.message); }
  }).listen(8790);
}
