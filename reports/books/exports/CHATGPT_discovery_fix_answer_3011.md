**I would keep your core proposal, with three changes: poll `/recent` every 5 seconds, reconcile every minute, and keep discovery completely separate from pool pricing. Keep HIT books SOL-only for now.**

Two limits need stating plainly:

- **“Never miss” cannot be guaranteed under these constraints.** A coin can remain on its bonding curve, be absent from Jupiter’s sampled lists, and never appear on your PumpSwap stream.
- **Better discovery can create more qualifying buys.** Keeping GMGN usage flat may require moving allowance from record-only readings to buy checks. Otherwise some newly discovered coins will still lack a reading.

Below, **documented** means supported by published documentation; **tested** means checked against your pinned code or reproduced; **design** means a proposed setting that has not yet been validated live. Nothing has been built or changed.

**A. Is there a more complete Jupiter endpoint?**

**Documented:** I found no supported, complete birth feed in Jupiter’s published Token API.

| Endpoint | What it provides | Completeness limitation |
|---|---|---|
| `/tokens/v2/recent` | Latest 30 tokens by first-pool creation time | Short moving list |
| `/tokens/v2/toptraded/5m?limit=100` | Trading-volume ranking | Can omit young or less-traded coins |
| `/tokens/v2/toptrending/5m?limit=100` | Trending ranking | Another selective list |
| `/tokens/v2/toporganicscore/5m?limit=100` | Organic-score ranking | Poor primary fallback for initially zero-score coins |
| `/tokens/v2/search` | Information for up to 100 specified mints | Requires knowing the addresses |

The [published schema](https://github.com/jup-ag/docs/blob/main/openapi-spec/tokens/v2/tokens.yaml) documents no `/recent` pagination, cursor, `since` parameter or adjustable limit. Category lists support up to 100 results.

**Tested previously:** `/recent?limit=100` still returned 30.

**Documented search result:** I found no public Jupiter token-birth WebSocket or general “recently graduated” endpoint in the published API index. Ultra/Swap and Trigger are not substitutes for a birth feed. I would not build around undocumented website endpoints.

**Design:** Use a union of sources. More requests to one short list reduce omissions; they do not make the list exhaustive.

**B. Poll interval, lanes and the paid allowance**

**Calculated from your supplied counts:**

- 71,106 requests in 3 hours 20 minutes: **5.93 requests/second**.
- The four listed request types account for **24,399 credits/hour**.
- Your reported approximately 26,000/hour could include other requests or a different measurement interval.

At an even arrival rate, a 30-token list spans approximately:

| Launches/minute | Time represented |
|---:|---:|
| 60 | 30 seconds |
| 100 | 18 seconds |

**Design:** Use **5-second polling**. Ten seconds leaves relatively little room at 100 launches/minute for response latency, indexing delays or brief stalls. Five seconds is affordable here, although a sufficiently concentrated burst can still overflow the list between polls.

**Design:** Leave `JUP_RPS=8` initially. Increasing it is not the first fix.

**Documented:** Jupiter currently describes Developer as 10 RPS, with a shared main rate bucket and a 60-second sliding window. Additional firewall limits can apply. A header containing “100” does not establish 100 RPS. Record the endpoint, timestamp and full header set together. See [rate limits](https://github.com/jup-ag/docs/blob/main/portal/rate-limits.mdx).

**Tested:** In your current client, recent, category and search requests share lane 2. Old requests can be promoted, and a non-floor request waiting for credits does not yield to newly arrived urgent work. Separate clocks alone therefore do not guarantee timely discovery. See [`jupiter.mjs`](https://github.com/bsc-volume-alert/Top-coins-Bot/blob/67332853fde42b41e3f1b50a2b2d65c45ef7142e/older/src/jupiter.mjs#L30).

**Design:**

- Keep one shared limiter.
- Reserve **up to 1 dispatch/second** for discovery and due NEW measurements when they are waiting. Unused capacity is borrowable.
- Within that allocation, send overdue `/recent` first, then measurements by earliest deadline.
- Reconciliation and background research stay below position pricing.
- Reconsider queued work after credit waits; do not let a parked background request block an affordable urgent quote.
- Allow only **one `/recent` request in flight**. Coalesce overdue ticks rather than building a queue of obsolete requests.

**Important correction to your gap flag — tested:** Non-overlap is not a *certain missed coin*. I reproduced two successive disjoint lists of 30 where all 60 available coins were discovered. Label it **“no overlap: possible coverage gap.”** Conversely, overlap does not prove completeness.

**C. The feed hook and creation time**

**Design:** Your any-quote hook is the most useful addition because it uses traffic you already receive.

For each successful, correctly attributed PumpSwap `CreatePoolEvent`, validate:

- Expected pump.fun pool-authority creator.
- Index 0.
- Pool PDA derived using the **actual quote mint**.

Then persist the discovery **before** the non-SOL rejection.

**Tested:** The existing rejection otherwise prevents registration of custom-quote coins. The hook must not attach that pool as the engine’s supported execution pool, promote the coin to live pricing, or make `poolCovers()` return true. Discovery information and executable pool state need separate fields.

**Documented:** Pump also publishes `CreateEvent`, `CompleteEvent` and `CompletePumpAmmMigrationEvent`. However:

- A curve-completion event does not itself prove a pool exists.
- Your PumpSwap subscription receives only transactions mentioning PumpSwap.
- Pump events inside those transactions can be supplementary evidence.
- It cannot receive every standalone Pump creation/completion transaction.

Those events are defined in the [official Pump IDL](https://github.com/pump-fun/pump-public-docs/blob/main/idl/pump.json).

**Design:** Also reuse canonical pool identities returned by **already-occurring** pool lookups. This can recover a discovery when its creation event was missed. Do not introduce additional lookups.

**Documented:** The custom-quote `create_v2` path still creates a bonding curve. Rapid graduation does not establish direct creation on PumpSwap. See [coin creation](https://github.com/pump-fun/pump-public-docs/blob/main/docs/instructions/COIN_CREATION.md).

**Design:** Keep these timestamps distinct:

| Timestamp | Purpose |
|---|---|
| First receipt by your bot | Discovery latency |
| Jupiter `firstPool.createdAt` | Existing NEW-book age clock |
| Pool creation/migration time | Migration history |
| Metadata request and response | When information became available |

Never substitute migration time for birth time. Unknown creation time means **age unresolved**, not zero age. Preserve conflicting timestamps and their sources rather than silently restarting the clock.

**D. Should NEW buy custom-quote coins?**

**Design:** They are reasonable candidates for a separately labelled paper cohort. Their quote token alone is not evidence that they should be excluded.

But keep two questions separate:

1. Did the coin pass the NEW rules?
2. Could the intended position obtain usable two-way routed quotes?

**Design:** Require a valid exact-size buy quote and preserve the existing mint-risk checks. Obtain an exact-size reverse quote as part of the initial valuation, recording no-route failures explicitly. A missing exit route must leave an unresolved position; it must not remove a loss from results.

Record the route’s intermediate mints where returned. Quote mint remains **unknown** when neither the feed nor the route exposes it.

**Design — diagnostic thresholds, not proven filters:**

- Flag reported impact **above 5%** on either leg.
- Flag immediate round-trip loss **above 10%**.
- Record unknown impact separately.

I would **not** make those hard entry filters yet. No supplied evidence establishes either as optimal, and both could reject runners. Nor would I impose an arbitrary quote-token liquidity floor: aggregate displayed liquidity does not establish executable liquidity through your route.

**Documented reasoning:** Routing through another token introduces exposure to that token’s liquidity, restrictions and price. A successful quote today does not guarantee a future exit. The full SOL-to-token-to-SOL route is more relevant than the local pool’s spot price.

**Unverified:** Check that GMGN’s fee figure has the same SOL meaning for custom-quote launches before applying your existing SOL fee thresholds to them.

**Tested:** Your pinned client uses `/swap/v2/order` without `taker`. Keep that quote-only path; there is no need for signing or execution.

**E. HIT books on non-SOL pools**

**Design:** Keep them SOL-only in this change.

Neither suggested shortcut preserves the existing model:

- **A Jupiter price request per swap:** unnecessary request load and an asynchronously indexed price.
- **Reserves × quote-token USD price:** a marginal valuation using two observations of potentially different ages. It does not price selling the intended inventory through both markets.

A quiet SLOP pool can also cross a USD threshold because its quote token moves. Watching SLOP swaps alone would miss that.

**Design:** If pursued later, create a distinct **sampled HIT research cohort**, using batched USD observations and exact-size routed fills. Call its event “first observed crossing”, not verified first touch. Do not combine its results with trade-by-trade SOL HIT results.

**F. Remaining blind spots**

**Documented/tested:** The existing PumpSwap stream cannot cover the creation events of Meteora DBC, Raydium LaunchLab or other unrelated launchpads. Jupiter rankings remain selective for those venues too.

**Unknown:** Your supplied evidence does not establish which other launchpad contributes the most *executable* $100K runners. Count them before prioritising subscriptions or strategy work.

**Design:** Preserve launchpad and quote classifications for all existing discovery sources. Do not expand GMGN calls or subscribe to additional programs for this phase.

**Tested:** The current [runner watcher](https://github.com/bsc-volume-alert/Top-coins-Bot/blob/67332853fde42b41e3f1b50a2b2d65c45ef7142e/older/src/runwatch.mjs#L1) starts from coins supplied by measurements. It therefore cannot independently establish how many completely undiscovered runners existed. That is a major limitation of the proposed page counter.

**G. Final design and validation**

The following numbers are **design settings**, not measured optima.

1. **Create one persistent discovery ledger.**  
   Upsert by mint. Store first-seen time per source, creation-time evidence, graduation fields, discovered pool/quote, and each book’s measurement status. Repeated discovery must never reset completed checks or one-buy marks.

2. **Add the any-quote feed hook.**  
   Discovery only. No additional Helius subscriptions, RPC calls, reserve histories or automatic GMGN requests.

3. **Poll `/recent` every 5 seconds.**  
   Independent clock, one request in flight. Preserve compact response snapshots containing IDs, creation timestamps, request/response times and HTTP status.

4. **Run one combined metadata/measurement scheduler every 10 seconds.**  
   Merge due look jobs and unresolved discovery metadata into batches of up to 100 mints. Normally one batch per tick; allow a second for backlog. Preserve the existing **90-second late limit**. Retain provider failures and exhausted deadlines as explicit outcomes.

5. **Reconcile every 60 seconds.**  
   Request `toptraded/5m` and `toptrending/5m`, offset by 30 seconds. Add unseen young candidates only to still-valid look windows. Older discoveries become audit records.

6. **Run an audit-only `toptraded/1h` request every 5 minutes.**  
   This provides another way to discover older omissions. It remains a selective reference source, not a complete denominator.

7. **Keep GMGN incremental usage at zero.**  
   Prioritise qualified buy checks over optional record-only readings. Your code supports near-miss readings; if enabled, that is allowance that can be reassigned. If the fixed budget is insufficient, record **“GMGN capacity prevented evaluation”**, rather than pretending the coin failed its rules.

8. **Bound memory without discarding discoveries.**  
   Limit active discovery records in RAM to **5,000**, with overflow persisted and processed from SQLite. Keep only the current response and compact previous-list comparison in memory. At 100 launches/minute, 22 minutes represents approximately 2,200 candidates, so 5,000 gives useful headroom.  
   
   This is an object-count bound, not a guaranteed Node memory footprint. Set a **32 MiB incremental-memory target** and measure it. Do not add every discovered coin to the six-hour price watcher.

The documented endpoint costs produce this budget:

| Service | Requests/hour | Credits/hour |
|---|---:|---:|
| `/recent`, every 5 seconds | 720 | 720 |
| Top traded, every minute | 60 | 300 |
| Top trending, every minute | 60 | 300 |
| Hourly-ranking audit, every 5 minutes | 12 | 60 |
| Combined search batches | 360 normally; 720 ceiling | 3,600–7,200 |
| **Total for these services** | **1,212–1,572** | **4,980–8,580** |

Source: [Jupiter endpoint pricing](https://github.com/jup-ag/docs/blob/main/portal/plans.mdx).

**Calculated:** These replace existing recent and some search work; they are not all additional. Using your 26,000/hour baseline gives a planning range of approximately **27,400–34,400 credits/hour**, depending on batching and which existing searches remain. **Additional buys and their position quotes are excluded from that estimate.** Measure those separately.

For the first **24 hours**, run discovery changes in observation mode before using them to enlarge the buying population.

| Measurement | Initial acceptance target |
|---|---|
| Successful recent-response gaps | 99th percentile ≤8 seconds; alert above 10 seconds |
| NEW measurements after scheduled age | 95th percentile ≤15 seconds; 99th ≤30 seconds |
| Canonical custom-quote discoveries decoded by the hook | 100% persisted |
| Duplicate look evaluations after restart | Zero |
| Additional Helius requests/subscriptions | Zero |
| Additional GMGN usage | Zero |
| Incremental retained memory | Target ≤32 MiB |
| Existing quote scheduling | No material deterioration from baseline |

**Design:** The dashboard should show a funnel:

**discovered → age resolved → measured on time → rules passed → risk checked → filled**

Count feed-only and reconciliation-only contributions **as of each look’s deadline**, not merely whether another source eventually found the coin.

For runners, report:

- Number found before five minutes.
- Number found in time for each later look.
- Number discovered too late.
- Number whose historical eligibility cannot be determined.
- Whether $100K was sampled, persisted, liquid, or executable.

Use the union of the watcher, feed and audit lists as an **observed reference cohort**. Explicitly state that it excludes runners absent from every source.

Finally, downsample the saved five-second responses to approximate the old twenty-second discovery process. Compare both against the same reference coins. That gives a useful within-day comparison without extra API calls, while avoiding the claim that a different market day proves the improvement.

**Design decision:** proceed first with broader discovery and honest coverage reporting. Keep custom-quote execution separately labelled, HIT unchanged, and make “no unexplained missed look among reference runners” the validation objective—not an unprovable promise of complete Solana coverage.