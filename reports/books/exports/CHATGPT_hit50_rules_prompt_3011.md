I run a PAPER-trading bot for new Solana pump.fun memecoins (0.5 SOL a buy). I want an independent, sceptical analysis of ONE book, HIT50-NOW, and of two changes I am considering. Facts and statistics only; do not agree with me for the sake of it.

HIT50-NOW — THE EXACT RULES TODAY
- Coins: pump.fun coins that moved to their own SOL-paired PumpSwap pool (migration), where the bot watched the move happen live.
- The bot must see the coin trade UNDER $50K first; a coin already over $50K at migration is never bought.
- Window: up to 8 hours after the migration.
- Buy: the first trade at a $50K market cap, at once (no wait). One buy per coin.
- Safety: the token is read on chain (no transfer restrictions) and GMGN's reading must arrive in time.
- The live screen (it decides whether the wallet buys):
  SLEEP mode: Jupiter sells in the last hour under 2,500 AND top 10 holders from 14% to under 35%.
  SURF / TRENCH: sells under 2,500 AND top 10 at least 14% AND (top 10 under 35% OR phishing under 9%).
- Not checked (recorded only): fees, bundlers, snipers, insiders, holder count, volume.
- Selling (my wallet line): SLEEP = half at 2×, the rest on a 20% trailing stop; SURF = the same but 30%; TRENCH = no automatic sale except a 60% rug guard (I sell by hand).

MY TWO IDEAS
1. A 30% trailing stop instead of 20% (coins like REHABB and INFINITE dipped 20% right after the buy, sold at a loss, then ran 1.6× and 3.9×).
2. A minimum fee of 5 SOL (I believe it stops the rugs).

WHAT MY ASSISTANT FOUND (please re-check everything)
- All 397 HIT50-NOW buys: 57 runners (peak ≥3×), 53 rugs (lost ≥50% even on the 20% stop). Half at 2× + 20% trail −24.30 SOL; with a 30% trail −32.47 (every time-third worse).
- Fees ≥5 SOL: 109 buys, 0 rugs, 20 runners, −3.01 (fees ≥2 also cuts all 53 rugs: 142 buys, 29 runners, −3.91).
- SLEEP screen: 168 buys, 0 rugs, 33 runners, −0.70 (20%) / −2.58 (30%). Screen + fees ≥5: 99 buys, 19 runners, −2.60. The screened coins with fees UNDER 5 made +1.90 (69 buys, 14 runners); under 2 SOL: +2.44 (51 buys).
- SURF screen: 186 buys, 3 rugs, 37 runners, −1.49; + fees ≥5: 99 buys, 0 rugs, 19 runners, −2.60.
- Conclusion offered to me: both ideas lose money as automatic rules while the screen is on; the screen already stops the rugs; a wider stop only pays if I sell runners by hand.

DATA (public GitHub — read it directly)
- Every live buy with GMGN and Jupiter readings at the buy, every exit and runner/rug flags (1,902 rows; HIT50-NOW = 397 rows, to 30 Nov 17:14 UK):
  https://raw.githubusercontent.com/bsc-volume-alert/Top-coins-Bot/older-coins/reports/books/exports/ALL_live_buys_with_views_3011_1800.csv
  Columns: books (HIT50-NOW rows have "HIT50-NOW" in books), time_uk, mc_at_buy, peak_multiple, runner_3x, reached_100k, rug_t20_le_-50pct, g_top10, g_bundlers, g_snipers, g_insiders, g_phishing, g_bot, g_fresh, g_fees_sol (GMGN total fees at the buy), fees_per_10k_vol, g_holders, g_liq, g_ath, g_twitter, mk_vol_1h, mk_buys_1h, mk_sells_1h, mk_traders, mk_net_buyers, mk_organic, mk_holders, mk_liq, mk_vol_5m, mk_vol_mc, h50_class (normal/risky/danger), hand_sold, and returns as fractions of the stake: ret_tXX = XX% trailing stop, ret_hXX = half at 2× then XX% trail, ret_bXX = stop XX% under the buy price.
- Earlier reviews: https://github.com/bsc-volume-alert/Top-coins-Bot/blob/older-coins/reports/books/exports/VIEWS_review_3011.txt and READINGS_research_3011.txt (same folder)
- Rules in code: https://github.com/bsc-volume-alert/Top-coins-Bot/blob/older-11-review/older/src/spec.mjs (HIT, HITSCREEN, SURF_WIDE) and engine.mjs (_hitScreen)
- Notes: https://github.com/bsc-volume-alert/Top-coins-Bot/blob/older-coins/reports/books/OLDER.md (sections of 29–30 Nov on HIT50-NOW)

WHAT I WANT
1. Re-check the figures above from the CSV; say where they are wrong.
2. The 30% stop: compare every exit in the CSV (t20…t70, h20…h50, b20…b50) for HIT50-NOW with and without the SLEEP screen, by time thirds and without the best 3 coins. Is there ANY exit that beats half-at-2× + 20%? How many runners does each keep, and what do the dip-then-run coins (REHABB, INFINITE type) cost or gain?
3. Fees: what does GMGN's fee figure at the buy actually separate — rugs, runners, or neither? Test fee lines (1, 2, 3, 5, 10 SOL) and fees per $10K volume, on all buys and inside each screen. Why might low-fee coins inside the screen have done better (possible reasons: fees lag on fresh coins, fake-volume coins pay high fees…)? Is the "fees <2 inside the screen made +2.44" result real or chance (permutation test)?
4. Any rule (fitted on the older half by time, tested on the newer half, with a shuffle control repeating the whole search) that beats the current SLEEP screen on money AND keeps at least as many runners. If none, say so.
5. Selling: given that I sell runners by hand, which automatic exit protects me best on the coins I don't watch, without cutting the runners early?
6. Final recommendation: keep / change the screen, the stop, a fee rule — exact numbers, each with the count of buys behind it, marked proven or not proven.
Plain English, tables where useful.
