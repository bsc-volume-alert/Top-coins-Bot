// READ-ONLY (3 Dec 2026, owner 13:08 UK: "the sniper percentage is wrong… we need to confirm that"): for each mint, GMGN's
// token-info sniper figure (stat.top70_sniper_hold_rate) beside what GMGN's HOLDER LIST says the sniper-tagged wallets hold now
// (sum of their share of supply) — to confirm which figure the website's "Snipers" box shows. Tries the likely holder endpoints and
// prints each one's answer shape. Prints no key. usage: node gmgn_snipers.mjs <database> <mint> [mint...]
import { readFileSync } from "node:fs";
try { for (const l of readFileSync("/root/older/.env", "utf8").split("\n")) { const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/); if (m && process.env[m[1]] == null) process.env[m[1]] = m[2].replace(/^["']|["']$/g, ""); } } catch {}
const { gcall } = await import("../src/gmgn.mjs");
const nap = (ms) => new Promise((r) => setTimeout(r, ms));
const pc = (x) => (x == null ? "-" : (x * 100).toFixed(2) + "%");
for (const mint of process.argv.slice(3)) {
  console.log(`\n===== ${mint} at ${new Date().toISOString().slice(11, 19)} UTC`);
  try { const d = await gcall("/v1/token/info", { chain: "sol", address: mint }); const s = d?.stat || {}, w = d?.wallet_tags_stat || {};
    console.log(`${d?.symbol} · token info: top70_sniper_hold_rate ${pc(s.top70_sniper_hold_rate)} · sniper_wallets ${w.sniper_wallets} · top10 ${pc(s.top_10_holder_rate)} · bundlers ${pc(s.top_bundler_trader_percentage)} · holders ${s.holder_count}`);
  } catch (e) { console.log("info error", String(e.message).slice(0, 150)); }
  for (const [p, q] of [["/v1/token/holders", { tag: "sniper" }], ["/v1/token/holders", {}], ["/v1/token/top_holders", {}], ["/v1/market/token_top_holders", {}], ["/v1/token/holder_stat", {}]]) {
    await nap(3000);
    try { const d = await gcall(p, { chain: "sol", address: mint, limit: "100", ...q });
      const L = Array.isArray(d) ? d : d?.list || d?.holders || d?.items || null;
      console.log(`${p} ${JSON.stringify(q)}: OK · keys ${Array.isArray(d) ? "array" : Object.keys(d || {}).slice(0, 20).join(",")} · rows ${L ? L.length : "-"}`);
      if (L && L.length) { console.log("  row keys:", Object.keys(L[0]).slice(0, 60).join(","));
        const tags = (r) => [].concat(r.tags || [], r.maker_token_tags || [], r.wallet_tag_v2 || [], r.tag || []).map(String);
        const amt = (r) => Number(r.amount_percentage ?? r.percentage ?? r.hold_rate ?? r.share ?? NaN);
        const sn = L.filter((r) => tags(r).some((t) => /sniper/i.test(t)));
        console.log(`  sniper-tagged holders in list: ${sn.length} · their share of supply now: ${pc(sn.reduce((a, r) => a + (amt(r) || 0), 0))}`);
        console.log("  first sniper rows:", JSON.stringify(sn.slice(0, 3).map((r) => ({ tags: tags(r), share: amt(r), bal: r.balance ?? r.amount_cur, start: r.start_holding_at }))).slice(0, 600));
      } else console.log("  sample:", JSON.stringify(d).slice(0, 400));
    } catch (e) { console.log(`${p} ${JSON.stringify(q)}: ERROR ${String(e.message).slice(0, 150)}`); }
  }
}
