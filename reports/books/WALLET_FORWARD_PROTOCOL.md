# Wallet forward test — frozen protocol (DRAFT FOR APPROVAL)

Status: **draft, 23 Dec 2026. Not approved. Collector OFF. Solana bot PAUSED.** Nothing in this document switches anything on. Collection needs the owner's separate "go" after this text is approved.

## The one question

Once the coin and the entry timing are comparable, does knowing the wallet improve the return on a trade we could actually have made?

A pass supports the next research decision only. Live trading needs its own approval.

## What is already known (and why it is not proof)

- Stored December data: the top 100 wallets by 13–16 Dec win rate, followed on 17–20 Dec, beat 99% of random wallet lists (140 thinned buys, +7.36 SOL at 0.05 SOL a buy).
- Against other eligible wallets buying equally early, the remaining matched difference was +0.027 SOL per buy and 7 points of win rate (221 buys, every one counted; the unmatched difference on the same wallets was +0.042 and 13 points).
- All of that is on coins our bot had signalled on, which all went on to move, over three scoring days that have now been looked at several times. It is a lead.
- The remaining matched difference can still come from things not matched in December: liquidity, venue, or launch access. At least one shortlist-type wallet was seen buying in the same block as its own funder on six coins, which is launch access, not judgement.
- The backward study (connected wallets, repeat predecessors, market events before the buy) found nothing usable and is stopped.

## 1. Wallet list — frozen

- **Shortlist:** the top 100 wallets by win rate on 13 Dec 00:00 – 16 Dec 24:00 UTC, among eligible wallets with 5 or more coins; ties broken by training-period profit.
- **Eligible** means, in the training period on our stored coins: first buy of 3+ coins, 0.3+ SOL bought, under 50 swaps on its busiest day, bought-and-sold in the same block on under 10% of its coins. A wallet-coin pair is left out if the wallet already held the coin, received over 5% of its tokens by transfer, or bought over 20 SOL of it.
- In practice all 100 won every coin they traded in the training period (5 to 20 coins each, median 6), so the order inside the list is by profit. 67 of the 100 traded again on 17–20 Dec.
- **Reproducible from:** `reports/books/tools/burst_wback.mjs` at commit a06714ab7ec2, job kq1499w.
- **Fingerprint (sha256 of the sorted addresses):** `f378822e77850798639b0aa58c93ddc511c07f409f3e4bfdd47d1d8852112032`
- The repo is public, so the addresses themselves are kept on the server, not in this file. The fingerprint proves the list was not changed.
- The list stays fixed for the whole test. No additions, no removals, no replacement of dormant wallets. A wallet that never trades stays in the denominator.

## 2. Control cohort — frozen

- 200 eligible wallets that are not on the shortlist: two per shortlist wallet, drawn from the same training coin-count band (5–9 coins / 10+ coins), seed 20261224, from the sorted address list (170 in the 5–9 band, 30 in the 10+ band). 135 of the 200 traded again on 17–20 Dec.
- **Fingerprint:** `cb940e05bf636531f398f1b219d60b2ab8400416738e07c552412a3363985ea8`
- Fixed for the whole test, same as the shortlist.
- Why different wallets and not "the buyer next to the shortlist wallet in the same coin": a follower buying 5 seconds after two neighbouring buyers in the same coin gets almost the same price and the same exit, so that comparison is near zero by construction. The wallet's possible value is in **which coin it picks and when**, so controls must be free to pick other coins.

## 3. Universe and when a coin becomes observable

- **Venues:** pump.fun bonding curve and PumpSwap only. A buy on any other venue (Raydium, Launchlab, Meteora and so on) is logged as "out of universe" and not scored.
- **Earliest observation point:** the moment the collector receives the wallet's own buy transaction. The collector does not watch coins in advance. Signal time = our receipt time, recorded for every event, alongside the on-chain slot.
- **An eligible opportunity** = the first market buy of a coin by a listed wallet (shortlist or control) during the test, on a covered venue, where the wallet held none of the coin before and the buy is 0.05 SOL or more and 20 SOL or less. Size is judged on that first buy alone, never on what the wallet does later.
- Every eligible opportunity is scored, including coins that go nowhere. One follower trade per coin per 30 minutes per cohort.
- After an opportunity, the collector reads the coin's trades from its first trade up to the follower's simulated exit (6 hours at most) to price the trade.

## 4. The simulated follower trade — frozen

- Size 0.05 SOL. Order sent at signal receipt + 5 seconds (primary) and + 30 seconds (stress check).
- **Entry price:** worked out from the pool or bonding-curve reserves in the last transaction before the order time, with our own price impact, the venue fee, and a fixed 0.0005 SOL priority tip. If no reserves can be read, or the coin has not traded for 20 seconds, the entry is a **skip** and is counted.
- **Exit rule (one, frozen):** sell everything on the first of: 40% below entry; 35% below the high once the coin has been 2x; no trade for 10 minutes; 6 hours.
- **Exit price:** from reserves at the first transaction 1.5 seconds or more after the exit decision, with price impact, fee and tip. If the pool is drained or no transaction follows within 10 minutes, the exit is a **failed exit**, valued at zero, and counted.
- Fees: venue fee as charged on chain at the time, plus 0.0005 SOL tip each way, plus 0.0002 SOL network cost each way.

## 5. Matching rule — frozen

Each shortlist opportunity is put in a cell by four things, all known at the signal:

| Thing | Bands |
|---|---|
| Venue | bonding curve / PumpSwap |
| Coin age at the buy | under 1 min / 1–5 min / 5–30 min / 30 min–2 h / over 2 h |
| Buyer number (distinct buyers of 0.05+ SOL before it) | 1–20 / 21–100 / 101–500 / over 500 |
| SOL in the pool at the buy | under 10 / 10–40 / 40–85 / over 85 SOL |

- Control opportunities in the same cell during the same UTC day are the match. If that day has fewer than 5, the same cell over the whole test is used. If the whole test has fewer than 5, the shortlist opportunity is **unmatched**.
- Unmatched opportunities are reported in full (count, cell, result) and left out of the primary outcome.

## 6. Outcomes

- **Primary:** average net SOL per eligible shortlist opportunity, minus the average for its matched control cell, at 5 seconds. Skips count as zero. Failed exits count as a full loss.
- **Always reported with it:** absolute portfolio result for shortlist and controls; fill rate, skips and failed exits; number of shortlist wallets that traded at all; opportunities per day; result by day, by cell and by venue; the 30-second version; out-of-universe buys.

## 7. Observation period and budget

- **Length:** 30 consecutive fresh days from the approved start time. No data from before the start is scored.
- **Minimum usable sample:** 50 shortlist wallets with at least one scored opportunity, and 200 matched shortlist opportunities on 100 or more coins.
- **Budget cap:** $49 and 10 million Helius credits for the whole test, cumulative. No autoscaling. The collector also keeps its own daily counter and stops reading at 330,000 credits a day.
- **To verify before the start (owner / billing page):** that the plan is active, that autoscaling is off, and what the meter actually charges for the calls used. The first day is run as a metering check against the dashboard before the 30 days begin.
- Outages, disconnections and cap-hit hours are logged as **incomplete windows**. Opportunities inside them are not scored, for either cohort.
- If the cap or day 30 arrives before the minimum sample exists, the result is **inconclusive**. The test is not extended, and the lists are not changed, without a new written approval.

## 8. Pass mark

All four must hold:

1. **Uplift is real:** the one-sided 95% lower bound on the primary outcome is above zero. The bound comes from a bootstrap that resamples whole days, and within days whole coins, so trades that share a day or a coin are not treated as independent. Wallets that share a first funder are treated as one wallet.
2. **It pays for its data:** the one-sided 95% lower bound on the shortlist's absolute net result over the 30 days, at the frequency actually seen and 0.05 SOL a trade, is above the data bill. The bill is $49 converted to SOL at the SOL price at 00:00 UTC on day 1.
3. **It survives delay:** the point estimate of the uplift is still above zero at 30 seconds.
4. **It is not one coin or one day:** the point estimate is still above zero with the best coin removed, and separately with the best day removed.

Anything else is a fail or inconclusive, as defined above. No threshold, list, exit or matching rule is changed after the start.

## 9. What is deliberately left out

- Funded recipients, connected-wallet groups, repeat predecessors, exchange monitoring and a daily list rebuild. None is part of this test.
- Venues other than pump.fun and PumpSwap.
- Any real buying or selling.

## 10. Approvals needed, in order

1. This protocol text (owner, after ChatGPT's review).
2. A one-off count of the 300 wallets' recent chain-wide activity, a few thousand credits, to check the cost estimate. The estimate assumes the wallets trade three times as much across Solana as in our stored coins; that is a guess.
3. Collection start, with the cap confirmed on the billing page.
