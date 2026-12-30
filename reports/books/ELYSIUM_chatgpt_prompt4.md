You are reviewing a small trading research project as a sceptical quantitative analyst. Please check the reasoning and the numbers, tell me where the conclusions are wrong or unsupported, and say what you would do differently. Do not be polite about it. Facts and statistics only.

BACKGROUND
- Chain: Elysium (chain 99901, gas token HYPE, about $58). Launchpad: Montra. Every coin is a Uniswap V4 pool against native HYPE, 1 billion supply, starting market cap about 42 HYPE (about $2.5K), 3% fee each way.
- About 5,500–7,000 Montra coins launch a day. 77–79% get no creator buy and no outside buyer and never move.
- A recorder reads every launch and trade from the chain and runs PAPER books (1 HYPE a buy, filled 1 second after the signal at the pool price with the real pool depth, 3% fee each way). A separate trader runs in DRY RUN (0.2 HYPE a buy, nothing sent). No real trade has been made yet.
- Date of this summary: 7 Dec 2026, 23:35 UK.

FILES (public GitHub, branch older-coins)
- Full research notes, in date order: https://github.com/bsc-volume-alert/Top-coins-Bot/blob/older-coins/reports/books/ELYSIUM.md
- Exit grid, all 27 creator-20+ coins: https://raw.githubusercontent.com/bsc-volume-alert/Top-coins-Bot/older-coins/reports/books/ELYSIUM_out_exitgrid20all_ex231234.txt
- Exit grid, crowd rules (36 buys) and creator bands on 7 h+ old coins: https://raw.githubusercontent.com/bsc-volume-alert/Top-coins-Bot/older-coins/reports/books/ELYSIUM_out_exitgrid_cx204220.txt and https://raw.githubusercontent.com/bsc-volume-alert/Top-coins-Bot/older-coins/reports/books/ELYSIUM_out_exitgrid20_dx222018.txt
- Earlier 46-hour replay: https://raw.githubusercontent.com/bsc-volume-alert/Top-coins-Bot/older-coins/reports/books/ELYSIUM_out_replay_rp181.txt
- Live page as text at 23:31 UK 7 Dec (all books): https://raw.githubusercontent.com/bsc-volume-alert/Top-coins-Bot/older-coins/reports/books/ELYSIUM_out_box2331.txt
- Code: recorder and paper engine https://github.com/bsc-volume-alert/Top-coins-Bot/blob/older-coins/montra/recorder.mjs · trader https://github.com/bsc-volume-alert/Top-coins-Bot/blob/older-coins/montra/trader.mjs · replay tool https://github.com/bsc-volume-alert/Top-coins-Bot/blob/older-coins/reports/books/tools/montra_devscan.mjs

RULE A — CREATOR BUY (buy 1 second after launch when the creator bought X HYPE inside the launch transaction; sell at 2x, or after 30 minutes; no stop)
Live paper since 6 Dec 14:40 UK (about 33 hours):
- Creator bought 20+ HYPE: 28 buys, 17 won, +7.81 HYPE (without the best trade +5.94). Same coins sold at 1.5x: 21 buys, 19 won, +8.64.
- Creator bought 10–20 HYPE: 47 buys, 14 won, −5.66.
- Creator bought 4–10 HYPE: 83 buys, 10 won, −8.91.
- All 4+ combined: 158 buys, 41 won, −6.76.
- Dry-run trader on the 20+ rule (since 7 Dec 19:45): 7 trades, 4 won, +0.439 HYPE at 0.2 a buy.
Replay on all 27 creator-20+ launches (38 hours, 30-minute limit, no stop; in profit / net HYPE):
1.3x 26/+8.3 · 1.5x 25/+10.7 · 2x 18/+9.2 · 2.5x 17/+11.6 · 3x 12/+4.0 · 4x 11/+5.1 · 5x 11/+8.6 · no target 8/−4.5.
Peak price ÷ buy price of the 27 coins: 13, 8.7, 7.1, 6.9, 5.8, 4.0, 3.1, 3.0, 2.9, 2.9, 2.8, 2.7, 2.5, 2.3, 2.0, 2.0, 1.9, 1.8, 1.7, 1.6, 1.6, 1.6, 1.5, 1.5, 1.4, 1.2, 1.2. Almost all later fell to about 0.34x of the buy price. A 20% trailing stop was the worst stop in every test; 30–50% trails and fixed stops changed little.
An earlier run on only the 17 older coins had 5x as the best exit (+8.7); adding the 10 newer coins reversed that.

RULE B — CROWD (decision 60 seconds after launch from the trades in those 60 seconds; trades, not wallets)
- CROWD30 = 30+ buys in the first 60 s. CLEAN20 = 20+ buys and at most 3 sells. Buy 1 HYPE one second later. Exit: 2x or 30 minutes. Rules frozen 7 Dec 17:55 UK; to be judged at 300 trades and 21 days.
- Live paper after 5.5 hours: CROWD30 27 buys, 8 won, −4.12 HYPE (it was +2.88 after the first 9). CLEAN20 4 buys, 2 won, +0.79.
- Launches since the freeze: 2,318; 2,112 had no buy in the first minute; 27 had 30+ buys and 6 of those doubled within 30 minutes (22%).
- Replay, 36 CROWD30 buys over about 48 hours (in profit / net / net without the best trade): 2x·30 min 14/+0.8/−0.6 · 2x·1 h 15/+2.3/+0.9 · 3x·1 h 13/+3.7/+1.7 · 4x·1 h 12/+6.3/+2.0 · 5x·1 h 11/+5.2/+0.8 · no target·1 h 11/+22.2/−2.2 (one coin went 76x). Trailing stops made every row worse.

OTHER LAUNCHPADS (counted only since 7 Dec 18:45 UK, no paper trades; "doubled" = within 30 minutes of the 60-second price)
- Pools with no launchpad hook, paired with HYPE: 129 pools, 31 of them second pools of Montra coins; 49 had 10–29 buys in the first minute and 15 of those doubled (31%).
- Ascend launchpad (paired with wrapped HYPE): 23 pools; of 8 with 10+ early buys, 1 doubled. Heavy selling inside the first minute (e.g. 55 buys / 24 sells).
- Fees on these pools have not been measured.

WHAT WE ARE DOING NOW
- Trader stays in dry run on creator 20+, 2x or 30 minutes.
- Side-by-side paper exits started tonight on the same buys: 20+ book at 1.5x / 2x / 2.5x / 3x / 4x / 5x (30-minute limit); crowd books at 2x·30 min / 3x / 4x / 5x / no target (1-hour limit).
- Plan: fund a wallet with about 5 HYPE and go live at 0.2 HYPE a buy on the 20+ rule to test real fills.

KNOWN WEAKNESSES (ours — add to them)
- Tiny samples: 28 trades for the only profitable rule; hundreds of exit combinations tried on 17–36 trades.
- Under 2 days of data, one market regime; many creator-20+ launches look like the same few deployers (creator buys cluster at 29–31 HYPE, entry market cap about $7.2K, many end at exactly 0.34x).
- Paper fills assume we get the price 1 second after launch; the first outside buy arrives a median 1.3 seconds after launch and snipers at 0.1 seconds in about a quarter of 4+ launches. Our own buy moving the price is not modelled. No real transaction has been sent.
- "Buys" are trades, not distinct wallets; wash trading is not filtered.

QUESTIONS
1. Is the creator-20+ result (28 trades, 17 won, +7.81) distinguishable from luck? What sample would you need, and what is a sensible confidence interval on the per-trade return?
2. The 20+ coins look like a repeated script by a few deployers (pump to 2–3x in under 2 minutes, then dump to 0.34x). If so, what does that imply for a buyer one second after launch, and what would you measure to confirm it (deployer address, funding source, who sells at the top)?
3. Between 1.5x, 2x and 2.5x for the 20+ rule: which would you choose on this evidence, or is there no basis to choose yet? How would you set up the comparison so it is not curve-fitting?
4. CROWD30 went from +2.88 to −4.12 in a few hours and the replay says break-even. Would you stop it, keep it on paper, or change the signal (distinct wallets, net HYPE in, sells ratio)? Is CLEAN20 worth continuing at about one trade an hour?
5. What is the single biggest risk in going live at 0.2 HYPE a buy now, and what would you check in the first 20 real trades?
6. The no-hook pools double more often than Montra crowd coins at the same early-buy count (31% vs about 9–22%). Is that worth pursuing, or is it likely an artefact?
7. Anything in the method (fills, fees, time limits, how "doubled" is counted) that you think is wrong.

Please answer each question with numbers where you can, and finish with a ranked list of what to do next.
