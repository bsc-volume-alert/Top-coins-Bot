You reviewed my Montra (Elysium chain) launch research yesterday. Since then the recorder was rebuilt and paper "cards" ran for 21.4 hours. Below are the results, Claude's analysis and its proposals. I want you to re-analyse them independently and critically: say where the reasoning is wrong, what is overfitted, what you would test instead. Facts and statistics only.

Links (public):
- Full report with all 47 coins, every card's result per coin, and all feature splits: https://github.com/bsc-volume-alert/Top-coins-Bot/blob/older-coins/reports/books/ELYSIUM_analysis_03dec.md
- Research notes: https://github.com/bsc-volume-alert/Top-coins-Bot/blob/older-coins/reports/books/ELYSIUM.md
- Recorder and paper engine: https://github.com/bsc-volume-alert/Top-coins-Bot/blob/older-coins/montra/recorder.mjs
- Simulator used below: https://github.com/bsc-volume-alert/Top-coins-Bot/blob/older-coins/reports/books/tools/montra_sim.mjs

WHAT CHANGED SINCE YOUR LAST REVIEW
- Recorder is restart-safe; snapshots stop at the crossing transaction; real block timestamps; failed wallet lookups are retried and counted as unknown.
- Every trade of each $20K coin is saved in order (block, log index, time, market cap in HYPE, amount, pool liquidity).
- Paper fills: 1 HYPE a buy; every buy and sell is filled 1 second after its trigger at the pool state of that moment, through the Uniswap pool formula (liquidity and price from the Swap event) with the coin's own measured fee (1–5%) each way. A stop is never filled at its trigger price. The formula was checked on live trades: real tokens out ÷ predicted = 1.000 on 8 coins.
- Rules were fixed before the data: a coin is eligible only if it first crossed $20K after the cards started (2 Dec 19:15 UK); one entry per coin per card.

THE LIVE CARDS (2 Dec 19:15 → 3 Dec 16:37 UK). "HOLD20-N" = buy N minutes after the first $20K crossing if no trade was below $16K in between. "Runner" exit = 40% trailing stop from the high since entry, 24 h limit. "Quick" exit = +50% / −25% / 30 minutes.

| Card | Exit | Buys | In profit | Net HYPE | Avg | Median | Net without best trade |
|---|---|---|---|---|---|---|---|
| HOLD20-10 | runner | 16 (1 open) | 5 | +4.59 | +31% | −24% | −0.54 |
| HOLD20-10 | quick | 16 | 8 | +1.21 | +8% | +3% | +0.65 |
| HOLD20-20 | runner | 12 (1 open) | 2 | −0.95 | −9% | −36% | −2.29 |
| HOLD20-20 | quick | 12 | 4 | −1.15 | −10% | −25% | −1.70 |
| HOLD50-5 ($50K held 5 min above $40K) | runner | 8 | 1 | −2.78 | −35% | −35% | −2.95 |
| HOLD50-5 | quick | 8 | 1 | −1.82 | −23% | −30% | −2.33 |
| HOLD20-5 | runner | 23 (1 open) | 3 | −7.20 | −33% | −32% | −7.50 |
| HOLD20-5 | quick | 23 | 4 | −4.26 | −19% | −26% | −4.84 |
| BUY20 (every coin at $20K, comparison) | runner | 47 (1 open) | 11 | −7.62 | −17% | −31% | −11.13 |
| BUY20 | quick | 47 | 14 | −3.72 | −8% | −26% | −4.31 |

THE MARKET IN THE WINDOW
- 47 coins crossed $20K (about 2.2 an hour). 38 fell back under $4K (81%). 13 reached $50K, 3 reached $100K (ATLAS#1 $102K, ATLAS#2 $127K, QUANTLANA $685K).
- From the $20K buy price, the later high was at least 1.5x on 26 coins (55%), 2x on 19 (40%), 3x on 9 (19%), 5x on 2.
- Collapses, minutes after $20K: 4 within 5, 14 within 10, 18 within 15, 20 within 30, 13 after more than 2 hours; median 24. (On 2 Dec afternoon, 25 coins: median 7.4 and 12 of 15 within 10 minutes.)
- Runner exit on BUY20: median hold 5.3 minutes. After those sales, 16 of 45 coins went at least 1.5x above the sale price, 12 at least 2x, 10 at least 3x.

SIMULATION OVER THE SAVED TRADES (48 coins, 63,399 trades; same pricing as live; it reproduces the live HOLD20-10 runner figure, 5.21 vs 4.59 closed + 0.63 open). 22 entry rules × 28 exit rules were run. Cells: net HYPE · wins/buys · net without best · net without best two.

| Entry | Buys | Sell all at +50%, no stop | +50% with a −50% stop | 40% trail |
|---|---|---|---|---|
| Buy at $20K | 48 | −4.27 · 25/48 · −5.21 · −6.01 | −3.25 · 22/48 · −4.06 · −4.68 | live −7.62 |
| Held 3 min | 28 | negative | −4.19 · 11/28 | negative |
| Held 5 min | 22 | −3.42 · 10/22 · −4.51 · −5.09 | −2.77 · 9/22 · −3.85 · −4.43 | live −7.20 |
| Held 8 min | 17 | best line +1.20 (+100% target, −25% stop), −0.12 without best | | |
| Held 10 min | 16 | +2.55 · 11/16 · +1.87 · +1.26 | +2.82 · 10/16 · +2.14 · +1.53 | +5.21 · 6/16 · +0.08 · −1.39 |
| Held 12 min | 14 | +2.05 · 9/14 · +1.30 · +0.61 | +2.33 · 9/14 · +1.57 · +0.89 | |
| Held 15 min | 12 | +0.67 · 8/12 · +0.09 · −0.49 | +0.66 · 7/12 · +0.08 · −0.49 | +2.74 · 4/12 · −0.88 |
| Held 20 min | 12 | −1.11 · 6/12 · −1.71 | −1.12 · 5/12 · −1.72 | live −0.95 |
| Held 30 min | 9 | best line +2.32 (+100% target, −25% stop), +0.88 without best | | |
| Held 10 min, floor $18K | 10 | +1.90 · 7/10 · +1.29 · +0.72 | +1.56 · 6/10 · +0.96 | |
| Held 10 min, floor $12K | 25 | +0.54 · 15/25 · −0.28 | +0.63 · 13/25 · −0.05 | |
| 10 min, only the end price ≥ $20K | 18 | | +1.23 · 10/18 · +0.63 · +0.06 | |
| 10 min held and ≥ $26K at the end | 6 | +1.30 · 5/6 · +0.70 · +0.19 | | |
| Held 10 min, then first new high | 13 | (+100% target, −50% stop: +2.29 · 6/13 · +1.18 · +0.11) | | |
| $50K: at once / held 3 / 5 / 10 min | 13 / 9 / 9 / 6 | all negative without best | | |

Other exits on the 10-minute entry (net · wins · without best): sell after 10 min +2.69 · 8/16 · +1.13; 40% trail armed only after +50% +5.83 · 8/16 · +0.70; half at +50% and the rest on a 50% trail +2.90 · 9/16 · +0.06; +100% target no stop +1.79 · 8/16 · +0.41; +30% target +1.16 · 11/16 · +0.48; +200% target +1.90 · 6/16 · −0.62; 60–70% trails −0.65 to +0.17; sell after 3 h −8.61; hold to the end −9.11 (−57% average).

The 16 ten-minute-hold buys under "sell at +50%": wins GHILLIE +51%, ETHEL +51%, CASHCOWS +68%, WOJAK +57%, CBRY +55%, ATLAS#1 +60%, ATLAS#2 +56%, QI#3 +51%, QUANTLANA +50%, PQC#2 +44%, QNTM +15% (unsold); losses SOTTO −84%, QUANT −81%, DRIFT −90%, ELIZE −45% (unsold), QLC −4% (unsold).

SNAPSHOT FEATURES AT THE $20K MOMENT vs OUTCOME (47 coins; "fast rug" = under $4K within 10 minutes of $20K)

| Group | Coins | Later 2x | Later 3x | Fast rug |
|---|---|---|---|---|
| All | 47 | 40% | 19% | 30% |
| $20K in under 2 min | 10 | 40% | 10% | 30% (100% rugged eventually) |
| $20K in 2–8 min | 15 | 53% | 40% | 33% |
| $20K in 8–30 min | 17 | 35% | 6% | 29% |
| Fresh wallets (<24 h) 90%+ | 10 | 50% | 20% | 60% |
| Fresh wallets 30–90% | 8 | 75% | 50% | 0% |
| Fresh wallets under 30% | 29 | 28% | 10% | 28% |
| Top-10 holding under 20% | 11 | 27% | 9% | 55% |
| Top-10 holding 30%+ | 9 | 33% | 22% | 11% |
| Sells 40%+ of trades | 5 | 40% | 0% | 40% (100% rugged) |
| Volume at $20K under $8K | 16 | 56% | 31% | 38% |
| Volume at $20K $16K+ | 15 | 27% | 13% | 27% |
| Same-block buyer groups 0–2 | 20 | 30% | 10% | 30% |
| Same-block buyer groups 3–9 | 21 | 43% | 29% | 24% |

Creator launch-buy size, creator wallet age, fee tier, holder count, sniper count, common-funder wallets and hour of day showed no usable difference. 17 coins came from repeat-ticker operators (creator buys of 14.8–41.6 HYPE from wallets minutes old): 82% rugged, 41% later 2x — the same as the rest.

The one large runner, QUANTLANA: $20K in 2.4 min; 79 holders; top-10 27%; 12 same-block groups; 0 snipers; 3% fresh; 10 wallets funded by the creator's funder; creator buy 4 HYPE from a new wallet; 1% fee; 90 buys / 25 sells; $4.7K volume. High $685K (32x), $47K at 16:30.

CLAUDE'S ANALYSIS
1. The only consistently positive result is "wait 10–12 minutes after $20K with no trade below $16K, then sell at +50%". It stays positive without its two best trades. Everything built on runners (trailing stops) is positive only because of QUANTLANA.
2. It is 16 trades. 11 wins is 69% (95% interval roughly 44–86%); with +50% wins and about −60% average losses, break-even is about 55%. Not established.
3. 616 rule combinations were tried on the same 48 coins, so a positive cell is expected by chance. The partial defence is that neighbouring rules agree (10 min, 12 min, 10 min with an $18K floor, end-price-only, "held then new high" are all positive with a +50% target), but they are the same coins, so they are not independent confirmations. 8 and 15 minutes are weaker and 5 and 20 are negative, which is a warning.
4. Possible mechanism: about a third of collapses happen inside 10 minutes, so the wait removes those, while entry is still early enough to catch the next push. On 2 Dec afternoon the collapses were much faster (median 7.4 min), so the market regime moves and the right wait may move with it.
5. A 40% trailing stop from entry is too tight for these coins (median hold 5 minutes; a third of sold coins later went 1.5x+ above the sale). But holding is worse: almost everything goes to zero within hours. So profits have to be taken actively.
6. The owner's aim is a big runner. The data says a runner is about 1 coin in 47 a day, and a pure runner card loses money while waiting for it. The compromise is to take +50% on half and keep half.
7. Capacity is small: the pool has roughly 100–120 HYPE of depth at $20K, so buys much above 2–3 HYPE move the price several percent. At 1 HYPE a buy, the best line made about 2.5 HYPE in 21 hours.
8. Snapshot features are leads only; none is strong enough to gate entries at n = 47.

CLAUDE'S PROPOSALS (paper only, rules frozen now, forward test)
- T50: buy 10 minutes after the first $20K crossing if no trade was below $16K; sell everything at +50%; stop at −50%; 6-hour limit.
- HALF: same buy; sell half at +50%; keep the rest on a 40% trail that only switches on after +50%.
- Keep the existing cards unchanged as comparison. Judge after 100+ buys, by day, with and without the best trade. No snapshot filters yet.

QUESTIONS
1. Is "10–12 minute hold, take +50%" a real lead or the expected product of 616 comparisons on 48 coins? How would you correct for the search, and what forward sample would convince you?
2. Is the proposed T50 / HALF pair the right forward test, or would you freeze something different (wait time, floor, target, stop, time limit)?
3. The collapse timing changed a lot between two sessions (median 7.4 vs 24 minutes). Should the wait be fixed, or tied to something measured (for example recent collapse times), and how would you do that without overfitting?
4. Are the fill assumptions (1 second delay, pool formula, measured fee, no gas) still too optimistic for a +50% target and a −50% stop on coins that can lose 80% in one trade? What would you stress?
5. Which of the snapshot leads (time to $20K, fresh-wallet share, top-10 share, sell share, volume) would you carry forward as a single pre-declared feature test, and which would you drop?
6. Given roughly 2 eligible coins an hour and about 1 large runner a day, is a runner strategy testable at all in a reasonable time, and how would you measure it?
