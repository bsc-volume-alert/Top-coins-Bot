# ChatGPT prompt 3 — Elysium / Montra launch signals (7 Dec 2026)

You are reviewing a data project as a sceptical quantitative analyst. Do not agree for the sake of it. Use facts and statistics only, plain English, and say clearly where the evidence is too thin.

## What we are doing
We study new coin launches on the Montra launchpad on Elysium (a Hyperliquid layer 2, gas token HYPE, about $59). Every coin starts at about $2,500 market cap in a Uniswap V4 pool against HYPE, 1 billion supply, 3% fee each way. Around 5,000 coins launch a day; over 90% never get a single outside buyer. We want a rule, usable by a bot within the first 60 seconds, that picks the few that run. A read-only recorder and a paper-trading engine run on our server; a live trader is built but only in dry run.

Full notes (newest findings at the bottom): https://github.com/bsc-volume-alert/Top-coins-Bot/blob/older-coins/reports/books/ELYSIUM.md
Scan tool: https://github.com/bsc-volume-alert/Top-coins-Bot/blob/older-coins/reports/books/tools/montra_devscan.mjs
Origins tool: https://github.com/bsc-volume-alert/Top-coins-Bot/blob/older-coins/reports/books/tools/montra_origins.mjs
Raw outputs: https://github.com/bsc-volume-alert/Top-coins-Bot/blob/older-data/jobs/cr1342.txt and https://github.com/bsc-volume-alert/Top-coins-Bot/blob/older-data/jobs/or1256.txt

## Finding 1 — the creator's own buy at launch (52 hours, 12,681 launches)
No creator buy: 9,349 launches, 0.1% doubled. Creator bought 1+ HYPE: 485 launches, 27 doubled, 17 reached 3x. Buying every such launch 1 second after launch lost with every exit we tried (about −96 HYPE on 485 one-HYPE buys with a 40% trailing stop). Only creator buys of 20+ HYPE looked different: 13 launches, 8 doubled, 7 reached $20K; "sell at 2x" made +1.7 HYPE on 13 buys, but −1.6 on 9 buys in a later, overlapping 32-hour window. Coins that double do it fast: median 75 seconds, slowest 20 minutes. Live paper since 6 Dec 14:40 UK: creator buy 4+ HYPE, sell at 2x: 38 buys, 16 won, +6.5 HYPE.

## Finding 2 — the eight top surviving Montra coins (LiquidV, LONGCAT, UNSEEN, YTR, Troy, PORTED, NUM, EACCAT; $0.4M–$1.5M today)
Creator buy: 180, 85, 28, 22, 15, 0.5, 0, 0 HYPE. All eight drew a crowd at once: 117–606 outside buys and 134–2,138 HYPE bought in the first 10 minutes; none traded below 0.99x of its starting price in the first hour; all doubled within 110 seconds. Six of eight creators had 3 or fewer earlier transactions.

## Finding 3 — the crowd as a signal (49 hours, 10,755 launches, any creator buy)
Outside buys in the first 60 seconds → share that later doubled from the 60-second price: 0 buys 0% (9,954 launches); 1–4: 1.4%; 5–9: 5.4%; 10–19: 10.7%; 20–29: 9.1%; 30–49: 27.3% (22 launches, 5 reached $20K); 50–99: 50% (14 launches, 7 reached $20K, but 79% of them are now under half that price). Measuring the crowd at 120 or 300 seconds instead is worse.
Paper, buying 1 HYPE at second 61: "30+ buys in 60 s", sell at 2x or after 30 minutes: 36 buys, 15 won, +3.0 HYPE (+1.6 without the best trade); both halves of the period positive (+0.4 and +2.6). "50+ buys": 14 buys, 8 won, +3.3. "Hold 1 hour" on 30+ buys: +21.6, but −2.3 without one coin that went 74x. That coin: creator buy 0.9 HYPE, 33 buys and 3 sells in its first 60 seconds, +29 HYPE net.
Possible lead read off the list (not yet tested as a rule): launches with 20+ buys and at most 3 sells in the first 60 seconds: 7 of 11 later doubled (7.8x, 74x, 6.1x, 6.0x, 3.6x, 2.1x, 2.1x). Crowds with nearly as many sells as buys mostly ended at 0.2–0.5x.

## Known weaknesses
Two days of data from one market phase. Dozens of rules tried on the same data. 9 to 42 trades per rule. "Buys" are trades, not distinct wallets. Paper fills assume a 1-second delay, 3% fee each way and our own price impact; real snipers buy 0.1 seconds after launch.

## What I want from you
1. Which of these findings would you trust, and which are most likely noise? Give the reasoning with numbers (for example, the chance of 15 wins in 36 by luck given the base rate).
2. What extra data should we collect for each launch in its first 60 seconds to separate real crowds from bots flipping? Rank the ideas by expected value and by how hard they are to collect from chain logs alone (distinct buyer wallets, wallet age and funding source, buy-size distribution, buy/sell imbalance, time between buys, creator history, same-block snipers, social links).
3. How should the forward test be designed so we do not fool ourselves: which rules to freeze now, how many trades before judging, what to hold out, how to handle one 74x coin dominating the result.
4. Which exit fits which signal: fixed 2x within 30 minutes, a trailing stop, or holding a part for the rare 50x+? How would you size that split?
5. What is the single most important thing we are probably getting wrong?
Give a step-by-step recommended path, most valuable step first.
