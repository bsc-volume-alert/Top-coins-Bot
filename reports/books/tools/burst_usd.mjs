// READ-ONLY: the SOL price the news-burst page uses (CoinGecko), now. usage: node burst_usd.mjs <database (unused)>
const r = await fetch("https://api.coingecko.com/api/v3/simple/price?ids=solana&vs_currencies=usd").then((x) => x.json()).catch((e) => ({ err: e.message }));
console.log(new Date().toISOString(), JSON.stringify(r));
