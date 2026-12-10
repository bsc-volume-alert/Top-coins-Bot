Thank you for the HIT50 review (your answer: https://github.com/bsc-volume-alert/Top-coins-Bot/blob/older-coins/reports/books/exports/CHATGPT_hit50_review_answer_3011_2023.md). Before anything is built, please check this BUILD PLAN that follows from it. Everything is PAPER trading (no real money until a later, separate live phase with 0.1 SOL). Tell me what is wrong, missing or risky, and confirm or change each step. Be strict and practical.

GOAL: test your two recommendations properly going forward — HIT50-WIDE-EXTRA and HIT50-FRESH15 — WITHOUT changing what the wallet buys or sells today.

WHAT STAYS EXACTLY AS IT IS
- HIT50-NOW's live screen (SLEEP: GMGN sells <2,500 and top 10 14% to <35%; SURF/TRENCH: sells <2,500, top 10 ≥14%, top 10 <35% or phishing <9%), its wallet selling (SLEEP half at 2× + 20% trail; SURF 30%; TRENCH 60% rug guard only), and every other book.
- The wallet total, the "held now" box and the hand-sale buttons.

STEP 1 — SHADOW BOOK "HIT50-ALL" (research only)
- Paper-buys EVERY HIT50-NOW signal (first trade at $50K after the bot saw the coin under $50K after migration, within 8 h), whatever the screen says, with the same safety checks (token readable, no transfer restriction, banned names) — but NOT the screen.
- Never part of the wallet: not in the wallet total, not first-buyer of a coin for the wallet, not in the held box, no hand-sale buttons, no BACK interaction (BACK keeps looking at the wallet only).
- Priced exactly like HIT50-NOW: from the PumpSwap pool feed the bot already reads (no extra Jupiter or Helius calls). Same research exits (t20…t70, h20…h50, b20…b50), 0.5 SOL paper.
- Records the screen's verdict at the moment of the signal (pass / fail + reason, GMGN sells, top 10, phishing, mode), so every HIT50-ALL buy says whether the live wallet bought it.
- Expected size: ~130 signals a day (407 in about 3 days), about half refused by the screen.

STEP 2 — TWO FROZEN TEST CARDS (views over HIT50-ALL, buy nothing)
- HIT50-WIDE (full): GMGN sells <2,500 AND top 10 <50% AND GMGN holders <1,000.
- HIT50-WIDE-EXTRA: WIDE passes AND the live SLEEP screen fails (the coins WIDE would ADD). First review at 150 new coins.
- HIT50-WIDE-DROPPED (shown beside it): the SLEEP screen passes AND WIDE fails (the coins WIDE would LOSE, e.g. KarenBench, SI types).
- HIT50-FRESH15: SLEEP screen passes AND fresh wallets ≥15%. Control = SLEEP-passed with fresh <15%. First review at 50 tagged coins (+100 controls).
- Definitions frozen from today 20:30 UK; only buys after that count as the test. Each card shows h20 and t20 side by side, runners (≥3×), rugs (−50%+ on t20), without-best-3, and its count against the review target.
Question: should the cards use GMGN's sells (the live screen's figure) or Jupiter's (what the history used)? My plan: GMGN for the live definition, Jupiter shown beside it.

STEP 3 — SAVE THE MISSING DATA ON EVERY BUY AND SIGNAL
- GMGN sells_1h (the screen's own figure), dev holding, creator holding, the full GMGN reading used.
- Times: signal, reading asked/answered, decision, fill, each sale leg (with quantity and price), hand sales (quantity, time, proceeds).
- Wallet eligibility at the signal (was the wallet holding the coin? which book was first?).
- Add these columns to the CSV export.

STEP 4 — PRICE PATHS (the next build, for smarter exits)
- For every HIT50-ALL and wallet position: record the pool price every few seconds for the first 60 minutes, then every minute up to 24 h, from the feed already received (no extra calls). Compact storage. This is what is needed to test: a wide stop for the first minutes then tighter; half at 1.5×; buy-price stop for 5 minutes then trailing; re-entry after a dip.
Question: what sampling (every trade? every 5 s? min/max per 10 s?) is enough for those exit tests without storing too much?

STEP 5 — TIDY
- Remove failed views from the page (records kept): 20M-FEE1, 5M-LOWCONC, 5M-LOWCONC-SNIP, BUNDLED-RUNNER, 5M-FEE107, 5M-FEE100, HIT50-NOW-FEE2, HIT-ALL-FEE2, TOP10-16-20, LIQUID-SMALLCAP.

HOW I WILL CHECK IT
- All existing tests pass plus new tests: HIT50-ALL buys a screened-out coin; the wallet does not; BACK ignores HIT50-ALL; the wallet total is unchanged; WIDE-EXTRA/DROPPED/FRESH15 count only buys after 20:30.
- After restart: memory stays under ~1.2 GB (now ~0.9 GB), no extra Helius/Jupiter calls, HIT50-ALL count ≈ HIT50-NOW signals.

LIMITS: do not increase Helius use; GMGN is a free plan (one reading per signal — HIT50-NOW already reads one for every signal, so HIT50-ALL adds none); droplet memory matters.

Code: https://github.com/bsc-volume-alert/Top-coins-Bot/tree/older-11-review/older/src (engine.mjs _hitScreen/_decide, book.mjs wallet row, page.mjs VIEWS and wallet totals, spec.mjs HIT/HITSCREEN, newcoin.mjs). Notes: https://github.com/bsc-volume-alert/Top-coins-Bot/blob/older-coins/reports/books/OLDER.md

Please answer: 1) Is the shadow-book approach the right way to remove the censoring you described? 2) Anything in steps 1–5 that would bias the test or leak into the wallet? 3) GMGN vs Jupiter sells for the cards. 4) Price-path sampling. 5) Review sizes and stopping rules. 6) Anything to add or drop. Short, numbered, practical.
