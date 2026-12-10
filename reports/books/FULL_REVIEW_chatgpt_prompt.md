You are a quantitative analyst reviewing my whole Solana memecoin bot. Work only from the data; check my numbers; be blunt. Big runners are the point of the game — judge books on their FULL results (runners included); use "without the best 3" only as a small-sample warning, not as the score.

DATA (public GitHub, raw files):
- Every paper buy, 4,303 rows, 25 Nov 13:16 → 3 Dec 18:23 UK: https://raw.githubusercontent.com/bsc-volume-alert/Top-coins-Bot/older-coins/reports/books/review/all_paper.csv
- HIT50-ALL (every migrated pump.fun coin at its first $50K cross), 427 rows: https://raw.githubusercontent.com/bsc-volume-alert/Top-coins-Bot/older-coins/reports/books/review/hit50_all.csv
- Real wallet trades and earlier review files: https://github.com/bsc-volume-alert/Top-coins-Bot/tree/older-coins/reports/books/review
- My notes (search "BOOK SCORECARD — 3 Dec 19:05", "HIT50-ALL FULL ANALYSIS", "the LIVE HIT50 screen vs the HIT50-ALL runners", "ChatGPT's ALL-PAPER big-runner review", "QCOIN, qSHIT, qDog"): https://raw.githubusercontent.com/bsc-volume-alert/Top-coins-Bot/older-coins/reports/books/OLDER.md
- Lessons: https://raw.githubusercontent.com/bsc-volume-alert/Top-coins-Bot/older-coins/reports/books/LESSONS.md
Column meanings are in the earlier prompts in the same folder (HIT50ALL_chatgpt_prompt.md, BIGRUNNERS_chatgpt_prompt.md). Key points: every row is a 0.05-SOL paper buy on a real routed quote (real fills ≈2 points worse); peak_multiple_after_buy is a spike, not reachable; ret_tXX = XX% trailing stop, ret_hXX = half sold at 2× then XX% trail; gmgn_snipers_feed LAGS on young coins (unreliable); blank = not read.

HOW THE LIVE BOT WORKS NOW (3 Dec):
- CONFIRM mode: every live signal is a card (website + Telegram); nothing is bought without my tap (0.05 SOL). Each buy gets an automatic 40% trailing stop (I can change it to 25/50/off, or "half at 2×"). A coin sold by its trail is watched 60 min and offered again (2X-BUYBACK card) if it reaches 2× the sale price.
- Cards come from: HIT50-NOW and HIT100-NOW (live screen: GMGN sells in the last hour < 2,500, top 10 holders 14–<35%, bundlers 10–<30% for HIT50-NOW), BACK50/100, FAST-3M/5M, NEW-5M / NEW-5M-EASY / NEW-10M / 15M / 20M (new coins at 5–20 minutes old).
- Real result since CONFIRM started (3 Dec 00:21): about −0.29 SOL. 12 card buys by 17:20: 1 small win, 11 losses; three coins held WITHOUT a stop (QCOIN, qSHIT, qDog) lost 79–95% each — a 40% trail would have lost ≈0.018 SOL instead of 0.133. 8 of the 12 were new-coin cards.

MY CONCLUSIONS (check them):
1. Scorecard, full results incl. runners (h20 average): NEW-5M 777 buys −5.8%; HIT50-NOW 562 −10.0%; NEW-10M 529 −8.7%; HIT50-ALL 450 −15.6%; NEW-15M/20M about −8%; FAST −6 to −8%; CONFIRM-15/20/30 about −6%; HIT100-NOW −12.9%; delayed HIT books −18 to −28%; VOL books −21 to −75%; BACK50 −0.9% (23); BACK100 +11.7% (11). 35 of 36 books lose with every runner counted.
2. Runners exist (243 buys peaked 5×+, 90 peaked 10×+) but are short spikes: median h20 of the 5×+ buys is about −2%; wider exits (t40–t70) do worse overall. No at-buy reading predicted runners on later data (out-of-sample AUC ≈0.5).
3. Rug filter: on HIT50-ALL, 1-hour volume under $50K held 54 of 56 dead coins; sells ≥2,500/h and top 10 ≥35% also hold most rugs.
4. Live HIT50 screen on the 427 HIT50-ALL coins: passes 50 (h20 −2.9%, 1 dead, 12 coins that reached 3×); refuses 377 (−17.3%, 55 dead, 69 that reached 3×). On 438 earlier unseen HIT50 coins it passed 65 at +6.4%, 0 dead.
5. The one add-on that adds coins without adding rugs: screen OR (GMGN insiders ≥1% AND ≥60 s since migration AND fees < 3 SOL). On the 427 coins it adds 31 coins: h20 +13.3%, 0 dead, 4 reached 5×. On 438 unseen coins it adds 30: h20 +3.1%, median −4.3%, 1 dead, none reached 5×. Loosening bundlers or top 10 instead adds rugs.

WHAT I WANT FROM YOU:
1. Re-check the scorecard and points 3–5 from the CSVs (de-duplicate by mint where the same coin appears in several books).
2. Which live card sources should I keep, and which should I switch off, judged on FULL paper results per book (and per exit)? Is switching off the new-coin cards justified?
3. Is there any rule that adds coins to the live HIT50/HIT100 screen without adding rugs, validated on BOTH the 427 HIT50-ALL coins AND the earlier unseen HIT50 coins (split by time)? Report: added coins, mean and median result, dead count, coins reaching 3×/5×, buys per day.
4. Exits for live card buys: compare t25 / t40 / h25 / h40 per card source, full results, both halves. Does a 40% trail look right for each source?
5. Give me a short, exact list of live changes (rule by rule) you would make now, and what to only paper-test. Say plainly what is still unknown.

Plain English, tables, UK times.
