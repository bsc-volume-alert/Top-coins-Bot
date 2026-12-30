# Prompt for ChatGPT — exact build plan for the runners fix (28 Nov 2026, 21:25 UK)

You reviewed the runners fix earlier and said "CHANGE AND BUILD". Below is EXACTLY what Claude will build, file by file, on branch older-11-review (current live commit 062109d; your review was of 14a4bb0 — the only difference is a page fix that lists each held buy under its own book). PAPER ONLY. Nothing here buys, sells or changes any book's rule. Please check it line by line against your recommendations and the code, and say exactly what is wrong, missing or risky. Do not just agree. Reply "BUILD AS WRITTEN" only if nothing needs changing; otherwise give the corrected step.

## STEP 1 — fix the three counting faults (newcoin.mjs, store.mjs, page.mjs)
1a. runnerHit(): remove the permanent "null" cache. A pool-feed crossing of a coin with no look yet is kept in memory as a PENDING hit (mint, t, mc, peak, peak_t, sawUnder), at most 2,000 pending, dropped 6 h after it was recorded. When the coin's first look is stored (keep() / the nc_checks insert), a pending hit for that mint is written as a runner with its ORIGINAL time and cap, marked before_first_look: true. A coin with no look within 6 h of its pending hit is dropped (never a runner). Restart: pending hits are not persisted (documented; the pool feed reports the next new high anyway).
1b. Per-rule tally in runnersView(): a check counts in "reached $100K" only if check.t < runner.t (the check came BEFORE the coin reached the line). A check at or after the hit is counted separately as "after the hit" and excluded from the rule table. The "checks" column keeps every check (unchanged), so the share = reached-after-check ÷ checks.
1c. Bought / picked up / missed uses only buys whose FILL time is before runner.t. Buys filled at or after runner.t are shown on the coin as "bought after it got there" (books named) and do not change its class. Headline numbers: reached, bought before, picked up before, missed (no book before), plus a separate count "bought only after".
1d. The "top 10 (GMGN)" refusal bucket is split into three: "top 10 below 16%", "top 10 above 30%", "top 10 missing". Same split for "top holders (Jupiter)": "below 15%", "above 35%", "missing". (Derived from the stored figures on each check; no new provider call.)
1e. Only MATURE coins count in completed rates: a check whose coin is younger than 6 h (created + 6 h > now) is shown as "still being followed" and left out of the share column until its window ends.

## STEP 2 — the watcher for coins the pool feed cannot see (new file older/src/runwatch.mjs; jupiter.mjs; main.mjs; spec.mjs)
2a. WHO is watched: every unique mint the looks measured (any launchpad, unknown launchpad, and pump.fun coins still on the launch curve), from its first look until created + 6 h, UNLESS the engine has seen a trade on its PumpSwap pool in the last 120 s (then the exact pool feed covers it). Clock = Jupiter's created time as recorded by the look (Jupiter's recent list = first-pool creation); the record says "clock: first pool".
2b. HOW: every 60 s, batches of ≤ 50 mints spread across the minute, Jupiter GET /price/v3 through a new BACKGROUND priority (prio 3, the same lane as the snapshot search) — never ahead of a buy/sell quote or position price. jupiter.mjs prices(mints, { prio }) gets the option; existing callers unchanged.
2c. MARKET CAP = price × circulating supply. Supply source order: the look's own Jupiter record circ_supply (stored on each check from now on) → total_supply (labelled) → look mc ÷ look px (labelled "implied"). The basis and the time of the supply figure are stored on the watch record. Supply is never changed afterwards for an earlier observation.
2d. FIRST observation ≥ $100K inside the 6 h = a "sampled hit": stored as a runner like a pool-feed one, with source: "price check", the price blockId, receipt time, Jupiter liquidity, supply basis, and whether this coin was observed BELOW $100K earlier ("first observed above" if not). Extra flags: persisted (a later reading with a DIFFERENT blockId also ≥ $100K) and liquid (Jupiter liquidity ≥ $10K at the hit). Neither flag changes the primary count. The highest observed sampled cap inside 6 h and after 6 h are kept separately ("highest observed", not "peak").
2e. MISSING prices (omitted by Jupiter or an error) = unknown, never zero, never "dead". Per watched coin: requested, returned, missing count, last good reading time. At the end of the 6 h a coin that never reached the line is "not observed to reach" if at least 80% of its requests were answered, else "coverage incomplete". The card shows: reached (pool feed) · reached (price check) · not observed to reach · coverage incomplete · still being followed — per launchpad.
2f. STORAGE: no per-minute rows. One row per watched mint (table nc_watch: mint, created, launchpad, supply, basis, requested, returned, missing, first_below_t, hit fields, high_6h, high_after, done) updated in place; hits go into nc_runners with source. Memory: one small object per watched mint (~700).
2g. BUDGET: measured now ≈ 690 unique watched mints in any 6 h window → ≈ 14 requests/min ≈ 830 credits/h (≈ 3% on top of ≈ 26,000/h). Hard cap: at most 20 requests per minute; if more mints are due, the oldest-checked go first and the overflow is counted as missed coverage. No Helius, no GMGN, no quotes.
2h. The status line shows: watched now, requests last hour, omitted share, hits by source.

## STEP 3 — NOT in this build
The no-floor paper variants (looks without the top-10 / top-holders lower limit, both stages, upper limits kept) come later as a separate experiment with the current books unchanged as controls.

## TESTS (npm test must pass; every push also scanned for keys)
- a coin hitting $100K before its first look becomes a runner once looked at, with its original time; dropped if never looked at in 6 h
- a check after the hit is not in the rule table; a buy filled after the hit does not make the coin "bought"
- the split buckets add up to the old bucket
- price check: omitted mint stays unknown; hit needs one valid reading; persisted needs a different blockId; supply basis order; 6-hour cut-off; pool-covered coin not requested; 20-requests/min cap with overflow counted
- restart: watch rows and runners read back; pending pre-look hits documented as lost
- the background priority never jumps ahead of a quote (queue order test)

## QUESTIONS
1. Is anything in steps 1–2 wrong or missing compared with your recommendations?
2. Is "≥ 80% of requests answered" a sound line between "not observed to reach" and "coverage incomplete"? What would you use?
3. Is 120 s of no pool trade the right test for "the pool feed does not cover this coin"?
4. Anything in the tests you would add before this goes live?
