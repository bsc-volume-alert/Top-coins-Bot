// Read-only: fetches the news-burst page from the viewer (key read on the server, never printed), checks its script compiles,
// and that the stake buttons, wallet badge and ARMED button are on the page. Prints no page content.
import { readFileSync } from "node:fs";
const k = readFileSync("/root/jd/.key", "utf8").trim(), b = await (await fetch("http://127.0.0.1:8790/?k=" + encodeURIComponent(k))).text();
const sc = [...b.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
console.log("page " + Math.round(b.length / 1024) + " KB · scripts " + sc.length);
sc.forEach((s, i) => { try { new Function(s); console.log("script " + i + ": compiles OK (" + s.length + " chars)"); } catch (e) { const m = /position (\d+)/.exec(e.message); console.log("script " + i + ": ERROR " + e.message.slice(0, 120)); } });
for (const [n, re] of [["stake buttons", /id="pscale"[\s\S]*?data-s="1"/], ["wallet badge", /id="walb"/], ["ARMED button", /id="armbtn"/], ["profit boxes data-v", /class="pv" data-v=/]]) console.log(n + ": " + (re.test(b) ? "present" : "MISSING"));
const lj = await (await fetch("http://127.0.0.1:8790/live.json?k=" + encodeURIComponent(k))).json(); console.log("live.json wal: " + lj.wal + " · hdr: " + lj.hdr);
