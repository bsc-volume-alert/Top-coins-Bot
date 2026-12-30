You are reviewing a data-feed decision for a small Solana trading bot. Be critical. Facts and figures only; say "unverified" where you cannot check; do not agree for the sake of it.

GOAL
Catch a pump.fun / pump AMM coin when a sudden burst of buying starts, and decide to buy within 10 seconds. The event we missed: Punch (mint NV2RYH954cTJ3ckFUpvfqaQXU4ARqqDH3562nFSpump), 11 Dec 2026, a ten-month-old coin. Official post 08:13:24 UTC; first buys 08:13:29; market cap 12,589 SOL at 08:13:29, about 26,000 by 08:13:39, over 111,000 by 09:42.

THE RULE (your earlier design, adopted)
Rolling 10 seconds per coin: 10+ distinct buyers, +15 SOL net buying, +10% price. Exit after 30 s or at -12%. Replayed on Punch it fired once, at 08:13:31, entry 08:13:32 at 15,026 SOL cap, +128% after 3.5% fees (trade prints, not executable quotes). Each second of delay in that window cost about 15-25%. Paper only until 100 signals, then 0.05 SOL stakes.

WHAT IS NOT PROVEN
- Punch is the only supporting event. In a 2-minute whole-market sample the rule fired 6 times on ordinary coins: +23%, +10%, +2%, +2% at 30 s on four, and -36% / +17% on two others.
- The wallets that bought Punch early are not reliably early elsewhere (112 coins, 30 of 79 in profit at +30 s, total about +0.03 SOL at 0.05 stakes). Copying the fastest buyers is break-even at 30 s and a loss at 2 min.

THE FEED PROBLEM
The rule needs every swap on the two pump programs (curve + AMM), live. Measured on Helius transactionSubscribe (jsonParsed, full detail), 2 minutes: 968 MB, 573 messages/s (about 14 KB each), 58 decoded trades/s on 398 coins = about 697 GB a day = about 420 million credits a month = about $2,100 a month. Too much. Budget is about $200 a month; the owner will pay more only if it is shown to matter. Message size on a binary Yellowstone gRPC feed has NOT been measured.

MY RECOMMENDATION: Shyft, $199/month flat, one month only
1. Flat and unmetered: the bill cannot surprise us. Alchemy at $75/TB fits $200 only if the average billed message is under about 1.8 KB at 570 messages/s (2.67 TB a month); unmeasured, and its spend limits reportedly do not stop gRPC charges.
2. With a 10-second decision window, the 5-40 ms between providers does not change the decision. Completeness and no stalls do.
3. Helius LaserStream is reported at $499/month with no evidence it delivers more of the swaps.
4. NoLimitNodes ($49) dropped: no trial, no guaranteed refund, one complaint of taking money. Subglow ($99) buffers delivery.
5. Helius is kept for sending trades and for history look-ups (cheap).
Pass marks for the first 24 hours: 99.5%+ of swaps within 1 s for each program, including the busiest 5% of minutes; 99.9%+ eventually; checked against finalized blocks on a SAMPLE of coins and time windows (not a second whole-market feed, which would cost about 14 million Helius credits a day). Cancel on a miss.

UNVERIFIED / CONFLICTING (please resolve with sources)
- Shyft is non-refundable; its speed and completeness are its own claims.
- Shyft replay: 15 hours (banner) or 150 slots (product page)?
- Alchemy replay: about 48 hours or 6,000 slots?
- Is LaserStream really $499/month, and is it flat or metered?
- A claimed Alchemy head-to-head win is hosted on dev48.org, not alchemy.com.

QUESTIONS
1. Is Shyft $199 the right first feed for this goal? If not, name the provider and plan, with the monthly cost at 570 messages/s, and the evidence.
2. Is one processed-commitment transaction stream filtered to the two pump programs the lightest subscription that still gives buyer, SOL amount and price for every swap? Is there a lighter one (for example logs/events only), and what would be lost?
3. What typical message size should we expect per pump swap on Yellowstone gRPC, so metered plans can be costed before paying?
4. Is a second live feed needed from day one for a 10-second rule, or is one feed plus replay after a disconnect enough? What stall length makes the rule unusable?
5. Seeing the burst is half of it: what is the realistic time from the triggering swap to a landed 0.05 SOL buy through PumpPortal/Helius, and where does the server need to be?
6. The rule fires on ordinary coins too. What single extra condition would you test first to separate a Punch-type burst (old coin, real-world news) from a fake pump, and how many paper signals are needed before trusting it?
7. Give the order of steps for the next 7 days, with a go/no-go number at each step.
