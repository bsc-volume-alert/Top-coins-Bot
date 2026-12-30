# News-burst holder-growth research — method, definitions, QA (18 Dec 2026)

**Scope:** every coin the live bot bought 13–17 Dec 2026: 400 coins, one row per coin = our FIRST buy (658 trades in total).

## Collection
- Helius `getTransactionsForAddress` on each coin's mint, full transactions (v1), oldest first, research API key (not the bot's trading RPC).
- **Window:** from coin creation to 6 h after our last buy. 5 very busy coins (LOOKSMAX, Punch, TA, BEAT, AgenC) were capped: the first 150k tx from creation, then the window from 60 min before the first signal.
- 28.85M transactions, ~2.89M credits; 2 transient errors, retried.
- **Per transaction and per OWNER** (token accounts summed by owner, from pre/post token balances): balance before and after, the owner's SOL change, and whether the owner signed. Server-only (contains addresses). Published files carry no addresses.
- **Wallet age:** first-ever transaction (`getTransactionsForAddress`, signatures, oldest first, limit 1) for the 40,311 wallets that became new holders from 5 min before to 5 min after our buy, plus the bot's own cache. 46,177 ages; 403k credits; 0 errors.

## QA (pilot on 12 coins: Neo, popferret, TRUMPEDO, MIMI, Raissa, HOS, walter, Saberspark, skydive, alex.store, Jmail, George)
- **Coverage:** 100% of the swap signatures our own live feed recorded were returned by the mint query, on all 12.
- **Balance continuity:** an owner's balance before a tx equals its balance after its previous tx 98.0–100% of the time. A break means a missed tx or another token account.
- **Not signed:** 0–22% of balance changes were by owners who did not sign (routers/delegation); these are excluded from "new holder" counts.
- **60-min window vs full history:** new holders and old-holder selling around our buy were identical on all 12; only absolute holder counts differ, so full history is used.
- **NOT yet done:** a `getBlock` cross-check for plain token transfers that do not reference the mint (ChatGPT point 1).

## Definitions
- **Pool/curve owners:** owners present in more than 20% of a coin's transactions; excluded.
- **New holder:** owner signed, balance 0 → above 0. **Exit:** above 0 → 0. **Net** = new − exits.
- **Old holder:** holding 5 min before our fill: the last balance before then, or, if first seen after it, its balance when first seen.
- **Price:** signer swap of 0.05 SOL+, |SOL change| ÷ |token change|.
- **Confirmed price:** 3 consecutive swaps within ±25% of their median, with no move beyond 0.2×–20× of the previous confirmed price. This removes bundle and multi-coin prints. The bot's own `after6h` record has bad prints (billions ×) and was NOT used.
- **Outcome ("reach"):** highest confirmed price within 6 h after our fill ÷ price at fill (median of the 7 swaps before fill).
  - Groups: dead <1.2×, 1.2–1.5×, 1.5–2×, 2–3×, 3–5×, 5×+.
  - Runner = 2×+: 115 of 400; 5×+: 33.
  - Agreement with the bot's own highs on "≥2×": 107/127 where both exist; disagreements are mostly bot bad prints.
- **Older new holder:** new holder whose first-ever tx is 7+ days before its entry.
- **Retention:** share of tokens a new buyer (entering 60 s before to 30 s after our fill) still holds 30/60/120 s after its entry.
- **Dormancy:** signed non-pool balance changes in the 30 min, 1 h, 6 h and 24 h before (fill − 5 min).
- **Entry position:** price at fill ÷ median price from 60 min to 5 min before fill.
- **Liquidity:** pool token reserve just before fill × price ≈ the pool's SOL side (constant product).

## Files
- `newsburst_holdergrowth_400coins_2026-12-18.csv` and `…_tables_…txt`: new / exit / net / new-holder SOL / old-holder sell / old-holder buy in 10 intervals from −5 min to +5 min around our fill; medians by group.
- `newsburst_holdergrowth2_400coins_2026-12-18.csv` and `…_auc_…txt`: age split, retention, dormancy, entry position, liquidity, coin age, price at 60/120 s; AUC per feature.
- `newsburst_holdergrowth_replay_2min_2026-12-18.txt`: the 2-minute sell rule replayed.
- Tools: `reports/books/tools/burst_holders.mjs` (collector), `burst_hpilot.mjs` (QA), `burst_hgrowth.mjs` (v1), `burst_hgrowth2.mjs` (v2), `burst_hages.mjs` (ages).

## Known limits
- **In-sample:** thresholds were found on these coins; 17 Dec has been looked at many times. Validate on coins collected from now on.
- **Selection bias:** only coins our rules BOUGHT. Refused signals and the wider market are not included yet.
- **After-buy measures are partly circular:** a rising price attracts holders.
- **Replay simplifications:** sells at the reconstructed 2-min median price with a 3% cost. Coins with no swaps 105–135 s after fill keep their real result. It does not know whether the bot had already sold before 2 min.
- **Connected-wallet / independence grouping not done yet.**
