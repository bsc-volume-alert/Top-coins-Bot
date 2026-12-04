**PROVEN: the shadow book captures screen-rejected opportunities, and its research entries are excluded from the main wallet-selection and BACK paths. But the implementation has accounting and research-reporting defects that need fixing. NOT PROVEN: any new fee or sniper restriction improves future performance.**

I read commit **`2054437`**, reran its **three HIT50-ALL tests—all pass—and wrote additional executable reproductions**. I also reloaded the 1,937-row CSV and recalculated its 407 HIT50-NOW buys. No production code was changed.

Here, **PROVEN means verified in the supplied history or inspected code**, not guaranteed future performance.

**1. The risk-group totals reproduce; the half-period figures need correcting or documenting.**

For comparable halves, I split the **whole 407-buy chronology into 203 older and 204 newer buys**, at **28 November 20:15/20:18 UK**. Every subgroup uses that same boundary.

| Historical group | Buys | Runners | Rugs | h20 SOL | Without best 3 | Older / newer SOL |
|---|---:|---:|---:|---:|---:|---|
| SLEEP proxy | 178 | 35 | 0 | −0.39 | −2.74 | +0.49 / −0.89 |
| NORMAL, top ten <14% | 105 | 7 | 4 | −1.49 | −2.86 | −0.74 / −0.75 |
| RISKY | 48 | 7 | 10 | −4.36 | −5.72 | −3.77 / −0.59 |
| DANGER | 76 | 10 | 39 | −17.75 | −19.10 | −12.48 / −5.26 |
| RISKY + DANGER | 124 | 17 | 49 | −22.11 | −23.79 | −16.26 / −5.85 |

**PROVEN:** your counts, overall totals and individual-group best-three removals reproduce. Your reported halves do not reproduce under this common split. Splitting the 178 screened buys themselves into 89/89 instead gives **+1.30/−1.69**, also different from +1.21/−1.60. Publish the precise cutoff used.

**PROVEN within this export:** only **FOMO** among the 17 RISKY/DANGER runners has no other exported buying book. That does not establish whether the wallet actually held the other 16 when they ran.

Two distinctions remain essential:

- Historical screening uses **Jupiter sells**; the live gate uses **GMGN sells**.
- **NORMAL does not equal the live screen.** [`h50Class()`](https://github.com/bsc-volume-alert/Top-coins-Bot/blob/2054437/older/src/page.mjs#L164) still uses Jupiter sells and has no 14% floor. Provider disagreement can also classify an accepted live buy as RISKY.

**PROVEN:** removing these view cards cannot directly remove buys. They are filters. However, HIT50-ALL replaces neither their historical results nor their exact classification.

Archive the old cards and definitions. New GMGN-based risk cards should be labelled as a new cohort.

**2. The research isolation is substantially implemented, but five corrections are needed.**

| Finding | Evidence and consequence | Required correction |
|---|---|---|
| **PROVEN: ranking wallet footer double-counts accepted buys** | An accepted entry appears under HIT50-NOW and HIT50-ALL, with `w=1` in both. `realb` includes both; the ranking footer sums both. My reproduction counts **two wallet rows for one entry**. | Exclude research aggregate books from wallet attribution; sum unique eligible entry IDs. |
| **PROVEN: REFUSED can omit a genuine refusal** | It tests `r.rs`, not the frozen screen verdict. In SURF, HIT50 can fail while a shared BACK50 buy remains eligible: families become `BACK50 + HIT50-ALL`, without `research`. REFUSED misses it. | Define refusal from the frozen HIT50 verdict. Record separately whether another book or the wallet filled. |
| **PROVEN: shadow survival can add a GMGN retry** | When the original request fails after the deadline, shadow OFF makes zero late retries; shadow ON makes one through `_labelArrived()`. | Preserve the original request/retry policy independently of shadow survival. “No extra calls” is currently false for this case. |
| **PROVEN: no-reading attempt cleanup changes** | Shadow OFF returns the HIT50 attempt and clears its done mark; shadow ON leaves `HIT50-NOW:1`. | Preserve the live book’s original cancellation/mark cleanup while retaining the shadow. Actual lost future buys are **not proven**. |
| **PROVEN: research cards do not enforce h20** | Their `exit:"h20"` metadata is not applied when generating rows. Changing the header changes the card’s results. | Provide a fixed h20/t20 research panel, independent of the general selectors. |

Relevant code: [`_hitAll()` and late-arrival handling](https://github.com/bsc-volume-alert/Top-coins-Bot/blob/2054437/older/src/engine.mjs#L194), [`REFUSED`](https://github.com/bsc-volume-alert/Top-coins-Bot/blob/2054437/older/src/page.mjs#L78), and [`wallet aggregation`](https://github.com/bsc-volume-alert/Top-coins-Bot/blob/2054437/older/src/page.mjs#L588).

**PROVEN:** the main **Total box deduplicates entry IDs**, so the ranking-footer duplication does not by itself double that headline total.

**PROVEN in the inspected paths:** `walletOf()` excludes research, `_backFrom()` filters research entries, the database persists the flag, and `onFill` skips research verification. **NOT PROVEN:** that every restart and operational path is covered by the three existing tests.

Also, `hit_all.screen` currently says `"fail"` for missing readings. Although UNKNOWN correctly separates them in several card predicates, the stored verdict should distinguish **pass / genuine fail / unknown**.

**3. Hand-selling research buys is acceptable, with strict separation.**

Your change is acceptable for paper research.

**PROVEN in my replay:** selling a research buy by hand left **every automatic exit version unchanged**. The separate Held grouping also distinguishes research from the wallet position.

Keep these rules:

- Primary research statistics use automatic `ret_h20` and `ret_t20` only.
- Human results stay in a separately labelled section.
- Do not select or remove observations according to whether you intervened.
- A hand sale after h20 already exited represents an alternative holding policy, not additional proceeds from that closed h20 position.

There is an exception:

**PROVEN:** the existing **write-off action changes automatic exit versions**. My reproduction closed 16 remaining versions. It is different from an ordinary hand sale.

Either prevent discretionary write-offs from altering the primary research record, or retain the original record and explicitly identify those outcomes as intervention-affected. Do not silently report them as untouched automatic exits.

**4. HIT50-ALL does not cover everything the bot misses.**

**PROVEN from its entry point:** it attaches to an existing HIT50-NOW candidate. It does not recover:

- Coins discovery or the pool feed missed.
- Non-SOL pools.
- Coins first seen already above $50K.
- Crossings outside the eight-hour window.
- Candidates excluded earlier by safety checks.
- Successful fills when pricing fails.
- Historical opportunities before activation.

Maintain the funnel:

**crossing candidates → safety-eligible → screen verdict → shadow fill/cancellation → mature outcome.**

For replacement risk cards, I would use **frozen GMGN readings**, with known RISKY, known DANGER, low-top-ten refusals and UNKNOWN shown separately. Do not reuse the historical Jupiter labels as though their populations were identical.

**5. Early GMGN readings: account for timing, but do not change the screen yet.**

**NOT PROVEN:** that CATEPAW’s first reading was wrong, or that a sniper threshold would have improved that buy. CATEPAW and ALLIN are outside this older CSV; I cannot independently verify their quoted outcomes from it.

A GMGN reading and an Axiom display two minutes later do not measure the same instant. Ownership may have changed; provider updates and definitions may differ. Neither explanation is established here.

**PROVEN:** the CSV contains no migration timestamp or seconds-since-migration column. Consequently, it cannot test the early-reading hypothesis.

Export:

- Migration, signal, request, response and fill times.
- `since_mig_s`.
- Provider update timestamps when supplied.
- The immutable fields actually used for classification.

Freeze descriptive age bands: **under 15 seconds, 15–60 seconds, 1–5 minutes, and five minutes or more**. Compare outcomes and missing-reading rates before proposing an age-dependent gate.

Do not wait two minutes merely to obtain a more settled reading. That changes the entry strategy and needs its own test.

**6. Fees and snipers: no new hard gate is justified.**

These are **PROVEN historical h20 results inside the 178-buy Jupiter SLEEP proxy**. All groups have zero T20-defined rugs.

| Extra rule | Buys | Runners kept / 35 | h20 SOL | Older / newer SOL | Without best 3 |
|---|---:|---:|---:|---|---:|
| None | 178 | 35 | −0.39 | +0.49 / −0.89 | −2.74 |
| Fees ≥2 SOL | 120 | 25 | −3.16 | −1.05 / −2.10 | −4.01 |
| Fees ≥5 SOL | 101 | 19 | −2.64 | −1.10 / −1.54 | −3.39 |
| Fees ≥10 SOL | 56 | 10 | −1.09 | −0.60 / −0.49 | −1.84 |
| Snipers <0.44% | 80 | 22 | +0.70 | +0.46 / +0.24 | −1.33 |
| Snipers <1% | 84 | 24 | +0.89 | +0.45 / +0.44 | −1.14 |
| Snipers <5% | 110 | 28 | +0.28 | +0.15 / +0.13 | −1.80 |
| Snipers <20% | 145 | 33 | +0.87 | +0.71 / +0.16 | −1.48 |

**PROVEN:** adding a fee minimum removes no additional observed rugs and worsens these totals. The attractive sniper subsets all turn negative without their best three.

I also searched **151 fee/sniper selection patterns**, choosing solely on the older **73 screened coins**, then evaluating the newer **105**, with **9,999 shuffled repetitions of the complete selection procedure**.

The selected rule was:

**Fees <2 SOL AND snipers <20%.**

| Period | Buys | Runners | h20 SOL | Without that period’s best 3 |
|---|---:|---:|---:|---:|
| Older | 20 | 4 | +1.82 | −0.13 |
| Newer | 22 | 6 | +1.80 | −0.06 |
| Combined | 42 | 10 | +3.61 | +1.26 |

The search-adjusted training p-value was **0.126**; the later-period selection-procedure p-value was **0.0022**.

**NOT PROVEN as a forward strategy:** this entire history has already been examined repeatedly. That later half is not genuinely untouched, and this correction covers this specified search—not all previous exploration.

It is a retrospective lead, but it drops **25 of 35 runners**. Keep it on the research watchlist; do not impose it on entries or alter the two frozen experiments to include it.

**7. Review sizes remain reasonable checkpoints, not proof thresholds.**

The CSV spans **3.18 days**, averaging approximately **128 HIT50 fills/day**. This is not a complete signal-rate measurement.

Using the older Jupiter-defined cohorts only:

| Cohort | Historical coins/day | Approximate enrollment time |
|---|---:|---:|
| WIDE-EXTRA | 19 | 150 coins: about eight days |
| FRESH15 | 8.5 | 50 coins: about six days |
| Fresh control | 47 | 100 coins: about two days |

**NOT PROVEN forecasts:** the new GMGN definitions, missing readings and market conditions can change these rates. Allow another 24 hours for the final cohort’s outcome horizon.

Keep the **150 EXTRA / 50 FRESH +100 controls** checkpoints, preferably over at least seven days. Count distinct coins with mature outcomes, publish missing coverage, and do not reset after losses or stop early after profits.

**8. Exact recommendation**

| Action | Status |
|---|---|
| Keep current HIT50 mode screens; add no fee or sniper gate | Historical risk reduction **PROVEN**; future profitability **NOT PROVEN** |
| Keep HIT50-ALL collecting, but fix the five implementation/reporting defects before judging its cards | Defects **PROVEN by reproductions** |
| Keep WIDE, EXTRA, DROPPED, FRESH15, control and UNKNOWN definitions frozen | Future benefit **NOT PROVEN** |
| Remove old NORMAL/RISKY/DANGER cards from the main page if desired; retain an accessible archive | No direct loss of buying coverage **PROVEN** |
| Add accurate known-refusal and unknown classifications; distinguish actual wallet ownership | Current REFUSED omission **PROVEN** |
| Keep research hand selling separate; isolate discretionary write-offs | Ordinary hand-sale independence **PROVEN in replay** |
| Add migration timing and paths before designing dynamic exits | Existing CSV cannot establish those strategies |

The quoted **76-buy dashboard result and hand-adjusted totals are NOT PROVEN from this export**: it predates those observations and lacks the necessary hand-sale proceeds.

[Download the scripts, code reproductions, calculations and methods](/workspace/work/hitall-2054437/HIT50-ALL-2054437-review.zip).