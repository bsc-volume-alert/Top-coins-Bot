You are a quantitative analyst. Analyse ALL the paper buys of my Solana memecoin bot and find patterns that pick out the BIG RUNNERS (coins that went 5× or 10× after the buy) — and, more importantly, a buy rule plus exit that actually makes money from them. Work only from the data. Be blunt; if nothing works, say so. Do not invent figures.

DATA (public GitHub, raw files):
- ALL paper buys, one row per buy (4,303 rows, 25 Nov 13:16 → 3 Dec 18:23 UK): https://raw.githubusercontent.com/bsc-volume-alert/Top-coins-Bot/older-coins/reports/books/review/all_paper.csv
- The HIT50-ALL subset you may have seen before (427 rows): https://raw.githubusercontent.com/bsc-volume-alert/Top-coins-Bot/older-coins/reports/books/review/hit50_all.csv
- My notes (search "HIT50-ALL FULL ANALYSIS", "ChatGPT's HIT50-ALL review", "second AI review", "INSIDER60 profile", "NEW-5M runners vs rugs", "ALL HIT50 PAPER TESTS"): https://raw.githubusercontent.com/bsc-volume-alert/Top-coins-Bot/older-coins/reports/books/OLDER.md
- General lessons: https://raw.githubusercontent.com/bsc-volume-alert/Top-coins-Bot/older-coins/reports/books/LESSONS.md

WHAT THE ROWS ARE:
- Every row is a 0.05-SOL paper buy priced on a real routed quote (Jupiter), so slippage is included; real wallet fills have been about 2 points worse.
- first_book = the book that bought it; books = every book that bought the same coin at that moment. Main books:
  - NEW-5M / NEW-5M-EASY / NEW-10M / NEW-15M / NEW-20M: brand-new pump.fun coins measured at 5 / 10 / 15 / 20 minutes old (market cap, holders, volume, fees, top 10 rules).
  - HIT50-NOW / HIT100-NOW: a migrated coin whose market cap first crosses $50K / $100K, passing a screen (sells/h, top 10, bundlers). HIT50-ALL: the same $50K cross, every coin (research). HIT50-5M/10M, HIT100-5M/10M: delayed versions.
  - FAST-1M/3M/5M: 1/3/5 minutes after migration. BACK50/BACK100: coins coming back to $50K/$100K. CONFIRM-15/20/30 and WAIT5-UP: follow-ups that buy only after the look's own buy has risen. VOL*, RUG*, DIP15K, FARM-*, HH-BREAK, COMEBACK, NEW-FOUND: other experiments.
- source = where the signal came from; research_only = 1 if the row could never be a wallet buy.
- Readings at the buy: mc_at_buy_usd, liq_at_buy_usd, holders, holder_growth_5m_pct, traders_5m, buys_1m, buys_5m, vol_5m_usd, top5_share; Jupiter 1-hour: h1_vol_usd, h1_vol_to_mc, h1_buys, h1_sells, h1_traders, h1_net_buy_usd, h1_organic; secs_since_migration, vol_since_migration_usd; GMGN (shares 0–1): gmgn_top10, gmgn_bundlers, gmgn_insiders, gmgn_snipers_feed (LAGS on young coins — unreliable), gmgn_total_fees_sol, gmgn_sells_1h, gmgn_phishing, gmgn_bots, gmgn_fresh_wallets, gmgn_twitter, gmgn_holders, gmgn_liquidity_usd, audit_ok_of_4. Many columns are blank for some books — blank means "not read", never zero.
- peak_multiple_after_buy = the highest price seen after the buy ÷ buy price (a spike; not reachable in practice).
- Results (fraction of the stake): ret_t20…ret_t70 = sold by a 20%…70% trailing stop (or at 24 h); ret_h20…ret_h70 = half sold at 2×, the rest on that trail.

WHAT WE ALREADY FOUND (check it, do not just repeat it):
1. Big runners are common but not captured: 243 rows peaked at 5×+, 90 at 10×+, yet every book loses on average (h20: NEW-5M −5.8%, HIT50-NOW −10.0%, NEW-10M −8.7%, HIT50-ALL −20.7%). Even the 5×+ rows have a median h20 of −2%: the peaks are short spikes.
2. At the buy, the 5×+ rows look almost the same as the rest (median top 10 22.4% vs 22.4%, bundlers 32% vs 32%, fees 6.1 vs 6.3 SOL, 1h volume $74K vs $76K). The only visible differences: fewer sells in the last hour (900 vs 1,223) and faster holder growth (+66% vs +46% in 5 min).
3. HIT50-ALL (427 coins at the $50K cross): 1-hour volume under $50K held 54 of the 56 dead coins. Two independent reviews found the same core candidate: GMGN insiders ≥1% — with ≥60 s after migration (41 buys, h25 +17.7%, 0 dead) or with fees under 3 SOL (46 buys, h25 +15.3%, 0 dead); both together 32 buys, h25 +24.3%. Found after looking at the data; not yet tested forward.
4. NEW-5M: no reading separated runners from rugs (5-minute look).

WHAT I WANT FROM YOU:
1. Per book: n, % reaching 2×/5×/10×, mean and median of each exit, SOL at 0.05, without best 3, dead (≤ −90%), and each half of the period (split at the median time). Which books have ANY exit that is positive in both halves?
2. Big-runner patterns: compare rows that peaked ≥5× against the rest, and separately rows that peaked ≥5× AND kept it (ret_h20 > +50%) against rows that peaked ≥5× but gave it back. Use bands first, then a shallow tree / logistic model (3–4 features max), trained on the first half and tested on the second half only.
3. Does the INSIDER rule (gmgn_insiders ≥ 0.01, with ≥60 s after migration and/or fees < 3 SOL) also work outside HIT50-ALL — on HIT50-NOW, HIT100-NOW, FAST, BACK, NEW books? Report it per book.
4. Exits: is there a book or group where a wider exit (t40–t70, h40–h70) wins in BOTH halves — i.e. where riding the runners pays?
5. Propose up to 3 new books as exact codable rules (entry readings + exit), with expected buys per day, and say how many fresh buys each needs before trusting it.
6. Be explicit about overfitting: 4,303 rows over 8 days, many rows are the same coin bought by several books (use mint to de-duplicate where it matters), and market conditions change day to day.

Answer in plain English with tables. UK times.
