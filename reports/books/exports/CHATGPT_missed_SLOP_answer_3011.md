**One cause is now proven: SLOP’s pool is canonical PumpSwap, but it is quoted in another token—not SOL. Your feed deliberately excludes it. The separate Jupiter discovery miss remains unresolved.**

I read the code at `67332853fde42b41e3f1b50a2b2d65c45ef7142e`, the probe and your notes. I also queried the pool through Solana’s public RPC and reproduced the relevant production functions locally. No Helius endpoint was used and nothing was changed on your bot.

1. **Why Jupiter discovery missed it**

   **Proven — `/recent` returns a short list.** Jupiter’s [documentation](https://github.com/jup-ag/docs/blob/main/api-reference/tokens/recent.mdx) says 30 tokens, ordered by first-pool creation time. My direct request returned 30. Adding `?limit=100` also returned 30; the published schema does not document pagination or a configurable limit for this endpoint.

   At your observed **61 discovered coins per minute**, 30 coins represent approximately **29.5 seconds** of arrivals, assuming an even rate. A nominal 20-second poll therefore has limited headroom for bursts, indexing delays and slow requests. The 61 is also a count of coins you discovered, not necessarily all coins created.

   **Proven — the mint appearing as `firstPool.id` does not cause rejection.** [`look()`](https://github.com/bsc-volume-alert/Top-coins-Bot/blob/67332853fde42b41e3f1b50a2b2d65c45ef7142e/older/src/newcoin.mjs#L93) reads `first_pool.created`; it does not validate or use the pool ID. It also has no filter excluding coins that have graduated.

   I exercised that production method with SLOP’s mint-as-pool structure:

   | Situation when first returned | Result |
   |---|---|
   | Valid creation timestamp, age 3 seconds | Admitted |
   | Valid timestamp, age 5 minutes | Admitted |
   | Missing creation timestamp | Skipped; aggregate counter only |
   | Older than 21 minutes 30 seconds | Skipped |

   Individual age checks expire **90 seconds after their scheduled age**. Thus, a coin discovered after 6 minutes 30 seconds misses its five-minute check, but could still receive later checks.

   **Proven — the overlap counter cannot establish completeness.** It only detects consecutive lists with *no common mint*. A delayed token can fall outside the newest 30 before you sample it, while adjacent responses still overlap. Consequently, “70 no-overlap looks” is not a count of missed coins, and overlapping looks do not prove nothing was missed.

   **Proven — polling is not strictly every 20 seconds.** [`start()`](https://github.com/bsc-volume-alert/Top-coins-Bot/blob/67332853fde42b41e3f1b50a2b2d65c45ef7142e/older/src/newcoin.mjs#L392) awaits `look()`, then `check()`, then saves. Slow measurement requests can delay the next discovery request.

   **Plausible, not proven for SLOP:** a burst, delayed indexing, a slow discovery interval, or an initially missing/wrong timestamp. Without the actual `/recent` responses around 15:30, we cannot choose between them. Three-second graduation alone does not demonstrate that Jupiter excluded it.

2. **Why the PumpSwap side excluded it**

   **Proven — the “non-canonical pool” conclusion in your 16:15 note is incorrect.**

   The public account read returned:

   | Check | Result |
   |---|---|
   | Pool | `GqC6zJsiivoLzpQEmebz9D1w3Fadvokpvc3NTuLfGSTb` |
   | Owner | PumpSwap: `pAMMBay6oceH9fJKBRHGP5D4bD4sWpmSwMn52FMfXEA` |
   | Pool index | `0` |
   | Base mint | SLOP’s mint |
   | Quote mint | `Pre2ce4UVGe12icCHmg8Q1DLg2pYoQ6688ewYB1dnFZ` |
   | Creator | Exactly the expected pump.fun pool-authority PDA |

   DexScreener independently identifies the quote token as **Higgsfield PreStocks, HIGGSFIELD**. The quote **address** above comes from the on-chain account; that name comes from its metadata.

   Using your own decoder:

   ```text
   isCanonical(SLOP, actual_pool_creator)
   → true

   canonicalPool(SLOP, actual_quote_mint)
   → GqC6zJsiivoLzpQEmebz9D1w3Fadvokpvc3NTuLfGSTb

   canonicalPool(SLOP)   // defaults to WSOL
   → 6x8g4Hz3Dqped6ktiM9Cd6T3DcWZ4dZdrP7ZfQfUHJiA

   poolClass(actual_pool_information)
   → "non-sol"
   ```

   The address difference is explained entirely by the **different quote mint**. Your [`canonicalPool()`](https://github.com/bsc-volume-alert/Top-coins-Bot/blob/67332853fde42b41e3f1b50a2b2d65c45ef7142e/older/src/decoder.mjs#L203) already accepts that argument.

   **Proven — the code discards this pool class.** [`poolClass()`](https://github.com/bsc-volume-alert/Top-coins-Bot/blob/67332853fde42b41e3f1b50a2b2d65c45ef7142e/older/src/feed.mjs#L55) checks for SOL quotation before canonical ownership. [`resolved()`](https://github.com/bsc-volume-alert/Top-coins-Bot/blob/67332853fde42b41e3f1b50a2b2d65c45ef7142e/older/src/feed.mjs#L77) puts non-SOL pools into its bounded junk cache and returns without saving the pool to the database. They do not reach normal coin registration or pricing.

   Therefore, **even perfectly delivered and decoded SLOP events would produce no followed coin under this policy**. No database record does not prove that Helius failed to deliver them.

   Pump.fun’s [published creation documentation](https://github.com/pump-fun/pump-public-docs/blob/main/docs/instructions/COIN_CREATION.md) supports custom quote tokens. There is no need to hypothesise a new AMM or different pool index here.

   **Possible, but unproven — truncated logs.** Anchor documents that [event logs can be truncated](https://www.anchor-lang.com/docs/features/events). The relevant limit is per transaction; a bundle of several transactions does not share one combined log allowance. I have not established whether SLOP’s migration logs were truncated. Regardless, truncation is unnecessary to explain its exclusion: the non-SOL rule already does so.

3. **How common, and whether it is worth catching**

   **Unknown — these records cannot estimate prevalence.** One missed coin gives no denominator. Your 74 followed migrations exclude non-SOL pools by construction, so they cannot answer how common those migrations are.

   **Unproven — “the whole curve was bought in one bundle.”** Provider timestamps three seconds apart establish a reported rapid graduation. They do not establish the transaction sequence, number of buyers or bundle membership. GMGN’s 474 “bundler wallets” is a classification count, not proof that 474 wallets participated in the launch transaction.

   **Worth observing; profitability is unproven.** Keep these coins in discovery and research. Do not assume that buying them improves results.

   Two corrections matter:

   - **The five-minute buy is hypothetical.** The 918 holders, 18.9% top ten and 63 SOL fees were later readings. They do not prove those gates passed at 15:35.
   - **Your reported five-minute price to peak is approximately 2.32×**, using `$189.5K / $81.7K`. That is opportunity, before execution costs and exits—not a realised return.

   **Proven — organic score is time-dependent here.** Your probe recorded zero. My later Jupiter response returned approximately **64.35**. Neither should be substituted for the value available at a historical decision.

   To measure prevalence, record canonical migrations **before the SOL-only filter**, then compare SOL versus custom-quote launches and graduation within, for example, five seconds versus slower launches. Include failures and non-runners.

4. **Concrete fixes, cheapest first**

   These are recommendations, not changes I have made.

   | Priority | Change | Why |
   |---|---|---|
   | **1** | Separate **discovery** from **supported pool pricing** | Your existing stream already contains PumpSwap traffic. A canonical custom-quote pool should be recorded as “discovered; pool pricing unsupported”, rather than disappearing. |
   | **2** | Pass those discovered mints into the NEW discovery queue | This supplies an independent route around `/recent` omissions. Fetch the actual creation timestamp; do not use migration time as coin age. |
   | **3** | Give discovery its own clock and measure actual response gaps | Start with a shorter interval, such as 10 seconds, within existing Jupiter capacity. This reduces omissions but cannot guarantee completeness. |
   | **4** | Add a periodic `/toptraded/5m?limit=100` reconciliation | Compare young pump.fun tokens against known mints. Record misses and discover them while scheduled checks remain possible. |
   | **5** | Retain graduation metadata in `normToken()` | Preserve `graduatedPool`, `graduatedAt`, discovery source and first-seen time for diagnosis and routing. |

   **Proven — the discovery hook itself needs no additional Helius subscription or RPC.** The creation event already carries the mint, quote and creator. It can be examined before the current rejection. Any subsequent validation requests must remain within your existing usage budget.

   **Important limitation:** do not simply remove the non-SOL guard and apply your SOL reserve maths. HIGGSFIELD reserves are not lamports. Correct SOL execution requires conversion through the route, including its liquidity, fees and impact. Your existing **Jupiter routed-quote method** is the natural first paper-pricing method for these candidates, subject to route availability and the existing risk checks.

   Keep the discovery record small and persistent. Do not start retaining every rejected pool’s reserve history or requesting GMGN history for all of them; that would aggravate your memory and allowance problems.

   **Likely useful:** `toptraded` as a supplementary discovery source. **Not dependable:** `toporganicscore` for catching a coin whose initial score was zero. Reading `graduatedPool` helps once a mint is known; it does not enumerate missing mints.

5. **Checklist to establish what happened**

   - **Pool identity — already confirmed:** on Solscan, check the pool owner, base mint, quote mint, index and creator. The key finding is **SLOP/HIGGSFIELD**, not SLOP/SOL.
   - **Actual launch sequence — outstanding:** obtain the successful creation and migration signatures. Check block times, slots and instructions. Establish whether creation, purchases and migration occurred in one transaction or several.
   - **Log delivery — outstanding:** inspect the migration transaction’s `logMessages`, inner instructions and any `Log truncated` marker. Compare its signature with retained bot notifications, if available. The decoder consumes `Program data:` logs; it does not recover events from inner-instruction data.
   - **Application rejection — check existing diagnostics:** look for the pool in the live junk cache and the bounded non-SOL quote summary under a key resembling `DKo57o/Pre2ce4U`. Absence after eviction would not disprove receipt.
   - **Jupiter discovery — outstanding:** inspect saved `/recent` responses around 15:30 for SLOP, response times, list lengths and timestamp values. If those responses were not retained, the exact historical Jupiter cause may remain unknowable.
   - **Correct the probe:** [`coin_probe.mjs`, lines 44–46](https://github.com/bsc-volume-alert/Top-coins-Bot/blob/64e39d65e00e86962fdafd1690ccdef81479c05f/reports/books/tools/coin_probe.mjs#L44) uses minute **highs** for crossings. “Above $50K in minute zero” does not prove “above $50K from its first second”. It also prints 20/30/60-minute readings using the latest available candle even when those ages have not happened. Historical gate values and candle-volume units need separate verification.

My recommendation is to **fix the discovery blind spot first: recognise canonical custom-quote pools from the stream you already receive, then route their mints into properly timed NEW checks.** That directly addresses the proven exclusion. Changing the canonical-authority test would address the wrong problem.

The account-derived results and local reproductions are saved [here](/workspace/work/slop-review-20261130/reproduction-results.json).