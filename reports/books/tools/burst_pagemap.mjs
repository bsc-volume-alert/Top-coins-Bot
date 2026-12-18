// Read-only: outline of the news-burst viewer page (port 8790) — every section's id, heading and table columns, in page order, plus size.
// Reads the site key from /root/jd/.key and never prints it. usage: burst_pagemap.mjs DB
import { readFileSync } from "node:fs";
const k = readFileSync("/root/jd/.key", "utf8").trim(), h = await (await fetch("http://127.0.0.1:8790/?k=" + encodeURIComponent(k))).text();
console.log(`page ${Math.round(h.length / 1024)} KB · sections:`);
const re = /<section([^>]*)>([\s\S]*?)<\/section>/g; let m, i = 0;
while ((m = re.exec(h))) { const id = (m[1].match(/id="?([\w-]+)/) || [])[1] || "-", h2 = (m[2].match(/<h2[^>]*>([\s\S]*?)<\/h2>/) || [])[1]?.replace(/<[^>]+>/g, "").slice(0, 90) || "", th = [...m[2].matchAll(/<th[^>]*>([\s\S]*?)<\/th>/g)].map((x) => x[1].replace(/<[^>]+>/g, "").trim()).slice(0, 16), rows = (m[2].match(/<tr/g) || []).length;
  console.log(`${++i}. #${id} · ${h2} · ${Math.round(m[0].length / 1024)} KB · rows ${rows}${th.length ? " · cols: " + th.join(" | ") : ""}`); }
console.log("fonts:", /fonts.googleapis/.test(h) ? "Google fonts" : "none", "· slim layout:", /white-space:nowrap!important/.test(h), "· folded block:", /details class="more"/.test(h), "· sections before fold:", (h.slice(0, h.indexOf("details class=\"more\"")).match(/<section/g) || []).length);
