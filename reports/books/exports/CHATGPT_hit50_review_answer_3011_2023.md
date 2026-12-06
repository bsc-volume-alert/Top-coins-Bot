**Keep the current screen. Test WIDE alongside it; do not replace it yet.** WIDE has an interesting historical runner–rug trade-off: **43 runners and zero rugs from 216 buys**, versus **35 runners and zero rugs from 178 SLEEP-screened buys**. That pattern survives a retrospective search correction in my specified search. However, WIDE loses more automatically, and it discards two runners the existing screen keeps. No new strategy has demonstrated reliable forward profitability.

I read the **1,937-row export** and calculated all **407 HIT50-NOW buys, covering 407 distinct coins**. Nothing on the bot was changed.

**PROVEN** below means verified historical arithmetic. It does not mean guaranteed future performance. All SOL figures exclude hand selling and already include the recorded trading costs.

**One essential limitation:** these calculations use **Jupiter sells**. The actual gate uses **GMGN sells**, which this export lacks. Therefore, “SLEEP” below means the reconstructed **Jupiter SLEEP proxy**, not proven live eligibility.

**1. Your screen decomposition is correct.**

All six rows in section 3A reproduce.

| Filter | Buys | Runners | Rugs | h20 SOL |
|---|---:|---:|---:|---:|
| None | 407 | 59 | 53 | −23.99 |
| Sells <2,500 | 311 | 47 | 9 | −3.47 |
| Top ten <35% | 319 | 47 | 17 | −8.70 |
| Top ten ≥14% | 291 | 51 | 43 | −19.85 |
| Sells <2,500 and top ten <35% | 283 | 42 | 4 | −1.88 |
| Full SLEEP proxy | 178 | 35 | 0 | −0.39 |

**PROVEN, 53 rugs:** 44 had at least 2,500 sells; 36 had top ten ≥35%; 31 had both. The remaining four passed the two upper limits but had top ten below 14%.

Their reported medians also reproduce: approximately **39.7% top ten, 2,333 holders, 4,212 sells, 0.58% fresh wallets, 9.1% bot wallets and 1.04 SOL fees**.

Two qualifications:

- **NOT PROVEN:** these figures establish fake holders or coordinated ownership. They identify a historical risk cluster.
- The exported organic figure is **organic volume**, not an organic score. Calling its median “organic score 24” mislabels the field.

**2. The tighter thresholds do not establish a better screen.**

Your four examples reproduce:

| Sells limit / top-ten range | Buys | Runners | Rugs | h20 SOL | Older half | Newer half | Without best 3 |
|---|---:|---:|---:|---:|---:|---:|---:|
| <2,000 / <30%, no floor | 228 | 30 | 3 | −1.89 | −1.25 | −0.64 | −4.24 |
| <2,000 / 14–30% | 146 | 24 | 0 | −0.50 | +0.30 | −0.81 | −2.85 |
| <1,750 / 14–30% | 132 | 21 | 0 | −0.25 | +0.41 | −0.66 | −2.59 |
| <1,750 / 14–40% | 154 | 27 | 0 | +0.28 | +0.58 | −0.30 | −2.07 |

“Without best three” removes each subgroup’s own three highest h20 results.

I cannot reproduce **exactly 143 combinations and four positive results** without the exact threshold list. My explicitly defined neighbouring **147-combination grid** has eight positive results. **None remains positive in both halves and after removing its best three.**

**PROVEN historical finding:** small threshold adjustments can move the total around break-even.  
**NOT PROVEN:** any tighter line improves future profitability.

**3. The “safe card” removes too many runners.**

| Selection | Buys | Runners | Rugs | h20 SOL | Without best 3 |
|---|---:|---:|---:|---:|---:|
| Bundlers 18–32%, fresh 3–15% | 77 | 4 | 1 | −0.56 | −1.67 |
| Same conditions inside SLEEP | 44 | 4 | 0 | −0.72 | −1.55 |

**PROVEN, 178 screened buys:** it keeps **24.7% of buys but only 11.4% of runners**. It removes no additional observed rugs because SLEEP already has zero.

In **19,999 random same-size comparisons**, random selections of 44 screened buys equalled or beat its h20 result **75.1% of the time**. Your 75% figure is correct.

**Recommendation:** do not use this card as a safety filter. Outside SLEEP it does remove rugs, but also removes **55 of the 59 runners**.

**4. The runner profiles reproduce, but two descriptions need correcting.**

| Reading | Runner median | Other coins’ median | Runner counts across your stated bands |
|---|---:|---:|---|
| Bundlers | 33.69% | 28.94% | 10 / 6 / 13 / 13 / 7 / 10 |
| Fresh wallets | 8.98% | 6.94% | 13 / 9 / 21 / 7 / 9 |

**PROVEN:** nine of the 20 coins with fresh wallets ≥25% became runners. However, that group also contains **two rugs**; its h20 result becomes **−0.55 SOL without its best three**.

The important corrections are:

- **22 of 59 runners lost on h20. Plain t20 lost on 28 of 59.** These are different outcomes.
- **REHABB reached 1.61×, so it is not one of the ≥3× runners.** It remains a valid dip-and-recovery example.

For the three named crash-and-run coins:

| Coin | Later peak | Plain t20 return | h20 return |
|---|---:|---:|---:|
| SNOWBALLO | 4.38× | −96.88% | +1.62% |
| mihao | 4.94× | −97.00% | +1.55% |
| JENSEN | 3.54× | −96.95% | +1.61% |

**PROVEN:** all three fail the reconstructed screen.  
**NOT PROVEN from this export:** the exact “crash first, spike afterwards” sequence. That needs timestamped price paths and sale legs. Their near-total losses apply to **t20**, not h20.

**5. WIDE deserves a forward test—but it is not simply SLEEP plus 38 coins.**

Your section 3F frontier rows reproduce:

| Rule | Buys | Runners | Rugs | h20 SOL |
|---|---:|---:|---:|---:|
| Current SLEEP proxy | 178 | 35 | 0 | −0.39 |
| WIDE: sells <2,500, top ten <50%, holders <1,000 | 216 | 43 | 0 | −1.98 |
| Sells <2,500, holders <1,000 | 231 | 45 | 3 | −3.17 |
| Sells <2,500, holders <2,000 | 300 | 46 | 6 | −2.65 |
| Sells <2,500 | 311 | 47 | 9 | −3.47 |
| Sells <3,000, holders <2,500 | 316 | 48 | 10 | −2.47 |

The significant new finding is the overlap:

| Relationship | Buys | Runners | Rugs | h20 SOL |
|---|---:|---:|---:|---:|
| Kept by both | 155 | 33 | 0 | −2.45 |
| Added by WIDE | 61 | 10 | 0 | +0.46 |
| Kept by SLEEP but removed by WIDE | 23 | 2 | 0 | +2.05 |

**PROVEN:** WIDE adds 61 coins and removes 23. The added group made money historically; the removed group made more.

The two discarded runners are:

- **KarenBench:** 2,062 holders, peak 5.21×, h20 **+167.36%**.
- **SI:** 1,707 holders, peak 5.74×, h20 **+23.76%**.

Therefore, **“holders under 1,000” is not a universally better replacement for the 14% floor**. It changes which opportunities you retain.

Even keeping the existing 35% ceiling and replacing only the floor with holders <1,000 gives **207 buys, 40 runners, zero rugs, but −2.68 SOL**.

**WIDE’s time stability**

The split uses the first **203** HIT50 buys versus the next **204**. The boundary is **28 November, 20:15/20:18 UK time**.

| Selection / exit | Older buys / runners / rugs | Older SOL | Newer buys / runners / rugs | Newer SOL | Total SOL | Without best 3 |
|---|---|---:|---|---:|---:|---:|
| SLEEP h20 | 73 / 15 / 0 | +0.49 | 105 / 20 / 0 | −0.89 | −0.39 | −2.74 |
| WIDE h20 | 93 / 17 / 0 | +0.65 | 123 / 26 / 0 | −2.63 | −1.98 | −4.03 |
| WIDE t20 | 93 / 17 / 0 | +0.87 | 123 / 26 / 0 | −2.85 | −1.97 | −4.46 |

WIDE also has zero rugs in every chronological third:

| Third | Buys | Runners | Rugs | h20 SOL | t20 SOL |
|---|---:|---:|---:|---:|---:|
| Oldest | 59 | 12 | 0 | +0.78 | +0.80 |
| Middle | 65 | 12 | 0 | −1.69 | −1.49 |
| Newest | 92 | 19 | 0 | −1.07 | −1.29 |

**PROVEN:** its historical rug avoidance repeats across these slices.  
**NOT PROVEN:** future rug avoidance or automatic profitability.

**The search controls give two different answers to two different questions.**

I searched **176,328 distinct training selections**, using 18 readings, training-half thresholds, and up to three conditions. This is a specified large search, not every possible formula.

1. **Can an older-half selection procedure discover a dependable improvement?**  
   With **1,999 whole-search shuffled repetitions**, the later-period improvement had adjusted **p≈0.090**. The training-selected zero-rug rule retained only **38 runners overall**; the selection allowing two training rugs finished with **six rugs overall**. **No 40-plus-runner/0–2-rug strategy was validated by this procedure.**

2. **Is WIDE’s historical 43-runner/zero-rug classification merely an ordinary result of searching this family?**  
   In a separate retrospective audit, **none of 999 shuffled full searches** found any rule retaining at least 43 runners with zero rugs. Monte Carlo **p≈0.001**.

Both shuffles preserve time half and SLEEP membership.

**LIKELY:** WIDE identifies a meaningful historical risk/coverage pattern within this dataset.  
**NOT PROVEN:** that it will reproduce prospectively. The second test corrects a specified retrospective search; it does not turn already-inspected newer coins into untouched validation.

I would neither dismiss WIDE as ordinary noise nor promote it into the wallet gate.

**6. The exit columns do not reveal a rescue for the losing runners.**

Here are the requested comparisons inside SLEEP:

| Exit | Closed buys | All screened SOL | 35 eventual runners SOL | Other 143 coins SOL | Profitable runners |
|---|---:|---:|---:|---:|---:|
| t20 | 178 | +0.14 | +5.05 | −4.91 | 21 |
| h20 | 178 | −0.39 | +4.43 | −4.82 | 21 |
| h25 | 178 | −2.52 | +5.26 | −7.78 | 20 |
| t25 | 178 | −2.13 | +5.81 | −7.93 | 20 |
| b20 | 178 | −22.45 | −2.84 | −19.61 | 3 |
| b30 | 177 | −36.42 | −4.04 | −32.37 | 3 |

One runner’s b30 remains missing; it is excluded.

**PROVEN:** the wider trails capture more aggregate runner profit, but the additional losses on other coins outweigh it.

Plain t20 is slightly positive historically. However:

- Only **eight of 178 outcomes** differ from h20.
- Its halves are **+0.81 / −0.67 SOL**.
- Without its best three, it loses **2.93 SOL**.

**NOT PROVEN:** switching to plain t20 creates a profitable strategy.

Among the **14 screened runners that lost on h20**:

| Exit | Total SOL | Winners |
|---|---:|---:|
| t20 | −0.82 | 0 |
| h20 | −0.82 | 0 |
| h25 | −0.83 | 2 |
| t25 | −0.86 | 2 |
| b20 | −1.72 | 0 |
| b30 | −2.42 | 0 |

**PROVEN:** h25 rescues two individual trades, but does not improve this group’s aggregate result. The wider buy-price stops are substantially worse.

The return columns can compare existing fixed exits. They cannot reconstruct:

- A wider stop for the first few minutes, followed by tightening.
- Half sold at 1.5×.
- A buy-price stop for five minutes, followed by trailing.
- Executable re-entry after a particular dip.

Those require paths. A later peak alone cannot establish an achievable sale.

**7. Fresh ≥15% is the better simple flag; holders <250 is weaker.**

The fresh-wallet figures in your prompt are from the older snapshot:

| Extra condition inside SLEEP | Buys | Runners | h20 SOL | Older / newer SOL | Without best 3 |
|---|---:|---:|---:|---|---:|
| Fresh ≥15% | **27** | **11** | **+3.01** | +1.93 / +1.08 | **+0.66** |
| Holders <250 | 41 | 14 | +0.60 | +1.94 / −1.34 | −1.34 |

I tested these against **142 threshold/direction comparisons across 18 readings**, with **19,999 permutations**, also checking shuffles within time thirds.

| Flag | Adjusted runner-rate p | Adjusted return-contrast p |
|---|---:|---:|
| Fresh ≥15% | ≈0.15 | ≈0.85 |
| Holders <250 | ≈0.40 | ≈1.00 |

**NOT PROVEN:** either is an independent predictive filter after this search adjustment.

Fresh remains worth recording prospectively. Its newest third is **10 buys, −0.08 SOL**, so the latest evidence is less impressive than its total.

**8. Add two research cards, with these exact definitions.**

| Card | Frozen definition | Historical starting evidence | First prospective review |
|---|---|---|---|
| **HIT50-WIDE-EXTRA** | WIDE passes, existing SLEEP proxy fails | 61 coins, 10 runners, zero rugs; +0.46 SOL, **−0.96 without best three** | **150 new extra-only coins**, preferably spanning at least seven days |
| **HIT50-FRESH15** | SLEEP proxy passes and fresh ≥15% | 27 coins, 11 runners; +3.01 SOL, **+0.66 without best three** | **50 new tagged coins plus 100 controls**; preferably 100 tagged before considering restrictions |

Keep the full WIDE summary visible beside the extra-only result. The extra-only card measures the actual proposed addition without throwing away existing opportunities.

**Important:** a view over filled buys cannot test coins the live gate rejected. WIDE-EXTRA needs a record of **all first-touch candidates**, including rejected signals, with shadow paper outcomes using the existing feed. Otherwise the experiment is censored by the current gate.

Record both Jupiter and actual GMGN eligibility separately. Do not pool them under one label.

With **150 genuinely prospective coins and zero rugs**, the approximate one-sided 95% binomial upper bound is **2%**; with 300, approximately **1%**. These assume independent outcomes and a frozen definition. They cannot be applied as proof to an optimized historical subset.

**The final plan**

| Action | Evidence and status |
|---|---|
| **Keep HIT50’s current entry screens; no additional fee, holder, fresh or bundler restriction** | Historical risk reduction supported; automatic profit **NOT PROVEN**, 407 buys |
| **Keep h20 as the unattended baseline; compare t20 alongside it** | 178 screened buys; t20’s small advantage is **NOT PROVEN** to persist |
| **Test WIDE-EXTRA without replacing SLEEP** | Interesting historical classification; future benefit **NOT PROVEN**, 61 added coins |
| **Test fresh ≥15% as a flag only** | **NOT PROVEN**, 27 screened coins |
| **Do not adopt the “safe card” as an entry filter** | PROVEN historical loss of runner coverage: only four of 35 screened runners retained |
| **Leave HIT100 and BACK recommendations unchanged; no larger allocation** | HIT100: 88 buys, −7.17 h20. BACK50/100: 11/five buys, +0.50/+0.35; profitability **NOT PROVEN** |

Over the next **2–3 days**, prioritize complete candidate logging, actual GMGN sells, reading/decision/fill timestamps, sale quantities and price paths. Any new replay must first reproduce the existing h20 ledger before its alternative exits are trusted.

[Download the data, Python scripts, methods and results](/workspace/work/hit50-1950-review/HIT50-1950-independent-review.zip). The [verified rule table](/workspace/work/hit50-1950-review/verified_rules.csv) and [requested exit comparisons](/workspace/work/hit50-1950-review/requested_exit_comparisons.csv) are also available separately.