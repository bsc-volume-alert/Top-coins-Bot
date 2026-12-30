You are reviewing a PAPER-trading bot for brand-new Solana pump.fun memecoins (0.5 SOL a buy, nothing real). I want a detailed, independent and sceptical analysis of its biggest book, HIT50-NOW, and of the ideas below. Facts and statistics only — do not agree with me for the sake of it. Re-check every number from the data; mark each conclusion PROVEN / LIKELY / NOT PROVEN, with the number of buys behind it.

═══ 0. A FIRST REVIEW ALREADY DONE (ChatGPT, 30 Nov 19:57, on the 17:14 export) — build on it, do not repeat it ═══
Full answer: https://github.com/bsc-volume-alert/Top-coins-Bot/blob/older-coins/reports/books/exports/CHATGPT_hit_all_answer_3011.md
Its conclusions: keep the SLEEP/SURF screens and the h20 exit (h30 gained +0.79 on the 33 screened runners but lost 2.67 on the other 135; plain t20 was slightly better inside SLEEP, −0.16 vs −0.70, only 7 of 168 outcomes differ); no fee minimum helps inside SLEEP; no new rule survived a 35,386-pattern search with 499 shuffled repeats; fresh wallets ≥15% is the best FORWARD FLAG (26 buys, 10 runners, +2.89, +0.54 without best 3) but not an entry rule; HIT100-NOW kept for coverage only; BACK50/100 a small test (13 coins); paused wait books stay paused, but test ONE fallback check at 5 and 10 min only when no book has filled the coin (JENSEN case); remove the two FEE2 views; NORMAL is not the screen (no 14% floor, 4 rugs). Corrections it made: fresh <1% = 104 buys; bundlers ≥30% inside SLEEP = 96 buys −2.25; INFINITE NEW-10M was +390% on t20 but +253% on h20; h30 was not worse in every screened third. Data gaps it named: the export lacks GMGN's sells (the live screen's figure), decision/fill/sale timestamps, wallet eligibility, dev holding and hand-sale legs — so re-entry and hand-selling cannot be tested yet.
This new prompt adds what we found AFTER it (sections 3A, 3B, 3C, 3D, 3F below — what removes the rugs, the 143-line grid, my "safe card", the runners' profile, and the most-runners-per-rug search with "HIT50-WIDE").

═══ 1. WHAT HIT50-NOW DOES TODAY ═══
- Coins: pump.fun coins that moved to their own SOL-paired PumpSwap pool, where the bot saw the move live; it must see the coin UNDER $50K first, then buys the first trade at $50K, at once; up to 8 hours after the move; one buy per coin.
- Safety: token read on chain (no transfer restrictions), GMGN reading must arrive in time, banned names never bought.
- THE SCREEN that decides the buys (GMGN figures at the buy):
  SLEEP mode: sells in the last hour under 2,500 AND top 10 holders 14% to under 35%.
  SURF / TRENCH: sells under 2,500 AND top 10 at least 14% AND (top 10 under 35% OR phishing under 9%).
- Not used (recorded only): bundlers, snipers, insiders, fresh wallets, bot wallets, dev holding, fees, holders, volume, liquidity.
- Selling (my wallet line): SLEEP = half at 2×, the rest on a 20% trailing stop; SURF = same with 30%; TRENCH = no automatic sale except a rug guard 60% under the high (I sell by hand). Hand sales override; everything closes at 24 h.
- Related books: HIT100-NOW (same at $100K, SURF/TRENCH only), BACK50 / BACK100 (buy back at $50K / $100K a coin a NEW book bought and that was since sold; never while the wallet holds it). Four "wait 5/10 minutes after the hit" books are paused (all lost).

═══ 2. RESULTS (the bot's own selling, half at 2× + 20%; data to 30 Nov 19:15 UK) ═══
Definitions: runner = peak 3× or more after the buy; rug = lost 50%+ even on the 20% trailing stop.
- All HIT50-NOW: 407 buys, 59 runners, 53 rugs, −23.99 SOL.
- SLEEP-screened coins only: 178 buys, 35 runners, 0 rugs, −0.39 SOL.
- With my own hand sales counted (the page's "you + auto"): HIT50-NOW +3.10; its NORMAL view +16.41; BACK50 +2.25 (11 buys, 0 rugs); BACK100 +1.34 (5 buys, 0 rugs); HIT100-NOW −2.27.

═══ 3. WHAT WE FOUND TONIGHT (please verify) ═══
A) WHAT REMOVES THE RUGS — each part of the screen alone:
| filter | buys kept | rugs left | runners kept | result |
| none | 407 | 53 | 59 | −23.99 |
| sells under 2,500 | 311 | 9 | 47 | −3.47 |
| top 10 under 35% | 319 | 17 | 47 | −8.70 |
| top 10 at least 14% | 291 | 43 | 51 | −19.85 |
| sells <2,500 + top 10 <35% | 283 | 4 | 42 | −1.88 |
| full SLEEP screen | 178 | 0 | 35 | −0.39 |
44 of the 53 rugs had 2,500+ sells; 36 had top 10 ≥35%; 31 had both; the last 4 had top 10 under 14%. The rugs look like fake-holder coins: median top 10 ~40%, ~2,300 holders, ~4,200 sells an hour, organic score ~24, fresh wallets ~0.6%, bot wallets ~9%, 0% insiders, fees ~1 SOL.

B) TIGHTER SELLS / TOP-10 LINES (143 combinations: sells under 1,000–3,000 × top 10 under 25–40% × floor 0 / 10 / 14%): every sensible line lands between about +0.3 and −0.5 SOL; only 4 of 143 are positive and none stays positive in both halves and without its best 3 coins. Examples: 2,000 / under 30% (no floor) 228 buys, 3 rugs, 30 runners, −1.89; 2,000 / 14–30% 146 buys, 0 rugs, 24 runners, −0.50; 1,750 / 14–30% 132 buys, 0 rugs, 21 runners, −0.25; best = 1,750 / 14–40% 154 buys, 0 rugs, 27 runners, +0.28 (without best 3 −2.07; 2nd half −0.30). Without the 14% floor rugs come back.

C) MY "SAFE CARD" (bundlers 18–32% + fresh wallets 3–15%): alone 77 buys, 1 rug, only 4 runners, −0.56; on top of the screen 44 buys, 0 rugs, 4 runners, −0.72 (random picks of 44 screened coins do as well 75% of the time). It removes runners, not rugs.

D) THE 59 RUNNERS' PROFILE:
- Bundlers: median 33.7% (non-runners 28.9%); 0–10% 10 · 10–18% 6 · 18–32% 13 · 32–40% 13 · 40–50% 7 · 50%+ 10.
- Fresh wallets: median 9.0% (non-runners 6.9%); under 1% 13 · 1–3% 9 · 3–15% 21 · 15–25% 7 · 25%+ 9 (9 of the 20 coins with 25%+ fresh ran).
- Only 4 of the 59 runners sit inside bundlers 18–32% AND fresh 3–15%.
- 3 runners crashed straight after the buy (20% stop sold at about −97%) then spiked 3.5–4.9×: SNOWBALLO, mihao, JENSEN — all fake-holder type, none passes the screen.
- 22 of the 59 runners LOST money on the 20% stop (sold on a dip before the run) — e.g. REHABB (bought $50.0K, sold −22.8%, then 1.61×), INFINITE (sold −7.4%, coin later 3.9×).

E) OTHER READINGS (all HIT50-NOW / inside the screen):
- Insiders 0%: 222 buys holding 44 of the 53 rugs (−19% a buy); inside the screen 0% insiders = 87 buys, 21 runners, 0 rugs, +0.66.
- Holders (GMGN): 2,000+ = 74 buys, 36 rugs (−39% a buy); inside the screen under 250 holders = 41 buys, 14 runners, +0.60.
- Fresh 15%+ inside the screen: 26 buys, 10 runners, +22% a buy (+2.89) — found after looking, not proven.
- Fees ≥5 SOL removes every rug on its own (109 buys, 20 runners, −3.01) but on top of the screen loses runners and money (99 buys, 19 runners, −2.60; screened coins with fees under 5 made +1.90).
- 30% trailing stop instead of 20%: worse on every slice (all −32.50 vs −24.29; screened −2.58 vs −0.70).

F) MOST RUNNERS FOR EACH NUMBER OF RUGS (search of up to 3 conditions over sells, top 10, holders, fresh, insiders, bundlers, phishing, fees):
| rugs left | runners kept | buys | result | rule |
| 0 | 43 | 216 | −1.98 | sells under 2,500 + top 10 under 50% + holders under 1,000 |
| 0 | 35 | 178 | −0.39 | current screen |
| 3 | 45 | 231 | −3.17 | sells under 2,500 + holders under 1,000 |
| 6 | 46 | 300 | −2.65 | sells under 2,500 + holders under 2,000 |
| 9 | 47 | 311 | −3.47 | sells under 2,500 only |
| 10 | 48 | 316 | −2.47 | sells under 3,000 + holders under 2,500 |
"HIT50-WIDE" (sells <2,500 + top 10 <50% + holders <1,000) had 0 rugs in BOTH halves (older: 17 runners, newer: 26) — but it was chosen from thousands of combinations on the same coins, and it loses more on the 20% stop because it buys 38 more coins.

═══ 4. DATA AND CODE (public GitHub — please read directly) ═══
- Every live buy with GMGN + Jupiter readings at the buy, every exit, runner/rug flags (1,937 rows; HIT50-NOW = 407 rows, to 30 Nov 19:15 UK):
  https://raw.githubusercontent.com/bsc-volume-alert/Top-coins-Bot/older-coins/reports/books/exports/ALL_live_buys_with_views_3011_1950.csv
  Columns: id, time_uk, sym, mint, books (HIT50-NOW rows contain "HIT50-NOW"), first_new_buy_of_coin, views, mc_at_buy, peak_multiple, peak_mc, runner_3x, reached_100k, rug_t20_le_-50pct, g_top10, g_bundlers, g_snipers, g_insiders, g_phishing, g_bot, g_fresh, g_fees_sol, fees_per_10k_vol, g_holders, g_liq, g_ath, g_twitter, g_reading_in_time, mk_vol_1h, mk_buys_1h, mk_sells_1h (Jupiter), mk_traders, mk_net_buyers, mk_organic, mk_holders, mk_liq, mk_vol_5m, mk_vol_mc, h50_class, hand_sold, ret_t20…t70 (trailing stop), ret_h20…h50 (half at 2× then trail), ret_b20…b50 (stop under the buy price) — returns are fractions of the 0.5 SOL stake. Note: the live screen uses GMGN's sells (not in this file); mk_sells_1h is Jupiter's and is what my tests used.
- Earlier reviews: https://github.com/bsc-volume-alert/Top-coins-Bot/tree/older-coins/reports/books/exports (VIEWS_review_3011.txt, READINGS_research_3011.txt, CHATGPT_hit_all_prompt_3011.md)
- Analysis scripts: https://github.com/bsc-volume-alert/Top-coins-Bot/tree/older-coins/reports/books/tools (viewrev.py, readres.py, viewcsv.py)
- Bot code: https://github.com/bsc-volume-alert/Top-coins-Bot/tree/older-11-review/older/src — spec.mjs (HIT, HITSCREEN, SURF_WIDE, BACK), engine.mjs (_hitScreen, _backFrom), book.mjs (modeStop, the wallet row), page.mjs (VIEWS, h50Class)
- Running notes and history: https://github.com/bsc-volume-alert/Top-coins-Bot/blob/older-coins/reports/books/OLDER.md

═══ 5. WHAT I WANT FROM YOU (focus on what the first review did not cover) ═══
1. Re-check sections 3A, 3B, 3C, 3D and 3F from the new CSV (to 19:15); say exactly where they are wrong.
2. HIT50-WIDE (sells <2,500 + top 10 <50% + holders <1,000): 0 rugs and 43 of 59 runners vs the screen's 35. Put it through the SAME search control the first review used (thresholds chosen on the older half, tested on the newer, full search repeated on shuffled outcomes). Is "holders under 1,000" a better rug line than "top 10 at least 14%"? Does it keep its 0 rugs in each third? What does it cost on h20 and t20?
3. The runner–rug trade-off curve (3F): is there an honest point that keeps 40+ runners with 0–2 rugs? Report only what survives the control.
4. Exits for the 22 runners that lost on the 20% stop: from the ret_ columns, compare t20, h20, h25, t25, b20, b30 on screened buys, runners vs the rest, and say which can be judged from this data and which needs the price paths we do not record yet (we plan to record them).
5. Which exact test cards (buy nothing) to add now — e.g. HIT50-WIDE, fresh ≥15% — and the minimum number of new coins before judging each.
6. A short final plan: keep / change / test, each with its count and PROVEN / LIKELY / NOT PROVEN.
Plain English, tables, every claim with its count.
