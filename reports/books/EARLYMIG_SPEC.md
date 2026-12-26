# EARLY-MIG — frozen test specification (frozen 7 Dec 2026 18:08 UK, before the full 10,000-coin results)
Commit of this file = the freeze time. Tool: reports/books/tools/early_mig.mjs (v3, commit 470293f or later only for added logging fields). Analysis: scratch analyze3.py → to be published with the results.

## Honesty note
- Interim results on the late half (2–6 Dec) were looked at (≈2,640 coins, 18:00 UK). The historical late half is therefore NOT untouched; historical results are development evidence only.
- PRIMARY VALIDATION = forward: the FLIP chat's live census (dev ≥1 SOL, Twitter state timestamped at each reading), launches created AFTER this file's commit time. The census population is narrower (dev ≥1 SOL); the rule is scored inside that population there.
- Twitter in the historical study = metadata read on 7 Dec (retrospective). Only the live census establishes availability at decision time.

## Primary comparison (one)
- Decision at 60 s after creation; entry = curve price at 62 s (latest state at or before); coin must be pre-graduation and entry market cap $5K–$15K (SOL/USD = median at completion that day).
- Benchmark: every such entry. Filter: Twitter link present (state "link"; "none" and "unread" kept separate) AND creator sold nothing by 20 s (curve sells by the creator wallet = 0; creator bought in the create transaction). Trigger: filter AND 20–60 s demand: (unique non-creator buyers at 60 s − at 20 s) ≥ T1 AND (non-creator net SOL at 60 s − at 20 s) ≥ T2, with T1, T2 = weighted 2/3 quantiles among benchmark entries on 26 Nov–1 Dec.
- Exit A: sell all at 2× or −30% (seen on a trade, filled at the curve price 2 s later), else at 30 min; after graduation 1-min bars (adverse scenario; reported separately). Cost 7% of stake per round trip. First trigger per coin; no re-entry.
- Outcome: weighted mean net return per trade; also wins, trades/day (weighted to the population), share of buyable graduations caught, results by day, with/without the largest creator cluster, curve-only vs bar-resolved.

## Secondary (registered) / exploratory
- Secondary: H1–H4 at 20/60/120 s (definitions in EARLYMIG.md, top/bottom thirds as weighted quantiles on 26 Nov–1 Dec); exits B (1.5×/−30%) and C (half 1.5×, rest 2×); entry stress +10%/+20%; costs 0/3%; targets: real curve completion (TradeEvent real token reserves = 0), reach $15K/$40K after entry, 2×-before-0.5×.
- Exploratory: dev-buy bands, dev share, dev sold by 20 s bands, link type, quiet start (FLIP), post-sell replenishment (only when sell + 22 s ≤ decision, recovery as "already recovered" at the decision), wallet freshness/clusters (20-s set for decisions <60 s).
- Own price impact of a 0.01 SOL buy on the curve is ≈ 0.01/virtual SOL (<0.03% at ≥40 SOL) — ignored; delay, impact and fees kept separate.
