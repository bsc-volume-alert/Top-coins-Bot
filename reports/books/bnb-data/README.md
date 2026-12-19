# Young Flap coins on BNB Chain: raw data for an independent review

These files hold raw data only. They contain no conclusions.

## young_coins_coins.csv

There is one row per coin. Every row is a Flap launchpad coin on BNB Chain from about 15 Dec 20:30 UTC to 16 Dec 10:00 UTC. Each one gave our bot a buy signal that we refused only because the coin was under 30 minutes old.

| column | meaning |
|---|---|
| token | token contract |
| symbol, name | as launched |
| creator | wallet that created the token |
| created_utc | launch time |
| tax_bps | token buy/sell tax in basis points (100 = 1%) |
| graduated | 1 = moved from the Flap curve to PancakeSwap by the export time |
| signal_utc | time our bot flagged it |
| signal_book | which trigger fired (momentum5 = fast 5 s burst, classic, slow = 5-min trend) |
| signal_window_s | length of the trigger's look-back window in seconds |
| signal_buyers | distinct buyers inside that window |
| signal_net_usd | buys minus sells in USD inside that window |
| signal_move_pct | price rise inside that window, in % |
| signal_price_usd, signal_mc_usd | price and market cap at the signal (supply 1 bn) |
| max_price_6h_after_signal, max_x_6h | highest trade price in the 6 h after the signal, and that as a multiple of the signal price |
| price_1h_after, price_6h_after, x_6h_after | last price at +1 h and +6 h, and the +6 h multiple |

## young_coins_tape_*.csv

Every recorded trade of those coins, from launch to 15 minutes after the signal. The first 120 trades per coin are included.

| column | meaning |
|---|---|
| token | token contract |
| ts_utc | trade time |
| side | buy or sell |
| trader | first 12 characters of the wallet |
| tokens | number of tokens |
| usd | trade size in USD |
| price_usd | price per token |
| venue | flap = bonding curve, v2 = PancakeSwap |

The creator's own first buy is the creator wallet's trade at or near created_utc.
