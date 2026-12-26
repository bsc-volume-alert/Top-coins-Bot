I am researching new-coin launches on the Montra launchpad (Elysium chain, a Kinetiq L2 with HYPE as gas, ~0.1 s blocks). A read-only recorder I run watches every Montra launch from the chain and, for each coin that reaches a $20K market cap, saves a snapshot of what was known at that moment, then follows the outcome. I want an independent, critical review of the analysis below and help designing the first PAPER-trading rules ("cards"). Be blunt: say where the reasoning is wrong, where the sample is too small, and what you would test instead. Facts and statistics only.

Code and notes (public):
- Recorder: https://github.com/bsc-volume-alert/Top-coins-Bot/blob/older-coins/montra/recorder.mjs
- Research notes: https://github.com/bsc-volume-alert/Top-coins-Bot/blob/older-coins/reports/books/ELYSIUM.md

BACKGROUND (measured earlier on ~3 h of launches)
- Montra has about 700 launches an hour. About 1% reach $20K, 0.3% reach $50K, 0.1–0.3% reach $100K. 77–80% never get a buy after the creator.
- Every coin starts near $2.8K market cap (42 HYPE), supply 1 billion, traded in a Uniswap V4 pool against native HYPE. Fee per coin is 1%, 2% or 3% of volume each way.
- "Rugged" here = fell back under $4K after reaching $20K.

THE DATA: 25 coins that reached $20K between 15:41 and 18:03 UK on 2 Dec 2026, observed until 18:21 UK. Two more "thin" coins that crossed $20K on a single buy of $20–33 are left out.
Columns are at the $20K moment unless marked otherwise. sameblock_groups = blocks in the first 5 minutes where 3+ wallets bought together. fresh = wallet's first activity under 24 h earlier (checked on the first 40 buyers + top 15 holders). linked = buyers funded by the same wallet. The last two columns before the version are market cap and holder count 1, 5, 10, 15 and 20 minutes after launch.

coin,launch_UK,min_to_20K,min_to_50K,min_to_100K,ATH_$K,min_to_ATH,now_$K_1821,rug_min_after_launch,holders@20K,top10%@20K,sameblock_groups,snipers_3s,fresh24h%_of_checked,fresh_hold%,linked_wallets,buys/sells@20K,vol_$K@20K,fee%,creator_age_h,creator_tx,creator_launch_buy_HYPE,mc_$K_at_1/5/10/15/20min,holders_at_1/5/10/15/20min,snapshot_version
TSRA#1,15:41,1.8,,,45,7.5,3,12.8,35,54,4,1,0,0,0,35/2,3.1,1,0.1,1,24.8,12/33/30/3/3,18/93/144/4/3,v2
PLATOMUS,15:43,47.7,,,29,142.5,27,alive,57,31,0,0,19,7,7,195/97,16.8,5,1.3,6,1.9,6/6/7/7/6,15/18/27/31/32,v2
ROVE#1,15:51,5.1,,,30,6.7,3,29.0,84,25,0,0,100,48,0,93/39,7.0,1,0.1,19,13.9,5/19/3/3/3,8/80/1/1/1,v1
SPH800#1,16:00,1.5,,,32,1.9,5,alive,58,32,10,8,12,8,7,143/246,17.9,1,553.7,25,2.0,15/5/7/6/5,46/22/22/21/15,v1
ROVE#2,16:04,5.1,12.6,24.0,107,26.5,33,alive,87,23,1,0,98,47,0,94/32,6.6,1,0.1,14,13.9,5/20/38/56/80,1/83/136/167/191,v1
OFR,16:07,0.2,,,41,2.2,19,alive,44,32,6,21,36,25,4,47/0,4.8,3,0.3,1,1.0,28/18/14/11/10,66/78/65/57/52,v1
TSRA#2,16:11,2.3,,,42,7.2,3,10.5,33,55,4,0,3,0,0,35/2,3.2,2,0.1,1,25.7,12/27/3/3/3,13/85/6/5/5,v1
OMBR,16:21,10.1,,,24,10.9,11,alive,77,20,10,6,37,15,3,144/49,14.3,3,0.2,1,0.6,3/11/17/19/17,5/53/71/82/80,v1
TSRA#3,16:23,3.6,,,29,6.7,3,11.2,61,35,4,0,0,0,0,55/23,4.4,1,0.1,3,24.8,10/24/23/3/3,23/81/130/2/1,v1
KIMCHI,16:36,14.3,,,31,23.4,5,alive,141,25,4,1,21,6,2,289/92,15.7,5,4.4,20,0.9,3/6/9/18/26,3/26/61/155/182,v1
HELIOS,16:41,2.9,13.7,25.4,261,59.7,141,alive,21,58,3,4,5,0,5,40/23,5.9,3,25.2,3,35.0,12/21/26/49/57,12/31/44/71/87,v1
MELYON,16:42,1.8,,,23,2.3,3,9.2,46,26,4,0,0,0,2,75/13,6.0,3,0.1,11,3.9,10/14/3/3/3,33/39/0/0/0,v1
HV,16:46,0.0,0.0,1.9,183,5.2,3,6.9,51,28,1,50,100,70,0,50/0,8.8,3,0.0,1,0.1,82/142/3/3/3,123/398/4/4/4,v1
BRANCH#1,16:47,1.9,20.9,,61,22.0,3,32.6,45,37,4,0,6,1,0,37/2,3.2,2,0.0,3,24.8,12/30/36/39/47,30/101/144/180/209,v1
SPH800#2,17:02,0.9,,,45,3.8,3,10.2,133,10,17,5,100,27,0,150/18,6.5,1,2.1,24,0.5,24/38/25/3/3,141/151/151/1/1,v1
ZENITH#1,17:07,2.8,,,24,3.1,3,3.5,164,31,3,4,26,35,6,195/124,19.5,2,0.0,3,31.9,11/3/3/3/3,82/2/2/2/2,v1
ZENITH#2,17:13,0.4,,,32,1.0,3,3.9,36,41,0,5,89,63,0,32/12,7.3,3,0.0,2,30.5,30/3/3/3/3,70/1/1/1/1,v1
Stepwell,17:20,9.3,,,36,15.7,29,alive,51,24,5,0,22,6,19,98/58,14.6,2,0.6,8,1.3,5/15/26/31/30,7/43/59/67/82,v1
BRANCH#2,17:22,6.5,,,30,9.6,3,13.5,87,30,5,2,2,0,0,97/56,7.5,1,0.1,3,20.8,12/19/24/3/3,22/74/116/4/4,v1
LABS,17:23,23.0,,,29,24.8,14,alive,68,26,5,3,18,11,0,158/66,13.9,1,72.9,25,0.3,4/5/4/6/9,11/20/23/33/43,v1
ORDISIUM#1,17:28,25.9,,,33,42.4,15,alive,90,21,4,14,43,1,0,218/139,22.2,2,,,18.7,8/9/15/18/16,41/48/64/72/70,v2
LIEN,17:30,2.2,,,46,3.0,3,3.1,106,11,19,4,93,31,0,118/14,5.4,2,2.6,16,0.0,4/3/3/3/3,27/1/1/1/1,v1
PROBITY,17:33,4.1,,,23,6.5,3,10.7,48,27,6,1,17,11,7,126/29,8.3,3,0.1,1,1.9,7/21/7/3/3,25/51/23/2/1,v1
ORDISIUM#2,17:34,2.5,,,49,3.8,3,3.9,109,11,20,5,93,28,0,176/58,7.5,2,2.7,24,0.1,4/3/3/3/3,21/1/0/0/0,v1
ZELOS,18:03,2.3,,,49,6.2,3,10.0,122,17,39,11,97,19,0,203/82,10.6,3,3.1,24,0.0,,,v2

WHAT I FOUND
1. Outcome: 15 of 25 rugged (60%). 4 reached $50K (ROVE#2, HELIOS, HV, BRANCH#1); 3 reached $100K (ROVE#2, HELIOS, HV). HV and BRANCH#1 rugged afterwards.
2. Buy every coin at $20K and hold to 18:21: average 0.68x before fees. But after $20K the later all-time high was at least 1.5x on 17 of 25, at least 2x on 11, at least 3x on 4 (HELIOS 13.0x, HV 9.2x, ROVE#2 5.4x, BRANCH#1 3.1x).
3. Speed splits the group. $20K in under 7 minutes: 19 coins, 15 rugged (79%), and all four 3x+ coins are in this group. $20K after 9+ minutes: 6 coins, 0 rugged, best later gain 1.8x.
4. Rugs are abrupt: median 7.4 minutes after the $20K moment (range 0.7–31). Holders go from 100–200 to under 5 between two 5-minute looks.
5. Bundle farms: 10+ same-block groups = 6 coins, 4 rugged, the other 2 down 65%+, none reached 3x. With 17+ groups and 93%+ fresh wallets: 4 of 4 rugged within 3–10 minutes of launch; their creator wallets were 2–3 h old with 16–24 transactions.
6. Fresh wallets 89%+ (8 coins): 7 rugged, 1 runner (ROVE#2). Creator launch buy of 20+ HYPE (8 coins): 7 rugged, 1 is HELIOS, the best coin. Second or third launch of the same ticker (7 coins): 6 rugged, 1 runner (ROVE#2). So no single $20K filter drops the rugs and keeps the runners.
7. HELIOS at $20K looked like the rugs: 21 holders, top 10 holding 58%, creator bought 35 HYPE at launch. It then climbed slowly ($21K at 5 min, $26K at 10, $49K at 15, $57K at 20), crossed $50K at 13.7 min, $100K at 25.4 min, peaked at $261K at 59.7 min and was $141K at 18:21.

MY IDEA: "REACH A LEVEL, THEN HOLD IT"
Buy only after a coin has reached a level and stayed near it for a set time, on the theory that surviving the window shows it is not a rug. Tested roughly with the 5-minute looks ("held" = market cap still at least 80% of the level at the first look after the wait; entry at that look's market cap; hold-to-now has no exit rule):

| Rule | Testable | Held | Held and later rugged | Failed | Failed and rugged | Held: later ATH from entry | Held: hold to 18:21 |
|---|---|---|---|---|---|---|---|
| $20K, wait 5 min | 21 | 9 | 4 | 12 | 10 | 3 of 9 reached 1.5x; HELIOS 10.1x | avg 0.92x |
| $20K, wait 10 min | 19 | 4 (ROVE#2, HELIOS, BRANCH#1, Stepwell) | 1 (BRANCH#1, at 33 min) | 15 | 13 | 5.4x, 1.6x, 1.3x, none | avg 1.09x |
| $20K, wait 15 min | 15 | 2 (HELIOS, BRANCH#1) | 1 | 13 | 11 | 4.6x, 1.3x | avg 1.26x |
| $50K, wait 5 min | 3 | 2 (ROVE#2, HELIOS) | 0 | 1 (HV) | 1 | 1.3x, 4.6x | avg 1.44x |

So waiting 10 minutes removed 13 of the 15 rugs, at the cost of a higher entry price. The averages depend almost entirely on HELIOS.

KNOWN WEAKNESSES OF THE DATA
- Only 25 coins from one 2.6-hour window on one day.
- No price path between the 5-minute looks yet, so stop-losses, dips and "held within 15–20%" cannot be tested properly. I plan to record high/low/last every 10 seconds per coin and simulate rules from that.
- 21 of the 25 snapshots (v1) include everything in the crossing block and may undercount fresh and linked wallets, because the block explorer often failed lookups and those were counted as old wallets. v2 snapshots stop at the crossing transaction.
- Block speed is not constant, so the sniper windows and the looks are about 10% approximate in time.
- ATH is a last-trade price in a thin pool; it may not be a price one could sell at.
- Dollar figures use HYPE at about $66.

QUESTIONS
1. Is "reach a level and hold it for N minutes" a sound way to separate survivors from rugs here, or is it survivorship bias? How would you test it properly?
2. With the 10-second price track I plan to add, which exact entry rules would you simulate first (level, wait time, allowed pullback), and which exits (target, stop, trailing stop, time limit)?
3. Rugs take a coin from 100+ holders to under 5 within minutes. How should a paper simulation price the exit so it is not too optimistic?
4. Which of the $20K-moment fields would you combine, and how, given that single filters each remove a runner?
5. How many coins do I need before trusting any of these rules, and how would you split the data to avoid fitting to HELIOS?
