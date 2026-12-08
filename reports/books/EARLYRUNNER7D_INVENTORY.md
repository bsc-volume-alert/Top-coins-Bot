# EARLY RUNNERS 7-day build — inventory (step 3)
_Job er202612072337inv (tools/earlyrunner_inventory.mjs v1, read-only, no network), 7 Dec 2026 23:37 UTC. Raw output: review/earlyrunner7d/inventory_er202612072337inv.txt. Only names, counts, field names and time ranges were printed._

## What the job runner can read
- DB = older-valid11.db (3.05 GB, still being written: modified 22:56 UTC 7 Dec).
- Folder /mnt/volume_1794164707392/older (FLIP's data folder): readable. jobs/, pub/, review-dump/ sub-folders exist (not opened). Older databases older-shakedown.db (to 25 Nov) and older-validation.db (to 20 Nov) also there.

## Sources, one by one
| Source | Time covered (UTC) | Rows / coins | All launches? | Completion / migration | Signatures |
|---|---|---|---|---|---|
| DB coins (create_ts, pump_origin, first_seen, pool) | first_seen to 6 Dec 13:19:46 | 65,278 coins | No — coins the old bot followed | first_seen = POOL-SEEN time only (the defective field) | none |
| DB nc_checks (5/10/15/20-min looks) | to 6 Dec 13:19:47 | ≈2.53M rows | old bot's measured new coins (≈400K pump.fun) | — | none |
| DB nc_runners | created to 6 Dec 13:14 | ≈4,492 | runners only | — | none |
| DB pools | — | ≈1.20M pools (mint, quote, creator) | — | pool existence only, no time column | none |
| DB bars (1-min OHLCV) | — | ≈3.21M | pools the old bot watched | — | — |
| flip-census.jsonl | 7 Dec 14:57 → 23:36 | 1,462 coins (early 1,462, final 1,362) | **No — creator buy ≥1 SOL only** (census.mjs) | field `migrated` set on 51 coins (PumpPortal migration event or curve-complete flag), no tx | none |
| flip-census-events.jsonl | 7 Dec 14:57 → 23:36 | 1,462 coins, first-185-s curve events (`cols`/`ev`) | same ≥1-SOL frame | — | event arrays carry sig per event (in `ev`, not a top-level field) |
| flip-labels.jsonl | 6 Dec 22:17 → 7 Dec 23:36 | 2,488 coins (5/10/20-s snapshots, enrich, outcomes) | ≥1-SOL watched coins | none | none |
| flip-evals.jsonl | 6 Dec 20:30 → 7 Dec 23:38 | 3,700 coins (pass / not_decidable) | FLIP book evaluations | none | none |
| newcoins-valid11.log.jsonl | 25 Nov 22:55 → 6 Dec 13:19 | 37,033 coins, 125K rows | old bot's look log (books) | none | none |
| flip-state.json (33.5 MB) | — | not opened (.json; may hold FLIP's in-memory coin map) | ? | ? | ? |

## Answers to the spec's questions
- **No persisted list of ALL launches exists after 6 Dec 13:19 UTC.** FLIP receives every launch and every migration from PumpPortal's free feed (subscribeNewToken / subscribeMigration) but writes rows only for coins whose creator bought ≥1 SOL; the rest are counted in memory.
- **No persisted list of ALL migrations exists after 6 Dec 13:19.** The census marks `migrated` only for its own ≥1-SOL coins (51 of 1,462 so far); no migration signature, pool or completion evidence is stored.
- Census times: t0 is FLIP's discovery (receipt) time; create_slot is the chain slot; snapshots carry late_ms, ready, stream and tw / tw_ms — so census rows are evidence class **V** for the ≥1-SOL panel (A). Unlinked coins can leave the stream early (stream_end_s / stream_end_why recorded).
- Panel B (creator buy >0 and <1 SOL) and "All" **cannot be tested from stored data** after 6 Dec 13:19. Only a backward chain read (class R) or an approved recording change can supply them.
- Dev-buy field: census `dev_first` (structure not decoded by this job — to check gross vs net in the next step).

## Consequence (per spec §4)
- Preferred source (persisted all-launch + migration records) is **not available**. Next: either (a) the bounded Helius discovery pilot on the pump.fun program history (≤100 RPC attempts, 150 s), or (b) NEEDS OWNER APPROVAL — the minimum logging change: FLIP appends every launch header (mint, creator, creator buy SOL, slot, receipt time, signature) and every migration message (mint, pool, signature, time) to a file BEFORE its ≥1-SOL filter. Free feed, no extra Helius. Recording early events for a 3.5% hash sample of <1-SOL launches is a separate approval.
- Offline work that needs neither: backlog job 1 (chain sample × nc_checks join) and job 2 ($100K report 26 Nov–3 Dec on fixed cohorts) — the DB holds everything they need.

## 8 Dec ~00:30 UK — Option 1 (owner approved logging only): built, NOT live
- Branch flip-launchlog, commit 8367bde (on top of deploy-ready e1e0e5c): src/flip/launchlog.mjs + 3 lines in flip.mjs + 1 in main.mjs. Writes OLDER_OUT/flip-launches.jsonl: `launch` rows for EVERY PumpPortal create message before the 1-SOL filter (mint, creator, dev_sol as reported, dev_tok, sig, slot or null, curve, reserves, mc_sol, uri, sym, name, receipt time rx), `migration_candidate` rows (mint, pool, sig, slot or null, rx), `marker` rows (start / connect / disconnect with received-vs-saved counts). Buffered 2 s / 500 lines; counters in flip.st.launchlog. No trading rule, book or subscription changed.
- Tests: 3 new pass (incl. a 0.2-SOL launch logged but still not watched). Full suite 284/309 — the same 25 fail identically on deploy-ready without the change (sandbox environment).
- The push to deploy-ready (which goes live within ~1 min and restarts FLIP) was BLOCKED by the session's safety check; waiting for the owner's explicit "go deploy". After deploy: run earlyrunner_inventory.mjs to confirm flip-launches.jsonl has rows with dev_sol < 1.
- 8 Dec 01:10 UK: owner "go deploy" → 8367bde pushed to deploy-ready. NOT live: the server's autoupdate.sh watches older-11-review (deploy-ready is only the staging copy; the census reached the server via older-11-review e1e0e5c). Inventory job er202612080113ll at 01:16 UTC: no flip-launches.jsonl. Pushing 8367bde to older-11-review (a fast-forward from e1e0e5c) was BLOCKED by the session's safety check — needs the owner's explicit go for older-11-review.
- Status 01:09 UTC (older-data flip.json): FLIP live EARLY-FLOW armed buys left 0 (not buying), wallet 1.171 SOL, nothing held; last 8 live coins −0.024 SOL, 1 won. FLIP paper books all negative: EARLY-FLOW 122 trades −15.9%, EF-ANYTIME 261 −13.7%, DEV-ONLY 868 −14.9%, OPEN 488 −15.4%, STRICT 395 −15.9%, RED-FLAG 730 −15.2%, DEV-OUT-RISE 30 −18.1%, EF-AT-20 21 −17.5%, DEV-KEPT 12 −14.5%, QUIET-START 10 −4.0%.
- 8 Dec ~02:30 UK: owner "start fresh with this new strategy and go live straight away". Built DEMAND-60 (commit 6e50494 on branches flip-demand60 and deploy-ready, on top of the launch log 8367bde): the EARLY-MIG frozen 60-s rule as FLIP's only active book, exit 2× / 0.70× / 30 min, other books' decisions off, recording unchanged, results epoch 8 Dec 02:00 UTC. Tests: 3 new pass, 22/22 FLIP tests, full suite same 25 sandbox failures as before. flip_arm.mjs now accepts DEMAND-60 and up to 30 buys. NOT live: needs the push to older-11-review (owner's named go) and then arming (a flip_arm job).
- 8 Dec ~01:47 UK: owner "let's push it ahead… let's go" → 6e50494 pushed to older-11-review (launch log + DEMAND-60 only). Verified by job er202612080149d60 (01:51 UTC): flip-launches.jsonl writing (first minute: 25 launches — creator buy 0: 8, >0<1 SOL: 16, ≥3: 1; 5 migration candidates; 2 markers); flip-evals.jsonl has DEMAND-60 rows (d60_no 43, no pass yet); flip-state.json restarted fresh (epoch 8 Dec 02:00 UTC).
- 8 Dec 01:52 UTC: job arm202612080152d60 armed the live layer: {left: 30, book: DEMAND-60} (before: EARLY-FLOW, left 0). Wallet 1.17 SOL; no positions, no open orders. Max stake 30 × 0.01 SOL.
