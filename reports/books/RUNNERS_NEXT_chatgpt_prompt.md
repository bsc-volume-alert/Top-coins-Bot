You are a quantitative analyst giving a blunt second opinion on my Solana memecoin research. Work only from the data and notes below. Say plainly what is solid, what is not, and what I should do next. Plain English, facts and numbers, no hype.

## The situation
- From 26 Nov to 6 Dec 2026 an old bot took snapshots of EVERY new coin at 5, 10, 15 and 20 minutes old (market cap, holders, volume, fees, top 10 share, bundlers, snipers, insiders, Twitter). From 3 Dec, every 12 hours a report listed the coins that reached $100K within 6 hours and compared them with the rest, band by band.
- On 6 Dec ~13:00 UK the old bot was paused to save Helius (paid RPC) usage. Since then no snapshots are taken, so the last two 12-hour reports were EMPTY (0 coins measured). The new bot (FLIP) records its own data but not these snapshots.
- Separately, a chain study (EARLY-MIG) read 10,000 pump.fun coins (26 Nov–6 Dec) straight from the blockchain, from creation, using pump.fun's own trade records — migrated coins plus non-migrated controls — and found one candidate rule at 60 seconds.

## How much data has been analysed (to 7 Dec 2026 ~19:50 UK)
| Data | Analysed | Of | Share |
|---|---|---|---|
| Days with snapshots (old bot, 26 Nov 00:00 → 6 Dec 13:19 UK) | 10.6 days | 11.8 days to now | ~89% |
| Coins put through the 12-hour $100K reports (R1–R7, 3 Dec 08:00 → 6 Dec 13:20 UK) | 144,959 coins (1,646 runners) | 400,075 coins in the snapshot database | ~36% |
| Coins read from the blockchain from creation (EARLY-MIG) | 10,000 | 398,664 launches 26 Nov–6 Dec | 2.5% (a weighted random sample) |
| …of which coins with a pool seen ("migrated") | 3,334 | 6,334 | ~53% |
| Twitter state of the EARLY-MIG sample | 10,000 | 10,000 | 100% |
| Gap with no data at all (6 Dec 13:19 UK → now) | 0 | ~30 h, ~40–50K launches | ~11% of the period, 0% analysed |
Not yet analysed: the 26 Nov → 3 Dec snapshots (~255K coins, ~64% of the database) were never run through the $100K report; the ~30 h gap has no snapshots; the 5-20 minute snapshot data and the 0-180 s chain data have never been joined on the same coins.

## My proposal (judge it)
"Make it a much simpler system: take every coin that migrates from now on (there are quite a few a day), go back to the very beginning of each one on the chain, see the dev situation and everything else in real time, and analyse it that way" — instead of snapshotting every coin that launches.

Please answer:
1. Is "only migrated coins, read back to creation" a sound way to find what makes a coin run? What does it miss (survivorship bias: you need coins that looked the same early on but did NOT migrate)? What is the minimum control group, and how should it be sampled cheaply?
2. Which outcome should it target: migration (real curve completion — only ~0.4–0.7% of launches; many "migrations" in the old data were dust coins with a pool made by someone), reaching $100K, or the net result of a buy you could actually make (with costs and slippage)?
3. Which readings and at which times (20 s / 60 s / 120 s / 5 min / 10 min …)? Note ~52% of migrations happen before 5 minutes, median 4–5 minutes — so do the 5–20-minute snapshots matter at all for pump.fun?
4. Is it better to (a) restart the old bot's snapshots, (b) build the simple migrated-coins-plus-controls chain reader, or (c) both? Consider cost (Helius calls), what is already learned, and what each can and cannot tell me.
5. Re-check our main findings below against the data. Which are real, which are noise or bias?
6. Give one concrete plan for the next 7 days, including what to paper-test and what NOT to put money on yet.
7. Of the data NOT yet analysed (table above), which is worth analysing and in what order? Is backfilling the ~30 h gap from the chain worth the Helius cost?
8. FINALLY, write a ready-to-paste PROMPT for an AI coding assistant (Claude) that has this repo, a read-only job runner on the server (one line in reports/books/jobs/next.txt runs a Node script against the bot database and Helius, output appears in jobs/<id>.txt on branch older-data; output capped at 200 KB, 512 MB memory) and must NOT change the live bot. The prompt must tell it exactly how to build and run the system you recommend: where to get the list of real graduations from now on, how to pick and size the control group, which readings at which seconds, which outcome, the frozen rule(s) to score forward, how often to report, and what the 12-hour report must contain. Keep it specific enough that it can be followed without asking questions.

## What we found so far (check it, do not just repeat it)
- $100K runners (reports 1–7, ~140K coins measured): ~1–2% of new coins reached $100K within 6 h; about half were already at $100K by the 5-minute look, and many of those were not real runs (bad prices, coins launched at a high preset market cap with almost no volume).
- Only band that beat the base runner rate in every window: market cap $60K–$100K at the 10/15-minute look (pooled ~35% vs ~9% base) — but weakening, and from $60K the move to $100K is only +67%.
- Top 10 share 16–23% at 15 min: 1.6–2.0x base in the last four windows. Holders under 50, top 10 over 35%, MC $8K–$15K: steadily poor.
- Twitter: a linked account with 1K–20K followers ≈1.8x the runner rate of no account; more than 20K followers added nothing; Twitter readings were often taken late (after $100K).
- Bundler/sniper/insider fields were missing for most coins in later windows — unreadable.
- EARLY-MIG primary rule (frozen before full results): at 60 s, entry MC $5–15K, Twitter link AND creator sold nothing by 20 s AND 20–60 s new buyers ≥7 AND non-creator net inflow ≥0.35 SOL → 171 triggers, net +20.9% a trade at 7% costs (early half +3.4%, late half +43.1%), 90% interval includes zero, a 10–20% worse fill removes most of the edge. Buying every coin blindly loses 9–17% a trade.
- Dev buy size does not pick runners; "dev sold under half by 20 s" looked best but on 59 coins.

## Data (public GitHub, raw files)
- 12-hour $100K reports and readings: https://raw.githubusercontent.com/bsc-volume-alert/Top-coins-Bot/older-coins/reports/books/RUNNERS100K.md
- Every runner, all reports combined: https://raw.githubusercontent.com/bsc-volume-alert/Top-coins-Bot/older-coins/reports/books/review/runners100k_ALL_combined.csv
- Band rates and base rates across reports: https://raw.githubusercontent.com/bsc-volume-alert/Top-coins-Bot/older-coins/reports/books/review/runners100k_band_rates_all_reports.csv and https://raw.githubusercontent.com/bsc-volume-alert/Top-coins-Bot/older-coins/reports/books/review/runners100k_base_rates_all_reports.csv
- EARLY-MIG notes and frozen spec: https://raw.githubusercontent.com/bsc-volume-alert/Top-coins-Bot/older-coins/reports/books/EARLYMIG.md and https://raw.githubusercontent.com/bsc-volume-alert/Top-coins-Bot/older-coins/reports/books/EARLYMIG_SPEC.md
- EARLY-MIG data: https://raw.githubusercontent.com/bsc-volume-alert/Top-coins-Bot/older-coins/reports/books/review/earlymig/earlymig_coins.csv , earlymig_feature_bands.csv , earlymig_report.txt , earlymig_primary_checks.txt , earlymig_twitter_all.csv (same folder)
- Running notes (search "7 Dec", "FLIP", "flip_reach"): https://raw.githubusercontent.com/bsc-volume-alert/Top-coins-Bot/older-coins/reports/books/OLDER.md
- Lessons on costs and how results are measured: https://raw.githubusercontent.com/bsc-volume-alert/Top-coins-Bot/older-coins/reports/books/LESSONS.md

Reminder: reaching $100K or migrating is not profit. Judge everything by what a real buy at a realistic price would have made.
