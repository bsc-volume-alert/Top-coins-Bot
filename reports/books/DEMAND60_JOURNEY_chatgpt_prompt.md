I run a live Solana memecoin trading bot on pump.fun launches. Below is the full story of how we got to the strategy that is live now ("DEMAND-60"), every idea we tried on the way, the numbers behind each step, and the live results so far. I want a full, detailed, honest analysis — not agreement. Tell me where our reasoning went wrong, what we concluded too early, what we never tested properly, and what you would do next. Times are UK (= UTC in December). SOL ≈ $57–70 over this period.

All raw data, tools and notes are in our GitHub repo (notes on branch older-coins under reports/books/, data the server publishes on branch older-data). If you need any file, table or extra cut of the data to answer properly, tell me exactly what you need and I will paste it or run a read-only job for it.

======================================================================
PART 1 — WHERE WE STARTED (to 6 Dec)
======================================================================
- For weeks we ran an older bot with many paper "books" and one live book. It took readings of every new pump.fun coin at 5, 10, 15 and 20 minutes (market cap, holders, volume, fees, top-10 share, bundlers, snipers, insiders) and bought coins that passed fixed bands (NEW-5M, NEW-10M, NEW-15M…), plus a live "CONFIRM" book.
- Final live result of the old CONFIRM bot: −2.535 SOL over 216 trades. It was paused on 6 Dec ~13:00, partly to save Helius (data provider) costs.
- Lessons from that era that still apply: live fills on fast coins are much worse than paper (stop and trail sales on dumped coins landed at roughly half the paper price); paper results flatter you; a book that is only positive because of one coin is a lottery.
- A separate 12-hour "$100K runner" study (3–7 Dec) found: market cap $60K–$100K at the 10/15-minute look was the only band that picked runners in every 12-hour window (~35% went on to $100K, 3.5–5x the base rate); a linked Twitter account with 1K–20K followers ran at ~1.8x the rate of coins with no account, more followers added nothing.

======================================================================
PART 2 — THE FLIPSKI WALLET (5–6 Dec): why we moved to the first seconds
======================================================================
We studied a very profitable sniper wallet ("flipski77").
- Results: +308.8 SOL (~$18K) over 613 coins, 1–6 Dec; ~53% of coins won. 5 Dec alone +225 SOL.
- How it trades: buys through its own custom program with a fast-landing service; ONE buy of 3–6 SOL (591 of 613 coins), no test buy. First buy median 7 s after launch, market cap at buy median $3.9K.
- Result by entry age: <5 s +134 SOL; 5–20 s +236 SOL (best, 67% won); 20–60 s −29.5; 1–5 min −46.4; 5 min–1 h −34.8.
- Exits: losers out after ~94 s at ~0.82x, all at once. Big winners (≥2x): first partial sale (~31%) at ~3.9x after ~200 s, ~9–10 sales over ~30 min. Held ≥5 min: +180 SOL; <5 min: +19 SOL.
- What it SAW at its buy (vs random skipped coins): creator ("dev") launch buy median 3.05 SOL (9.8% of supply) vs 0.11–0.26 SOL; dev buy ≥1 SOL 79% vs 21–35%; Twitter link 96% vs 16–27%; website 53% vs 8–18%; buyers 9 vs 1–8; SOL bought 8.3 vs 0.02–2.7; net flow +5.4 SOL; same-slot "bundle" buyers 73% vs 17–45%; top-10 buyers 24% of supply; dev already sold 59% vs 31–52%.
- KEY: within its own coins, winners and losers looked almost the same at entry. Its selection finds ACTIVE launches; which ones run was not visible at entry. Its edge is probably speed + exits + size, not a magic filter.
- Overlap with our old bot: on 250 coins both of us touched, it made +1,215.8 SOL (64% won). Our real buys on 43 of those coins: −0.525 SOL. We were typically ~155 s later. Conclusion then: our filters pick good coins; our entries (later, higher price) and exits lose.
- We looked for wallets that buy just before it: the most frequent (haqq6q…) is a mass sniper that buys almost every launch — not a usable signal.
- A second similar wallet (GQ1uje, studied 7–8 Dec) is NOT a launch sniper: buys coins a median 6–15 minutes old at ~$15K market cap, 94% with a Twitter link, fixed buys of 2.1/3.1/4.5 SOL; +50 SOL over 2 weeks overall, but most of that came from 20 coins where it sold more tokens than it bought here (transfers in); its "clean" coins were −124 SOL with 14% winners. Hours 03–09 UK were its best.

======================================================================
PART 3 — FLIP: six books built around the dev and the first 20 seconds (6–7 Dec)
======================================================================
On 6 Dec we built a new system (FLIP) with six paper books, reviewed with you (ChatGPT) four times that day:
- DEV-ONLY: dev buy ≥1 SOL + Twitter link.
- OPEN: dev ≥1 SOL; Twitter; ≥5 holders; ≥1 SOL net inflow; top-10 ≤60%.
- STRICT: dev ≥1 SOL and ≥3% of supply; Twitter; 5–30 holders; top-10 ≤40%; ≥1 bundle or sniper; fees ≥0.01 SOL; ≥3 SOL inflow; price ≤2x.
- RED-FLAG: dev ≥1 SOL + Twitter + at most one red flag (top-10 >40%, no bundle/sniper, <5 holders, fees <0.01, dev buy <3%).
- EARLY-FLOW (meant to be the live one): dev ≥1 SOL; Twitter; ≥5 buyers; ≥3 SOL inflow; price ≤2x; top-10 ≤30%; dev sold ≤50%; dev buy ≤30% of supply; only 5–20 s after launch (changed 6 Dec 15:30 after books were buying at 0.1–0.8 s and a serial relauncher with a 69 SOL dev buy dumped 4 times). The old any-time version kept on paper as EF-ANYTIME.
- COPY-FIRST: copy flipski's buys and sell fractions — dropped 6 Dec 22:24 (copy trading crowded; our copy would start ~12% above its average price). Flipski kept only as a label.
- Later additions: DEV-KEPT (EARLY-FLOW rules from 18 s, dev sold ≤10%), EF-AT-20 (its control), QUIET-START (dev sold ≤10% and ≤1 other buyer by 21 s, buy on a later rise), DEV-OUT-RISE (dev sold ≥90%, buy on a later rise).
- Fills on paper at +1/+2/+3.5 s on the real curve; costs 1.75% + fixed tx cost; missed if price ≥1.3x by the fill.

Dev-buy-size points along the way:
- 3% of supply at launch costs ≈0.86 SOL on the pump.fun curve (1 SOL ≈ 3.4%), so "dev ≥1 SOL" and "dev ≥3% of supply" are nearly the same filter.
- An earlier study (6 Dec): dev-buy SIZE does not pick $100K runners; 20–50 SOL dev buys were one serial launcher.
- Most dev ≥1 SOL coins: the dev sold 100% of its buy by 20 s (median).

Data accuracy problems we found and fixed:
- PumpPortal's paid trade feed never sent ~38% of first-20-second trades and often had wrong SOL amounts → switched (6 Dec 20:24) to reading every trade from the chain via Helius (per-coin stream + back-fill; a coin is only "ready" if its record is complete). Paper results before 20:46 on 6 Dec are not reliable.
- On 7 Dec ~21% of coins were never ready because back-fill reads fired all at once ("Too Many Requests") → fixed 07:18 with one read gate. Now ~96.5% of watched coins are ready within 20 s; Helius shows 0 rate-limits in the last 24 h.

Paper results (accurate data only, to 8 Dec 01:09): ALL NEGATIVE.
EARLY-FLOW 122 trades −15.9% · EF-ANYTIME 261 −13.7% · DEV-ONLY 868 −14.9% · OPEN 488 −15.4% · STRICT 395 −15.9% · RED-FLAG 730 −15.2% · DEV-OUT-RISE 30 −18.1% · EF-AT-20 21 −17.5% · DEV-KEPT 12 −14.5% · QUIET-START 10 −4.0%.
Labels: among dev ≥1 SOL coins not bought by flipski, 1-hour outcome median 0.98x, only 1.2% at 2x+ at 1 h.

Live pilot, 7 Dec (0.01 SOL a trade):
- First 3 buys failed (slippage too tight on seconds-old coins) → slippage set to 15% buy / 20% sell.
- 9 DEV-ONLY test trades: −10.6% total, 0 winners. Three sold instantly because of a bug (the token-account deposit was counted as loss). A round trip with no price move costs ≈6.7–7.4%.
- EARLY-FLOW live from 12:59: 12 trades by 15:05 −11.0%; found the "floor" exit fired 1–7 s after the buy on busy coins (our curve view lagged the fill). Last 8 live EARLY-FLOW coins −0.024 SOL, 1 won. Two buys failed to send at all.
- Another study (7 Dec, 1,808 dev ≥1 SOL launches over 12 h): only 12 (0.7%) ever reached $15K market cap. No Twitter link: 0 of 1,143. With a link: 12 of 665 (1.8%). Link + dev still holding at 20 s: 10 of 281 (3.6%). Link + dev sold out by 20 s: 2 of 384 (0.5%). Owner's principle (7 Dec 13:16): hard Twitter link + dev still holding at 20 s.

======================================================================
PART 4 — EARLY-MIG: the 10,000-coin study that produced DEMAND-60 (7 Dec)
======================================================================
Question: which behaviour in the first 60–180 s predicts a coin "migrating" (completing its bonding curve)? Designed with your review (primary outcome = net result of an executable entry with one frozen exit, not "migrated"; weighted back to the population; decision times 20/60/120 s; thresholds frozen on the early half 26 Nov–1 Dec, tested on the late half 2–6 Dec; pre-registered hypotheses: broad demand, demand that persists 0–20 s AND 20–60 s, demand that survives creator selling, buyer independence).
- Sample: 10,000 coins (seed 7), 3,334 that had a pool seen + 6,666 that did not, read from the chain trade by trade; weighted ×1.9 / ×58.9 to the population (6,334 : 392,330).
- Facts: real graduation ≈0.67% of launches (many "pool seen" coins were dust, not real completions). Migration is fast: median 3.9–5.1 min after launch; ~52% before 5 minutes.
- Buying EVERY coin at $5–15K market cap with exit 2x / −30% / 30 min, 7% costs: −17% a trade at 20 s, −9% at 60 s, −9% at 120 s.
- Twitter link at 20 s: graduation 12% vs 0.8% without — but as a plain buy at $5–15K linked −20%, unlinked −15%. Link type "tweet" at 60 s ≈ +1%, "profile" −19%.
- Dev buy size: no clean pattern (3–5 SOL graduates most; >20 SOL worst). Dev sold by 20 s: "sold under half" best (+35% at 60 s, n 59, exploratory); "sold all" and "sold nothing" both lose as plain buys.
- Link + creator holding alone: −8.7%. Adding the 20–60 s demand step is what turned it positive.
- PRIMARY RULE (frozen 7 Dec 18:08): at 60 s, market cap $5–15K, Twitter link, creator sold NOTHING by 20 s, ≥7 new buyers between 20 and 60 s, non-creator net buying ≥0.35 SOL between 20 and 60 s. Exit 2x / 0.70x / 30 min.
  - 171 triggers (~118 a day market-wide, weighted); graduated 24% (base 5%).
  - Net per trade at 7% cost: early half +3.4% (n 98), late half +43.1% (n 73), all +20.9%. Without the 5 best trades +9%. 90% bootstrap by day −8% → +58% (includes zero). 7 of 11 days positive.
  - Entry stress: 10% worse fill → +1.7%; 20% worse → −6.6%.
  - Caveats: the late half was seen during the work; 16 non-pool coins carry ~79% of the weight (effective sample ≈26); 21 graduated triggers unscored; a code defect used "pool seen" time as migration time on 30 of the 171 triggers.
- YOUR second opinion (7 Dec ~20:30) and our check of it: **creator buy ≥1 SOL: 106 triggers / 88 scored, +0.3% a trade. Creator buy <1 SOL: 65 / 62 scored, +43.2%.** So the +20.9% came almost entirely from coins whose creator bought LESS than 1 SOL.

======================================================================
PART 5 — WHAT IS LIVE NOW: DEMAND-60 (since 8 Dec 01:52)
======================================================================
- Owner: "start fresh with this new strategy and go live straight away." DEMAND-60 = the frozen EARLY-MIG rule above, as FLIP's only active book, real money, 0.01 SOL a trade, up to 30 trades. All other books' decisions switched off (recording continues). A launch log now records EVERY launch (including creator buy <1 SOL) for research.
- IMPORTANT: the live bot only judges coins whose creator bought ≥1 SOL (FLIP's standing filter, set during the flipski phase). That is exactly the group where the backtest made +0.3%, not the <1 SOL group that made +43%.
- Funnel, 01:47 → 17:59 UK 8 Dec: 1,896 coins looked at. 865 could not be judged (mostly no complete chain record for that coin at 60 s, plus 222 not ready; not Helius refusals). 1,031 fully checked → 3 passed all rules; 47 failed exactly one.
- Failures among the 1,031 (overlapping): market cap outside $5–15K 982; net buying <0.35 SOL 904; creator sold before 20 s 819; <7 new buyers 814; no Twitter link 184. Market cap at 60 s: median $1.7K, 90th percentile $3.2K.
- Near-misses: mostly "creator sold before 20 s" (some with very strong demand: José 267 new buyers +32 SOL MC $12.6K; SI 194 buyers +29.8 SOL MC $14.4K; WIRE 147 buyers +56 SOL MC $12.3K; Shibe 124 buyers +23 SOL MC $13.2K), the rest market cap just under $5K. Outcomes of these near-misses not yet checked.
- The 3 live trades:
  - SPARK 06:01: MC $5.2K, 20 new buyers, +10.5 SOL net, creator holding, Twitter = coin's own account (2 followers). Stop 0.70x after 45 s → −30%.
  - WIGNERS 07:39: MC $9.0K, 102 new buyers, +27.7 SOL net, top-10 31.5%, brand-new Twitter account (12 followers). Emergency sell after 33 s → +78% (reason for the emergency sell not yet traced; the paper book marked it "interrupted" and did not count it).
  - PIPPIN 10:26: MC $5.9K, 109 new buyers, +17.2 SOL net, tweet quoting a 127K-follower account. Stop 0.70x after 33 s → −32%.
  - Total +0.0016 SOL on 0.03 SOL (−0.003 SOL counting the ~0.0015 SOL refundable token-account deposit per buy). Paper record of the same rule: −32% a trade. No buy since 10:26 (7½+ hours).

======================================================================
WHAT I WANT FROM YOU
======================================================================
Please give a full, detailed analysis:
1. The journey: was each step (old 5–20 min bot → flipski → dev/first-20-seconds books → EARLY-MIG → DEMAND-60) a sound move? Where did we jump to a conclusion, drop a good lead, or chase noise?
2. The dev wallet: was focusing on the creator ("dev buy ≥1 SOL", "dev ≥3% of supply", "dev still holding") the right lens? What does the evidence actually say about dev buy size and dev selling?
3. The ≥1 SOL filter: given the backtest split (≥1 SOL +0.3% vs <1 SOL +43.2%), should DEMAND-60 be running on <1 SOL coins instead or as well? What are the risks (sample size, weighting, data quality on small-dev coins, how many such coins a day)?
4. First-20-seconds vs 20–60 seconds vs later: flipski's edge was 5–20 s; every FLIP book buying in that window lost on paper; EARLY-MIG's demand step is 20–60 s; our runner study points to 10–15 minutes; a second wallet buys at 6–15 minutes. Where should we be buying, and why?
5. Is DEMAND-60 too strict, or wrong? Which rule would you change first? Is "creator sold anything before 20 s" too blunt (vs "sold under half", which looked best)?
6. Exits: both losses hit the 0.70x stop within ~45 s; flipski's losers left at ~0.82x after ~94 s and winners were held ~30 min with partial sales. What exit would you test?
7. Costs and execution: ~7% round trip at 0.01 SOL, 15%/20% slippage, fills on seconds-old coins. Is any first-minute strategy viable after costs at our speed (no custom program, no fast-landing service)?
8. Sample size: how many trades before we can judge DEMAND-60, and what should we log per trade?
9. Give 2–3 concrete variants to run as PAPER tests alongside the live rule (exact numbers), and the result that would make each worth real money.
10. Anything we have not thought of.

If any answer depends on data you don't have, list exactly what you need (which file, table, cut or job) and I will get it.
