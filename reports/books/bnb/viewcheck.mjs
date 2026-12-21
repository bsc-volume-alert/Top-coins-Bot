// Read-only: fetch our own website locally and print the order of its sections + the paper box text (no key printed). usage: node viewcheck.mjs
import { env } from "./rpc.mjs"; const r = await fetch(`http://127.0.0.1:${env.BNB_VIEW_PORT || 8795}/?k=${encodeURIComponent(env.BNB_SITE_KEY || "")}`); const h = await r.text();
console.log("status", r.status, "bytes", h.length); console.log("sections:", [...h.matchAll(/<section[^>]*id=(\w+)/g)].map((m) => m[1]).join(" → "));
const i = h.indexOf("id=paper>"); console.log(h.slice(i, h.indexOf("</section>", i)).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").slice(0, 900));
