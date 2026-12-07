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
