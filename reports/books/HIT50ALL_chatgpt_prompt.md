You are a quantitative analyst. Analyse a Solana memecoin paper-trading book and look for a NEW profitable buy rule ("book"). Work only from the data. Be blunt: if nothing is profitable, say so. Do not invent figures.

DATA (public GitHub, read the raw files):
- CSV, one row per paper buy (427 rows): https://raw.githubusercontent.com/bsc-volume-alert/Top-coins-Bot/older-coins/reports/books/review/hit50_all.csv
- My notes and earlier conclusions (search for "HIT50-ALL FULL ANALYSIS" and "ALL HIT50 PAPER TESTS"): https://raw.githubusercontent.com/bsc-volume-alert/Top-coins-Bot/older-coins/reports/books/OLDER.md
- General lessons from earlier books: https://raw.githubusercontent.com/bsc-volume-alert/Top-coins-Bot/older-coins/reports/books/LESSONS.md
- Earlier review files (live trades, other paper books): https://github.com/bsc-volume-alert/Top-coins-Bot/tree/older-coins/reports/books/review

WHAT THE BOOK IS:
- HIT50-ALL = a paper buy of EVERY pump.fun coin (already migrated to its PumpSwap pool) at the moment its market cap first crosses $50K. 30 Nov 20:58 → 3 Dec 15:17 UK.
- Stake 0.05 SOL. Buy and sell prices are real routed quotes (Jupiter), so slippage is included; real wallet fills have been about 2 points worse.
- screen_passed_HIT50NOW = 1 if the coin also passed the live screen at the time (sells in the last hour under 2,500 and top 10 holders 14–35%; from 2 Dec 19:30 also bundlers 10–30%).

COLUMNS:
- time_uk, id, mint, symbol, books (which paper books bought it)
- At the buy: mc_at_buy_usd, liq_at_buy_usd, holders, holder_growth_5m_pct, traders_5m, buys_1m, buys_5m, vol_5m_usd, top5_share
- Jupiter 1-hour stats at the buy: h1_vol_usd, h1_vol_to_mc, h1_buys, h1_sells, h1_traders, h1_net_buy_usd, h1_holders
- Migration: secs_since_migration, vol_since_migration_usd, unbroken_climb (1 = climbed from migration to $50K without a break)
- GMGN reading at the buy (shares are 0–1): gmgn_top10, gmgn_bundlers, gmgn_insiders, gmgn_snipers_feed, gmgn_total_fees_sol, gmgn_sells_1h, gmgn_phishing, gmgn_bots, gmgn_fresh_wallets, gmgn_ath_before_usd, gmgn_twitter, gmgn_holders, gmgn_liquidity_usd, audit_ok_of_4
  - WARNING: gmgn_snipers_feed is known to LAG on young coins (it shows snipers who have already sold — e.g. 60% in the feed while GMGN's website showed 0.2%). Treat it as unreliable.
- peak_multiple_after_buy = the highest price seen after the buy ÷ the buy price (a spike; not reachable in practice)
- Results as a fraction of the stake (−0.25 = −25%):
  - ret_t20…ret_t70 = sold by a 20%…70% trailing stop from the high (or at 24 h)
  - ret_h20…ret_h70 = half sold at 2×, the rest on that trailing stop
  - dead_h20_le_-90pct = 1 if ret_h20 ≤ −90%

MY CONCLUSIONS SO FAR (check them, do not just repeat them):
1. Peaks are big (35% reached 2×, 19% 3×, 13 coins 10×+), but every exit loses on average: h20 −15.6% (−3.32 SOL on 427 buys), and wider trails are worse (t70 −58%, h70 −40%). The peaks are short spikes.
2. The strongest single filter is 1-hour volume at the buy: under $50K → 251 coins, −24.1%, 54 of the 56 dead coins; $50K or more → 176 coins, −3.3%, 2 dead, 28% reach 3×. Volume ÷ market cap under 1 says the same.
3. Steady "avoid" signals (both halves of the period agree): sells ≥2,500 in the last hour; top 10 ≥30%; 15–60 minutes after migration; holders growing under 10% in 5 minutes; fresh wallets under 5%; insiders exactly 0% (all 56 dead coins had 0% insiders); fees under 3 SOL (all 56 dead coins, but also most of the 10× spikes).
4. No signal: snipers, market cap at the buy (all about $50K), Twitter, hour of day, ATH before the buy.
5. Best groups found (h20): volume ≥$50K + sells <2,500 + fees <3 SOL → 53 coins, +3.6%, 0 dead; volume ≥$50K + sells <2,500 + fees ≥3 SOL + bundlers 5–30% → 38 coins, +1.6%, 0 dead. Both are near break-even and were chosen after looking at the data.

WHAT I WANT FROM YOU:
1. Re-check my numbers from the CSV (n, mean ret_h20, dead count) for the whole book and the groups above. Say where you disagree.
2. Find what separates the coins that reached 3×+ AND kept it (ret_h20 > +50%) from the rest. Use univariate bands first, then a simple decision tree or logistic regression with at most 3–4 features. Report every rule with: n, mean return, median, SOL at 0.05, result without the best 3 coins, dead count, and the result in each half of the period (split at the median time) — a rule that only works in one half is not a rule.
3. Test exits: for the best groups, which of t20–t70 / h20–h70 is best, and does any time-based or volume-based exit you can build from the columns do better?
4. Propose up to 3 NEW books, each as an exact rule list I can code (e.g. "1-hour volume ≥ $50K, sells < 2,500, top 10 < 30%, insiders ≥ 0.1%, exit h30"), with the expected result and how many buys a day it would make.
5. Say plainly how much of this could be overfitting with 427 coins over 2.7 days, and what sample size we need before trusting each proposed book.

Answer in plain English with tables. UK times.
