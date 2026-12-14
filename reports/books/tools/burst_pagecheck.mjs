// READ-ONLY (14 Dec 2026): fetch the news-burst page from the server itself and report status, size and render time (owner: "website crashes").
// The page key is read from the server's own key file and never printed.
import { readFileSync } from "node:fs"; const say = console.log;
let k = ""; try { k = readFileSync("/root/jd/.key", "utf8").trim(); } catch {}
const u = "http://127.0.0.1:8791/?k=" + encodeURIComponent(k);
for (let i = 0; i < 3; i++) { const t = Date.now(); try { const r = await fetch(u, { signal: AbortSignal.timeout(20000) }); const b = (await r.text()).split(k).join("[key]");
  say(`try ${i + 1}: HTTP ${r.status} · ${(b.length / 1024).toFixed(0)} KB · ${Date.now() - t} ms · rows ${(b.match(/<tr/g) || []).length} · tables ${(b.match(/<table/g) || []).length} · scripts ${(b.match(/<script/g) || []).length} · setInterval ${(b.match(/setInterval/g) || []).length} · meta refresh ${(b.match(/http-equiv=.?refresh/gi) || []).length}`);
  if (i === 0) say("start of page body: " + (b.split("<main")[1] || b).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").slice(0, 300)); } catch (e) { say(`try ${i + 1}: error ${e.message} after ${Date.now() - t} ms`); } }
