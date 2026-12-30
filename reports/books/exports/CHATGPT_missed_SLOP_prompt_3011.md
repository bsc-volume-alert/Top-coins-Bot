I run a PAPER-trading bot for brand-new Solana pump.fun memecoins. It completely MISSED a coin that ran, and I need an independent technical second opinion on WHY, so we can stop missing this kind of coin. Please be precise and sceptical; say what is proven and what is a guess.

THE COIN
SLOP (SlopCoin) — mint DKo57oeA89eD1YLZv6R8Cfee8CP17XnoL8kAC9AUpump
- Created 30 Nov 2026 15:30:25 UTC (GMGN and Jupiter agree). Launchpad: pump.fun.
- Jupiter says: firstPool.id = DKo57oeA89eD1YLZv6R8Cfee8CP17XnoL8kAC9AUpump (the mint itself) created 15:30:25; graduatedAt 15:30:28 — THREE SECONDS after creation — graduatedPool GqC6zJsiivoLzpQEmebz9D1w3Fadvokpvc3NTuLfGSTb.
- The canonical PumpSwap pool for this mint, computed by our code (PDA ["pool", 0u16 LE, pool-authority PDA(["pool-authority", mint], pump program), mint, WSOL] under the PumpSwap program) is 6x8g4Hz3Dqped6ktiM9Cd6T3DcWZ4dZdrP7ZfQfUHJiA — NOT the pool Jupiter reports. So the coin graduated to a pool our feed does not consider "canonical".
- Price path (GMGN 1-minute candles, mc = price × 1B): over $50K in minute 0, over $100K at 2 min, $81.7K at 5 min, $145K at 10 min, peak $189.5K at 15:39, $145K at 15:46.
- GMGN now: top 10 18.9%, bundlers 41.2% (474 bundler wallets), snipers 9.8% (5 wallets), insiders 0%, phishing 7.9%, bots 67.7%, fresh 5.7%, dev/creator hold 0% (creator closed), fees 63.4 SOL, Twitter yes, 918 holders, liquidity $31.5K. Jupiter: organic score 0, holders 918, 1-hour 5,275 buys / 3,898 sells, 1,864 traders.

WHAT THE BOT HAS ON IT: NOTHING
No new-coin measurement, no note, no buy, no pool trades, no coin row in its database.

HOW THE BOT FINDS COINS (two independent watchers, both missed it)
1. NEW books (newcoin.mjs look()): every 20 s it calls Jupiter GET /tokens/v2/recent and takes every coin not seen before; a coin's age is taken from firstPool.createdAt. Each coin is then measured at 5 / 10 / 15 / 20 minutes old with Jupiter /tokens/v2/search. Counters since start: 20,902 looks, only 70 looks shared no coin with the previous look (possible gaps), 213,379 coins seen (pump.fun 186,600). In the minute SLOP was created the poll caught 61 new coins — the busiest minute of that half hour (normal ~35). The poll was running: 2,450 checks of 1,171 coins in the 25 minutes after SLOP's creation.
2. HIT / BACK books (feed.mjs + decoder.mjs): ONE WebSocket logsSubscribe on the PumpSwap program (pAMMBay…). New pools come from CreatePoolEvent in the program logs; only CANONICAL, SOL-quoted pump.fun pools are followed (pool.creator must equal the pump pool-authority PDA of the base mint). The migration clock starts at the pool's creation. HIT50-NOW buys the first time a coin trades at $50K after being seen under it; HIT100-NOW the same at $100K. Since the 13:22 restart this feed followed 74 migrations, but not SLOP. Feed blips (2 s) at 15:36:36 and 15:37:50, after the migration.

WOULD OUR RULES HAVE BOUGHT IT IF SEEN?
NEW-5M at 5 minutes needs: market cap over $10K, 100+ holders, $30K+ volume, 2+ SOL fees, top 10 16–30%. SLOP had $81.7K, 918 holders (now), huge volume, 63 SOL fees, top 10 18.9% → most likely a buy at ~$82K. HIT50-NOW: never (over $50K from its first second). HIT100-NOW: only if its pool had been followed.

FILES (public GitHub)
- Probe output of this coin (GMGN, Jupiter, price path, what the bot was doing, per-minute new-coin counts, canonical-pool check): https://github.com/bsc-volume-alert/Top-coins-Bot/blob/older-coins/reports/books/exports/MISSED_SLOP_probe_3011.txt
- The probe tool: https://github.com/bsc-volume-alert/Top-coins-Bot/blob/older-coins/reports/books/tools/coin_probe.mjs
- New-coin poll: https://github.com/bsc-volume-alert/Top-coins-Bot/blob/older-11-review/older/src/newcoin.mjs (look(), check()) and https://github.com/bsc-volume-alert/Top-coins-Bot/blob/older-11-review/older/src/jupiter.mjs (recent(), normToken, tokens())
- Pool feed: https://github.com/bsc-volume-alert/Top-coins-Bot/blob/older-11-review/older/src/feed.mjs and https://github.com/bsc-volume-alert/Top-coins-Bot/blob/older-11-review/older/src/decoder.mjs (isCanonical, canonicalPool, CreatePoolEvent)
- Engine (HIT books on the migration clock, hitTrack): https://github.com/bsc-volume-alert/Top-coins-Bot/blob/older-11-review/older/src/engine.mjs and https://github.com/bsc-volume-alert/Top-coins-Bot/blob/older-11-review/older/src/signals.mjs
- Rules: https://github.com/bsc-volume-alert/Top-coins-Bot/blob/older-11-review/older/src/spec.mjs
- Notes: https://github.com/bsc-volume-alert/Top-coins-Bot/blob/older-coins/reports/books/OLDER.md (section "MISSED: SLOP")

WHAT I WANT FROM YOU
1. Why would Jupiter's /tokens/v2/recent not have shown this coin (or why would our look() have skipped it)? Consider: firstPool.id being the mint itself, a 3-second create-and-graduate launch, how /recent orders and caps its list, coins created and graduated inside one bundle, anything in look() (e.g. the creation filter, the "already past its last age point" filter) that could drop it.
2. Why would our PumpSwap feed not see its pool? Is GqC6zJ… a PumpSwap pool at all, or another venue? Has pump.fun changed graduation (new pool type, different pool index, non-canonical creator, a different AMM) so our canonical check rejects such pools? Could a large bundle transaction exceed Solana's log size so the CreatePoolEvent is truncated from logsSubscribe?
3. How common is this launch pattern (create + buy out the curve + graduate in seconds, heavy bundlers) among pump.fun coins that reach $100K+? Is it worth catching, given the bundling (41%, 474 bundler wallets) and organic score 0?
4. Concrete fixes, cheapest first, that would catch such coins WITHOUT extra Helius usage: e.g. a second Jupiter list (toptraded / toporganicscore / recent graduated), reading graduatedPool, following non-canonical PumpSwap pools, or a periodic "missed-coin" check that compares Jupiter's top new coins with what we saw.
5. A short checklist to confirm which cause it was (what to look at on Solscan / in the logs).
Plain English, numbered, every claim marked proven or likely.
