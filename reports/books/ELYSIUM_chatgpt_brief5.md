Paste this to Claude:

```text
We need to expand our Elysium research to the SECOND PoolManager we have been missing, then determine whether short entries and exits can profit after realistic execution costs.

The aim is to capture early moves—not hold these tokens indefinitely. However, do not assume that entering early guarantees a profitable exit, or that every launch collapses. Test both claims across the full launch population.

This authorizes research, recorder implementation and isolated PAPER simulation. Do not enable live trading, send transactions, change the existing live trader, restart production services or deploy changes without a separate instruction. Prepare any proposed deployment as a concrete, reviewable change.

FIRST: READ THE CURRENT PROJECT

Repository:
https://github.com/bsc-volume-alert/Top-coins-Bot
Research/code branch: older-coins

Read:
- reports/books/ELYSIUM.md
- montra/recorder.mjs
- montra/trader.mjs
- montra/live.mjs
- reports/books/tools/montra_devscan.mjs
- reports/books/tools/montra_coin.mjs
- reports/books/tools/montra_chainmap.mjs

Read the relevant saved outputs and deployment instructions. Pin the commit SHAs used. Distinguish earlier defects from ones already fixed.

Do not assume the workspace matches the deployed version.

WHY WE ARE DOING THIS

Our existing trader watches the first PoolManager and accepts the Montra hook. It does not see launches on the second system.

Verified second-system addresses:
- PoolManager:
  0x5c54a7293d96b11a29a0256ee8dfdbc3059637da
- Hook/vault:
  0x8680965555dcea2a4c0ed3a29e59a8aa424e6acc
- Launch factory:
  0x9c73d179b2911e89a4edc47cfd78765990bc6761
- Observed trading router:
  0x787344f1ac74d78772b5d9314551b3b727ee914b

The PoolManager emits V4-style Initialize and Swap events. Verify the deployed event layout rather than assuming all behavior matches canonical Uniswap.

Previously observed method selectors on that router:
- Buy: 0xc727282f
- Sell: 0xa7fee01b

These are observations, not a complete or verified interface.

Our existing Montra fees, router calls, entry thresholds and execution assumptions must NOT automatically be reused on this system.

TWO VERIFIED EXAMPLES

STONK / StonkBrokers:
0x865635ec9b0bf132033849c9c11f7715e4c9fc18
- Launched 8 Dec at 10:59:36 UK.
- Creator purchased 61 HYPE and received approximately 66.97% of supply.
- First minute: 29 outside buy trades and 10 sell trades.
- Approximately $32K market cap at 60 seconds, approximately $267K peak at 4:43, using $58/HYPE.
- Creator sold its entire launch holding at 4:49; the corresponding swap released about 220.10 HYPE from the pool before downstream fees.
- Price subsequently returned near the floor.

JEJE:
0xb2a11de2893803efcdbe234f9db3f3fa8e9542d0
- Launched 8 Dec at 10:49:02 UK.
- Creator purchased 52 HYPE and received approximately 63.35% of supply.
- First minute: 43 outside buy trades and 50 sell trades.
- Approximately $13K market cap at 60 seconds, approximately $120K peak at 4:40, using $58/HYPE.
- Creator sold its entire launch holding at 4:55; the corresponding swap released about 166.92 HYPE from the pool before downstream fees.
- Price subsequently returned near the floor.

These are selected examples. They motivate investigation; they do not prove a profitable strategy.

IMPORTANT OPERATIONAL CONSTRAINT

The public RPC previously rate-limited the live trader while research scans used the same endpoint.

Before substantial scanning:
- Inspect the currently configured RPC sources and usage limits.
- Use a separate research allowance or endpoint.
- Never print credentials.
- Do not perform a heavy scan against the live trader’s shared public allowance.
- If separate access is unavailable, complete local implementation and tests, and identify exactly what access is needed for the remaining scan.

Do not interfere with existing trading or paper books.

PHASE 1 — VERIFY THE SECOND SYSTEM

Use a small number of representative launches and real transactions.

Verify:
1. Chain ID and contract addresses.
2. Factory events and creator/beneficiary attribution.
3. Initialize/Swap ABI layouts, token ordering and pool IDs.
4. Token supply and decimals.
5. What the launch transaction’s HYPE payment represents:
   token purchase, launch fee, or other components.
6. Actual recipient of the creator’s tokens.
7. Buy and sell router calldata.
8. Hook, router and token fees.
9. Whether an ordinary outside wallet can buy and sell.
10. Approvals, slippage requirements and possible transfer/sale restrictions.
11. Liquidity structure, initialized ticks and liquidity modifications.
12. Whether additional routers can trade the same pools.

Use read-only calls and historical receipts. No signed transactions or real purchases.

Validate complete wallet settlement:
- HYPE spent.
- Tokens received.
- Tokens sold.
- HYPE received.
- Gas and approvals where relevant.

Pool deltas alone do not prove wallet proceeds. Successful read-only simulation is useful but does not prove future inclusion or unrestricted execution under all conditions.

PHASE 2 — BUILD AN ISOLATED RECORDER

Prepare a second-system recorder or adapter, clearly separated from Montra.

Requirements:
- Discover launches through the verified factory and/or PoolManager.
- Record all launches, including inactive launches and failures.
- Start at launch, not only after a market-cap threshold.
- Store raw logs with emitter, block number/hash, transaction hash/index and log index.
- Retain actual event-block timestamps and local receive timestamps.
- Process complete transactions atomically.
- Record swaps, transfers and relevant liquidity/hook events.
- Track creator token balances and transfers to related addresses.
- Preserve true zero liquidity; never substitute stale positive liquidity.
- Persist discovery inventory, state checkpoints and scanned-through cursors.
- Recover after reconnect/restart without missing or double-counting events.
- Handle recent block-hash changes and invalidated observations.
- Record explicit coverage gaps.
- Bound memory and request concurrency.
- Expose lag, errors, request usage, queue sizes and storage growth.

Prefer filtered WebSocket logs if the research endpoint supports them, with bounded HTTP recovery. Do not fetch every block or all chain activity unnecessarily.

Keep replay and live observations distinguishable:
- event time;
- first observed time;
- feature availability time;
- decision time.

A delayed historical reconstruction must not be presented as a decision the bot could have made at the time.

PHASE 3 — MEASURE THE LAUNCH POPULATION

Choose a fixed date range and retain every launch in it.

Report:
- Launches per hour/day.
- Creator purchase and initial holding distributions.
- Outside activity and inactivity.
- Time to first outside buy.
- Time to price multiples.
- Creator/linked-wallet sale timing.
- Collapse frequencies at fixed horizons.
- Executable returns and depth at fixed order sizes.

Do not assume the ending price or the creator’s launch payment establishes a shared operator.

Repeated creators may use fresh addresses. Investigate:
- creator/beneficiary addresses;
- funding sources;
- repeated early recipients;
- token transfers;
- recurring sellers;
- repeated calldata and funding patterns.

Separate shared exchanges, routers and bridge infrastructure from evidence of common control.

PHASE 4 — FIRST-MINUTE FEATURES

Compute features at 10, 30 and 60 seconds for descriptive research, using only information available by each deadline.

Record:
- Buy and sell trade counts.
- Gross buy HYPE, gross sell HYPE and net inflow.
- Distinct identifiable token recipients and sellers.
- Repeat purchases.
- Buyer concentration and largest/top-five purchase shares.
- Buy-size distribution.
- Buyers reselling within the observation window.
- Fraction of acquired tokens retained.
- Creator and linked-wallet contribution.
- Activity in 0–10, 10–30 and 30–60 seconds.
- Executable buy/sell quotes and last-state age.

Do not equate transaction sender, router or V4 sender with the beneficial buyer.

Keep trade counts separate from wallet counts and mark uncertain attribution.

Creator holdings are important:
- percentage held at launch;
- percentage held at each observation;
- tokens moved to other wallets;
- first sale and later sales;
- HYPE extracted.

Do not use a later creator sale as an earlier entry filter.

PHASE 5 — CORRECT EXECUTION SIMULATION

Build or verify one event-driven execution engine before running strategy comparisons.

It must:
- Use historical state available at the simulated execution time.
- Use historical liquidity/ticks and verified hook settlement.
- Preserve transaction ordering.
- Prevent fills at intermediate states inside a transaction.
- Model pending orders and settlement.
- Include fees, gas, approvals, slippage failures and retries.
- Distinguish no trading from missing coverage.
- Require complete follow-up for each tested deadline.
- Report open positions separately.
- Respect position-size and concurrent-capital limits.
- Avoid guaranteed fills at a stop or target trigger price.

Measure detection and processing delay. A 100 ms block interval does not imply we can trade in 100 ms.

Compare:
- Measured realistic latency.
- Additional 1-second delay.
- Additional 3-second delay.
- A separately labelled outage stress.

Use 0.2 HYPE as the primary hypothetical order size, with 1 HYPE as a capacity sensitivity. State explicitly how our purchase’s effect on pool state is handled. If subsequent behavior is replayed unchanged, label this a counterfactual limitation.

Do not silently assume larger orders scale linearly.

PHASE 6 — SMALL EXPLORATORY PAPER COMPARISON

All existing historical data are development data. Do not call a selected historical rule a forward result.

Use at most these three initial entry hypotheses:

A. CREATOR20:
Creator purchase at least 20 HYPE in the launch transaction.
Decide when the complete launch transaction is observed.
Enter after realistic measured latency.

B. CROWD30:
At least 30 outside buy trades during the first 60 seconds.
Decide at 60 seconds.
Enter after realistic measured latency.

C. CLEAN20:
At least 20 outside buy trades and at most three sell trades in the first 60 seconds.
Same timing as CROWD30.

These thresholds are benchmarks imported from earlier research—not proven suitable here. If CREATOR20 includes nearly every second-system launch, report that it has little selectivity rather than optimizing another creator threshold.

Compare two exits on identical entrants:
- Sell all at 2x the actual entry reference price, or after 30 minutes.
- Sell all at 3x, or after 30 minutes.

No new trailing-stop grid, partial-sale grid or threshold search initially.

Define whether “2x” and “3x” refer to marginal price or net liquidation proceeds. Keep the definition consistent and report actual net returns.

At 3% fees each way, a 2x price move would return approximately 1.8818x capital before impact and gas—not 2x. Use the second system’s measured fees, not this illustrative rate.

Include all qualifying launches:
- failed and skipped entries;
- failed sales;
- zero-liquidity outcomes;
- time-limit exits;
- data gaps.

Do not infer success from ATH.

PHASE 7 — FREEZE ONE PRIMARY FORWARD TEST

After the data/execution audit and bounded exploratory comparison:
- Recommend one primary entry/exit policy, or say that no candidate is justified.
- Prepare the exact configuration for review.
- Keep alternatives secondary and labelled.
- Preserve the existing Montra policies.
- Separate historical development results from all future results.
- Start the new cohort only after its specification and code version are frozen.

Specify:
- decision timing and execution assumptions;
- entry and exclusion conditions;
- missing-data treatment;
- order size and capital limit;
- target and deadline;
- primary performance measure;
- evaluation date/sample requirement;
- treatment of operator clustering.

Do not claim that a fixed number of coins guarantees confidence. Provide a sample-size rationale using observed variance and dependence.

Evaluate:
- Net return per entry.
- Total net return.
- Median and loss distribution.
- Drawdown and capital tied up.
- Fill failures and latency sensitivity.
- Results by day/operator cluster.
- Contribution of the best one and best five trades.
- Sensitivity excluding the largest operator cluster.

Rare winners stay in the primary results. Removing them is sensitivity analysis, not an overfitting correction.

DELIVERABLES

1. Coverage map: what we read now and what we miss.
2. Contract/router/fee verification table with transaction references.
3. Confirmed data/execution defects, already-fixed defects and remaining uncertainties.
4. Isolated recorder/replay implementation, with relevant tests and reproducible commands.
5. Launch-level dataset and data dictionary.
6. Results for the small, declared comparison—no ranked list of hundreds of optimized cells.
7. Separate reconstructions of STONK and JEJE, including creator holdings, sales and hypothetical executable entries/exits.
8. One proposed frozen forward test.
9. A concrete deployment checklist describing endpoint needs, expected usage, storage, monitoring and rollback.

Prepare code in a branch or isolated checkout. Do not push changes into an automatically deployed path, restart services or activate the second system without separate approval.

Start by reporting:
- What is already supported.
- What must be decoded or verified.
- The first useful work you can complete without touching production.

The question is not “did this coin run before collapsing?”
It is:
“Across all comparable launches, could our bot observe a signal, enter, and complete a profitable sale after fees, competition, delay and failures?”
```