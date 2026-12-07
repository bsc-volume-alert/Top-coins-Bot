# $100K runners: full analysis for a second opinion (7 Dec 2026)

Written for an outside reviewer (e.g. ChatGPT) who has not seen the bot before. All times UK. Facts first, then conclusions, then what we are unsure about.

## 1. What the bot is and what was measured

- A Solana memecoin bot watches every newly launched coin (pump.fun, met-dbc / Meteora, and a few other launchpads).
- For each new coin it takes four "looks" at **5, 10, 15 and 20 minutes after launch** and stores: market cap (USD), holders, volume (USD), fees (SOL, priority/tips paid by traders), top 10 holders' share, bundlers' share, snipers' share, insiders' share, phishing wallets' share.
- A **runner** = a coin whose market cap reached **$100K within 6 hours of creation**.
- A coin is **catchable** at a look if its market cap at that look was **$8K–$100K** (i.e. not yet at $100K, and not dust). Rates below are on catchable coins only.
- The live buying books ("NEW books") and their rules at the time:
  - NEW-5M (5-min look): MC >$10K, holders >100, vol ≥$30K, fees ≥2, top 10 16–30%
  - NEW-5M-EASY: MC >$8K, holders >85, vol ≥$20K, fees ≥1.5
  - NEW-10M: MC >$10K, holders >150, vol ≥$50K, fees ≥3.5
  - NEW-15M / NEW-20M: holders >200, vol ≥$100K, fees ≥5

## 2. How the data was collected (method)

1. Every 12 h a read-only job (`reports/books/tools/runners12h.mjs`) runs on the server's database for the last 12 h of launches.
2. It prints (a) per look, medians for runners vs the rest; (b) **runner rate by band**: for each field, coins are split into fixed bands and the job counts runners / coins in each band; (c) a Twitter line (runner rate by the follower count of the biggest X/Twitter account linked to the coin, from another book's stored readings); (d) one CSV line per runner.
3. Bands used: MC $8K/15K/30K/60K/100K; holders 0/50/100/200/400/∞; vol $0/10K/30K/60K/120K/∞; fees 0/1/2/5/10/∞; top 10 0/10/16/23/30/35%/∞; bundlers 0/5/10/20/30/45%/∞; snipers 0/0.1/2/5/15%/∞; insiders 0/0.1/1%/∞; phishing 0/1/5/9%/∞.
4. "Base rate" = all catchable runners / all catchable coins at that look in that window. A band's strength = its rate ÷ base rate ("x base").
5. **Steady test** used in the conclusions: a band counts as a real signal only if it is ≥1.5x base in **every** 12-hour window, with ≥20 coins in the band in each window.

## 3. Data coverage

| Report | Window (UK) | New coins measured | Runners | Already ≥$100K at 5 min | Bought by a NEW book |
|---|---|---|---|---|---|
| 1 | 3 Dec 07:59 → 19:59 | 24,988 | 302 | 159 (53%) | 8 |
| 2 | 3 Dec 19:32 → 4 Dec 07:32 | 25,534 | 310 | 148 (48%) | 6 |
| 3 | 4 Dec 07:32 → 19:32 | 22,416 | 274 | 138 (50%) | 6 |
| 4 | 4 Dec 19:33 → 5 Dec 07:33 | 24,769 | 256 | 123 (48%) | 9 |
| 5 | 5 Dec 07:33 → 19:33 | 15,879 | 162 | 82 (51%) | 4 |
| 6 | 5 Dec 19:33 → 6 Dec 07:33 | 23,045 | 194 | 68 (35%) | 4 |
| 7 | 6 Dec 07:33 → ~13:20 (looks stopped) | 8,328 | 148 | 82 (55%) | 1 |
| 8 | 6 Dec 19:33 → 7 Dec 07:33 | 0 | 0 | – | 0 |

Total: ~145,000 coins, 1,646 runners (1,634 unique; windows 1–2 overlap by 12), 38 bought. Report 8 is empty because the new-coin looks were switched off when the old bot was paused (~13:00 UK 6 Dec).

## 4. Files (all on branch `older-coins`)

- `reports/books/RUNNERS100K.md`: every 12-hour report in full, with a written reading after each.
- `reports/books/review/runners100k_band_rates_all_reports.csv`: **every band, every look, every report** in one table: report, look_min, field, band, runners, coins_in_band, runner_rate, base_rate_that_look, x_base. Twitter rows have look_min = `twitter`.
- `reports/books/review/runners100k_base_rates_all_reports.csv`: base rate per report and look.
- `reports/books/review/runners100k_ALL_combined.csv`: all 1,634 unique runners, one row each.
- `reports/books/review/runners100k_<date>_<hour>.csv`: the same runners, one file per window.
- `reports/books/tools/runners12h.mjs`: the job that produced all of it.

**Runner CSV columns:** `L5/L10/L15/L20` = `mc|holders|vol|fees|top10|bund|snip|ins` at that look (top10/bund/snip/ins are fractions, 0.08 = 8%; fees in SOL; blank = not known). `min_to_100k` = minutes from launch to $100K. `peak_usd` = highest MC within 6 h. `bought_by` = NEW books that bought it. `tw_*` = Twitter: who posted the linked tweet, the biggest linked account, followers, how it is linked, MC when read, link. Twitter columns exist from report 5 on.
**Important:** the runner CSVs contain runners only. Non-runner coins exist only as counts in the band table.

## 5. Findings (facts)

### 5.1 Half the runners cannot be caught by a look at 5+ minutes
- 788 of 1,634 unique runners (48%) were already ≥$100K at the 5-minute look.
- Of those 788: 476 had ≤10 holders or top 10 ≥90% (bad price readings / traps, e.g. 13 different "QRL" mints at a fake $3–5M); 306 were met-dbc coins launched at a high preset market cap (often with a big news account's tweet attached: MarioNawfal, CBSNews, GameSpot), which is a launch setting, not a run.
- 689 runners were catchable at 5 min.

### 5.2 Catchable runners (689)
- Minutes to $100K: median 26 (25th pct 15, 75th pct 67); 181 within 15 min, 379 within 30 min, 188 took over an hour.
- Peak: median $116K; 87 reached $250K+, 7 reached $1M+.
- Medians at each look:

| Look | MC | Holders | Volume | Top 10 |
|---|---|---|---|---|
| 5 min | $28.1K | 122 | $7.7K | 7.4% |
| 10 min | $34.8K | 205 | $14.9K | 7.9% |
| 15 min | $52.7K | 522 | $27.4K | 8.8% |
| 20 min | $57.2K | 818 | $46.6K | 10.2% |

- Holders from 5 → 15 min: median ×2.55; 62% at least doubled.

### 5.3 Runners vs the rest (medians per report, catchable coins)

| | 5 min | 10 min | 15 min | 20 min |
|---|---|---|---|---|
| Runner holders, range across R1–R7 | 103–187 | 167–326 | 310–787 | 619–1,086 |
| Rest holders | 107–176 | 100–173 | 116–206 | 95–229 |
| Runner volume | $2.6–11.4K | $9.0–22.4K | $20.4–30.6K | $34.7–49.1K |
| Rest volume | $5.8–12.0K | $7.6–14.2K | $8.6–16.3K | $7.4–20.0K |
| Runner MC | $25.6–30.0K | $24.1–32.2K | $27.2–44.6K | $35.3–45.7K |
| Rest MC | $16.9–20.6K | $18.4–22.2K | $18.1–21.0K | $18.1–21.7K |

At 5 minutes runners and the rest are almost the same on holders and volume; the gap opens at 10–15 minutes.

### 5.4 Band rates across all 7 windows (base: 10 min 7.5–9.5%, pooled 8.6%; 15 min 7.3–10.1%, pooled 9.4%)

Passed the steady test (≥1.5x base in all 7 windows):
- **MC $60K–$100K**: 10 min 3.2–5.2x (162/458 pooled = 35%); 15 min 2.2–4.7x (171/485 = 35%). Weakest in R7.

Near-steady / above base every window:
- **Top 10 16–23% at 15 min**: 1.2, 1.9, 1.4, 1.7, 2.0, 2.0, 1.6x (81/521 = 15.5%); ≥1.5x in the last four windows.
- **MC $30K–$60K at 15 min**: 1.2–2.0x (172/1,253 = 13.7%).
- **Holders 400+ at 15 min**: 1.2–1.6x (311/2,315 = 13.4%).
- **Holders 100–200 at 15 min**: 1.3–1.65x (144/1,081 = 13.3%).
- **Volume $10K–$30K at 15 min**: 1.4–2.1x in six of seven (R5 0.97x) (145/1,067 = 13.6%). Outside NEW-10M/15M volume floors.

Faded:
- Volume $120K+ at 15 min: 1.4–2.1x in R1–R6, 0.66x in R7.
- Top 10 10–16%: 2.0–2.2x at 10 min in R1–R3, ~base since R4.
- Bundlers 10–20%: 22–27% runner rate in R1–R4 (≈2.5–3x); untestable since R5 because the bundler field was filled for too few coins.

Steady negatives (every window):
- Holders 0–50 at 15 min: 0.09–0.22x.
- Top 10 35%+: 0.38–0.54x at 15 min.
- MC $8K–$15K: 0.26–0.58x at 10 and 15 min.

### 5.5 Twitter (R5–R7, biggest linked account's followers; catchable coins)

| Followers | R5 | R6 | R7 | Pooled |
|---|---|---|---|---|
| No account | 15/275 (5.5%) | 19/281 (6.8%) | 14/163 (8.6%) | 48/719 (6.7%) |
| <1K | 9/148 | 23/274 | 3/105 | 35/527 (6.6%) |
| 1K–5K | 6/80 | 16/130 | 7/67 | 29/277 (10.5%) |
| 5K–20K | 7/78 | 14/122 | 14/60 | 35/260 (13.5%) |
| 20K–100K | 5/107 | 13/117 | 6/51 | 24/275 (8.7%) |
| 100K+ | 17/235 | 14/188 | 9/91 | 40/514 (7.8%) |

1K–20K followers beat "no account" in every window (pooled 11.9% vs 6.7%, 1.8x); 20K+ only 1.2–1.3x. How the account was linked (504 runner rows with Twitter columns): posted the linked tweet 103, the coin's own account 95, quoted by the linked tweet 35, tweeted the contract address 12.

### 5.6 The live books
- 38 of 1,646 runners were bought (2.3%).
- Main filter that removes runners: **fees**. In R1–R4, of catchable runners passing NEW-10M's MC/holders/volume floors at 10 min (41/43/31/24 per window), only 6/3/2/2 also had fees ≥3.5; NEW-15M at 15 min: 37/33/27/20 passed holders/volume, 5/1/2/2 also had fees ≥5.
- Pooled over all windows: 190 catchable runners passed NEW-10M's floors at 10 min without the fee rule; 172 passed NEW-15M's floors at 15 min without it.

## 6. Conclusions (ours)

1. Around half the runners are not tradeable runs (bad prices, preset-MC launches) and should be excluded from any target.
2. A 5-minute look cannot separate runners from the rest except a little by market cap. The useful information appears at 10–15 minutes.
3. The early-spot pattern at 10–15 minutes: MC holding $30K–$100K; holders above ~200 and at least doubled since 5 min (under 50 is almost always a no); top 10 roughly 10–23% and never over 35%; volume ≥$10K (the $10K–$30K band beats the $100K+ floor NEW-15M uses); a linked X account with 1K–20K followers is a plus, size above 20K is not.
4. The fee floor is what keeps the NEW books out of most runners.
5. Proposal (not deployed): a paper-only book at the 15-minute look: holders >200 and ≥2x the 5-minute count, top 10 10–23%, MC >$30K, vol ≥$10K, no fee floor; scored with the real cost model before any money.

## 7. Limits — please challenge these

- Each band is tested **one field at a time**; no combinations, no model, no control for correlation (e.g. MC $60K–$100K is partly "already most of the way").
- **$100K is not profit.** No entry/exit or costs are scored here. From $60K, $100K is only +67%; earlier live notes show sells on dumped coins fill far below paper.
- Safety fields (bundlers, snipers, insiders, fees) were known for a shrinking share of coins after ~5 Dec.
- Twitter readings are often taken late (in R7, 45 of 100 runner readings were at MC ≥$100K), so the Twitter result may not be usable at 10–15 minutes.
- 7 windows over ~3.5 days; market conditions may change.
- Questions for the reviewer: Is the 1.5x-every-window test sensible? Which combination would you test first? Is there a selection bias we have missed (e.g. "catchable" definition, the 6-hour limit, survivor effects)? What would you use as the success measure instead of "reached $100K"?
