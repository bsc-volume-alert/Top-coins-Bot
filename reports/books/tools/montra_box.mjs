// READ-ONLY: prints the text of the "top coins" box from the recorder's own page (asked for on this machine; the site key is read from the
// server settings into this process only and never printed). usage: node montra_box.mjs DB
import { readFileSync } from "node:fs";
let k = ""; try { for (const l of readFileSync("/root/older/.env", "utf8").split("\n")) { const m = l.match(/^\s*WEB_KEY\s*=\s*(.*)\s*$/); if (m) k = m[1].replace(/^["']|["']$/g, ""); } } catch {}
const r = await fetch(`http://127.0.0.1:8794/?k=${encodeURIComponent(k)}`, { signal: AbortSignal.timeout(20000) }), h = await r.text();
const a = h.indexOf("<div class=top5>"), b = h.indexOf("<h1>", a); console.log("http", r.status, "page bytes", h.length);
console.log(a < 0 ? "box not found" : h.slice(a, b < 0 ? a + 3000 : b).replace(/<\/div>/g, "\n").replace(/<[^>]*>/g, " ").replace(/[ \t]+/g, " ").split(k).join("*"));
console.log("axiom links on page:", (h.match(/axiom\.trade\/token\/0x[0-9a-f]{40}\?chain=ely"/g) || []).length, "old-format links:", (h.match(/axiom\.trade\/meme\//g) || []).length, "first in box:", (h.slice(a).match(/https:\/\/axiom\.trade[^"]*/) || ["-"])[0]);
{ const i = h.indexOf("Dev book — creator"), j = h.indexOf("Paper trading — $20K"); console.log(i < 0 ? "DEV20 box not on the page" : h.slice(i, j < 0 ? i + 4000 : j).replace(/<\/tr>|<\/div>/g, "\n").replace(/<\/t[dh]>/g, " | ").replace(/<[^>]*>/g, " ").replace(/[ \t]+/g, " ").slice(0, 3600)); }
{ const i = h.indexOf("Live trader"), j = h.indexOf("Dev book — creator"); console.log(i < 0 ? "trader box not on the page" : "\n" + h.slice(i, j < 0 ? i + 5000 : j).replace(/<\/tr>|<\/div>|<br>/g, "\n").replace(/<\/t[dh]>/g, " | ").replace(/<[^>]*>/g, " ").replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n").slice(0, 3000)); try { console.log("update.log:", readFileSync("/root/montra-data/update.log", "utf8").trim().split("\n").slice(-4).join(" || ")); } catch {} }
try { const s = JSON.parse(readFileSync("/root/montra-data/state.json", "utf8")).stats; console.log("topErr", s.topErr ?? 0, "last failure:", s.topMsg ?? "-"); } catch {}
