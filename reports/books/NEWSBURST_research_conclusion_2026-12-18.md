# News-burst research — conclusion (18 Dec 2026, 14:30 UK)

Research only. No trade, deploy, restart, arming or rule change was made. The bot is still not armed (release 2.1 is deployed with buying off).
All figures are on 0.05 SOL per trade. "Calibrated" means 0.0041 SOL per trade is subtracted. That is the measured gap between the price model and our 393 real sales.

## 1. What was done

**Our own trades: 400 coins we bought, 13–17 Dec.**
- Full holder ledger: 26.6M transactions, plus a 26.7M-transaction re-fetch of the 94 capped coins.
- 393 coins have proven start and end coverage.
- Pools are identified by their owning program, not by how often they appear.
- Creators are taken from the verified pump.fun Create transaction (393 of 400).

**Funding.**
- 43,983 wallets, with first-ever and latest funder.
- The latest funder was re-measured at each of 36,207 wallet-and-coin buys.
- Two-hop sources were traced for 35,466 private funders.
- Funding is split into private, hub, swap-proceeds, unknown and failed. Hub status is counted only from what was known at the time of each buy.

**Co-buying network.**
- Same-slot buying on 2 or more other coins, with crowded slots excluded.
- A chance control compares buys exactly 3 slots apart.

**Whole market.**
- 60 random 10-minute blocks, across 13–17 Dec × four 6-hour bands × 3 blocks.
- 23.6M pump.fun and PumpSwap transactions.
- 4,230 bursts on coins older than 30 min (primary trigger: 3 buyers ≥0.05 SOL in 3 s after 5 quiet minutes) and 2,976 on the slower trigger (5 buyers in 30 s).
- 13–16 Dec have been followed for 6 hours. 17 Dec is still running and is kept as the untouched test.

**Cost.** About 10M Helius credits in total for the research.

## 2. Answers to the main question

The question was: "Do established wallets buying an older coin for the first time, in genuinely separate groups, warn us early enough to get in earlier and sell into demand?"

**No, not on this data.**

1. **Before our buy there is no usable holder signal.**
   - Holder growth, older-wallet entrants, independent groups and effective buyer count all score AUC 0.45–0.58.
   - The minute-1 activity "leading test" scores 0.47–0.50.
   - Holder growth rises together with the price. It does not come before it.
2. **The simpler explanation fits better:** price rising attracts wallets.
   - In the whole market, a burst already up 10–50% at 2 minutes reaches 2× 27% of the time, against 10% for a flat one.
   - But buying at that 2-minute point loses: −0.0088 SOL per trade, and −0.011 without its 3 best trades.
3. **Connected wallets.** One pattern survived every correction: a buyer funded by an earlier buyer of the same coin.
   - After our buy, for 5×+ coins: OR 3.0, p 0.004, with buyer count held constant.
   - Before our buy, only for 2× runners: OR 2.0, p 0.010. Those 73 coins still lost real money (−0.30 SOL).
   - Connected-start-then-independent (B) is not more profitable than independent starts (p 0.38).
   - Co-buying adds nothing. It appears on 86% of coins, and real links are only about 2× chance.
   - The exchange-funded lead disappeared once funding was measured at each buy.
4. **Large holders and the developer.**
   - On runners, the frozen top-20 holders sell more after our buy (5×+: 7.2% vs dead: 0.5% by +2 min).
   - The developer holding or selling carries no signal (AUC 0.48–0.49).
   - The 7 developer-linked starts lost money.
5. **Exits.** Our actual exits beat every simple alternative when both are run through the same price model:

   | Alternative | vs our actual exits |
   |---|---|
   | Hold 10 min | −0.58 SOL |
   | Trail 35% from 2× | −0.78 SOL |
   | Hold 6 h | −6.05 SOL |

   2-minute holder-based exit rules are not significant against random picks, and the best of them cuts 5 of 34 5×+ coins.
6. **Whole market: buying bursts earlier does not pay on its own.**
   - Day-weighted, a burst reaches 2× 12% of the time and 5×+ 2.4%.
   - Buy every primary burst and trail 35% from 2×: −0.0022 SOL per trade, day-weighted.
   - 95% CI by coin [−0.0048, +0.0044]; by day [−0.0042, −0.0002].
   - Negative at every entry delay from 0 to 120 s.
   - Our bot bought only 30 of 1,724 such bursts and caught 6 of the 210 that reached 2×. It trades a much narrower set.
7. **One subset is positive, and it was found by looking.**
   - Slower trigger (5 buyers in 30 s) on coins 0.5–6 h old, trail 35% from 2×.
   - Every start: +2.36 SOL on 406 (+0.0058 per trade; +0.0025 without its top 3).
   - First per coin per day: +2.34 on 350 (+0.0029 without top 3).
   - It came from a search of about 24 cells, so it is a hypothesis, not a result.

**So where does the advantage come from?** Most profit comes from a handful of big runners in every variant. The measurable separators are:
- coin age: 0.5–6 h old reaches 2× 18–24% of the time, against 6–7% for 7 days+;
- price momentum that is already visible;

and, more weakly and mostly after entry, "buyer funded by an earlier buyer". Holder growth itself adds nothing beyond these.

## 3. Proposals (ranked; none to be armed without the owner's go)

1. **Leave the live rules unchanged (recommended now).** Nothing tested beats the current rules with confidence once the corrections are applied.
2. **Pre-registered test on 17 Dec, the untouched day, frozen before scoring.**
   - Rule: slower trigger (5 distinct buyers ≥0.05 SOL in 30 s after 5 quiet minutes) on coins 0.5–6 h old; entry at the first realistic price (swaps in the first 10 s); trail 35% from 2×; stop 0.2×; 6 h max; one buy per coin per day.
   - Pass only if all hold on 17 Dec:
     - calibrated per-trade P&L > 0;
     - still > 0 without the 3 best trades;
     - still > 0 at a +15 s entry delay.
   - If it passes, the next step is a record-only live paper tag for at least 60 fresh runners. Real money comes only after that, and only with the owner's go.
3. **Record-only flag:** "buyer funded by an earlier buyer of the same coin" (one or two hops), in the decision window and at +2 min.
   - Purely for validation on fresh coins.
   - Unknown funding must count as unknown, never as weak.
   - Live cost would be about one getTransfersByAddress call per new buyer.

## 4. What the data still cannot show

- **Twitter/X timing.** No historical social data source is connected.
- **Execution-realistic results.** Sales are a price model calibrated on our own fills. Size-specific quotes from curve and pool state are not rebuilt. 128 primary starts hit the 40k-transaction cap; their outcome is unknown and they are excluded, and they lean towards busy coins.
- **Independence.** "No link found" does not prove independence. Funding coverage is about 100% for one hop, but deeper chains and CEX deposit attribution are not resolved.
- **Validation.** 13–16 Dec are discovery data. 17 Dec is the only untouched day, and real validation needs fresh coins collected from now on.
- **Market scope.** The sample is 10 hours of market, 1/12 of each day. The coin-level confidence intervals are wide.

## 5. Files (all without addresses)

The research/ files:
- newsburst_market_final_13-16dec_2026-12-18.txt and .csv
- newsburst_market_interim*_2026-12-18.txt and newsburst_market_pilot_2026-12-18.txt
- newsburst_connected_v5_hop2_2026-12-18.txt and .csv, plus v4_asof and v3_final
- newsburst_cobuy_2026-12-18.txt
- newsburst_holdergrowth3_1_400coins_2026-12-18.txt

Tools:
- burst_hlib.mjs, burst_hgrowth3.mjs, burst_hconn.mjs, burst_hverify.mjs, burst_hfund.mjs, burst_hfund3.mjs, burst_hfund2hop.mjs, burst_hcobuy.mjs, burst_market.mjs, burst_mfollow.mjs

Log: NEWSBURST.md, entries from 06:56 to 14:30 UK on 18 Dec.
