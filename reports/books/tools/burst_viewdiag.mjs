// READ-ONLY: what the owner's browser receives from the viewer — section order and sizes in the page (with and without ?msg), and the live.json fragments.
import { readFileSync } from "node:fs"; const k = readFileSync("/root/jd/.key", "utf8").trim(), base = "http://127.0.0.1:8790/?k=" + encodeURIComponent(k);
for (const url of [base, base + "&msg=Sale%20sent"]) { const t0 = Date.now(), r = await fetch(url), b = await r.text(); console.log(`\nPAGE ${url.includes("msg") ? "with msg" : "plain"}: http ${r.status} ${b.length} bytes ${Date.now() - t0} ms`);
  const ids = [...b.matchAll(/<(section|div)[^>]*id="([^"]+)"/g)].map((m) => `${m[2]}@${m.index}`); console.log("ids in order:", ids.join(" "));
  for (const id of ["top5", "active", "latest", "pstrip"]) { const i = b.indexOf(`id="${id}"`); console.log(id, i < 0 ? "MISSING" : b.slice(i, i + 160).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ")); }
  const scripts = [...b.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]); console.log("scripts", scripts.length, scripts.map((s) => s.length).join(","));
  for (const s of scripts) { try { new Function(s); } catch (e) { console.log("SCRIPT SYNTAX ERROR:", e.message, s.slice(0, 120)); } } }
const lj = await (await fetch("http://127.0.0.1:8790/live.json?k=" + encodeURIComponent(k))).json(); console.log("\nlive.json keys:", Object.keys(lj).join(","));
for (const [key, v] of Object.entries(lj)) console.log(key, typeof v === "string" ? v.length + " chars · " + v.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").slice(0, 120) : JSON.stringify(v).slice(0, 120));
