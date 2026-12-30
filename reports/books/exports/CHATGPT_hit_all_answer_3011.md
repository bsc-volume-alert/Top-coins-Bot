**My recommendation: keep HIT50’s existing screens and h20 automatic exit; keep HIT100 for coverage, not because it is profitable; keep BACK experimental without increasing stake; leave the four ordinary wait books paused. Fresh wallets ≥15% is worth a forward paper flag, but not an entry restriction. Wallet re-entry deserves a separate test using actual sale timestamps.**

Here, **proven** means established in this CSV or the code—not proven to predict future returns. Every proposed profitable edge remains **not proven**.

## 1. What reproduces—and what needs correcting

**Proven:** the CSV has **397 HIT50-NOW buys through 17:14**, not the later dashboard’s 398 through 17:52. I cannot verify the additional buy or the hand-adjusted totals from this export.

All returns below are automatic research exits, with costs already included, scaled to 0.5 SOL.

| Book | Buys | Runners | Rugs | h20 SOL | h30 SOL | h20 older / newer half | h20 without best 3 |
|---|---:|---:|---:|---:|---:|---|---:|
| HIT50-NOW | 397 | 57 | 53 | −24.30 | −32.47 | −16.33 / −7.97 | −26.65 |
| HIT100-NOW | 88 | 9 | 11 | −7.17 | −8.87 | −4.81 / −2.35 | −8.34 |
| BACK50 | 11 | 4 | 0 | +0.50 | +0.94 | −0.04 / +0.55 | −0.22 |
| BACK100 | 5 | 2 | 0 | +0.35 | +0.60 | +0.38 / −0.03 | −0.03 |
| HIT50-5M | 139 | 19 | 36 | −14.33 | −18.30 | −7.07 / −7.27 | −15.78 |
| HIT50-10M | 86 | 12 | 18 | −7.90 | −10.96 | −4.23 / −3.67 | −8.98 |
| HIT100-5M | 32 | 4 | 7 | −3.30 | −2.65 | −1.93 / −1.37 | −3.95 |
| HIT100-10M | 21 | 4 | 5 | −2.98 | −2.18 | −1.72 / −1.26 | −3.08 |

The halves are chronological halves **within each book**. Coins overlap across books, so these are not independent samples or additive wallet returns.

Other corrections:

- **Proven:** fresh wallets below 1% covers **104 buys**, not 105: 37 rugs, average **−34.48%**.
- **Proven:** inside the SLEEP proxy, bundlers below 30% covers **72 buys, +1.54 SOL**; the complement is **96 buys, −2.25 SOL**, not 97.
- **Proven:** h30 was worse in every full-book HIT50 chronological third. It was **not worse in every screened third**: in SLEEP’s first third, h30 made +0.42 versus h20 −0.07.
- **Proven:** INFINITE’s approximately +390% later NEW-10M result is **t20**. Its **h20** result is +253.40%. Compare matching exits.
- **Not verifiable:** “you + auto” totals. This CSV has no hand-sale proceeds or timestamps, and every HIT/BACK row has `hand_sold=0`.

There is still an important export limitation: the live screen uses **GMGN sells**, while the CSV provides **Jupiter `mk_sells_1h`**. Consequently, “SLEEP” and “SURF” calculations below are **reconstructed proxies**. Their counts reproduce your figures, but exact live eligibility is not proven.

## 2. Which readings distinguish the outcomes?

**Proven, 397 buys:** several readings distinguish the historical rug population. That is different from predicting winners among already-screened coins.

Examples:

- Lowest fresh-wallet group, below 1%: **104 buys, 37 rugs**.
- Fresh wallets ≥15%: **51 buys, 15 runners, but still six rugs**.
- Highest top-ten quintile: **80 buys, 32 rugs**.
- Highest sell-count quintile: **79 buys, 38 rugs**.
- Fees ≥2 SOL: **142 buys, zero T20-defined rugs**.

**Likely interpretation, 397 buys:** these readings partly describe the same underlying risk cluster. They should not be treated as several independent protective signals.

**Not proven:** that “fresh wallets”, “bot wallets” or holder counts establish organic demand, honest ownership or manipulation. Those mechanisms are not observable here.

### Inside SLEEP: quintile results

**Proven descriptive results, up to 168 buys.** These are h20 SOL totals, ordered from the lowest reading to the highest. Most bins contain 33–35 buys. Tied values are kept together; therefore snipers and insiders produce fewer than five bins.

| Reading | Lowest → highest quintile SOL |
|---|---|
| Top ten | +0.65 / −0.17 / −0.44 / −0.35 / −0.40 |
| One-hour sells | −0.32 / −0.35 / −0.27 / −0.25 / +0.49 |
| Phishing | +0.42 / −0.46 / −1.41 / −0.32 / +1.06 |
| Snipers | +0.16 / −0.47 / −0.16 / −0.24 |
| Bundlers | +0.67 / +0.13 / −0.32 / +0.09 / −1.28 |
| Insiders | −0.48 / +0.22 / −0.45 |
| **Fresh wallets** | **−1.37 / −0.57 / −0.91 / −0.61 / +2.76** |
| Bot wallets | +1.19 / −1.83 / −0.11 / +0.01 / +0.03 |
| Total fees | +2.13 / −0.38 / −0.41 / −1.30 / −0.74 |
| Fees per $10K | +1.13 / −0.26 / −0.90 / +0.26 / −0.92 |
| GMGN holders | +0.72 / −1.34 / −0.51 / −1.05 / +1.49 |
| One-hour volume | −0.25 / +0.26 / −0.87 / +0.45 / −0.30 |
| Organic volume | −0.22 / +0.44 / +0.18 / −1.31 / −0.47 |
| GMGN liquidity | −0.94 / −0.24 / +0.47 / +0.19 / −0.19 |
| Jupiter liquidity | −0.74 / −0.51 / −0.60 / +0.41 / +0.74 |
| Entry market cap | +0.22 / +0.50 / −0.37 / −0.16 / −0.89 |
| Hour | −0.12 / +0.49 / −0.89 / −0.25 / +0.07 |

These are whole-history descriptive bins, **not validated thresholds**.

I ran **159 rank-based factor comparisons**, with effect sizes and multiple-testing correction:

- **Proven historical association:** several readings distinguish rugs from non-rug runners across all buys.
- **Not proven predictive edge:** inside SLEEP, no tested reading distinguished runners or h20 winners after the correction.
- **Not proven, SURF:** some readings distinguish its three rugs, but **three adverse coins are too few** for a dependable additional risk model.
- **Not proven:** an hour-of-day strategy. The history spans too few market days, and hour is confounded with changing conditions.

The complete quintiles for **all, SLEEP and SURF**, including time thirds and removal of the best three, are in the attached results.

**Dev holding:** unavailable in this CSV. No conclusion is possible. Export it from the existing reading; no additional GMGN request is necessary.

## 3. Fees, fresh wallets and bundlers

For HIT50, the earlier half contains **198 buys**; the newer half **199**. Screened subsets retain those same time boundaries.

### The strongest-looking SLEEP subsets

**Proven historical arithmetic; predictive value not proven.**

| Rule inside SLEEP | Buys | Runners kept / 33 | Older SOL | Newer SOL | Total SOL | Without best 3 |
|---|---:|---:|---:|---:|---:|---:|
| No extra filter | 168 | 33 | +0.69 | −1.39 | −0.70 | −3.05 |
| Fees ≥5 | 99 | 19 | −1.01 | −1.60 | −2.60 | −3.36 |
| **Fresh ≥15%** | **26** | **10** | **+2.06** | **+0.83** | **+2.89** | **+0.54** |
| Bundlers <30% | 72 | 14 | +1.19 | +0.36 | +1.54 | −0.80 |
| Fresh ≥15% and bundlers <30% | 18 | 6 | +1.90 | +1.20 | +3.10 | +0.75 |

The recent third is less encouraging:

- Fresh ≥15%: **9 buys, −0.19 SOL**.
- Bundlers <30%: **28 buys, −0.87 SOL**.
- Their combination: **6 buys, +0.05 SOL**.

**Not proven:** the 18-buy combination is a superior strategy. Its first half contains only seven buys, and it keeps just **six of 33 runners**.

**Recommendation — not proven, 26 buys:** fresh ≥15% is the best simple **forward research flag** here. Keep all parent buys as control. Do not restrict entries to it.

### Fee minimums

**Proven historical results:**

| Minimum fees | All buys: n / rugs / h20 SOL | SLEEP: n / runners / h20 SOL |
|---|---|---|
| ≥1 | 295 / 33 / −18.53 | 142 / 27 / −1.29 |
| ≥2 | 142 / 0 / −3.91 | 117 / 25 / −3.14 |
| ≥3 | 128 / 0 / −3.24 | 110 / 23 / −2.79 |
| ≥5 | 109 / 0 / −3.01 | 99 / 19 / −2.60 |
| ≥10 | 57 / 0 / −1.05 | 54 / 10 / −1.06 |

**Proven, 168 SLEEP-proxy buys:** none of these fee minimums produces positive total h20 P&L. A 5 SOL minimum removes no additional observed T20 rugs.

In SURF, fees ≥1 removes its three rugs and retains **29 of 37 runners**, with **−1.13 SOL** versus −1.49 unfiltered. That is a small historical loss reduction, **not proven profitability**. Fees ≥5 keeps only 19 runners and loses −2.60.

Fees under 2 inside SLEEP made +2.44 on 51 buys, but only **+0.09 without the best three**. Its adjusted permutation p-value across the tested fee thresholds was approximately **0.156**. **Not proven.**

### Search control

I also reran the broader search with the fresh-15% and bundler-30% lines included, allowing filters that sacrifice runner coverage:

- **35,386 selection patterns**, six complete exits.
- **212,316 rule/exit comparisons**.
- Thresholds chosen on the older half.
- **499 repetitions of the full search on shuffled outcomes**, preserving time half and SLEEP membership.

The training-selected best candidate made **+3.21 SOL on 14 buys**, then **−0.38 on 15 newer buys**.

The search-adjusted training p-value was **0.068**; the later-period best gain among the training top ten had adjusted p≈**0.262**.

**Not proven:** no new profitable formula survives this search control. The fresh-wallet subsets remain hypotheses, despite their attractive historical totals.

## 4. Which exit protects unattended positions?

**Proven, 168 SLEEP-proxy buys:** h30 gained **0.79 SOL more on the 33 eventual runners**, but lost **2.67 SOL more on the other 135 coins**. Net disadvantage: **1.88 SOL**.

It also changed:

- Profitable eventual runners: **20 under h20 → 18 under h30**.
- Losses of at least 50%: **zero under h20 → four under h30**.

**Proven historical preference, not guaranteed future advantage:** h20 offers the better automatic balance here.

Pure t20 was marginally better inside SLEEP: **−0.16 versus −0.70 SOL**. But only seven of 168 outcomes differed, and the advantage does not withstand uncertainty convincingly. Keep it as a paired research comparison.

**Not proven:** that h30 becomes profitable when you hand-sell. This export cannot reconstruct when you intervened or whether you still owned the tokens then.

Nor does a later peak demonstrate that a particular wider stop would have retained the coin. The wider exits often sold before the eventual run too.

## 5. BACK and wallet re-entry

### BACK is promising but very small

**Proven:**

- BACK50: **11 buys**, +0.50 h20, −0.22 without its best three.
- BACK100: **five buys**, +0.35 h20, −0.03 without its best three.
- Together they cover **13 distinct coins**, because three appear in both books.

**Not proven:** either deserves a larger stake.

There is an accounting distinction:

**Proven, all 11 BACK50 buys:** each shares one fill with HIT50-NOW. Do not add both book returns as two positions.

However, BACK membership can still matter to the wallet: [`page.mjs`](https://github.com/bsc-volume-alert/Top-coins-Bot/blob/older-11-review/older/src/page.mjs#L329) specifically recognises BACK entries as wallet positions even when they are not the coin’s lifetime first buy. So BACK50 is not redundant wallet logic.

**Proven from code:** BACK also does not mean “buy every later recrossing.” Its signal uses HIT’s recorded first crossing of that line. If the earlier NEW position is still held at that moment, a later sale does not automatically create another BACK opportunity at the same line.

### INFINITE shows both the opportunity and the trap

For mint `daKZvB…`:

| Buy | Time | Entry cap | h20 return |
|---|---|---:|---:|
| HIT50-NOW | 14:05 | $51,981 | −7.38% |
| NEW-5M | 14:09 | $38,937 | **−22.83%** |
| NEW-10M | 14:14 | $18,076 | **+253.40%** |

The NEW-10M t20 result was +390.51%.

**Proven opportunity; re-entry profitability not proven:** a policy buying the first later NEW signal might take the losing NEW-5M trade before reaching the winner. Choosing NEW-10M afterwards would use hindsight.

I found **153 later NEW entries on 66 HIT50 coins**. They are candidate opportunities, not 153 executable wallet re-entries. This CSV lacks the timestamps needed to establish when the wallet was flat.

**Test proposal—not proven:** run a shadow wallet identical to the current one, except:

- Permit the first fresh NEW signal after the wallet is fully closed.
- Maximum **one additional NEW-led entry per coin**.
- Use the same 0.5 SOL stake, safety checks and h20 exit.
- Process subsequent BACK signals against the shadow wallet’s actual inventory.
- Never replay an expired NEW check or choose a later winning entry retrospectively.

Record entry, sale and inventory events precisely before evaluating it.

## 6. HIT100 and the paused wait books

**HIT100-NOW: keep for coverage/research; profitability not proven.**

All **88 buys** lose under every available exit; h20 is the least bad. The SURF proxy retains **22 buys, four runners, zero rugs**, but still loses **0.82 SOL**.

Among the exported buys, HIT100 was first on **10 coins**, including **three eventual runners**. Their h20 total was −0.40 SOL. That supports a coverage role, not an automatic profit claim.

**Paused wait books: keep paused as ordinary duplicate buyers.** All four lose in both halves; even their best hindsight exit remains negative.

But the earlier “zero fallback cases” conclusion is no longer valid for this export:

| Delayed first exported buy | h20 result | Later ≥3×? |
|---|---:|---|
| NVIDIA, HIT50-5M | −77.01% | No |
| JENSEN, HIT50-10M | +57.86% | Yes |

**Proven in the export:** these two have no earlier exported buy. Full database history is needed to confirm lifetime wallet ownership and why NOW failed.

**Test proposal—not proven:** instead of restoring four ordinary books, test one fallback policy checking at **both five and ten minutes**, only if no book has previously filled the coin. Preserve all safety checks. Both times matter: checking only five minutes could lose the JENSEN-type case.

## 7. Which views to keep?

**Proven historical view results:**

| View | Buys | Runners | Rugs | h20 SOL | Recommendation |
|---|---:|---:|---:|---:|---|
| NORMAL | 273 | 40 | 4 | −2.19 | Keep as risk description |
| RISKY | 48 | 7 | 10 | −4.36 | Keep diagnostic |
| DANGER | 76 | 10 | 39 | −17.75 | Keep diagnostic |
| A-TEST | 110 | 21 | 1 | +0.49 | Compact unfinished-test line |
| HIT50-FEE2 | 142 | 29 | 0 | −3.91 | Remove prominent standalone card |
| HIT-ALL-FEE2 | 306 | 48 | 1 | −12.01 | Remove prominent standalone card |

Preserve their history and filter definitions.

**Important:** NORMAL is not “SLEEP passed.” NORMAL lacks the 14% lower bound and uses Jupiter sells. It contains four rugs; the SLEEP proxy contains none.

A-TEST has only **16 buys after its definition**, making **−0.13 SOL**, with three runners. **Not proven either useful or definitively useless.**

Fee2 is not universal rug protection: its all-HIT view still contains one rug.

Keep the HIT50 parent total visible. Do not add overlapping views to that total.

## 8. The exact plan I would run

Let:

- **S screen:** timely GMGN sells <2,500; 14% ≤ top ten <35%.
- **T screen:** timely GMGN sells <2,500; top ten ≥14%; top ten <35% **or** phishing <9%.

| Book | Entry screen | Automatic baseline | Extra fee/fresh/bundler gate | Status |
|---|---|---|---|---|
| HIT50-NOW | S in SLEEP; T in SURF/TRENCH | **h20** | None | Risk reduction supported historically; profit **not proven** on 397 buys |
| HIT100-NOW | Off in SLEEP; T in SURF/TRENCH | **h20** | None | Coverage role supported; profit **not proven** on 88 |
| BACK50 | Preserve existing mode rules | h20; retain h30 comparison | None | **Test**, 11 buys |
| BACK100 | Preserve existing mode rules | h20; retain h30 comparison | None | **Test**, five buys |
| Ordinary wait books | Remain paused | — | — | Losses established; fallback-only replacement remains a **test** |

For TRENCH, the 60% guard remains part of a manual-trading experiment. It is **not a proven unattended strategy**.

Over the next **2–3 days**:

1. **Fix the export:** actual GMGN sells used, reading/decision/fill times, screen verdict, mode, wallet eligibility, dev holding, and sale legs.
2. **Freeze one primary flag:** fresh wallets ≥15%. Keep unflagged buys as control; bundler <30% can be a secondary annotation.
3. **Continue paired h20/h30/t20 research** on identical entries.
4. **Record shadow re-entry eligibility**, including the losing opportunities before later winners.
5. **Audit NOW failures** to establish whether fallback checks would add genuine first positions.
6. Separate outcomes by independent coin, day, runner retention and removal of the best three.

**Not proven:** two or three more days will be enough. If the fresh flag has fewer than roughly **40 new tagged coins**, or BACK still has only a handful, report “insufficient data”—not success or failure.

The [complete analysis package](/workspace/work/hit50-1800-review/HIT-BACK-independent-review.zip) contains the scripts, book totals, [all factor quintiles](/workspace/work/hit50-1800-review/HIT50_factor_quintiles.csv), [idea comparisons](/workspace/work/hit50-1800-review/HIT50_owner_ideas.csv), permutation results and later-NEW candidate matches.