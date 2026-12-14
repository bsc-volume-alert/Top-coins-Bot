// 14 Dec 2026 00:41 owner: "fix it now". A small separate viewer on port 8790 that shows the news-burst page without the two faults that
// lock it (no scrolling from the 18:37 CSS; the 1.5 s full-page refresh). It fetches the bot's own page from 127.0.0.1:8791 on every load,
// removes its scripts, fixes the CSS, and serves it. Same site key as the bot's page (read from /root/jd/.key, never printed).
// It never talks to the bot in any other way and changes nothing in it. Press reload for fresh figures.
// usage as a job: node burst_view.mjs <db> start   → copies itself to /root/burst-view/ and (re)starts pm2 app "burst-view"
//                 node burst_view.mjs <db> stop
import { readFileSync, mkdirSync, copyFileSync } from "node:fs"; import { execFileSync } from "node:child_process"; import http from "node:http";
import { fileURLToPath } from "node:url";
const me = fileURLToPath(import.meta.url), cmd = process.argv[3];
if (cmd === "start" || cmd === "stop") {
  const pm2 = (a) => { try { return execFileSync("pm2", a, { encoding: "utf8", timeout: 20000 }); } catch (e) { return String(e.stdout || e.message); } };
  if (cmd === "stop") { console.log(pm2(["delete", "burst-view"]).slice(-300)); process.exit(0); }
  mkdirSync("/root/burst-view", { recursive: true }); copyFileSync(me, "/root/burst-view/view.mjs");
  pm2(["delete", "burst-view"]); console.log(pm2(["start", "/root/burst-view/view.mjs", "--name", "burst-view", "--max-memory-restart", "150M", "--", "x", "serve"]).slice(-600));
  await new Promise((r) => setTimeout(r, 2500));
  try { const k = readFileSync("/root/jd/.key", "utf8").trim(); const r = await fetch("http://127.0.0.1:8790/?k=" + encodeURIComponent(k)); const b = await r.text(); console.log(`check: HTTP ${r.status} · ${(b.length / 1024).toFixed(0)} KB · scripts left ${(b.match(/<script/gi) || []).length}`); const i = b.indexOf('id="active"'); console.log("open positions: " + b.slice(i, b.indexOf("</section>", i)).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").slice(0, 600)); } catch (e) { console.log("check failed: " + e.message); }
  process.exit(0);
}
if (cmd === "serve") {
  const key = () => { try { return readFileSync("/root/jd/.key", "utf8").trim(); } catch { return ""; } };
  const FIX = `<style>html{overflow:visible!important;overscroll-behavior:auto!important}body{overflow-x:clip!important;overflow-y:visible!important;overscroll-behavior:auto!important}main{overflow:visible!important}</style>`;
  http.createServer(async (q, r) => {
    const u = new URL(q.url, "http://x"), k = key();
    if (!k || u.searchParams.get("k") !== k || u.pathname !== "/") { r.writeHead(404); return r.end("not found"); }
    try {
      const up = await fetch("http://127.0.0.1:8791/?k=" + encodeURIComponent(k), { signal: AbortSignal.timeout(10000) });
      let b = await up.text();
      b = b.replace(/<script[\s\S]*?<\/script>/gi, "").replace(/<meta[^>]+http-equiv=["']?refresh[^>]*>/gi, "");
      { const i = b.indexOf('id="gmgn-blocked"'), t0 = i < 0 ? -1 : b.indexOf("<tbody", i), t1 = t0 < 0 ? -1 : b.indexOf("</tbody>", t0); /* owner 00:43: only the last 5 GMGN blocks */
        if (t1 > 0) { const head = b.indexOf(">", t0) + 1, rows = b.slice(head, t1).split(/(?=<tr[\s>])/).filter((x) => /^<tr/.test(x)); b = b.slice(0, head) + rows.slice(0, 5).join("") + b.slice(t1); b = b.replace(/Showing (up to 150 recent entries|the 25 most recent entries)/, "Showing the 5 most recent entries"); } }
      { /* owner 00:56: simple open-positions table — coin (links under), book, bought at, now %, highest %, age at buy */
        const i = b.indexOf('id="active"'), j = i < 0 ? -1 : b.indexOf("</section>", i);
        if (j > 0) { const sec = b.slice(i, j), tb0 = sec.indexOf("<tbody"), tb1 = sec.indexOf("</tbody>");
          if (tb0 > 0 && tb1 > 0) {
            const usd = (t) => { const m = String(t).replace(/<[^>]+>/g, "").match(/\$([\d.,]+)\s*([KMB]?)/); return m ? parseFloat(m[1].replace(/,/g, "")) * ({ K: 1e3, M: 1e6, B: 1e9 }[m[2]] || 1) : null; };
            const pc = (v, e) => v && e ? (v / e - 1) * 100 : null, col = (p) => p == null ? "" : ` <b style="color:${p >= 0 ? "#39ff9c" : "#ff5c7a"};font-size:1.1em">${p >= 0 ? "+" : "−"}${Math.abs(p).toFixed(1)}%</b>`;
            const rows = sec.slice(sec.indexOf(">", tb0) + 1, tb1).split(/(?=<tr[\s>])/).filter((x) => /^<tr/.test(x)).map((tr) => {
              const c = [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => m[1]); if (c.length < 14) return tr;
              const e = usd(c[4]), now = usd(c[5]), hi = usd(c[6]);
              return `<tr><td>${c[0]}<div style="font-size:.85em;margin-top:2px">${c[13]}</div></td><td>${c[1]}<div style="font-size:.8em;opacity:.7">${c[8]}</div></td><td>${c[4]}</td><td>${c[5]}${col(pc(now, e))}</td><td>${c[6]}${col(pc(hi, e))}</td><td>${c[11]}</td><td style="opacity:.6">Sell — coming</td></tr>`; });
            const tbl = `<table><thead><tr><th>Coin</th><th>Book</th><th>Bought at</th><th>Now</th><th>Highest</th><th>Age at buy</th><th></th></tr></thead><tbody>${rows.join("")}</tbody></table>`;
            const h2end = sec.indexOf("</h2>") + 5; b = b.slice(0, i) + sec.slice(0, h2end) + `<div class="tbl">${tbl}</div>` + b.slice(j); } } }
      b = b.replace("</head>", FIX + "</head>").replace(/Refreshes in place every 1\.5 seconds\.|Page updates itself every 1\.5 s\./g, "Viewer copy · press reload for fresh figures.");
      r.writeHead(up.status, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" }); r.end(b);
    } catch (e) { r.writeHead(502, { "content-type": "text/plain" }); r.end("the bot's page did not answer: " + e.message); }
  }).listen(8790);
}
