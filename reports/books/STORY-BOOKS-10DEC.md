# Story books — full analysis of Book 1 (STORY-NOW), 10 Dec 2026, 16:55–22:54 UK

Paper only (pretend buys of 0.01 SOL). Clean start 16:55 UK: standard pump.fun curves only, 3 coins a story, AI verdict saved at entry.
Raw output with every trade: https://github.com/bsc-volume-alert/Top-coins-Bot/blob/older-data/jobs/sn2255.txt
Tool: https://github.com/bsc-volume-alert/Top-coins-Bot/blob/older-coins/reports/books/tools/story_now.mjs
Rules of the four books: reports/books/OLDER.md (entry "10 Dec 2026 (16:55 UK)").

## Result
- **127 closed trades, 11 profitable (9%), net −0.105 SOL on 1.28 SOL staked (−8.2%).** 99 separate stories; 11 had a winning trade.
- 9 reached the 2× exit: **+0.111 SOL**. 31 stopped at 0.70×: **−0.151 SOL**. 87 held 30 minutes: **−0.064 SOL**.
- Buying 1 s / 2 s / 3.5 s after the decision: −0.119 / −0.105 / −0.095 SOL — speed is not the problem.
- No trade peaked above 3×. Peaks: 80 never moved (under 1.02×), 26 reached 1.02–1.3×, 12 reached 1.3–2× (all 12 lost), 9 reached 2–3×. So the runner exit (Book 3) has nothing to catch in this sample: Book 3 −0.093 SOL on 122 trades.
- Book 2 (tweet 100–9,999 views): 19 trades, 2 won, −0.002 SOL. Book 4 (TOP-5): 1 trade, +0.009.

## Every winning trade
| Coin | Result | Exit | Entry (SOL mc; launch = 28) | Creator's buy | Tweet |
|---|---|---|---|---|---|
| GREG | +218% | 2× after 6 s | 28 | 0.049 | @greg16676935420 (2.1M) reply to @maticrobots naming a robot; 12 s old, 0 views |
| MDH | +144% | 2× after 4 s | 29 | 0.059 | @HatsuneMiku (515K), plush dolls video; 4.7 days old, 368K views |
| Omelet | +131% | 2× after 15 s | 54 | 0.92 | @Na1_N1ako (28K), rescued lab monkey; 42 s old, 0 views |
| ATTENTION | +117% | 2× after 33 s | 46 | 4.94 | 28-follower account quoting @clavicular (237K); 6 s old |
| TOILETBAG | +116% | 2× after 36 s | **9 (impossible)** | 0.049 | @nypost (4.3M) news item; 2 min old, 2.4K views |
| CLAVTOSHI | +112% | 2× after 326 s | 31 | 1.48 | @Pumpfun (754K), Clavicular/Satoshi story; 7 min old, 15K views; copy 13 |
| Banks | +102% | 2× after 19 s | **16 (impossible)** | 0.059 | 767-follower account, old meme, 489K views; 26 h old |
| Eisenkot | +92% | 2× after 74 s | 37 | 2.96 | @talschneider (177K), Israeli politics news; 10 min old, 4.7K views |
| ISHOWSPEED | +68% | 2× after 6 s | 28 | 0.049 | @MarioNawfal (4M), IShowSpeed dancing with a robot; 18 s old, 0 views |
| PATRICK | +44% | "stop" after 5 s (inconsistent) | 46 | 6.93 | 11K account quoting a viral clip; 6 s old |
| SQUIRREL | +15% | 30 min | 28 | 0.049 | @Dexerto (1.5M), squirrels stealing Christmas bulbs; 12 s old, 17 views |

## What the winners have in common
1. **They were over in seconds.** 6 of the 9 2× trades hit 2× within 4–36 seconds of the buy. Whether a real order can sell into a spike that short is untested.
2. **The creator's launch buy.** 5 of the 11 winners (GREG, ISHOWSPEED, TOILETBAG, SQUIRREL at 0.049 SOL; MDH and Banks at 0.059) were launched with the same tiny creator buy. Group "creator bought under 0.1 SOL": 32 trades, 19% winners, **+0.021 SOL** — the only creator-buy group in profit. This looks like a launching pattern (possibly one operator's bot) rather than a story effect. Not yet checked: whether the 0.049/0.059 coins share a creator wallet.
3. **Subject:** people and fun clips (a robot, a monkey, a streamer, a squirrel, plush dolls). named_person 23 trades +0.031; viral_video 17 trades, 18% winners; **news_event 47 trades, 4% winners, −0.078** (three quarters of the loss).
4. Video attached: 16 trades, 19% winners, +0.015. Photo 63 trades −0.063; no media 48 trades −0.056.

## What the losers have in common
1. **Nobody else bought the coin.** 80 of 127 (63%) never traded above our entry. Mostly large news and media accounts (NYSE, The Economist, People, ZeroHedge, PopCrave): the tweet is real, the coin is ignored. Each costs about 5%.
2. **Buying after the price had moved.** Entry against the launch price:
   - at launch price: 66 trades, −0.013
   - up to 15% above: 18 trades, +0.009
   - 15–50% above: 14 trades, −0.023
   - 50–150% above: 16 trades, −0.032
   - 150%+ above: 9 trades, −0.056 (0 winners)
   Entries more than 15% above launch: 39 trades, **−0.111 SOL = the whole loss**. Entries within 15% of launch: 84 trades, −0.004 (flat). The morning sample showed the same (28–32 SOL: +0.001 on 123; above: −0.283 on 122).
3. Creator bought 1 SOL+: 36 trades, −0.066. Creator bought nothing: 31 trades, 0 winners.
4. Quote tweets: 36 trades, 6% winners, −0.077. Author 1K–10K followers: 22 trades, 0 winners, −0.060.
5. Source label: creator_promo 15 trades, 7% winners, median −20%; amplifier 57 trades −0.046; independent 52 trades −0.026.

## What does NOT separate winners from losers
- AI grade: strong 12 trades 8% winners; plausible 115 trades 9%.
- Views at launch: under 100 → 78 trades, 8% winners, −0.095; 1K–10K → 12 trades, 17%, +0.004; 100K–1M → 15 trades, 13%. The morning's "100–10K views" edge is not visible tonight (20 trades, 2 winners, ≈ flat).
- Author size, verification, whether the owner follows the author, copy number.

## Data faults still present
- 4 trades show an entry BELOW the launch price (impossible on a pump.fun curve); 2 of them are winners (TOILETBAG, Banks; +0.022 SOL together). Cause not found. Without those 4: 123 trades, −0.114 SOL.
- PATRICK shows +44% with a "stop 0.70×" exit — inconsistent.
- 55 of the 127 trades are on mints not ending in "pump" that pass the standard-curve check; 41 of those never moved. Not yet established whether the bot sees all their trades.
- Exits inside the first seconds rely on a 2 s delay model, not on real orders.

## Reading
- No profitable rule is established. Two samples (morning and evening) agree on one thing only: buying a coin that has already risen more than ~15% above its launch price loses.
- The story check as built does not predict which coin attracts buyers: 63% attract none.
- Candidates for a frozen forward test (not yet adopted): (a) skip entries more than 15% above launch price; (b) skip news_event; (c) the under-0.1-SOL creator-buy group — first check whether it is one operator.
