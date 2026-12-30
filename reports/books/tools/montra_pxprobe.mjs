// READ-ONLY (owner 14 Dec 2026 12:29 UK: "all the market caps need to be available… I need a 7-day, a 1 hour, a 24-hour… fill in all the gaps"):
// test whether public price services (DexScreener, GeckoTerminal) list Elysium coins that GMGN's list drops, and what they give
// (price, market cap, 1 h / 24 h change, daily candles for 7 days). Public APIs only, no key read, changes nothing.
// usage: node montra_pxprobe.mjs DB <token> [token]…
process.on("uncaughtException", (e) => { console.log("error:", String(e?.message || e).slice(0, 160)); process.exit(0); });
process.on("unhandledRejection", (e) => { console.log("error:", String(e?.message || e).slice(0, 160)); process.exit(0); });
const nap = (ms) => new Promise((r) => setTimeout(r, ms));
async function J(u) { try { const r = await fetch(u, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(15000) }); const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch {} return { s: r.status, j, t: t.slice(0, 200) }; } catch (e) { return { s: 0, t: String(e?.message || e).slice(0, 120) }; } }
const toks = process.argv.slice(3).filter((a) => /^0x[0-9a-fA-F]{40}$/.test(a)).slice(0, 8).map((a) => a.toLowerCase());
for (const t of toks) {
  console.log(`\n===== ${t}`);
  const d = await J(`https://api.dexscreener.com/latest/dex/tokens/${t}`); const ps = d.j?.pairs || [];
  console.log(`DexScreener tokens: HTTP ${d.s} · pairs ${ps.length}${ps.length ? "" : " · " + d.t.replace(/\s+/g, " ")}`);
  for (const p of ps.slice(0, 4)) console.log(`  chain ${p.chainId} · dex ${p.dexId} · pair ${p.pairAddress} · ${p.baseToken?.symbol}/${p.quoteToken?.symbol} · price $${p.priceUsd} · mcap ${p.marketCap} · fdv ${p.fdv} · liq $${p.liquidity?.usd} · change ${JSON.stringify(p.priceChange)} · vol24 ${p.volume?.h24} · created ${p.pairCreatedAt ? new Date(p.pairCreatedAt).toISOString() : "?"}`);
  await nap(400);
  const g = await J(`https://api.geckoterminal.com/api/v2/search/pools?query=${t}`); const gp = g.j?.data || [];
  console.log(`GeckoTerminal search: HTTP ${g.s} · pools ${gp.length}${gp.length ? "" : " · " + g.t.replace(/\s+/g, " ")}`);
  for (const p of gp.slice(0, 3)) { const a = p.attributes || {}, net = p.relationships?.network?.data?.id || String(p.id).split("_")[0], dex = p.relationships?.dex?.data?.id;
    console.log(`  network ${net} · dex ${dex} · pool ${a.address} · ${a.name} · price $${a.base_token_price_usd} · mcap ${a.market_cap_usd} · fdv ${a.fdv_usd} · change ${JSON.stringify(a.price_change_percentage)}`);
    await nap(2200); const o = await J(`https://api.geckoterminal.com/api/v2/networks/${net}/pools/${a.address}/ohlcv/day?limit=8&currency=usd`); const l = o.j?.data?.attributes?.ohlcv_list || [];
    console.log(`  daily candles: HTTP ${o.s} · ${l.length} days${l.length ? " · " + l.map((x) => new Date(x[0] * 1000).toISOString().slice(5, 10) + " close $" + Number(x[4]).toPrecision(3)).join(" | ") : " · " + o.t.replace(/\s+/g, " ")}`); }
  await nap(2200);
}
const n = await J("https://api.geckoterminal.com/api/v2/networks?page=1"); console.log(`\nGeckoTerminal networks page 1: HTTP ${n.s}`);
for (let p = 1; p <= 8; p++) { const r = p === 1 ? n : await J(`https://api.geckoterminal.com/api/v2/networks?page=${p}`); const hit = (r.j?.data || []).filter((x) => /elys|kinetiq|99901/i.test(JSON.stringify(x))); for (const h of hit) console.log(`  network match: ${h.id} · ${h.attributes?.name}`); if (!(r.j?.data || []).length) break; await nap(2200); }
