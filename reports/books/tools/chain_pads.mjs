// READ-ONLY (owner 5 Dec 2026 16:16 UK: "4memes is not the only launchpad… quite a few that you need to check"): which BNB launchpads are
// busy NOW, by GMGN's own launchpad label. ≤ 6 GMGN calls, 3 s apart; opens no database; prints no key.
// usage: node chain_pads.mjs DB <gmgn chain name>   (general version of bnb_pads.mjs, 5 Dec 2026 17:20 UK: owner asked the same check for Robinhood Chain and Ethereum)
import { readFileSync } from "node:fs";
try { for (const l of readFileSync("/root/older/.env", "utf8").split("\n")) { const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/); if (m && process.env[m[1]] == null) process.env[m[1]] = m[2].replace(/^["']|["']$/g, ""); } } catch {}
const CHAIN = process.argv[3] || "bsc";
const { gcall, gm } = await import("../src/gmgn.mjs"); const nap = (ms) => new Promise((r) => setTimeout(r, ms)), now = Date.now() / 1000;
const pad = (r) => r.launchpad_platform || r.launchpad || "(none)", mc = (r) => Number(r.market_cap ?? r.usd_market_cap ?? 0), ct = (r) => Number(r.creation_timestamp || r.created_timestamp || r.open_timestamp || 0);
function tally(name, list) { const by = new Map(); for (const r of list) { const k = pad(r); if (!by.has(k)) by.set(k, []); by.get(k).push(r); }
  const ts = list.map(ct).filter((t) => t > 0).sort((a, b) => a - b), span = ts.length > 1 ? ts[ts.length - 1] - ts[0] : 0;
  console.log(`\n== ${name}: ${list.length} coins${span ? ` · created over ${(span / 60).toFixed(1)} min → ${(list.length / span * 86400).toFixed(0)} a day at this pace` : ""} ==`);
  for (const [k, a] of [...by.entries()].sort((x, y) => y[1].length - x[1].length)) { const m = a.map(mc).sort((x, y) => x - y);
    console.log(`  ${k}: ${a.length} (${(100 * a.length / list.length).toFixed(0)}%) · median mc $${Math.round(m[Math.floor(m.length / 2)] || 0)} · max $${Math.round(m[m.length - 1] || 0)} · over $50K: ${a.filter((r) => mc(r) >= 5e4).length} · over $100K: ${a.filter((r) => mc(r) >= 1e5).length}`); }
  if (list[0]) console.log(`  row fields: ${Object.keys(list[0]).join(", ").slice(0, 700)}`); }
for (const type of ["new_creation", "near_completion", "completed"]) { await nap(3000);
  try { const d = await gcall("/v1/trenches", { chain: CHAIN, type: [type], limit: 80 }, { method: "POST" }); const list = d?.[type] || d?.pump || d?.list || (Array.isArray(d) ? d : []);
    if (!list.length) console.log(`\n${type}: empty · answer keys: ${Object.keys(d || {}).join(", ")}`); else tally(`trenches ${type}`, list); } catch (e) { console.log(`\n${type}: error ${String(e.message).slice(0, 160)}`); } }
for (const interval of ["1h", "24h"]) { await nap(3000);
  try { const d = await gcall("/v1/market/rank", { chain: CHAIN, interval, order_by: "volume", direction: "desc", limit: "100" }); const all = d?.rank || d?.list || (Array.isArray(d) ? d : []);
    tally(`top 100 by ${interval} volume — coins under 24 h old`, all.filter((r) => ct(r) && now - ct(r) < 86400)); tally(`top 100 by ${interval} volume — all ages`, all); } catch (e) { console.log(`rank ${interval}: error ${String(e.message).slice(0, 160)}`); } }
console.log(`\nGMGN ${JSON.stringify({ calls: gm.calls, errors: gm.errors, limited: gm.limited, lastErr: gm.lastErr })}`);
// two young launchpad coins read in full, so each card line can be matched to a field on this chain
try { await nap(3000); const d = await gcall("/v1/trenches", { chain: CHAIN, type: ["near_completion"], limit: 80 }, { method: "POST" }); const list = (d?.near_completion || d?.pump || d?.list || []).sort((a, b) => (b.holder_count || 0) - (a.holder_count || 0)).slice(0, 2);
  const nums = (o) => Object.entries(o || {}).filter(([, v]) => typeof v === "number" || typeof v === "boolean" || (typeof v === "string" && v !== "" && v.length < 14 && !/^0x/.test(v))).map(([k, v]) => `${k}=${v}`).join(" · ") || "none";
  for (const r of list) { await nap(3000); const i = await gcall("/v1/token/info", { chain: CHAIN, address: r.address }); console.log(`\n-- ${i?.symbol} ${r.address} · ${pad(r)} · holders ${i?.holder_count} · age ${i?.creation_timestamp ? Math.round((now - i.creation_timestamp) / 60) + " min" : "-"} · trade_fee ${i?.trade_fee} · total_fee ${i?.total_fee} · progress ${i?.launchpad_progress} · status ${i?.launchpad_status}`);
    console.log(`  stat: ${nums(i?.stat)}\n  wallet_tags_stat: ${nums(i?.wallet_tags_stat)}`); await nap(3000); try { console.log(`  security: ${nums(await gcall("/v1/token/security", { chain: CHAIN, address: r.address }))}`); } catch (e) { console.log("  security error:", String(e.message).slice(0, 120)); } }
} catch (e) { console.log("young-coin readings error:", String(e.message).slice(0, 160)); }
console.log(`chain ${CHAIN} · GMGN ${JSON.stringify({ calls: gm.calls, errors: gm.errors, limited: gm.limited, lastErr: gm.lastErr })}`);
