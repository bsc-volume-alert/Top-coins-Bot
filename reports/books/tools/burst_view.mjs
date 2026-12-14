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
  try { const k = readFileSync("/root/jd/.key", "utf8").trim(); const r = await fetch("http://127.0.0.1:8790/?k=" + encodeURIComponent(k)); const b = await r.text(); console.log(`check: HTTP ${r.status} · ${(b.length / 1024).toFixed(0)} KB · scripts left ${(b.match(/<script/gi) || []).length}`); } catch (e) { console.log("check failed: " + e.message); }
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
      b = b.replace("</head>", FIX + "</head>").replace(/Refreshes in place every 1\.5 seconds\.|Page updates itself every 1\.5 s\./g, "Viewer copy · press reload for fresh figures.");
      r.writeHead(up.status, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" }); r.end(b);
    } catch (e) { r.writeHead(502, { "content-type": "text/plain" }); r.end("the bot's page did not answer: " + e.message); }
  }).listen(8790);
}
