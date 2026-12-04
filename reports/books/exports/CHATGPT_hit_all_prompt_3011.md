I run a PAPER-trading bot for new Solana pump.fun memecoins (0.5 SOL a buy). Please give me ONE independent, sceptical review of my "HIT" books and of several ideas, so we can decide what to change. Facts and statistics only; do not agree with me for the sake of it. Mark every conclusion proven / likely / not proven, with the number of buys behind it.

1. THE BOOKS AND THEIR EXACT RULES
Shared by every HIT book: pump.fun coins that moved to their own SOL-paired PumpSwap pool, where the bot saw the move live; the bot must see the coin UNDER the line first, then a fresh trade at or over it; up to 8 hours after the move; one buy per book per coin; token read on chain (no transfer restrictions); GMGN reading must arrive in time; banned names never bought.
- HIT50-NOW (buys, all modes): first trade at $50K, at once.
- HIT100-NOW (buys, SURF and TRENCH only): first trade at $100K, at once.
- BACK50 / BACK100 (buy, all modes): a coin a NEW book (5/10/15/20-minute look at a brand-new coin) bought earlier and that has since been SOLD (by me or the stop) is bought back the moment it reaches $50K / $100K; never while my wallet still holds it.
- HIT50-5M / HIT50-10M / HIT100-5M / HIT100-10M (paused): wait 5 or 10 minutes after the hit, buy once if still at or over the line.
THE SCREEN (decides the buys; GMGN's last-hour sells):
- SLEEP mode (HIT50-NOW, BACK50, BACK100): sells in the last hour under 2,500 AND top 10 holders 14% to under 35%.
- SURF / TRENCH (HIT50-NOW, HIT100-NOW): sells under 2,500 AND top 10 at least 14% AND (top 10 under 35% OR phishing under 9%). BACK books are not screened in SURF/TRENCH.
NOT used by any HIT book (recorded only): bundlers, snipers, insiders, fresh wallets, bot wallets, dev holding, fees, holders, volume, liquidity.
VIEWS (buy nothing; they sort HIT50-NOW's buys): HIT50-NORMAL (sells <2,500 and top 10 <35%), HIT50-RISKY (one of the two fails, or a figure unknown), HIT50-DANGER (5,000+ sells, or both fail), HIT50-A-TEST (NORMAL + snipers <0.44%), HIT50-NOW-FEE2 (fees ≥2 SOL), HIT-ALL-FEE2 (all six HIT books, fees ≥2 SOL).
SELLING (my wallet line): SLEEP = half at 2×, rest on a 20% trailing stop; SURF = same but 30% for HIT/BACK buys; TRENCH = no automatic sale except a rug guard 60% below the high (I sell by hand). Hand sales override; everything closes at 24 h. Research lines on every buy: every stop 20–70% as plain trail (t), half at 2× + trail (h), and from the buy price (b).

2. RESULTS SO FAR (the bot's own selling, half at 2× + 20%; to 30 Nov 17:52 UK)
| book | buys | runners ≥3× | rugs (−50%+ even on 20% stop) | 20% stop | 30% stop |
| HIT50-NOW | 398 | 57 | 53 | −24.29 | −32.50 |
| HIT50-NOW, SLEEP-screened coins only | 168 | 33 | 0 | −0.70 | −2.58 |
| HIT100-NOW | 88 | 9 | 11 | −7.17 | −8.87 |
| BACK50 | 11 | 4 | 0 | +0.50 | +0.94 |
| BACK100 | 5 | 2 | 0 | +0.35 | +0.60 |
| HIT50-5M | 139 | 19 | 36 | −14.33 | −18.30 |
| HIT50-10M | 86 | 12 | 18 | −7.90 | −10.96 |
| HIT100-5M | 32 | 4 | 7 | −3.30 | −2.65 |
| HIT100-10M | 21 | 4 | 5 | −2.98 | −2.18 |
With MY hand sales counted in place of the rule's sale (the page's "you + auto"): HIT50-NOW +3.10, HIT50-NORMAL view +16.41, BACK50 +2.25, BACK100 +1.34, HIT100-NOW −2.27.

3. MY IDEAS AND WHAT MY ASSISTANT FOUND (please re-check)
a) 30% trailing stop instead of 20%: worse on every slice of HIT50-NOW (all, screened, every time-third). Coins like REHABB (bought $50.0K 16:35, dipped 20%, sold −22.8%, then ran to 1.61×) and INFINITE (HIT50-NOW −7%, coin later 3.9×) are the reason I asked.
b) Minimum fee 5 SOL: on ALL HIT50-NOW it removes every rug (109 buys, 0 rugs, 20 runners, −3.01 vs −24.29) — fees ≥2 does the same (142 buys, 29 runners, −3.91). But on top of the SLEEP screen it hurts: 99 buys, 19 runners, −2.60 vs −0.70; the screened coins with fees UNDER 5 made +1.90 (69 buys, 14 runners), under 2 SOL +2.44 (51). SURF screen: 186 buys, 3 rugs, −1.49; + fees ≥5: 99 buys, 0 rugs, 19 of 37 runners, −2.60.
c) Fresh wallets (all HIT50-NOW): under 1% = 105 buys, 37 of the 53 rugs, −34% a buy; 15%+ = 51 buys, 15 runners, +5% a buy. Inside the SLEEP screen there are no rugs at any level, but fresh 15%+ = 26 buys, 10 runners, +22% a buy (+2.89 SOL) vs −3% to −8% for the other levels. Found after looking — not proven.
d) Bundlers (all): 20–30% = 70 buys, 2 rugs, +2% a buy; 30–40% = 94 buys, 18 rugs, −24% a buy. Inside the screen: under 30% = 72 buys +1.55, 30%+ = 97 buys −2.23. Mild.
e) Dev holding: read from GMGN at each buy but not in the exported data yet.
f) Wallet re-entry: the wallet holds ONE buy per coin (the first book to buy it). INFINITE: HIT50-NOW bought first at 14:05 ($52K), the stop sold it −7.4%, then NEW-10M bought at $18K and made +390% — but that was a research line, not my wallet. Idea: let the wallet take a later NEW-book buy as a new position once its first one is sold (BACK50/100 already do this at $50K/$100K).

4. DATA (public GitHub — read it directly)
- Every live buy with GMGN + Jupiter readings at the buy, all exits, runner/rug flags (1,902 rows; HIT50-NOW 397 rows): https://raw.githubusercontent.com/bsc-volume-alert/Top-coins-Bot/older-coins/reports/books/exports/ALL_live_buys_with_views_3011_1800.csv
  Columns: books, time_uk, mc_at_buy, peak_multiple, runner_3x, reached_100k, rug_t20_le_-50pct, g_top10, g_bundlers, g_snipers, g_insiders, g_phishing, g_bot, g_fresh, g_fees_sol, fees_per_10k_vol, g_holders, g_liq, g_ath, g_twitter, mk_vol_1h, mk_buys_1h, mk_sells_1h (Jupiter), mk_traders, mk_net_buyers, mk_organic, mk_holders, mk_liq, mk_vol_5m, mk_vol_mc, h50_class, hand_sold, ret_t20…t70, ret_h20…h50, ret_b20…b50 (fractions of the stake).
- Earlier reviews (same folder): VIEWS_review_3011.txt, READINGS_research_3011.txt, CHATGPT_hit50_rules_prompt_3011.md
- Code: https://github.com/bsc-volume-alert/Top-coins-Bot/blob/older-11-review/older/src/spec.mjs (HIT, HITSCREEN, SURF_WIDE, BACK) and engine.mjs (_hitScreen, _backFrom); page views in page.mjs (VIEWS, h50Class)
- Notes: https://github.com/bsc-volume-alert/Top-coins-Bot/blob/older-coins/reports/books/OLDER.md

5. WHAT I WANT
1. Re-check every figure above from the CSV; say where it is wrong.
2. For HIT50-NOW (all, and inside each screen): which readings separate runners from rugs and from losers — top 10, sells, phishing, snipers, bundlers, insiders, fresh, bot wallets, fees, fees per $10K, holders, volume, organic, liquidity, market cap at the buy, hour — with quintiles, time thirds and "without the best 3 coins".
3. Test my ideas: 30% stop, fee ≥5 SOL (and 1/2/3/10), fresh ≥15%, bundlers <30%, alone and combined with the screen; fit on the older half by time, test on the newer half, with a shuffle control that repeats the whole search. Report only what survives.
4. Exits: which exit (from the ret_ columns) keeps the most runners without letting losers cost more, given that I sell runners by hand?
5. BACK50/BACK100 and wallet re-entry: are they worth more weight? How would you test "the wallet buys again after its stop sells" on this data (NEW-book buys of coins the wallet already sold)?
6. HIT100-NOW and the four paused wait books: keep, change or drop?
7. Which views to keep and which to remove.
8. A final plan: the exact rules you would run for HIT50-NOW, HIT100-NOW and BACK50/100 (screen, stop, any fee / fresh / bundler line), each marked proven or a test, and what to measure over the next 2–3 days.
Plain English, tables where useful.
