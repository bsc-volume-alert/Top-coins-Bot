# EARLY-MIG — first 60–180 s of a pump.fun coin vs whether it migrates
_Started 7 Dec 2026 12:50 UK (owner: "early coin behaviour in the first 60 seconds to the coin actually migrating… dev holdings, number of buys, fresh wallets… maximum the first 180 seconds"). Runners chat; read-only; does not touch FLIP._

## Earlier work this builds on (do not redo)
- RUNNERS100K.md "Dev's early buy vs $100K" (6 Dec): dev-buy SIZE does not pick pump.fun runners; 20–50 SOL = one serial launcher.
- LAUNCHER.md 7 Nov: at 60 s, high buying activity + low sell share raised MIGRATION odds ~6–9x (supported); nothing held for $100K.
- OLDER.md 6 Dec: Helius chain reads are the accurate source (PumpPortal missed ~38% of first-20 s trades). wallet_why's fresh-buyer test returned 0 everywhere — needs a new method.

## Step 1 — what data exists (job mu2026120712b, tools/mig_universe.mjs, no network) — 7 Dec 12:48 UK
- Old bot database: 400,075 pump.fun coins measured by the looks, 26 Nov → 6 Dec 13:19 UK; migrations recorded (coins.first_seen) 20 Nov → 6 Dec 13:19 UK.
- Migration rate 1.4–1.9% a day (6,360 of the measured pump.fun coins; ~30–40K launches a day, ~500–680 migrations a day).
- **Migration is FAST:** minutes from creation to migration median 3.9–5.1, 25th percentile 1.8–2.6, 75th 6–11. 3,303 of 6,360 (52%) migrated before the 5-minute look; ~88–92% within 1 h.
- So a 180-s reading is too late for ~30% of migrations; the decision has to be made by ~60–120 s.
- No launch-block fields (dev buy, bundles, creator) in this database — they must be read on-chain (Helius). flip-labels.jsonl not at the usual paths for the job.

## ChatGPT's design review (owner pasted ~13:20 UK) — adopted
- Primary outcome = net result of an EXECUTABLE entry with one frozen exit, not "migrated". Migration and seconds-left are secondary; post-migration peak is diagnostic only.
- Weight the sample back to the population (sample is 1 migrated : 2 not; population 6,334 : 392,330 for 26 Nov → 6 Dec 12:00 UK). Report weighted precision, alerts a day.
- Baseline every feature against age + curve progress + entry market cap; compare inside narrow progress bands.
- Main decision times 20 / 60 / 120 s (others diagnostic); first trigger per coin; thresholds frozen on the early half (26 Nov–1 Dec), tested on the later half (2–6 Dec), by day, with prolific creator/funder clusters removed as a check.
- "Same-slot buying", not "bundle". Unknown kept separate from zero. Fresh wallet = first-ever activity oldest-first, with an unknown flag; one-hop funder clusters, shared services excluded (funders seen across many coins).
- Pre-registered hypotheses: H1 broad demand (buyer arrival rate + net inflow + low largest-buyer share); H2 demand persists (new buyers in 0–20 s AND 20–60 s, low sell share later); H3 demand survives creator selling (net flow excluding creator, same-slot and largest buyer, by whether the creator sold); H4 buyer independence (low share of buy SOL from the largest funder cluster).

## Step 2 — chain read (tools/early_mig.mjs v2.1, read-only, Helius) — running from 7 Dec 13:20 UK
- Trades from pump.fun's own TradeEvent/CreateEvent records (decoder copied from src/flip/chaincheck.mjs). Migrated coins read to the migration, others to 600 s (≤4,000 transactions).
- Per coin (C rows): dev launch buy (create transaction), same-slot buyers, ≤2-slot buyers, creator wallet age/funder, 12 largest 60-s buyers' wallet age (fresh <1 h/<24 h, unknown), funder clusters, first ≥0.3 SOL sell and new buyers in the 20 s after it, migration time, SOL/USD at migration, 2-h peak.
- Per cut 10/20/30/60/90/120/180 s (K rows, only before migration): market cap (SOL), curve virtual SOL, buys/sells/buyers/sellers, new buyers since the previous cut, buy/sell/net SOL, net SOL excluding creator + same-slot + largest buyer, largest-buyer share, holders, top-10/top-1, dev held / sold share, creator net SOL, repeat buyers; ENTRY REPLAY at cut+2 s on the curve price, frozen exit TP 2× / SL −30% (stop filled at the crossing trade's price) / 30 min, continued on 1-min bars after migration. No costs in the tool.
- Tests 13:04–13:19: v1 (balance-change method) gave impossible holders/top-10 (>100%) → replaced by the event decoder; dev buy now = creator's buy inside the create transaction. Speed ~33 coins/min at 12 parallel, 0 rate-limit errors.
- Data: jobs em*.txt on older-data; merged CSVs → reports/books/review/earlymig_*.csv when done.

## Step 2 run log (7 Dec 13:20–15:10 UK)
- Job-channel limits found the hard way: printout capped at 200 KB (results silently cut) → gzip+base64 "Z," blocks; 512 MB memory (OOM with raw transactions kept) → decode per page; one job hung on open requests → 20 s timeout + hard stop; universe build 2–3.5 min per job → fixed sample list tools/earlymig_sample.csv (10,000 coins, seed 7, 3,334 pool-seen + 6,666 not). A pagination bug (13:56–14:47 UK) read only the first 100 transactions — those outputs were discarded.
- Mistake: four of my job commits (13:03–13:18 UK) used a soft reset and rolled back other chats' newer changes (montra_devscan, flip_reach — restored by them; 4 OLDER.md lines — restored by me 13:43 UK). Job pushes now use a hard reset + only next.txt.
- Another chat runs earlymig_tw jobs (Twitter for the same sample); both re-pushing next.txt stalled ~10 min at 14:55–15:05 → my pusher now waits until the current job in next.txt has finished.
- **"Migrated" in the database = a PumpSwap pool was seen. Only ~1 in 4 sampled ones are real curve completions** (last curve virtual SOL ≥ ~100, market cap ~410 SOL at completion); the rest are dust coins (MC a few SOL) with a pool made by someone. Real graduation ≈ 0.4% of launches, not 1.6%. The outcome used is real completion.
- SOL/USD from completions ≈ $70 (26 Nov–6 Dec), so $5–15K ≈ 70–210 SOL market cap; a pump.fun coin starts at ~28 SOL (~$2K).
