# BNB bot — why we miss the big runners (Claude's findings, 17 Dec 2026 01:35 UK)

Everything here comes from the bot's own recorded data on BNB Chain: Flap launchpad plus PancakeSwap V2 pairs against WBNB. The data runs from 15 Dec 20:30 UTC to 17 Dec 01:35 UK. UK time equals UTC in December.

## Data files (all in this folder)
- `real_trades.csv` lists all 44 real trades at $3 each. Columns:
  - `book`, and `early=1` for the under-30-min book
  - `pnl` ($) and `pct`, plus `why` (exit reason)
  - `hiX` = highest price while held ÷ our entry
  - `entryVsSig` = our fill price ÷ the signal price
  - `heldS`, `landMs` (signal → fill), `ageMin` (coin age at buy), `mcK` (market cap at buy, $K)
  - `gasUsd`, `simLoss` (% loss in the pre-buy test sale), `after1hX` (highest price in the hour after our sale ÷ entry), `uk` (buy time)
- `runners/*.txt` holds the hourly and 4-hourly "top runners" scans. Per coin they give:
  - rise and times, market cap, and whether we bought it (and if not, why not)
  - GMGN snapshot taken when the report ran, not during the run. It is often empty on new coins.
  - creator: bought $ / sold $ / earlier launches, X link, early snipers (first 3 blocks)
  - buyers in the run, split into:
    - RETURNING: traded the coin before the run; includes EXISTING HOLDERS still holding who added more
    - FRESH: a wallet with 5 or fewer transactions ever
    - EXPERIENCED-NEW: an older wallet new to this coin

  Of these, `top12_last12h_2026-12-17_0135.txt` is the 12-hour top 12.
- `young_coins_coins.csv` and `young_coins_tape_*.csv` hold the 102 under-30-min coins from 15–16 Dec, with outcomes and trade tapes (see README.md).
- `../BNB.md` is the running notes, with every decision and finding.

## Current live rules
- **Stake and limits:** $3 a buy, 5 positions at once, at most 20 buys an hour, $20 day-loss limit, one buy per coin per UTC day.
- **Pre-buy checks:**
  - token tax ≤ 3%
  - a test sale from our wallet must lose ≤ 9%
  - GMGN (coins over 30 min old): top 10 holders ≥ 14% and bundlers ≥ 5% if under 24 h old; top 10 ≥ 9% if older
- **Books on coins 30 min+ old:**
  - MOMENTUM: 6+ buyers within 3 s, then 10+ buyers, $1,140 net buying and +10% price within 3/10/30/60 s
  - SLOW CLIMB (coins under 24 h): 3+ buyers in 3 s, then 10+ buyers, $855 net and +10% within 5 min
  - INDEPENDENT GROWTH: rarely fires
- **Under 30 min old:** EARLY Strict — a signal fires, and since launch sells are under 5% of buys, the creator bought under $100, and 10+ wallets have bought; GMGN skipped
- **CZ book:** on a post by CZ, He Yi, Binance, BNB Chain, Richard Teng or Four.meme, buy only the first coin named after it that gets 10+ buyers, $500 net, sells under 30% and a creator buy under $100 within 15 min
- **Switched off:** MOMENTUM 5 and CLASSIC
- **Exits:**
  - −35% floor
  - from 3 min after the buy, sell if sells exceed buys ×1.3 over the last 3 min
  - after 3x, a 35% trailing stop
  - sell after 60 s with no trades

## Results so far (real money)
- 16 Dec: 44 trades, about −$26.98.
  - CZ book: 12 buys, 0 won, −$13.48.
  - EARLY: 9 trades, 1 won, about −$9.15. Bought seconds after launch at 16–24% above the signal price, then the coin went dead and was sold by the 60-s rule.
  - Normal books: mixed. MIND +$2.04, Privacymaxxing +$1.50, momentum5 −$4.20.

## Claude's findings
1. **The books trigger on sudden bursts (3–60 s). Most big runners climbed steadily over 10–60 min.** Examples: SFM 24x in 19 min, CARDS 10x in 12 min, SpaceChip 8x in 56 min, 最牛逼的不打羊 8x over 4.5 h. No single moment looked like a burst, so no book fired ("no buy signal").
2. **Who was buying separated the runs that held from those that faded,** on about 25 runners:
   - Held up: 75–95% of the run's money came from FRESH wallets (SFM 95%, CARDS 91%, ONE 89%, NIUNIU 76%, SpaceChip 90%, HOLD 93%). These coins usually had a real X account and website, and a small creator buy ($60–$400).
   - Faded: driven by EXISTING HOLDERS (MIND, 恩皮西, GOAT, 币圈不打羊, 未央央).
   - Crashed: driven by EXPERIENCED flippers while the creator sold (SMELT, QBNB). Or a huge creator buy ($6.9K) with snipers dominating and no X account (喜羊羊 ×2: 57x and 12x, then −83%).
   - Caveat: by 01:35, HOLD had fallen to 0.69x and SpaceChip to 1.62x. "Held" is measured over a few hours only.
3. **Rules that blocked runners:**
   - tax limit 3%: HOLD 4%, SFM 10%
   - one buy a day: 碰面, 恩皮西
   - under-30-min refusals: most of the top 12
   - day-loss limit: NIUNIU
4. **When we did catch a runner, entry and exit were poor:**
   - ONE: bought at $59K, peaked at 1.96x of our buy, sold at −17% before the run continued.
   - 骑士小猫: bought late at $300K, −$0.55.
   - 金符: sold at break-even, then it went 4.83x.
5. **Every trade starts about 6% behind:** tax plus slippage about 4.8% a round trip, and fills about 1.3% above the signal price (16–24% on the EARLY book).

## Claude's proposal (not built)
A **FRESH RUN** book, replacing EARLY.
- **Entry:** coin 5 min–24 h old. Over the last 10 min:
  - price +50% or more, with $5K+ of buying
  - 70%+ of the buy dollars from FRESH wallets
  - creator bought under $500 and is not selling
  - X account present
  - tax ≤ 5%, sale test passes
- **Exit:**
  - sell half at 2x
  - trail the rest 35% from its high
  - −35% floor
  - no flow exit for the first 10 min
- **Next step:** replay it on the recorded trades before any money goes in.
