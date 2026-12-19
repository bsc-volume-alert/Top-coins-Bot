# Prompt for ChatGPT — check a proposed fix to the "runners" count (28 Nov 2026)

You are reviewing a design change to a PAPER-ONLY Solana memecoin research bot (no real trades). Please check that the idea is sound, that it fits the code as described, and find anything that would make it wrong, misleading or expensive. Be blunt; do not just agree.

## What the bot does today (facts from the code)
- New-coin "looks" (newcoin.mjs): every few seconds it reads Jupiter's list of newly created coins (GET /tokens/v2/recent). Every coin on it — from ANY launchpad (pump.fun, Meteora "met-dbc", Raydium LaunchLab, bags.fun, jup-studio, stonkfun…) — is measured once at 5, 10, 15 and 20 minutes old (market cap, holders, volume, top holders) and judged against four rule sets (NEW-5M/10M/15M/20M). If it passes, GMGN is read (fees, top 10, bundlers…) and a paper buy may open.
- The "runners" card answers: of the coins we measured, which reached $100K market cap within 6 hours of creation, and was each one bought by a new-coin book, picked up by another book, or missed? It also tallies, for every rule, how many rejected checks later reached $100K.
- HOW a coin "reaches $100K" is detected (spec RUN_LINE_USD = 100000, RUN_WINDOW_S = 6 h): the engine reports when a coin's POOL price first reaches the line. The pool feed only covers pump.fun pools (PumpSwap). Nothing extra is asked of any provider.
- Consequence: in the last 3,000 published looks (6.5 hours), about 1,100 were pump.fun coins and about 1,900 were other launchpads or unknown. All 134 runners on the card are pump.fun. A non-pump.fun coin can never be counted as a runner, bought, picked up or missed.

## The coin that exposed it: CEO — FfpFYBVWHHHmAvh67A1xrQxZNGvURSvMzUjyFNPfLoat (not a "…pump" address)
Measured on 27 Nov 2026 (UK time), not bought:
| look | time | age | market cap | holders | volume since launch | fees (GMGN) | why not bought |
|---|---|---|---|---|---|---|---|
| NEW-5M | 23:15:40 | 5m15s | $54.7K | 213 | $97.8K (last 5 min $89.4K, 1,465 trades) | 11.3 SOL | top holders 14.2% (Jupiter) and top 10 14.2% (GMGN) — both need 16–30% |
| NEW-10M | 23:20:38 | 10m13s | $24.0K | 125 | $132K (last 5 min $40.3K) | 14.9 SOL | holders 125 (needs over 150) |
| NEW-15M | 23:25:37 | 15m12s | $21.7K | 120 | $149K (last 5 min $18.2K) | 16.9 SOL | holders 120 (needs over 200); top holders 12.9%, top 10 13.2% (need 16–30%) |
| NEW-20M | 23:30:37 | 20m12s | $29.1K | 144 | $155K (last 5 min $5.9K) | 17.7 SOL | holders 144 (needs over 200) |
The owner saw it run afterwards; it is on no list because the line is detected only on pump.fun pools.
Related pattern: today 5 pump.fun runners (Selfvalue, zCAT, ZK6900, SI, Dojo) were refused by the looks mainly because top 10 holders were UNDER 16%. On the runners card, checks refused on "top 10 (GMGN)" went on to $100K 17.7% of the time (22 of 124) — more often than checks we bought (13.1%, 71 of 544). CEO's 5-minute look is the same pattern.

## The proposed fix (recording only — changes nothing that is bought or sold)
1. Every coin the looks measured whose launchpad is NOT pump.fun is put on a watch list for 6 hours from its creation.
2. Every 60 seconds, ask Jupiter GET /price/v3?ids=… (up to 50 coins per request, 1 credit each). Market cap = price × supply, where supply = (market cap ÷ price) taken from the coin's own look (the look record already holds both mc and px).
3. The first time a watched coin's market cap is at or over $100K inside its 6 hours, record it exactly as a pump.fun runner is recorded (time, cap, then later highs), so it appears on the card as bought / picked up / missed with its looks, and in the per-rule tally. Mark it "seen by price check, not pool feed".
4. Cost estimate: about 700 non-pump.fun coins are inside the 6-hour window at any time → about 14 requests a minute → about 840 credits an hour, against about 26,000 an hour the bot uses now (about 3%). No Helius use. Jupiter Developer plan, our own pacing (one shared rate bucket for all Jupiter calls; price checks would go in the background lane, never ahead of a buy or sell quote).

## Questions — please answer each
1. Is the supply method (mc ÷ px from the look) safe? When would it be wrong (supply changes, burns, Token-2022, decimals, Jupiter's mcap being circulating vs total)? Is there a better field?
2. /price/v3 OMITS "unreliable/inactive" mints. A coin that rugged or has thin liquidity may simply disappear. How should a missing answer be treated so the count is not biased (it must never count as "reached", and must not hide a real run)?
3. Sampling every 60 s can miss a short spike above $100K. Is 60 s reasonable for a "reached $100K within 6 hours" question? Would you record peak only, or require two readings in a row to avoid counting one bad price?
4. Should the pump.fun coins ALSO move to this price check, so all runners are measured the same way, or keep the pool feed for them (exact, free) and mark the two sources? What bias does mixing the sources introduce into the "rejected checks that reached $100K" table?
5. Price on thin non-pump pools (Meteora DBC bonding curves etc.) can be manipulated by a single trade. Should a runner need a minimum liquidity at the line (e.g. $10K) to count?
6. Anything in the design that would make the runners card misleading, or a simpler way to get the same answer?
7. Given the CEO looks above and the low-top-10 pattern, is it worth a separate paper test of the looks with the top-10 floor removed (keep the 30% ceiling)? What would you check first so the test is not fitted to these few coins?

Please reply with: a verdict on the fix (build / change / do not build), corrections to the method, and the exact rules you would freeze for recording non-pump.fun runners.
