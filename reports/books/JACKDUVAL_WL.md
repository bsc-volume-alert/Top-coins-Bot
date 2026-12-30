# Jack Duval real book — winners against losers (data, 12 Dec 2026 12:57 UK)

Real trading at 0.05 SOL a buy, 21:24 on 11 Dec to 12:57 on 12 Dec (UK = UTC). 45 real round trips, 29 up, wallet +0.0914 SOL after all fees.
Book B buys the launcher's new coin about 3 blocks after launch and sells when the team's own buying wave ("cluster") is seen, or at a 16 s timeout.
Book D buys about 5 s before Jack's public buy is expected and sells 5 s after it.
Real percentages are true (the program's doubled log figure is halved). Paper uses 0.1 SOL and enters 9 blocks after launch.
Caution: `outsiders_at_close` and `txs_at_close` are counted when the paper trade closed, so timeouts (16 s) had longer to collect them — they were NOT known at buy time. `paper_entry_curve_sol` is read at the paper entry (about 1.6 s after launch), after an early wave has already moved the price.
"buyable = no" means the wallet's buy was refused because the coin is not priced in SOL.

```
REAL TRADES CSV
time,book,coin,real_pct,real_sol,how_ended,buy_blocks_after_launch,buy_ms_after_signal,hold_s,creator,dev_open_buy_sol,paper_entry_curve_sol,paper_pct,paper_how_ended,team_wave_ms,team_wave_wallets,jack_buy_ms,outsiders_at_close,txs_at_close,mins_since_prev_team_launch
21:29:35,D,TRUMP,64,0.0319,5 s after Jack's buy,39,8312,10.6,,,69.0,37,5 s after Jack's buy,0,3,13554,0,2737,4.5
21:31:07,D,TRUMP,-11,-0.0057,5 s after Jack's buy,43,9311,6.7,9s53vL,0.00,58.4,-55,5 s after Jack's buy,0,3,10781,0,1113,1.5
21:32:21,D,BABYTRUMP,-24,-0.0121,5 s after Jack's buy,41,8386,8.7,DHr6UA,,55.1,-25,5 s after Jack's buy,0,3,11092,0,1308,1.3
21:45:18,B,BABYCOIN,9,0.0043,cluster seen,3,617,9.0,DHr6UA,,52.4,17,cluster seen,9174,3,25245,19,577,9.7
21:47:47,B,JACK,31,0.0153,cluster seen,3,589,1.7,DHr6UA,0.00,51.6,46,cluster seen,2050,3,8094,24,242,2.7
22:01:11,B,AI,43,0.0216,16 s timeout,2,504,15.8,DHr6UA,,52.4,53,16 s timeout,,,,34,875,1.6
22:48:26,B,SHIBA,49,0.0245,cluster seen,3,688,3.5,DHr6UA,,53.0,29,cluster seen,3811,2,13913,13,632,25.1
23:04:41,B,ALP,37,0.0183,cluster seen,4,802,4.2,DHr6UA,,52.5,47,cluster seen,4613,3,18913,26,778,16.1
23:08:51,B,DeFAI,26,0.0131,cluster seen,3,597,1.8,DHr6UA,,49.4,28,cluster seen,2210,3,,28,337,1.0
23:11:53,B,Time,13,0.0067,cluster seen,3,590,2.2,DHr6UA,,51.5,21,cluster seen,2517,3,17126,23,389,3.0
23:13:47,B,Duve,55,0.0277,cluster seen,3,642,1.5,DHr6UA,,59.8,21,cluster seen,1850,3,12672,18,237,1.9
23:16:39,B,Steve,-59,-0.0295,16 s timeout,3,615,15.7,DHr6UA,0.00,52.7,-56,16 s timeout,,,,21,1316,2.9
23:18:38,B,Steve,-68,-0.0339,16 s timeout,3,712,15.6,DHr6UA,,44.6,-52,16 s timeout,,,,20,504,1.5
23:29:12,B,PHP,-72,-0.0360,16 s timeout,3,614,15.8,DHr6UA,,45.1,-51,16 s timeout,,,,18,598,1.0
23:34:21,B,altmun,-63,-0.0313,16 s timeout,3,592,15.7,DHr6UA,,51.0,-57,16 s timeout,,,,28,1689,2.1
23:48:31,B,leap,1,0.0004,cluster seen,2,512,2.9,DHr6UA,,45.7,49,cluster seen,2983,3,13351,31,472,4.5
23:52:02,B,AI,-13,-0.0066,cluster seen,2,398,9.1,DHr6UA,,71.1,-53,cluster seen,9276,3,15659,17,1918,2.7
00:42:40,D,goot,11,0.0057,5 s after Jack's buy,48,10475,11.3,DHr6UA,0.00,45.6,-1,5 s after Jack's buy,1939,3,16425,23,524,10.5
01:08:05,B,SMH,7,0.0033,cluster seen,3,598,1.8,DHr6UA,,61.4,-22,cluster seen,1979,3,14244,22,534,5.4
01:27:43,B,NANCY,3,0.0017,cluster seen,4,799,2.2,DHr6UA,0.00,47.4,37,cluster seen,2496,3,18003,22,474,1.9
01:35:31,B,GOAT,34,0.0169,cluster seen,7,1134,1.6,DHr6UA,,43.7,65,cluster seen,2239,3,,21,401,3.7
01:39:56,B,KEEGAN,72,0.0360,cluster seen,5,715,1.2,DHr6UA,,67.9,-17,cluster seen,1514,3,16218,24,532,1.7
04:00:16,B,QUANTS,-62,-0.0312,16 s timeout,3,599,15.7,DHr6UA,,49.7,-60,16 s timeout,,,,29,987,140.3
04:03:43,B,2027,-64,-0.0318,16 s timeout,3,625,15.7,DHr6UA,,48.5,-55,16 s timeout,,,,27,1794,3.2
04:25:35,B,TERPBOT,51,0.0256,cluster seen,7,1391,0.8,DHr6UA,,61.6,-14,cluster seen,1848,3,16211,14,280,11.4
04:35:25,B,DV,54,0.0272,cluster seen,6,1372,0.8,DHr6UA,,71.3,-25,cluster seen,1964,3,15691,17,390,9.8
08:27:32,B,normie,20,0.0101,16 s timeout,4,622,15.8,DHr6UA,0.00,48.5,24,16 s timeout,,,,19,1451,12.7
08:28:45,B,Boar,52,0.0260,cluster seen,3,608,2.1,DHr6UA,0.00,46.5,69,cluster seen,2253,3,16938,19,622,1.5
08:44:07,B,GOAT,-53,-0.0264,16 s timeout,5,1004,15.4,DHr6UA,0.00,47.1,-57,16 s timeout,,,,20,1338,5.7
08:51:36,B,Hashcover,41,0.0204,cluster seen,3,593,1.8,DHr6UA,,50.3,45,cluster seen,2198,3,13518,17,289,4.6
08:56:03,B,Ghosti,-61,-0.0303,16 s timeout,5,1056,15.3,DHr6UA,,50.0,-55,16 s timeout,,,,10,1245,4.4
08:59:18,B,CATINU,71,0.0356,cluster seen,6,1230,9.5,DHr6UA,,49.3,75,cluster seen,10311,3,23781,10,1010,3.3
09:03:54,B,SAFE,-52,-0.0262,16 s timeout,3,601,15.8,DHr6UA,0.00,50.8,-62,16 s timeout,,,,15,1632,2.3
09:06:31,B,BEC,55,0.0275,cluster seen,3,623,0.6,DHr6UA,0.00,61.4,-26,cluster seen,1014,3,11584,14,210,1.7
09:15:43,B,DI,60,0.0299,cluster seen,3,597,2.9,DHr6UA,0.00,44.8,104,cluster seen,3086,2,12874,31,418,3.3
09:17:43,B,DECEL,-72,-0.0361,16 s timeout,3,718,15.6,DHr6UA,,49.7,-65,16 s timeout,,,,15,562,2.0
09:18:10,D,DECEL,15,0.0076,5 s after Jack's buy,64,14127,6.5,DHr6UA,,42.0,18,5 s after Jack's buy,5848,3,15368,20,505,0.2
09:18:56,D,CI,4,0.0021,5 s after Jack's buy,66,14083,6.9,DHr6UA,,42.5,4,5 s after Jack's buy,5786,3,15722,11,578,0.8
09:23:34,B,TOKENMAXXING,-63,-0.0317,16 s timeout,3,595,15.8,DHr6UA,,44.3,-53,16 s timeout,,,,14,743,4.9
09:28:58,B,Po,45,0.0226,cluster seen,5,1131,2.0,DHr6UA,,43.4,75,cluster seen,2690,3,15693,17,310,2.7
09:30:46,D,Po,-17,-0.0083,5 s after Jack's buy,47,10127,8.1,DHr6UA,,54.4,-15,5 s after Jack's buy,1684,3,12938,21,259,1.7
09:31:49,B,PRUNCE,23,0.0117,cluster seen,2,403,3.7,DHr6UA,,43.2,55,cluster seen,3880,2,10546,20,403,0.0
09:40:19,B,INU,11,0.0053,cluster seen,3,616,2.5,DHr6UA,,50.4,26,cluster seen,2639,3,15751,16,445,6.4
09:42:18,B,SOL,-63,-0.0313,16 s timeout,3,598,15.6,DHr6UA,,43.3,-50,16 s timeout,,,,19,957,2.0
09:42:58,B,TASTE,43,0.0213,cluster seen,4,890,3.2,DHr6UA,,45.1,54,cluster seen,3911,2,7687,24,459,0.9

PAPER BOOK B CSV (every signal, 0.1 SOL paper; buyable=no means the wallet was refused: not priced in SOL)
time,coin,paper_pct,how_ended,buyable,creator,dev_open_buy_sol,entry_curve_sol,team_wave_ms,team_wave_wallets,jack_buy_ms,outsiders_at_close,txs_at_close,mins_since_prev_team_launch
21:45:18,BABYCOIN,17,cluster seen,yes,DHr6UA,,52.4,9174,3,25245,19,577,9.7
21:47:47,JACK,46,cluster seen,yes,DHr6UA,0.00,51.6,2050,3,8094,24,242,2.7
21:52:00,MOGGED,15,cluster seen,no,DHr6UA,,42.7,2151,2,15376,9,57,4.0
21:59:35,FILES,-30,16 s timeout,no,DHr6UA,,39.8,,,,12,89,7.5
22:01:11,AI,53,16 s timeout,yes,DHr6UA,,52.4,,,,34,875,1.6
22:04:30,PERPINU,-20,cluster seen,no,DHr6UA,,41.5,8786,3,,16,217,3.3
22:14:58,OAI,-12,cluster seen,no,DHr6UA,,47.6,1426,3,10224,21,63,10.5
22:21:21,PRIVACY,36,cluster seen,no,DHr6UA,,41.2,3394,3,,20,145,6.7
22:48:26,SHIBA,29,cluster seen,yes,DHr6UA,,53.0,3811,2,13913,13,632,25.1
23:04:41,ALP,47,cluster seen,yes,DHr6UA,,52.5,4613,3,18913,26,778,16.1
23:07:52,MCM,-37,16 s timeout,no,DHr6UA,,41.0,,,,9,374,3.2
23:08:51,DeFAI,28,cluster seen,yes,DHr6UA,,49.4,2210,3,,28,337,1.0
23:11:53,Time,21,cluster seen,yes,DHr6UA,,51.5,2517,3,17126,23,389,3.0
23:13:47,Duve,21,cluster seen,yes,DHr6UA,,59.8,1850,3,12672,18,237,1.9
23:16:39,Steve,-56,16 s timeout,yes,DHr6UA,0.00,52.7,,,,21,1316,2.9
23:16:49,Steve,15,cluster seen,yes,DHr6UA,,49.3,6674,2,13544,29,449,0.4
23:18:38,Steve,-52,16 s timeout,yes,DHr6UA,,44.6,,,,20,504,1.5
23:22:29,SEINFELD,42,cluster seen,yes,DHr6UA,,46.8,5152,3,,10,431,4.1
23:28:02,CAPYBARA,28,cluster seen,no,DHr6UA,,42.1,4094,3,,15,92,5.5
23:29:12,PHP,-51,16 s timeout,yes,DHr6UA,,45.1,,,,18,598,1.0
23:32:15,WCS,30,cluster seen,no,DHr6UA,,42.8,2273,3,19248,15,67,3.1
23:34:21,altmun,-57,16 s timeout,yes,DHr6UA,,51.0,,,,28,1689,2.1
23:40:30,OWNERS,21,cluster seen,no,DHr6UA,,41.9,2418,3,22528,13,81,4.3
23:43:30,CARROT,36,cluster seen,no,DHr6UA,,41.5,2854,3,,14,132,3.0
23:43:59,CARROT,-51,16 s timeout,yes,DHr6UA,,50.5,,,,12,552,0.5
23:48:31,leap,49,cluster seen,yes,DHr6UA,,45.7,2983,3,13351,31,472,4.5
23:49:40,CRYPTO,15,cluster seen,no,DHr6UA,,44.1,2109,3,,13,76,1.1
23:52:02,AI,-53,cluster seen,yes,DHr6UA,,71.1,9276,3,15659,17,1918,2.7
00:31:58,AGI,-18,cluster seen,no,DHr6UA,,52.7,1414,3,10512,13,81,36.3
00:42:30,goot,-40,cluster seen,yes,DHr6UA,0.00,73.0,1939,3,16425,23,524,10.5
01:02:41,David,38,16 s timeout,yes,DHr6UA,,52.1,,,,19,2046,20.2
01:08:05,SMH,-22,cluster seen,yes,DHr6UA,,61.4,1979,3,14244,22,534,5.4
01:16:08,2027,38,cluster seen,yes,DHr6UA,0.00,45.7,2984,3,,21,651,8.2
01:25:46,HIJ,-50,16 s timeout,yes,DHr6UA,,50.9,,,,20,1004,9.4
01:27:43,NANCY,37,cluster seen,yes,DHr6UA,0.00,47.4,2496,3,18003,22,474,1.9
01:32:07,LI,-48,16 s timeout,yes,DHr6UA,,44.0,,,,22,1825,4.4
01:35:31,GOAT,65,cluster seen,yes,DHr6UA,,43.7,2239,3,,21,401,3.7
01:38:17,CLAV,-36,16 s timeout,no,DHr6UA,,40.9,,,,9,549,2.5
01:39:56,KEEGAN,-17,cluster seen,yes,DHr6UA,,67.9,1514,3,16218,24,532,1.7
04:00:16,QUANTS,-60,16 s timeout,yes,DHr6UA,,49.7,,,,29,987,140.3
04:03:43,2027,-55,16 s timeout,yes,DHr6UA,,48.5,,,,27,1794,3.2
04:25:35,TERPBOT,-14,cluster seen,yes,DHr6UA,,61.6,1848,3,16211,14,280,11.4
04:35:25,DV,-25,cluster seen,yes,DHr6UA,,71.3,1964,3,15691,17,390,9.8
08:14:50,BKC,-28,16 s timeout,no,DHr6UA,,41.6,,,,9,253,219.4
08:27:32,normie,24,16 s timeout,yes,DHr6UA,0.00,48.5,,,,19,1451,12.7
08:28:45,Boar,69,cluster seen,yes,DHr6UA,0.00,46.5,2253,3,16938,19,622,1.5
08:38:25,GOAT,52,cluster seen,no,DHr6UA,,40.1,4458,3,19179,8,73,9.4
08:44:07,GOAT,-57,16 s timeout,yes,DHr6UA,0.00,47.1,,,,20,1338,5.7
08:47:02,GOAT,55,cluster seen,no,DHr6UA,,41.0,2278,2,10807,7,41,2.9
08:51:36,Hashcover,45,cluster seen,yes,DHr6UA,,50.3,2198,3,13518,17,289,4.6
08:56:03,Ghosti,-55,16 s timeout,yes,DHr6UA,,50.0,,,,10,1245,4.4
08:59:18,CATINU,75,cluster seen,yes,DHr6UA,,49.3,10311,3,23781,10,1010,3.3
09:01:17,Inuposter,4,cluster seen,no,DHr6UA,,49.6,7061,3,11319,12,101,2.3
09:03:54,SAFE,-62,16 s timeout,yes,DHr6UA,0.00,50.8,,,,15,1632,2.3
09:04:49,SAFE,34,cluster seen,no,DHr6UA,,41.2,3318,3,17542,9,58,0.9
09:06:31,BEC,-26,cluster seen,yes,DHr6UA,0.00,61.4,1014,3,11584,14,210,1.7
09:10:44,BITTY,-47,16 s timeout,no,DHr6UA,,40.7,,,,10,117,4.2
09:12:26,BTT,-47,16 s timeout,no,DHr6UA,,45.6,,,,18,153,1.7
09:15:43,DI,104,cluster seen,yes,DHr6UA,0.00,44.8,3086,2,12874,31,418,3.3
09:17:43,DECEL,-65,16 s timeout,yes,DHr6UA,,49.7,,,,15,562,2.0
09:17:57,DECEL,49,cluster seen,yes,DHr6UA,,42.9,5848,3,15368,20,505,0.2
09:18:42,CI,43,cluster seen,yes,DHr6UA,,44.3,5786,3,15722,11,578,0.8
09:23:34,TOKENMAXXING,-53,16 s timeout,yes,DHr6UA,,44.3,,,,14,743,4.9
09:26:15,POINT,-14,cluster seen,no,DHr6UA,,48.5,1700,3,13229,5,61,2.7
09:28:58,Po,75,cluster seen,yes,DHr6UA,,43.4,2690,3,15693,17,310,2.7
09:30:37,Po,-25,cluster seen,yes,DHr6UA,,62.0,1684,3,12938,21,259,1.7
09:31:49,PRUNCE,55,cluster seen,yes,DHr6UA,,43.2,3880,2,10546,20,403,0.0
09:33:57,MERT,40,cluster seen,no,DHr6UA,,39.0,5094,3,21817,13,65,1.9
09:40:19,INU,26,cluster seen,yes,DHr6UA,,50.4,2639,3,15751,16,445,6.4
09:42:18,SOL,-50,16 s timeout,yes,DHr6UA,,43.3,,,,19,957,2.0
09:42:58,TASTE,54,cluster seen,yes,DHr6UA,,45.1,3911,2,7687,24,459,0.9
10:18:10,Pizza,-50,16 s timeout,no,DHr6UA,,48.2,,,,7,242,29.7

SPLITS — REAL TRADES (all books): 45 trades, 29 up, avg 4%
  how it ended: 5 s after Jack's buy → 7 trades, 4 up, avg 6% · 16 s timeout → 14 trades, 2 up, avg -49% · cluster seen → 24 trades, 23 up, avg 35%
  creator: ? → 1 trades, 1 up, avg 64% · 9s53vL → 1 trades, 0 up, avg -11% · DHr6UA → 43 trades, 28 up, avg 3%
  creator's opening buy SOL: <0.5 → 11 trades, 7 up, avg 5%
  curve SOL at paper entry: <45 → 9 trades, 6 up, avg -1% · >=45 → 36 trades, 23 up, avg 5%
  minutes since previous team launch: <1 → 6 trades, 5 up, avg 7% · <2 → 12 trades, 6 up, avg 2% · <5 → 16 trades, 9 up, avg -1% · <10 → 5 trades, 4 up, avg 5% · <30 → 5 trades, 5 up, avg 34% · >=30 → 1 trades, 0 up, avg -62%
  hour (UK): 00 → 1 trades, 1 up, avg 11% · 01 → 4 trades, 4 up, avg 29% · 04 → 4 trades, 2 up, avg -5% · 08 → 6 trades, 4 up, avg 12% · 09 → 13 trades, 8 up, avg -1% · 21 → 5 trades, 3 up, avg 14% · 22 → 2 trades, 2 up, avg 46% · 23 → 10 trades, 5 up, avg -14%
  real buy landed, blocks after launch: 2 → 4 trades, 3 up, avg 14% · 3 → 22 trades, 12 up, avg -10% · 4 → 4 trades, 4 up, avg 26% · 5 → 4 trades, 2 up, avg 1% · 6 → 2 trades, 2 up, avg 63% · 7 → 2 trades, 2 up, avg 42% · 39 → 1 trades, 1 up, avg 64% · 41 → 1 trades, 0 up, avg -24% · 43 → 1 trades, 0 up, avg -11% · 47 → 1 trades, 0 up, avg -17% · 48 → 1 trades, 1 up, avg 11% · 64 → 1 trades, 1 up, avg 15% · 66 → 1 trades, 1 up, avg 4%
  team wave wallets: 2 → 4 trades, 4 up, avg 44% · 3 → 27 trades, 23 up, avg 26% · no wave → 14 trades, 2 up, avg -49%
  team wave arrived (ms after launch): <1500 → 4 trades, 2 up, avg 21% · <2000 → 7 trades, 6 up, avg 34% · <2500 → 6 trades, 6 up, avg 31% · <3000 → 4 trades, 4 up, avg 17% · <4000 → 4 trades, 4 up, avg 44% · >=4000 → 6 trades, 5 up, avg 20% · no wave → 14 trades, 2 up, avg -49%
  buyable: SOL → 45 trades, 29 up, avg 4%

SPLITS — REAL book B only: 38 trades, 25 up, avg 4%
  how it ended: 16 s timeout → 14 trades, 2 up, avg -49% · cluster seen → 24 trades, 23 up, avg 35%
  creator: DHr6UA → 38 trades, 25 up, avg 4%
  creator's opening buy SOL: <0.5 → 9 trades, 6 up, avg 6%
  curve SOL at paper entry: <45 → 7 trades, 4 up, avg -4% · >=45 → 31 trades, 21 up, avg 6%
  minutes since previous team launch: <1 → 4 trades, 3 up, avg 5% · <2 → 9 trades, 6 up, avg 9% · <5 → 15 trades, 8 up, avg -5% · <10 → 5 trades, 4 up, avg 5% · <30 → 4 trades, 4 up, avg 39% · >=30 → 1 trades, 0 up, avg -62%
  hour (UK): 01 → 4 trades, 4 up, avg 29% · 04 → 4 trades, 2 up, avg -5% · 08 → 6 trades, 4 up, avg 12% · 09 → 10 trades, 6 up, avg -1% · 21 → 2 trades, 2 up, avg 20% · 22 → 2 trades, 2 up, avg 46% · 23 → 10 trades, 5 up, avg -14%
  real buy landed, blocks after launch: 2 → 4 trades, 3 up, avg 14% · 3 → 22 trades, 12 up, avg -10% · 4 → 4 trades, 4 up, avg 26% · 5 → 4 trades, 2 up, avg 1% · 6 → 2 trades, 2 up, avg 63% · 7 → 2 trades, 2 up, avg 42%
  team wave wallets: 2 → 4 trades, 4 up, avg 44% · 3 → 20 trades, 19 up, avg 33% · no wave → 14 trades, 2 up, avg -49%
  team wave arrived (ms after launch): <1500 → 1 trades, 1 up, avg 55% · <2000 → 5 trades, 5 up, avg 48% · <2500 → 6 trades, 6 up, avg 31% · <3000 → 4 trades, 4 up, avg 17% · <4000 → 4 trades, 4 up, avg 44% · >=4000 → 4 trades, 3 up, avg 26% · no wave → 14 trades, 2 up, avg -49%
  buyable: SOL → 38 trades, 25 up, avg 4%

SPLITS — PAPER book B, every signal: 72 trades, 38 up, avg 2%
  how it ended: 16 s timeout → 25 trades, 3 up, avg -39% · cluster seen → 47 trades, 35 up, avg 24%
  creator: DHr6UA → 72 trades, 38 up, avg 2%
  creator's opening buy SOL: <0.5 → 11 trades, 6 up, avg 7%
  curve SOL at paper entry: <40 → 2 trades, 1 up, avg 5% · <45 → 25 trades, 16 up, avg 14% · >=45 → 45 trades, 21 up, avg -5%
  minutes since previous team launch: <1 → 9 trades, 7 up, avg 20% · <2 → 13 trades, 6 up, avg -4% · <5 → 28 trades, 15 up, avg 3% · <10 → 11 trades, 6 up, avg 1% · <30 → 8 trades, 4 up, avg 3% · >=30 → 3 trades, 0 up, avg -35%
  hour (UK): 00 → 2 trades, 0 up, avg -29% · 01 → 9 trades, 4 up, avg 1% · 04 → 4 trades, 0 up, avg -38% · 08 → 9 trades, 6 up, avg 20% · 09 → 19 trades, 10 up, avg 5% · 10 → 1 trades, 0 up, avg -50% · 21 → 4 trades, 3 up, avg 12% · 22 → 5 trades, 3 up, avg 17% · 23 → 19 trades, 12 up, avg -0%
  team wave wallets: 2 → 7 trades, 7 up, avg 47% · 3 → 40 trades, 28 up, avg 20% · no wave → 25 trades, 3 up, avg -39%
  team wave arrived (ms after launch): <1500 → 3 trades, 0 up, avg -19% · <2000 → 8 trades, 1 up, avg -17% · <2500 → 11 trades, 11 up, avg 39% · <3000 → 6 trades, 6 up, avg 41% · <4000 → 6 trades, 6 up, avg 52% · >=4000 → 13 trades, 11 up, avg 26% · no wave → 25 trades, 3 up, avg -39%
  buyable: not priced in SOL → 23 trades, 12 up, avg 1% · SOL → 49 trades, 26 up, avg 2%

real book B, next trade after a win: 24 trades, 16 up, avg 6% · after a loss: 13 trades, 8 up, avg -1%
```
