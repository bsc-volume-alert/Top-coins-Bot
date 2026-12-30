**The shadow approach is right. Approve the design with the changes below before building it.** The main risks are wallet contamination, classifying coins using late readings, and recording paths too coarsely to test exits.

I checked the linked code at commit [`f7c24ea`](https://github.com/bsc-volume-alert/Top-coins-Bot/tree/f7c24eac1c6accc7478dfa399e6d3bf3a5932b31/older/src).

**1. Step 1: confirm HIT50-ALL, but make research isolation explicit.**

Do not implement it as an ordinary book with its buttons hidden.

- [`walletOf()`](https://github.com/bsc-volume-alert/Top-coins-Bot/blob/f7c24eac1c6accc7478dfa399e6d3bf3a5932b31/older/src/page.mjs#L316) currently selects the lowest-ID filled entry without a research exclusion.
- [`_backFrom()`](https://github.com/bsc-volume-alert/Top-coins-Bot/blob/f7c24eac1c6accc7478dfa399e6d3bf3a5932b31/older/src/engine.mjs#L378) scans entry history. A shadow entry could incorrectly become its “first” position.
- Ordinary entry callbacks trigger [Jupiter statistics and GMGN audit requests](https://github.com/bsc-volume-alert/Top-coins-Bot/blob/f7c24eac1c6accc7478dfa399e6d3bf3a5932b31/older/src/main.mjs#L21), and fill callbacks invoke chain verification.

Require a persistent **`research_only` designation**, excluded from wallet selection, BACK eligibility, hand-sale endpoints, wallet totals and ordinary entry/fill callbacks. Also exclude shadows from live one-buy marks and rebuy/exposure logic.

Reuse the **same signal, GMGN request and existing safety evidence**. No duplicate audit, verification request, GMGN retry or Jupiter snapshot. Shadow fills must not modify the pool state used by other simulations.

Keep the same execution delays, trust checks and pricing timeouts. **“Every signal” means every candidate is recorded; it does not guarantee every candidate fills.** Reconcile:

`candidates → safety exclusions → pricing cancellations → shadow fills`

The historical 407 buys do not establish the complete signal rate. Measure that before relying on the 130/day estimate.

**2. Step 2: confirm the cards, with fixed definitions and explicit unknowns.**

Use a **fixed SLEEP predicate in every mode**:

`S = timely GMGN sells <2,500 AND 14% ≤ top10 <35%`

Then:

| Card | Definition |
|---|---|
| WIDE | Timely sells <2,500; top10 <50%; holders <1,000 |
| WIDE-EXTRA | WIDE passes and S fails |
| WIDE-DROPPED | S passes and WIDE fails |
| FRESH15 | S passes and timely fresh ≥15% |
| FRESH15 control | S passes and timely fresh <15% |

Record the actual SURF/TRENCH verdict separately. Otherwise switching modes changes the experiment’s population.

**Missing or late is “unknown”, not a genuine failure.** Keep unknowns visible in separate counts; never put missing fresh readings into the control group.

Also distinguish:

- Screen passed.
- HIT50-NOW actually filled.
- That fill actually became a wallet position.

These are not equivalent.

Freeze definitions now, but start scored enrollment at the **actual validated activation timestamp**. Do not backdate it to 20:30 if complete instrumentation starts later.

**3. GMGN versus Jupiter: use GMGN as primary, preserve Jupiter as a separate comparison.**

Your proposal is sensible, with one qualification: **the historical WIDE results were Jupiter-based. GMGN-WIDE is a related new hypothesis.**

Store both predicates independently, with request/response times and disagreement counts. Never substitute one provider when the other is missing.

Use only readings available by the existing live eligibility deadline for the primary test. Late readings can remain exploratory.

The Jupiter statistics callback currently runs after the decision. Record its timing honestly; a later Jupiter reading does not establish a usable pre-buy filter. Do not add requests merely to complete the comparison.

**4. Step 3: confirm, but freeze immutable decision evidence.**

Add:

- Unique signal ID; linked live and shadow entry IDs.
- Raw readings, provider, request ID, units and timestamps.
- Verdict at the actual eligibility check, including mode and reasons.
- Actual live fill/cancellation and wallet inclusion.
- Safety and feed-coverage status.
- Experiment version and effective start timestamp.

Keep the **original decision snapshot immutable**. Store later answers separately so they cannot change a historical card membership.

Persist complete sale legs and hand-sale events, but do not let hand sales affect shadow research returns.

**5. Step 4: change the sampling plan.**

For trustworthy exit replay, **five-second prices or ten-second min/max are insufficient**. They lose crossing order and the state available after the sale delay. Minute prices after the first hour have the same problem.

For HIT50 pool candidates, record **each committed pool-state change through 24 hours after the shadow fill**, including after all research exits have sold. Deduplicate by pool so several books share one recording.

Store compact reserve/state deltas, applicable fees, SOL/USD, timestamps, transaction ordering and coverage gaps. Save an initial state and periodic checkpoints. A scalar price alone cannot reproduce price impact or partial-sale quantities.

Use disk-backed compressed chunks and a bounded write queue—for example **32 MiB**—rather than keeping paths inside entry objects. If recording falls behind, mark the gap and protect wallet processing.

For NEW wallet positions still on the launch curve, the PumpSwap feed cannot supply their path. Save existing Jupiter quotes with quantity and request/response times; their sampling limitations remain.

**Acceptance test:** replay must reproduce existing t20/h20 results before alternative exits are trusted. Coarse summaries are useful for display, not exact stop simulation.

**6. Review sizes, stopping rules, tidying and acceptance checks.**

Keep these first checkpoints:

- **WIDE-EXTRA:** 150 new, distinct, fully observed coins, preferably spanning at least seven days.
- **FRESH15:** 50 new tagged coins plus 100 controls; preferably 100 tagged before considering an entry restriction.

These are review minimums, not profitability guarantees. Approximately 150 prospective coins with zero rugs give a one-sided 95% upper rug-rate bound of 2%, assuming independent outcomes.

Pre-register **h20 as the primary return measure**, t20 as secondary, and a fixed **24-hour runner horizon**. Show pending and incomplete cases separately. Report both time halves and removal of the best three. Do not reset the cohort after losses or stop early because it looks profitable.

**Step 5 is acceptable as page tidying only.** Archive definitions, retirement dates and results. Removing views must not change parent-book buying, exports or wallet accounting.

Add these acceptance checks to yours:

- Identical wallet fills, quantities, sales and BACK decisions with shadow recording on versus off.
- Shadow cannot be sold through the server endpoint.
- Restart restores shadow isolation, card membership and deduplication.
- No added provider calls, including audits, retries and fill verification.
- No deterioration in live processing latency or feed freshness.
- Bounded memory **and disk growth**; unknowns and recording gaps remain visible.

**Build order:** immutable candidate logging and research isolation first; shadow fills and cards second; full path capture next. No wallet rule changes are needed for this experiment.