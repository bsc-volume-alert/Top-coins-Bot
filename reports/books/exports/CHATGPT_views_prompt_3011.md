I run a PAPER-trading bot for new Solana pump.fun memecoins (0.5 SOL a buy, nothing real). I want an independent, sceptical second analysis. Please be strict: facts and statistics only, no agreeing for the sake of it.

THE TWO QUESTIONS THAT MATTER
1. Does any filter ("view") help catch MORE RUNNERS (coins that go 3× or more after the buy, or reach a $100K market cap)?
2. Does any filter STOP MORE RUGS (coins that lose 50%+ even with a 20% trailing stop)?
A view is a subset of its book's buys, so it can never add a runner its book did not buy. The real test is: of the book's runners, how many does the filter KEEP, and of its rugs, how many does it CUT, compared with a random pick of the same size, on buys made AFTER the filter was defined.

DATA (public GitHub, please read them directly)
- Every live buy with all readings, every exit, runner/rug flags and which views it belongs to (1,831 rows, to 30 Nov 13:25 UK):
  https://raw.githubusercontent.com/bsc-volume-alert/Top-coins-Bot/older-coins/reports/books/exports/ALL_live_buys_with_views_3011.csv
- My view review: https://github.com/bsc-volume-alert/Top-coins-Bot/blob/older-coins/reports/books/exports/VIEWS_review_3011.txt
- My readings research (snipers, bundlers, top 10, fees, holders, volume…): https://github.com/bsc-volume-alert/Top-coins-Bot/blob/older-coins/reports/books/exports/READINGS_research_3011.txt
- Scripts that made them: https://github.com/bsc-volume-alert/Top-coins-Bot/tree/older-coins/reports/books/tools (viewrev.py, readres.py, viewcsv.py)
- The bot's rules: https://github.com/bsc-volume-alert/Top-coins-Bot/blob/older-11-review/older/src/spec.mjs and the view definitions (VIEWS, h50Class) in https://github.com/bsc-volume-alert/Top-coins-Bot/blob/older-11-review/older/src/page.mjs
- Earlier notes and lessons: https://github.com/bsc-volume-alert/Top-coins-Bot/blob/older-coins/reports/books/OLDER.md

COLUMNS (CSV)
books = the book(s) that bought it (NEW-5M/10M/15M/20M = a brand-new coin measured at 5/10/15/20 minutes old; HIT50-NOW / HIT100-NOW = bought the moment a coin first hits $50K / $100K; BACK50/BACK100 = bought back at $50K/$100K after a NEW book sold it; FARM-21K, FAST-3M/5M = new, few buys). first_new_buy_of_coin = 1 for each coin's first NEW-book buy. views = the filters it passes. g_* = GMGN reading at the buy (top10, bundlers, snipers, insiders, phishing, bot, fresh wallets are fractions 0–1; fees in SOL; ath = all-time high $). fees_per_10k_vol = SOL of fees per $10K of Jupiter 1-hour volume. mk_* = Jupiter 1-hour figures at the buy. h50_class = normal/risky/danger (normal: under 2,500 sells in the last hour AND top 10 under 35%; danger: 5,000+ sells, or both). peak_multiple = highest value after the buy ÷ buy price. runner_3x, reached_100k, rug_t20_le_-50pct = flags. ret_tXX = return on an XX% trailing stop; ret_hXX = half sold at 2× then XX% trail (the wallet rule is h20); ret_bXX = stop XX% under the buy price. Returns are fractions of the stake (0.5 SOL). hand_sold = I sold it by hand (ignore for the rules).

WHAT I FOUND (please check, do not trust)
- HIT50-NOW: 380 buys, 53 runners, 53 rugs, −23.5 SOL on h20. The rugs look like fake-holder coins: top 10 ~40%, ~2,300 holders, ~4,200 sells/hour, organic ~24, fresh wallets ~0.6%, bot ~9%, fees ~1 SOL, 5-minute volume ~$4K. The live SLEEP screen (sells <2,500 AND top 10 14%–35%) kept 151 buys with 0 rugs and 29 of 53 runners (+0.12 SOL). Fees ≥2 SOL also cut every rug but kept fewer runners. Beyond the screen, my rule search found nothing that held on the second half.
- NEW books: 563 first buys, 75 runners, only 5 rugs, −12.1 SOL. Rugs are not the problem; the losses are the 20% stop. No reading separated runners from the rest. 5M-FEE107 (fees/$10K ≥1.07) looked strong in the past but lost on new buys.
- Views judged on buys after they were made: only HIT50-NORMAL (= the screen) clearly works. 5M-H300 (300+ holders) and HIT50-A-TEST (normal + snipers under 0.44%) are slightly better but tiny samples. The rest failed.

WHAT I WANT FROM YOU
1. Re-check my numbers from the CSV. Say where I am wrong.
2. For each view and for HIT50-NOW and each NEW book: runners kept vs rugs cut vs a random subset of the same size, before vs after the view's creation date (dates are in VIEWS_review_3011.txt). Use a proper permutation test; report the "without the best 3 coins" figure.
3. Search for any rule (any reading, including snipers, bundlers, insiders, top 10, fees, fees per $10K, phishing, bot, fresh, holders, sells, organic, volume, hour) that catches MORE runners or cuts MORE rugs than the current screen, fitted on the older half and tested on the newer half by TIME, with a shuffle control repeating the whole search. Only report rules that survive.
4. For NEW books specifically: is there any reading that predicts a runner at the 5/10/15/20-minute look? If not, say so plainly.
5. Exit: for the runners, which exit (from the ret_ columns) keeps the most of them without letting the rugs cost more?
6. Final list: which views to KEEP, which to REMOVE, and one concrete rule to test next (with exact numbers), or "nothing found".
Keep it plain English, tables where useful, every claim with the count of buys behind it.
