# $100K RUNNERS — 12-hour reports
Owner 3 Dec 19:53 UK: every 12 hours store every coin that reached $100K with its fees, bundlers, snipers, top 10, holders (and MC, volume, insiders) at the 5/10/15/20-minute looks, and find what made them run. Tool: reports/books/tools/runners12h.mjs (job line "<id> runners12h.mjs DB 12"). "Catchable" = MC $8K–$100K at that look and not yet past $100K.
From 5 Dec (owner: "see who was the original tweet, the followers"): the report also reads the TWEET-20K book's stored Twitter reading (no extra API call) — a runner-rate line by the biggest linked account's followers, and per runner in the CSV: tw_poster (posted the linked tweet) + followers, tw_biggest + followers + how linked, tw_read_mc (MC when read), tw_link. Only coins TWEET-20K read (it started 4 Dec ~19:05 UTC) have these.

## Report 1 — 3 Dec 07:59 → 19:59 UK
== $100K RUNNERS — last 12 h (03 Dec, 07:59 → 03 Dec, 19:59 UK) ==
new coins measured: 24988 · reached $100K within 6 h of creation: 302 (1.2%) · of them bought by a NEW book: 8
(runners recorded in this window, incl. coins not measured by the looks: 307)

already at/over $100K by the 5-minute look: 159 of 302 runners (too fast for any look)

== MEDIANS: runners vs the rest, per look (catchable coins only: MC $8K–$100K, not yet at $100K) ==
5 min — runners (117): MC $29.4K · holders 187 · vol $11.4K · fees 0.0 · top 10 8.2% · bund 0.0% · snip* 0.5% · ins 0.0%
        rest (1564): MC $19.4K · holders 145 · vol $8.8K · fees 0.0 · top 10 6.8% · bund 0.0% · snip* 0.1% · ins 0.0%
10 min — runners (120): MC $32.2K · holders 326 · vol $22.4K · fees 0.0 · top 10 9.5% · bund 0.0% · snip* 0.5% · ins 0.0%
         rest (1259): MC $19.8K · holders 116 · vol $8.4K · fees 0.0 · top 10 7.6% · bund 0.0% · snip* 0.1% · ins 0.0%
15 min — runners (114): MC $39.8K · holders 464 · vol $28.7K · fees 0.0 · top 10 9.1% · bund 0.0% · snip* 0.7% · ins 0.0%
         rest (1024): MC $18.3K · holders 150 · vol $11.3K · fees 0.0 · top 10 8.8% · bund 0.0% · snip* 0.2% · ins 0.0%
20 min — runners (97): MC $41.5K · holders 619 · vol $38.9K · fees 0.0 · top 10 8.9% · bund 1.2% · snip* 1.1% · ins 0.0%
         rest (836): MC $18.1K · holders 143 · vol $15.9K · fees 0.0 · top 10 10.7% · bund 0.0% · snip* 0.1% · ins 0.0%

== RUNNER RATE BY BAND (catchable coins only; runners/coins in band) ==

-- 5-minute look --
  mc      $8K–$15K: 14/562 (2%) · $15K–$30K: 47/703 (7%) · $30K–$60K: 26/327 (8%) · $60K–$100K: 30/89 (34%)
  holders 0–50: 22/430 (5%) · 50–100: 20/253 (8%) · 100–200: 24/289 (8%) · 200–400: 21/308 (7%) · 400–∞: 30/401 (7%)
  vol     $0K–$10K: 56/866 (6%) · $10K–$30K: 24/354 (7%) · $30K–$60K: 9/101 (9%) · $60K–$120K: 5/70 (7%) · $120K–∞: 23/290 (8%)
  fees    0–1: 70/824 (8%) · 1–2: 1/10 (10%) · 2–5: 3/31 (10%) · 5–10: 0/15 (0%) · 10–∞: 1/9 (11%)
  top10   0%–10%: 70/1077 (6%) · 10%–16%: 19/113 (17%) · 16%–23%: 4/106 (4%) · 23%–30%: 6/82 (7%) · 30%–35%: 0/14 (0%) · 35%–∞: 18/274 (7%)
  bund    0%–5%: 55/696 (8%) · 5%–10%: 3/45 (7%) · 10%–20%: 8/31 (26%) · 20%–30%: 4/39 (10%) · 30%–45%: 3/45 (7%) · 45%–∞: 2/33 (6%)
  snip    0%–0.1%: 33/452 (7%) · 0.1%–2%: 7/101 (7%) · 2%–5%: 6/105 (6%) · 5%–15%: 16/143 (11%) · 15%–∞: 13/88 (15%)
  ins     0%–0.1%: 52/640 (8%) · 0.1%–1%: 2/41 (5%) · 1%–∞: 21/208 (10%)
  phish   0%–1%: 37/555 (7%) · 1%–5%: 29/240 (12%) · 5%–9%: 2/52 (4%) · 9%–∞: 7/42 (17%)

-- 10-minute look --
  mc      $8K–$15K: 21/510 (4%) · $15K–$30K: 35/510 (7%) · $30K–$60K: 30/261 (11%) · $60K–$100K: 34/98 (35%)
  holders 0–50: 12/399 (3%) · 50–100: 17/190 (9%) · 100–200: 24/213 (11%) · 200–400: 12/118 (10%) · 400–∞: 55/459 (12%)
  vol     $0K–$10K: 48/714 (7%) · $10K–$30K: 22/258 (9%) · $30K–$60K: 12/116 (10%) · $60K–$120K: 10/53 (19%) · $120K–∞: 28/238 (12%)
  fees    0–1: 72/698 (10%) · 1–2: 2/11 (18%) · 2–5: 2/17 (12%) · 5–10: 1/17 (6%) · 10–∞: 3/16 (19%)
  top10   0%–10%: 63/827 (8%) · 10%–16%: 24/123 (20%) · 16%–23%: 6/96 (6%) · 23%–30%: 7/72 (10%) · 30%–35%: 2/13 (15%) · 35%–∞: 18/236 (8%)
  bund    0%–5%: 55/572 (10%) · 5%–10%: 6/55 (11%) · 10%–20%: 8/42 (19%) · 20%–30%: 5/35 (14%) · 30%–45%: 4/44 (9%) · 45%–∞: 2/11 (18%)
  snip    0%–0.1%: 36/370 (10%) · 0.1%–2%: 14/119 (12%) · 2%–5%: 6/108 (6%) · 5%–15%: 15/122 (12%) · 15%–∞: 9/40 (23%)
  ins     0%–0.1%: 59/535 (11%) · 0.1%–1%: 3/39 (8%) · 1%–∞: 18/185 (10%)
  phish   0%–1%: 43/449 (10%) · 1%–5%: 22/205 (11%) · 5%–9%: 7/60 (12%) · 9%–∞: 8/45 (18%)

-- 15-minute look --
  mc      $8K–$15K: 22/464 (5%) · $15K–$30K: 24/326 (7%) · $30K–$60K: 29/231 (13%) · $60K–$100K: 39/117 (33%)
  holders 0–50: 8/365 (2%) · 50–100: 4/57 (7%) · 100–200: 27/209 (13%) · 200–400: 14/92 (15%) · 400–∞: 61/415 (15%)
  vol     $0K–$10K: 30/525 (6%) · $10K–$30K: 29/190 (15%) · $30K–$60K: 14/172 (8%) · $60K–$120K: 8/56 (14%) · $120K–∞: 33/195 (17%)
  fees    0–1: 67/573 (12%) · 1–2: 1/9 (11%) · 2–5: 1/18 (6%) · 5–10: 4/12 (33%) · 10–∞: 2/15 (13%)
  top10   0%–10%: 63/620 (10%) · 10%–16%: 19/122 (16%) · 16%–23%: 11/91 (12%) · 23%–30%: 5/62 (8%) · 30%–35%: 4/14 (29%) · 35%–∞: 12/222 (5%)
  bund    0%–5%: 48/460 (10%) · 5%–10%: 7/45 (16%) · 10%–20%: 13/49 (27%) · 20%–30%: 3/32 (9%) · 30%–45%: 3/29 (10%) · 45%–∞: 1/12 (8%)
  snip    0%–0.1%: 28/295 (9%) · 0.1%–2%: 21/129 (16%) · 2%–5%: 3/79 (4%) · 5%–15%: 17/91 (19%) · 15%–∞: 6/33 (18%)
  ins     0%–0.1%: 61/498 (12%) · 0.1%–1%: 2/30 (7%) · 1%–∞: 12/99 (12%)
  phish   0%–1%: 43/414 (10%) · 1%–5%: 22/153 (14%) · 5%–9%: 4/27 (15%) · 9%–∞: 6/33 (18%)

-- 20-minute look --
  mc      $8K–$15K: 12/367 (3%) · $15K–$30K: 23/288 (8%) · $30K–$60K: 28/174 (16%) · $60K–$100K: 34/104 (33%)
  holders 0–50: 4/351 (1%) · 50–100: 2/29 (7%) · 100–200: 16/108 (15%) · 200–400: 16/77 (21%) · 400–∞: 59/368 (16%)
  vol     $0K–$10K: 18/406 (4%) · $10K–$30K: 23/146 (16%) · $30K–$60K: 13/115 (11%) · $60K–$120K: 10/96 (10%) · $120K–∞: 33/170 (19%)
  fees    0–1: 62/463 (13%) · 1–2: 1/6 (17%) · 2–5: 2/14 (14%) · 5–10: 2/13 (15%) · 10–∞: 3/16 (19%)
  top10   0%–10%: 52/444 (12%) · 10%–16%: 18/140 (13%) · 16%–23%: 11/76 (14%) · 23%–30%: 5/52 (10%) · 30%–35%: 2/8 (25%) · 35%–∞: 9/208 (4%)
  bund    0%–5%: 41/357 (11%) · 5%–10%: 9/41 (22%) · 10%–20%: 13/48 (27%) · 20%–30%: 5/34 (15%) · 30%–45%: 1/20 (5%) · 45%–∞: 1/12 (8%)
  snip    0%–0.1%: 30/276 (11%) · 0.1%–2%: 17/89 (19%) · 2%–5%: 3/55 (5%) · 5%–15%: 14/65 (22%) · 15%–∞: 6/27 (22%)
  ins     0%–0.1%: 61/438 (14%) · 0.1%–1%: 2/26 (8%) · 1%–∞: 7/48 (15%)
  phish   0%–1%: 42/355 (12%) · 1%–5%: 21/113 (19%) · 5%–9%: 6/27 (22%) · 9%–∞: 1/17 (6%)


### Reading of report 1
- 302 of 24,988 new coins measured reached $100K within 6 h (1.2%); only 8 were bought by a NEW book. 159 of the 302 (53%) were ALREADY at $100K by the 5-minute look — no look at 5+ minutes can catch them.
- Of the 143 catchable runners: market cap is the strongest sign (at any look, $60K–$100K → 33–35% go on to $100K; $30K–$60K → 8–16%; $8K–$15K → 2–5%) — but from $60K, reaching $100K is only +67%.
- Bundlers 10–20% stand out at every look: 26–28% reach $100K (5, 15, 20 min; 19% at 10 min) against ~10% for all catchable coins — small bands (31–49 coins). Top 10 10–16% at 5/10 min: 17–20%. Top 10 ≥35%: 4–8% (avoid). Holders under 50 at 15–20 min: 1–2%; 100+: 13–21%.
- Fees, insiders, snipers (lagging feed), phishing: no steady pattern; most young coins read ~0 fees/insiders.
- Runners vs the rest (medians, catchable): more holders (15 min: 464 vs 150), more volume ($28.7K vs $11.3K), higher MC ($39.8K vs $18.3K); top 10 / bundlers / insiders medians about the same.
- Caveat: "reached $100K" is not profit — this says which coins run, not where a buy would have made money.

## Report 2 — 3 Dec 19:32 → 4 Dec 07:32 UK
== $100K RUNNERS — last 12 h (03 Dec, 19:32 → 04 Dec, 07:32 UK) ==
new coins measured: 25534 · reached $100K within 6 h of creation: 310 (1.2%) · of them bought by a NEW book: 6
(runners recorded in this window, incl. coins not measured by the looks: 313)

already at/over $100K by the 5-minute look: 148 of 310 runners (too fast for any look)

== MEDIANS: runners vs the rest, per look (catchable coins only: MC $8K–$100K, not yet at $100K) ==
5 min — runners (146): MC $28.2K · holders 174 · vol $11.0K · fees 0.0 · top 10 8.0% · bund 0.0% · snip* 0.0% · ins 0.0%
        rest (1555): MC $19.8K · holders 107 · vol $5.8K · fees 0.0 · top 10 6.8% · bund 0.0% · snip* 0.3% · ins 0.0%
10 min — runners (138): MC $27.7K · holders 206 · vol $15.3K · fees 0.0 · top 10 8.8% · bund 0.0% · snip* 0.0% · ins 0.0%
         rest (1337): MC $20.8K · holders 100 · vol $7.6K · fees 0.0 · top 10 7.5% · bund 0.0% · snip* 0.1% · ins 0.0%
15 min — runners (116): MC $44.6K · holders 486 · vol $30.6K · fees 0.0 · top 10 10.0% · bund 0.1% · snip* 0.1% · ins 0.0%
         rest (1030): MC $18.5K · holders 116 · vol $8.6K · fees 0.0 · top 10 9.5% · bund 0.0% · snip* 0.1% · ins 0.0%
20 min — runners (96): MC $45.7K · holders 1,003 · vol $45.9K · fees 0.0 · top 10 11.6% · bund 2.8% · snip* 0.0% · ins 0.0%
         rest (880): MC $18.4K · holders 95 · vol $7.4K · fees 0.0 · top 10 10.8% · bund 0.0% · snip* 0.0% · ins 0.0%

== RUNNER RATE BY BAND (catchable coins only; runners/coins in band) ==

-- 5-minute look --
  mc      $8K–$15K: 23/530 (4%) · $15K–$30K: 54/749 (7%) · $30K–$60K: 31/304 (10%) · $60K–$100K: 38/118 (32%)
  holders 0–50: 14/499 (3%) · 50–100: 38/296 (13%) · 100–200: 30/277 (11%) · 200–400: 30/257 (12%) · 400–∞: 34/371 (9%)
  vol     $0K–$10K: 71/938 (8%) · $10K–$30K: 28/365 (8%) · $30K–$60K: 10/97 (10%) · $60K–$120K: 7/74 (9%) · $120K–∞: 30/227 (13%)
  fees    0–1: 102/949 (11%) · 1–2: 2/8 (25%) · 2–5: 0/33 (0%) · 5–10: 3/26 (12%) · 10–∞: 1/8 (13%)
  top10   0%–10%: 91/1063 (9%) · 10%–16%: 20/104 (19%) · 16%–23%: 14/121 (12%) · 23%–30%: 6/72 (8%) · 30%–35%: 0/17 (0%) · 35%–∞: 15/300 (5%)
  bund    0%–5%: 74/821 (9%) · 5%–10%: 3/47 (6%) · 10%–20%: 14/41 (34%) · 20%–30%: 4/27 (15%) · 30%–45%: 4/47 (9%) · 45%–∞: 9/41 (22%)
  snip    0%–0.1%: 61/480 (13%) · 0.1%–2%: 11/161 (7%) · 2%–5%: 9/155 (6%) · 5%–15%: 14/139 (10%) · 15%–∞: 13/89 (15%)
  ins     0%–0.1%: 63/691 (9%) · 0.1%–1%: 6/55 (11%) · 1%–∞: 39/278 (14%)
  phish   0%–1%: 40/611 (7%) · 1%–5%: 49/261 (19%) · 5%–9%: 16/107 (15%) · 9%–∞: 3/45 (7%)

-- 10-minute look --
  mc      $8K–$15K: 26/482 (5%) · $15K–$30K: 50/603 (8%) · $30K–$60K: 26/284 (9%) · $60K–$100K: 36/106 (34%)
  holders 0–50: 12/474 (3%) · 50–100: 24/225 (11%) · 100–200: 33/220 (15%) · 200–400: 11/105 (10%) · 400–∞: 58/450 (13%)
  vol     $0K–$10K: 55/783 (7%) · $10K–$30K: 33/283 (12%) · $30K–$60K: 8/141 (6%) · $60K–$120K: 9/64 (14%) · $120K–∞: 33/204 (16%)
  fees    0–1: 102/824 (12%) · 1–2: 3/10 (30%) · 2–5: 0/17 (0%) · 5–10: 1/18 (6%) · 10–∞: 1/19 (5%)
  top10   0%–10%: 78/874 (9%) · 10%–16%: 28/136 (21%) · 16%–23%: 11/102 (11%) · 23%–30%: 8/63 (13%) · 30%–35%: 3/16 (19%) · 35%–∞: 10/266 (4%)
  bund    0%–5%: 66/688 (10%) · 5%–10%: 12/57 (21%) · 10%–20%: 12/51 (24%) · 20%–30%: 4/31 (13%) · 30%–45%: 8/41 (20%) · 45%–∞: 5/20 (25%)
  snip    0%–0.1%: 56/433 (13%) · 0.1%–2%: 16/177 (9%) · 2%–5%: 11/136 (8%) · 5%–15%: 15/103 (15%) · 15%–∞: 9/39 (23%)
  ins     0%–0.1%: 69/606 (11%) · 0.1%–1%: 2/37 (5%) · 1%–∞: 36/245 (15%)
  phish   0%–1%: 40/506 (8%) · 1%–5%: 45/237 (19%) · 5%–9%: 15/106 (14%) · 9%–∞: 7/39 (18%)

-- 15-minute look --
  mc      $8K–$15K: 15/424 (4%) · $15K–$30K: 27/389 (7%) · $30K–$60K: 28/227 (12%) · $60K–$100K: 46/106 (43%)
  holders 0–50: 5/429 (1%) · 50–100: 9/59 (15%) · 100–200: 28/185 (15%) · 200–400: 10/78 (13%) · 400–∞: 64/394 (16%)
  vol     $0K–$10K: 30/563 (5%) · $10K–$30K: 27/169 (16%) · $30K–$60K: 14/189 (7%) · $60K–$120K: 11/65 (17%) · $120K–∞: 34/160 (21%)
  fees    0–1: 89/626 (14%) · 1–2: 3/11 (27%) · 2–5: 1/16 (6%) · 5–10: 0/7 (0%) · 10–∞: 2/19 (11%)
  top10   0%–10%: 58/588 (10%) · 10%–16%: 23/141 (16%) · 16%–23%: 17/87 (20%) · 23%–30%: 5/57 (9%) · 30%–35%: 3/16 (19%) · 35%–∞: 10/245 (4%)
  bund    0%–5%: 57/526 (11%) · 5%–10%: 10/43 (23%) · 10%–20%: 12/45 (27%) · 20%–30%: 5/28 (18%) · 30%–45%: 6/22 (27%) · 45%–∞: 5/15 (33%)
  snip    0%–0.1%: 48/349 (14%) · 0.1%–2%: 18/156 (12%) · 2%–5%: 7/79 (9%) · 5%–15%: 13/67 (19%) · 15%–∞: 9/28 (32%)
  ins     0%–0.1%: 72/535 (13%) · 0.1%–1%: 2/37 (5%) · 1%–∞: 21/107 (20%)
  phish   0%–1%: 38/450 (8%) · 1%–5%: 38/150 (25%) · 5%–9%: 10/47 (21%) · 9%–∞: 9/32 (28%)

-- 20-minute look --
  mc      $8K–$15K: 7/353 (2%) · $15K–$30K: 25/332 (8%) · $30K–$60K: 21/188 (11%) · $60K–$100K: 43/103 (42%)
  holders 0–50: 3/413 (1%) · 50–100: 5/38 (13%) · 100–200: 16/117 (14%) · 200–400: 15/79 (19%) · 400–∞: 57/328 (17%)
  vol     $0K–$10K: 15/480 (3%) · $10K–$30K: 24/137 (18%) · $30K–$60K: 18/121 (15%) · $60K–$120K: 7/108 (6%) · $120K–∞: 32/130 (25%)
  fees    0–1: 73/530 (14%) · 1–2: 1/8 (13%) · 2–5: 2/15 (13%) · 5–10: 0/8 (0%) · 10–∞: 2/17 (12%)
  top10   0%–10%: 42/448 (9%) · 10%–16%: 21/137 (15%) · 16%–23%: 17/71 (24%) · 23%–30%: 2/47 (4%) · 30%–35%: 3/14 (21%) · 35%–∞: 11/244 (5%)
  bund    0%–5%: 43/439 (10%) · 5%–10%: 8/36 (22%) · 10%–20%: 14/45 (31%) · 20%–30%: 4/22 (18%) · 30%–45%: 4/19 (21%) · 45%–∞: 5/17 (29%)
  snip    0%–0.1%: 42/321 (13%) · 0.1%–2%: 12/115 (10%) · 2%–5%: 7/65 (11%) · 5%–15%: 10/51 (20%) · 15%–∞: 7/26 (27%)
  ins     0%–0.1%: 63/479 (13%) · 0.1%–1%: 1/32 (3%) · 1%–∞: 14/67 (21%)
  phish   0%–1%: 37/405 (9%) · 1%–5%: 23/104 (22%) · 5%–9%: 9/27 (33%) · 9%–∞: 9/42 (21%)

### Reading
- 310 of 25,534 new coins measured reached $100K within 6 h (1.2%, same as report 1's 302 of 24,988). 148 (48%) were already at $100K by the 5-minute look (report 1: 159, 53%). The NEW books bought 6 of the 310 (report 1: 8): ELON and HOPE (all five NEW books), OPCAT (NEW-5M, NEW-5M-EASY), Jesus and HILLHOUSE (NEW-5M-EASY), Jordglob (NEW-20M). Median runner peak $185K. Note: this window starts 27 min before report 1's end, so 12 coins are in both CSVs.
- Base runner rate among catchable coins: 8.6% at 5 min, 9.4% at 10, 10.1% at 15, 9.8% at 20.
- Highest bands per look (≥20 coins): 5 min — MC $60K–$100K 32% (118), bundlers 10–20% 34% (41), bundlers 45%+ 22% (41), top 10 10–16% 19% (104). 10 min — MC $60K–$100K 34% (106), bundlers 45%+ 25% (20), bundlers 10–20% 24% (51), snipers 15%+ 23% (39), top 10 10–16% 21% (136). 15 min — MC $60K–$100K 43% (106), snipers 15%+ 32% (28), phishing 9%+ 28% (32), bundlers 10–20% 27% (45), bundlers 30–45% 27% (22). 20 min — MC $60K–$100K 42% (103), phishing 5–9% 33% (27), bundlers 10–20% 31% (45), snipers 15%+ 27% (26), volume $120K+ 25% (130), top 10 16–23% 24% (71).
- Up against report 1: MC $60K–$100K at 15/20 min (33% → 43% / 42%); top 10 16–23% at 15/20 min (12% → 20%, 14% → 24%); bundlers 5–10% at 10/15 min (11% → 21%, 16% → 23%); insiders 1%+ at every look (10–15% → 14–21%); phishing 1–5% (11–19% → 19–25%); volume $120K+ (8–19% → 13–25%); holders 50–100 at 5 min (8% → 13%); snipers 0–0.1% at 5 min (7% → 13%).
- Down: nothing large; holders 200–400 at 15 min 15% → 13%, volume $60K–$120K at 20 min 10% → 6%.
- Steady in both reports: bundlers 10–20% at every look (R1 26/19/27/27%, R2 34/24/27/31%, 41–51 coins each); top 10 10–16% at 5/10 min (R1 17/20%, R2 19/21%); top 10 35%+ is poor at every look (4–8% both times); holders under 50 at 15–20 min 1–2% both times; MC $8K–$15K 2–5% both times; runners carry about 2–4x the median holders and volume of the rest by 15 min (R2: 486 vs 116 holders, $30.6K vs $8.6K volume); fees read ~0 on most young coins, so fees bands stay small and unsteady.
- Caveat: "reached $100K" is not profit — from $60K the move to $100K is only +67%, and this says which coins run, not where a buy would have made money.

## Report 3 — 4 Dec 07:32 → 19:32 UK
== $100K RUNNERS — last 12 h (04 Dec, 07:32 → 04 Dec, 19:32 UK) ==
new coins measured: 22416 · reached $100K within 6 h of creation: 274 (1.2%) · of them bought by a NEW book: 6
(runners recorded in this window, incl. coins not measured by the looks: 278)

already at/over $100K by the 5-minute look: 138 of 274 runners (too fast for any look)

== MEDIANS: runners vs the rest, per look (catchable coins only: MC $8K–$100K, not yet at $100K) ==
5 min — runners (110): MC $30.0K · holders 174 · vol $10.4K · fees 0.0 · top 10 7.7% · bund 0.0% · snip* 0.0% · ins 0.0%
        rest (1361): MC $20.6K · holders 157 · vol $10.6K · fees 0.0 · top 10 7.4% · bund 0.0% · snip* 0.6% · ins 0.0%
10 min — runners (105): MC $27.2K · holders 215 · vol $14.4K · fees 0.0 · top 10 8.5% · bund 0.0% · snip* 0.0% · ins 0.0%
         rest (1114): MC $22.2K · holders 141 · vol $9.8K · fees 0.0 · top 10 8.3% · bund 0.0% · snip* 0.4% · ins 0.0%
15 min — runners (94): MC $40.3K · holders 754 · vol $24.0K · fees 0.0 · top 10 9.8% · bund 0.3% · snip* 0.0% · ins 0.0%
         rest (860): MC $21.0K · holders 162 · vol $13.1K · fees 0.0 · top 10 9.2% · bund 0.0% · snip* 0.4% · ins 0.0%
20 min — runners (85): MC $38.4K · holders 997 · vol $43.1K · fees 0.0 · top 10 11.2% · bund 0.3% · snip* 0.0% · ins 0.0%
         rest (724): MC $21.7K · holders 165 · vol $17.2K · fees 0.0 · top 10 10.4% · bund 0.0% · snip* 0.0% · ins 0.0%

== RUNNER RATE BY BAND (catchable coins only; runners/coins in band) ==

-- 5-minute look --
  mc      $8K–$15K: 19/433 (4%) · $15K–$30K: 37/651 (6%) · $30K–$60K: 27/316 (9%) · $60K–$100K: 27/71 (38%)
  holders 0–50: 13/329 (4%) · 50–100: 20/212 (9%) · 100–200: 29/287 (10%) · 200–400: 22/293 (8%) · 400–∞: 26/350 (7%)
  vol     $0K–$10K: 54/716 (8%) · $10K–$30K: 23/334 (7%) · $30K–$60K: 5/96 (5%) · $60K–$120K: 4/64 (6%) · $120K–∞: 24/261 (9%)
  fees    0–1: 60/646 (9%) · 1–2: 0/6 (0%) · 2–5: 1/29 (3%) · 5–10: 0/18 (0%) · 10–∞: 1/5 (20%)
  top10   0%–10%: 68/940 (7%) · 10%–16%: 17/96 (18%) · 16%–23%: 9/132 (7%) · 23%–30%: 2/63 (3%) · 30%–35%: 0/7 (0%) · 35%–∞: 14/230 (6%)
  bund    0%–5%: 47/549 (9%) · 5%–10%: 2/25 (8%) · 10%–20%: 8/39 (21%) · 20%–30%: 1/22 (5%) · 30%–45%: 2/35 (6%) · 45%–∞: 2/34 (6%)
  snip    0%–0.1%: 42/339 (12%) · 0.1%–2%: 1/91 (1%) · 2%–5%: 5/92 (5%) · 5%–15%: 9/126 (7%) · 15%–∞: 5/56 (9%)
  ins     0%–0.1%: 40/512 (8%) · 0.1%–1%: 4/34 (12%) · 1%–∞: 18/158 (11%)
  phish   0%–1%: 31/446 (7%) · 1%–5%: 22/154 (14%) · 5%–9%: 5/70 (7%) · 9%–∞: 4/34 (12%)

-- 10-minute look --
  mc      $8K–$15K: 16/353 (5%) · $15K–$30K: 43/523 (8%) · $30K–$60K: 26/290 (9%) · $60K–$100K: 20/53 (38%)
  holders 0–50: 11/299 (4%) · 50–100: 18/170 (11%) · 100–200: 21/214 (10%) · 200–400: 8/104 (8%) · 400–∞: 47/432 (11%)
  vol     $0K–$10K: 45/604 (7%) · $10K–$30K: 25/261 (10%) · $30K–$60K: 4/92 (4%) · $60K–$120K: 7/49 (14%) · $120K–∞: 24/213 (11%)
  fees    0–1: 65/540 (12%) · 1–2: 1/6 (17%) · 2–5: 2/16 (13%) · 5–10: 0/20 (0%) · 10–∞: 1/10 (10%)
  top10   0%–10%: 59/737 (8%) · 10%–16%: 22/124 (18%) · 16%–23%: 10/100 (10%) · 23%–30%: 4/57 (7%) · 30%–35%: 0/9 (0%) · 35%–∞: 10/190 (5%)
  bund    0%–5%: 47/438 (11%) · 5%–10%: 4/30 (13%) · 10%–20%: 11/55 (20%) · 20%–30%: 1/20 (5%) · 30%–45%: 2/33 (6%) · 45%–∞: 4/16 (25%)
  snip    0%–0.1%: 37/286 (13%) · 0.1%–2%: 11/98 (11%) · 2%–5%: 10/96 (10%) · 5%–15%: 7/84 (8%) · 15%–∞: 4/28 (14%)
  ins     0%–0.1%: 48/428 (11%) · 0.1%–1%: 1/29 (3%) · 1%–∞: 20/135 (15%)
  phish   0%–1%: 30/348 (9%) · 1%–5%: 28/158 (18%) · 5%–9%: 7/57 (12%) · 9%–∞: 4/29 (14%)

-- 15-minute look --
  mc      $8K–$15K: 9/302 (3%) · $15K–$30K: 27/324 (8%) · $30K–$60K: 30/250 (12%) · $60K–$100K: 28/78 (36%)
  holders 0–50: 4/271 (1%) · 50–100: 4/59 (7%) · 100–200: 26/160 (16%) · 200–400: 8/79 (10%) · 400–∞: 52/385 (14%)
  vol     $0K–$10K: 26/407 (6%) · $10K–$30K: 23/171 (13%) · $30K–$60K: 16/170 (9%) · $60K–$120K: 3/48 (6%) · $120K–∞: 26/158 (16%)
  fees    0–1: 54/429 (13%) · 1–2: 0/7 (0%) · 2–5: 0/11 (0%) · 5–10: 2/6 (33%) · 10–∞: 1/13 (8%)
  top10   0%–10%: 49/514 (10%) · 10%–16%: 25/135 (19%) · 16%–23%: 11/82 (13%) · 23%–30%: 2/43 (5%) · 30%–35%: 0/7 (0%) · 35%–∞: 7/167 (4%)
  bund    0%–5%: 33/345 (10%) · 5%–10%: 4/26 (15%) · 10%–20%: 13/48 (27%) · 20%–30%: 2/15 (13%) · 30%–45%: 3/19 (16%) · 45%–∞: 2/13 (15%)
  snip    0%–0.1%: 32/226 (14%) · 0.1%–2%: 10/108 (9%) · 2%–5%: 7/66 (11%) · 5%–15%: 6/41 (15%) · 15%–∞: 2/25 (8%)
  ins     0%–0.1%: 45/371 (12%) · 0.1%–1%: 1/26 (4%) · 1%–∞: 11/69 (16%)
  phish   0%–1%: 25/303 (8%) · 1%–5%: 23/113 (20%) · 5%–9%: 4/27 (15%) · 9%–∞: 5/23 (22%)

-- 20-minute look --
  mc      $8K–$15K: 6/244 (2%) · $15K–$30K: 31/286 (11%) · $30K–$60K: 17/205 (8%) · $60K–$100K: 31/74 (42%)
  holders 0–50: 4/264 (2%) · 50–100: 5/35 (14%) · 100–200: 15/108 (14%) · 200–400: 11/71 (15%) · 400–∞: 50/331 (15%)
  vol     $0K–$10K: 18/332 (5%) · $10K–$30K: 21/139 (15%) · $30K–$60K: 14/127 (11%) · $60K–$120K: 6/79 (8%) · $120K–∞: 26/132 (20%)
  fees    0–1: 50/346 (14%) · 1–2: 0/4 (0%) · 2–5: 0/12 (0%) · 5–10: 2/10 (20%) · 10–∞: 1/16 (6%)
  top10   0%–10%: 35/384 (9%) · 10%–16%: 22/133 (17%) · 16%–23%: 16/72 (22%) · 23%–30%: 3/47 (6%) · 30%–35%: 0/9 (0%) · 35%–∞: 9/162 (6%)
  bund    0%–5%: 32/276 (12%) · 5%–10%: 3/19 (16%) · 10%–20%: 9/42 (21%) · 20%–30%: 6/23 (26%) · 30%–45%: 1/16 (6%) · 45%–∞: 2/12 (17%)
  snip    0%–0.1%: 32/212 (15%) · 0.1%–2%: 9/86 (10%) · 2%–5%: 4/47 (9%) · 5%–15%: 6/29 (21%) · 15%–∞: 2/14 (14%)
  ins     0%–0.1%: 45/321 (14%) · 0.1%–1%: 1/24 (4%) · 1%–∞: 7/43 (16%)
  phish   0%–1%: 30/250 (12%) · 1%–5%: 14/87 (16%) · 5%–9%: 4/26 (15%) · 9%–∞: 5/25 (20%)

### Reading
- 274 of 22,416 new coins measured reached $100K within 6 h (1.2% — the same rate for the third report running; R1 302, R2 310). 138 (50%) were already at $100K by the 5-minute look (R1 53%, R2 48%). Bought by the bot's books: 6 — WINNER (all five NEW books), FALCON (NEW-5M-EASY, NEW-10M, NEW-15M, NEW-20M), CHAIN and Suzy (NEW-FOUND), JAGENT and Galactic (MID15-30). So the core NEW-5M/10M/15M/20M books caught 2 of 274. Median runner peak $165K. No coin overlaps with report 2's CSV.
- Base runner rate among catchable coins: 7.5% at 5 min, 8.6% at 10, 9.9% at 15, 10.5% at 20.
- Highest bands per look (≥20 coins): 5 min — MC $60K–$100K 38% (71), bundlers 10–20% 21% (39), top 10 10–16% 18% (96), phishing 1–5% 14% (154). 10 min — MC $60K–$100K 38% (53), bundlers 10–20% 20% (55), top 10 10–16% 18% (124), phishing 1–5% 18% (158), insiders 1%+ 15% (135). 15 min — MC $60K–$100K 36% (78), bundlers 10–20% 27% (48), phishing 9%+ 22% (23), phishing 1–5% 20% (113), top 10 10–16% 19% (135), holders 100–200 16% (160). 20 min — MC $60K–$100K 42% (74), bundlers 20–30% 26% (23), top 10 16–23% 22% (72), snipers 5–15% 21% (29), bundlers 10–20% 21% (42), volume $120K+ 20% (132).
- Up against report 2: MC $60K–$100K at 5/10 min (32% → 38%, 34% → 38%); top 10 10–16% at 15 min (16% → 19%); bundlers 20–30% at 20 min (18% → 26%, small band).
- Down against report 2: snipers 15%+ (10 min 23% → 14%, 15 min 32% → 8%, 20 min 27% → 14%) — last report's sniper signal did not hold; phishing 5–9% at 20 min 33% → 15%; bundlers 30–45% at 15 min 27% → 16%; MC $60K–$100K at 15 min 43% → 36%; holders 50–100 at 5 min 13% → 9%; volume $120K+ at 20 min 25% → 20%; bundlers 10–20% at 5 min 34% → 21%.
- At the 5-minute look runners barely differ from the rest except by MC: median holders 174 vs 157, volume $10.4K vs $10.6K. By 15 min they separate: holders 754 vs 162, volume $24.0K vs $13.1K, MC $40.3K vs $21.0K.
- Steady in all three reports: bundlers 10–20% at every look (R1 26/19/27/27%, R2 34/24/27/31%, R3 21/20/27/21% — about 2–3x the base rate, 39–55 coins each); top 10 10–16% at 5/10/15 min (R1 17/20/16%, R2 19/21/16%, R3 18/18/19%); phishing 1–5% above base at every look (11–25%); MC $60K–$100K 32–43% and MC $8K–$15K 2–5%; top 10 35%+ poor at every look (4–8%); holders under 50 at 15–20 min 1–2%; fees read ~0 on most young coins, so fee bands stay small and unsteady.
- Caveat: "reached $100K" is not profit — from $60K the move to $100K is only +67%, and this says which coins run, not where a buy would have made money.

## Report 4 — 4 Dec 19:33 → 5 Dec 07:33 UK
== $100K RUNNERS — last 12 h (04 Dec, 19:33 → 05 Dec, 07:33 UK) ==
new coins measured: 24769 · reached $100K within 6 h of creation: 256 (1.0%) · of them bought by a NEW book: 9
(runners recorded in this window, incl. coins not measured by the looks: 257)

already at/over $100K by the 5-minute look: 123 of 256 runners (too fast for any look)

== MEDIANS: runners vs the rest, per look (catchable coins only: MC $8K–$100K, not yet at $100K) ==
5 min — runners (103): MC $26.0K · holders 118 · vol $5.9K · fees 0.0 · top 10 5.8% · bund 14.2% · snip* 0.0% · ins 0.0%
        rest (1195): MC $17.1K · holders 120 · vol $8.4K · fees 0.0 · top 10 8.1% · bund 3.2% · snip* 3.2% · ins 0.0%
10 min — runners (91): MC $29.3K · holders 284 · vol $13.1K · fees 0.0 · top 10 7.4% · bund 15.4% · snip* 0.0% · ins 0.0%
         rest (986): MC $18.5K · holders 123 · vol $8.9K · fees 0.0 · top 10 9.2% · bund 11.3% · snip* 1.7% · ins 0.0%
15 min — runners (79): MC $42.0K · holders 787 · vol $20.4K · fees 0.0 · top 10 8.9% · bund 13.3% · snip* 0.0% · ins 0.0%
         rest (787): MC $18.1K · holders 150 · vol $12.1K · fees 0.0 · top 10 11.8% · bund 10.7% · snip* 0.5% · ins 0.0%
20 min — runners (67): MC $44.1K · holders 1,086 · vol $40.6K · fees 0.0 · top 10 9.9% · bund 17.7% · snip* 0.0% · ins 0.0%
         rest (665): MC $18.4K · holders 156 · vol $16.0K · fees 0.0 · top 10 16.6% · bund 16.5% · snip* 0.2% · ins 0.0%

== RUNNER RATE BY BAND (catchable coins only; runners/coins in band) ==

-- 5-minute look --
  mc      $8K–$15K: 12/497 (2%) · $15K–$30K: 45/535 (8%) · $30K–$60K: 23/201 (11%) · $60K–$100K: 23/65 (35%)
  holders 0–50: 13/334 (4%) · 50–100: 28/222 (13%) · 100–200: 21/252 (8%) · 200–400: 18/202 (9%) · 400–∞: 23/288 (8%)
  vol     $0K–$10K: 63/711 (9%) · $10K–$30K: 16/266 (6%) · $30K–$60K: 7/85 (8%) · $60K–$120K: 4/89 (4%) · $120K–∞: 13/147 (9%)
  fees    0–1: 12/104 (12%) · 1–2: 0/1 (0%) · 2–5: 0/6 (0%) · 5–10: 2/23 (9%) · 10–∞: 2/12 (17%)
  top10   0%–10%: 68/752 (9%) · 10%–16%: 7/78 (9%) · 16%–23%: 6/111 (5%) · 23%–30%: 5/57 (9%) · 30%–35%: 0/9 (0%) · 35%–∞: 17/284 (6%)
  bund    0%–5%: 7/78 (9%) · 5%–10%: 0/6 (0%) · 10%–20%: 4/13 (31%) · 20%–30%: 1/7 (14%) · 30%–45%: 1/22 (5%) · 45%–∞: 3/20 (15%)
  snip    0%–0.1%: 9/52 (17%) · 0.1%–2%: 1/21 (5%) · 2%–5%: 2/20 (10%) · 5%–15%: 2/33 (6%) · 15%–∞: 2/20 (10%)
  ins     0%–0.1%: 10/98 (10%) · 0.1%–1%: 0/11 (0%) · 1%–∞: 6/37 (16%)
  phish   0%–1%: 4/66 (6%) · 1%–5%: 5/46 (11%) · 5%–9%: 2/18 (11%) · 9%–∞: 5/16 (31%)

-- 10-minute look --
  mc      $8K–$15K: 11/367 (3%) · $15K–$30K: 38/488 (8%) · $30K–$60K: 22/168 (13%) · $60K–$100K: 20/54 (37%)
  holders 0–50: 6/300 (2%) · 50–100: 14/109 (13%) · 100–200: 22/220 (10%) · 200–400: 8/87 (9%) · 400–∞: 41/361 (11%)
  vol     $0K–$10K: 41/549 (7%) · $10K–$30K: 23/227 (10%) · $30K–$60K: 5/90 (6%) · $60K–$120K: 7/53 (13%) · $120K–∞: 15/158 (9%)
  fees    0–1: 11/83 (13%) · 1–2: 0/2 (0%) · 2–5: 0/4 (0%) · 5–10: 1/11 (9%) · 10–∞: 0/17 (0%)
  top10   0%–10%: 56/573 (10%) · 10%–16%: 10/93 (11%) · 16%–23%: 6/82 (7%) · 23%–30%: 3/54 (6%) · 30%–35%: 3/11 (27%) · 35%–∞: 12/258 (5%)
  bund    0%–5%: 2/50 (4%) · 5%–10%: 1/5 (20%) · 10%–20%: 6/19 (32%) · 20%–30%: 1/16 (6%) · 30%–45%: 1/23 (4%) · 45%–∞: 1/4 (25%)
  snip    0%–0.1%: 8/50 (16%) · 0.1%–2%: 2/17 (12%) · 2%–5%: 1/15 (7%) · 5%–15%: 1/27 (4%) · 15%–∞: 0/8 (0%)
  ins     0%–0.1%: 10/88 (11%) · 0.1%–1%: 0/7 (0%) · 1%–∞: 2/22 (9%)
  phish   0%–1%: 5/57 (9%) · 1%–5%: 4/39 (10%) · 5%–9%: 2/11 (18%) · 9%–∞: 1/10 (10%)

-- 15-minute look --
  mc      $8K–$15K: 13/307 (4%) · $15K–$30K: 20/366 (5%) · $30K–$60K: 24/140 (17%) · $60K–$100K: 22/53 (42%)
  holders 0–50: 2/252 (1%) · 50–100: 5/62 (8%) · 100–200: 17/148 (11%) · 200–400: 6/61 (10%) · 400–∞: 49/343 (14%)
  vol     $0K–$10K: 29/396 (7%) · $10K–$30K: 17/148 (11%) · $30K–$60K: 9/136 (7%) · $60K–$120K: 6/51 (12%) · $120K–∞: 18/135 (13%)
  fees    0–1: 11/69 (16%) · 5–10: 0/1 (0%) · 10–∞: 1/18 (6%)
  top10   0%–10%: 43/378 (11%) · 10%–16%: 10/106 (9%) · 16%–23%: 11/71 (15%) · 23%–30%: 4/53 (8%) · 30%–35%: 0/6 (0%) · 35%–∞: 11/247 (4%)
  bund    0%–5%: 4/38 (11%) · 5%–10%: 1/5 (20%) · 10%–20%: 5/17 (29%) · 20%–30%: 1/15 (7%) · 30%–45%: 1/10 (10%) · 45%–∞: 0/3 (0%)
  snip    0%–0.1%: 8/42 (19%) · 0.1%–2%: 2/19 (11%) · 2%–5%: 1/7 (14%) · 5%–15%: 0/15 (0%) · 15%–∞: 1/5 (20%)
  ins     0%–0.1%: 10/68 (15%) · 0.1%–1%: 0/1 (0%) · 1%–∞: 2/19 (11%)
  phish   0%–1%: 4/37 (11%) · 1%–5%: 7/35 (20%) · 5%–9%: 1/12 (8%) · 9%–∞: 0/4 (0%)

-- 20-minute look --
  mc      $8K–$15K: 9/270 (3%) · $15K–$30K: 17/293 (6%) · $30K–$60K: 19/115 (17%) · $60K–$100K: 22/54 (41%)
  holders 0–50: 1/244 (0%) · 50–100: 0/36 (0%) · 100–200: 13/106 (12%) · 200–400: 7/59 (12%) · 400–∞: 46/287 (16%)
  vol     $0K–$10K: 9/295 (3%) · $10K–$30K: 21/132 (16%) · $30K–$60K: 8/115 (7%) · $60K–$120K: 8/73 (11%) · $120K–∞: 21/117 (18%)
  fees    0–1: 10/47 (21%) · 2–5: 1/1 (100%) · 5–10: 0/2 (0%) · 10–∞: 2/21 (10%)
  top10   0%–10%: 34/276 (12%) · 10%–16%: 11/93 (12%) · 16%–23%: 10/69 (14%) · 23%–30%: 3/45 (7%) · 30%–35%: 0/7 (0%) · 35%–∞: 8/236 (3%)
  bund    0%–5%: 1/21 (5%) · 5%–10%: 0/2 (0%) · 10%–20%: 7/19 (37%) · 20%–30%: 3/21 (14%) · 30%–45%: 2/7 (29%) · 45%–∞: 0/1 (0%)
  snip    0%–0.1%: 9/36 (25%) · 0.1%–2%: 3/15 (20%) · 2%–5%: 1/5 (20%) · 5%–15%: 0/12 (0%) · 15%–∞: 0/3 (0%)
  ins     0%–0.1%: 12/60 (20%) · 0.1%–1%: 0/1 (0%) · 1%–∞: 1/10 (10%)
  phish   0%–1%: 4/23 (17%) · 1%–5%: 7/35 (20%) · 5%–9%: 2/9 (22%) · 9%–∞: 0/4 (0%)

### Reading
- 256 of 24,769 new coins measured reached $100K within 6 h (1.0% — the lowest of the four reports; R1–R3 were 1.2%). 123 (48%) were already at $100K by the 5-minute look (R1 53%, R2 48%, R3 50%). Median runner peak $318K (R1 $242K, R2 $186K, R3 $165K). No coin overlaps with report 3's CSV.
- Bought by the bot's books: 9. The core NEW books caught 7 — P=3N15, KINDELIA, BRO, bro and qCAT (NEW-5M and most other NEW books), Jesus (NEW-10M/15M/20M), SAFEMOON (NEW-20M only). Also safecoin (MID15-30) and Counterpar (TWEET-20K). R3: core NEW books caught 2.
- Base runner rate among catchable coins: 7.9% at 5 min, 8.4% at 10, 9.1% at 15, 9.2% at 20.
- DATA GAP: the safety fields (bundlers, snipers, insiders, phishing, fees) were filled for far fewer coins this window — at the 5-minute look the bundler bands hold 146 coins vs 704 in R3; fees were known for 13 of 98 catchable runners at 10 min (R3 71 of 107). Bands on those fields are thin this time, and the runner/rest medians now show bundlers 13–18% instead of 0.0%, so those medians are not comparable with R1–R3.
- Highest bands per look (≥20 coins): 5 min — MC $60K–$100K 35% (65), snipers 0–0.1% 17% (52), insiders 1%+ 16% (37), holders 50–100 13% (222). 10 min — MC $60K–$100K 37% (54), snipers 0–0.1% 16% (50), MC $30K–$60K 13% (168), volume $60K–$120K 13% (53), holders 50–100 13% (109). 15 min — MC $60K–$100K 42% (53), phishing 1–5% 20% (35), snipers 0–0.1% 19% (42), MC $30K–$60K 17% (140), top 10 16–23% 15% (71), holders 400+ 14% (343). 20 min — MC $60K–$100K 41% (54), snipers 0–0.1% 25% (36), phishing 1–5% 20% (35), insiders 0–0.1% 20% (60), volume $120K+ 18% (117), MC $30K–$60K 17% (115), holders 400+ 16% (287). Bundlers 10–20% was again the top non-MC band at every look (31/32/29/37%) but on only 13–19 coins, under the 20-coin bar.
- Up against report 3: MC $30K–$60K at 15/20 min (12% → 17%, 8% → 17%); snipers 0–0.1% at every look (12–15% → 16–25%, small bands); holders 50–100 at 5 min (9% → 13%); bundlers 10–20% at 10/20 min (20% → 32%, 21% → 37%, small).
- Down against report 3: top 10 10–16% lost its edge for the first time (5/10/15/20 min: 18/18/19/17% → 9/11/9/12%, 78–106 coins — now at the base rate); insiders 1%+ at 10 min 15% → 9%; phishing 1–5% at 5/10 min 14% → 11%, 18% → 10%; volume $120K+ at 10/15 min 11% → 9%, 16% → 13%; holders 50–100 at 20 min 14% → 0% (36 coins).
- Steady in all four reports: MC $60K–$100K 32–43% at every look; MC $8K–$15K 2–5%; bundlers 10–20% at every look (R4 31/32/29/37%, small this time); top 10 35%+ poor (3–8%); holders under 50 at 15–20 min 0–2%; holders 400+ at 15 min 14–16%; runners carry 3–7x the median holders of the rest by 15 min (R4 787 vs 150) and about 2x the volume by 20 min ($40.6K vs $16.0K).
- Caveat: "reached $100K" is not profit — from $60K the move to $100K is only +67%, and this says which coins run, not where a buy would have made money.

### Two-day check (reports 1–4) — which 10/15-minute bands pick runners in EVERY window
Test: band rate at least 1.5x that window's base rate in all four 12-hour windows (base 8.4–9.4% at 10 min, 9.1–10.1% at 15 min).
- MC $60K–$100K — 10 min 35/34/38/37% (311 coins pooled, 35%); 15 min 33/43/36/42% (354 pooled, 38%). Steady. Inside the NEW-10M MC rule (>$10K); NEW-15M/20M have no MC rule. Caveat: only +67% to reach $100K from here.
- Bundlers 10–20% — 10 min 19/24/20/32% (167 pooled, 22%); 15 min 27/27/27/29% (159 pooled, 27%). Steady, the strongest non-MC reading. NOT covered by any live NEW rule (no bundler condition). In every window almost all of these runners also passed the NEW-10M/15M MC, holders and volume floors (37 of 38 at 10 min, 42 of 44 at 15 min) — so the fee floor, not the other floors, is what keeps them out.
- Volume $60K–$120K at 10 min — 19/14/14/13% (219 pooled, 15%). Steady but weakening, only just over 1.5x in R3/R4. Inside the NEW-10M volume rule (≥$50K).
- Bundlers 5–10% at 15 min (16/23/15/20%, 119 pooled) and bundlers 45%+ at 10 min (18/25/25/25%, 51 pooled) also passed, but with 3–5 coins in R4 — too small to call steady.
- Dropped out: top 10 10–16% was steady in R1–R3 at 10 and 15 min (18–21%) but fell to the base rate in R4 (11%, 9%). It is half-inside NEW-5M (top 10 16–30%) — i.e. NEW-5M's top-10 window sits just above the band that ran best for three windows and below the band that is poor (35%+). Top 10 16–23% at 15 min was 12/20/13/15% — positive but not 1.5x every time.
- Fee floors: of the catchable runners that passed NEW-10M's MC/holders/volume floors at 10 min (41/43/31/24 per window), only 6/3/2/2 also had fees ≥3.5; at 15 min, 37/33/27/20 passed NEW-15M's holders/volume floors and 5/1/2/2 had fees ≥5. Fee is the rule that removes most runners. Fee bands themselves show no steady runner signal (fees 1–2 small; 10+ at 0–19%).

### Proposal (NOT deployed — owner decides)
- Paper-only test book "NEW-10M-B": at the 10- and 15-minute look, bundlers 10–20%, MC >$10K, holders >150, volume ≥$50K, NO fee floor. Over four windows that band had 22–27% runner rate vs 8–10% base; it needs a paper record (entry at the look, real cost model) before any money, because a $100K finish is not a profit.
- Keep watching top 10 10–16%: if it stays at base rate in R5, drop it from the list of steady signals.
- Fix/check first: the safety-field coverage gap in this window (bundlers/fees known for ~1 in 9 catchable coins). Without that field, a bundler rule would see few coins.

## Report 5 — 5 Dec 07:33 → 19:33 UK
== $100K RUNNERS — last 12 h (05 Dec, 07:33 → 05 Dec, 19:33 UK) ==
new coins measured: 15879 · reached $100K within 6 h of creation: 162 (1.0%) · of them bought by a NEW book: 4
(runners recorded in this window, incl. coins not measured by the looks: 168)

already at/over $100K by the 5-minute look: 82 of 162 runners (too fast for any look)

== MEDIANS: runners vs the rest, per look (catchable coins only: MC $8K–$100K, not yet at $100K) ==
5 min — runners (62): MC $26.1K · holders 106 · vol $2.6K · fees 0.0 · top 10 5.7% · bund 15.2% · snip* 0.0% · ins 0.0%
        rest (991): MC $17.6K · holders 164 · vol $9.5K · fees 0.0 · top 10 7.4% · bund 1.8% · snip* 1.8% · ins 0.0%
10 min — runners (62): MC $26.6K · holders 167 · vol $9.0K · fees 0.0 · top 10 7.7% · bund 12.3% · snip* 0.0% · ins 0.0%
         rest (766): MC $18.9K · holders 169 · vol $12.2K · fees 0.0 · top 10 8.4% · bund 14.4% · snip* 0.4% · ins 0.0%
15 min — runners (47): MC $32.6K · holders 493 · vol $24.2K · fees 0.0 · top 10 10.9% · bund 13.7% · snip* 0.0% · ins 0.0%
         rest (597): MC $19.3K · holders 206 · vol $15.3K · fees 0.0 · top 10 10.4% · bund 14.4% · snip* 0.0% · ins 0.0%
20 min — runners (44): MC $38.0K · holders 1,011 · vol $49.1K · fees 0.0 · top 10 12.8% · bund 16.4% · snip* 0.0% · ins 0.0%
         rest (503): MC $20.2K · holders 229 · vol $20.0K · fees 0.0 · top 10 12.0% · bund 12.4% · snip* 0.0% · ins 0.0%

== RUNNER RATE BY BAND (catchable coins only; runners/coins in band) ==

-- 5-minute look --
  mc      $8K–$15K: 9/386 (2%) · $15K–$30K: 23/449 (5%) · $30K–$60K: 10/167 (6%) · $60K–$100K: 20/51 (39%)
  holders 0–50: 16/221 (7%) · 50–100: 11/154 (7%) · 100–200: 15/227 (7%) · 200–400: 12/171 (7%) · 400–∞: 8/280 (3%)
  vol     $0K–$10K: 42/551 (8%) · $10K–$30K: 6/229 (3%) · $30K–$60K: 2/42 (5%) · $60K–$120K: 3/48 (6%) · $120K–∞: 9/183 (5%)
  fees    0–1: 7/77 (9%) · 1–2: 0/1 (0%) · 2–5: 0/3 (0%) · 5–10: 2/15 (13%) · 10–∞: 0/2 (0%)
  top10   0%–10%: 43/666 (6%) · 10%–16%: 6/88 (7%) · 16%–23%: 4/85 (5%) · 23%–30%: 4/34 (12%) · 30%–35%: 0/1 (0%) · 35%–∞: 5/176 (3%)
  bund    0%–5%: 3/51 (6%) · 5%–10%: 1/5 (20%) · 10%–20%: 2/14 (14%) · 20%–30%: 1/6 (17%) · 30%–45%: 2/15 (13%) · 45%–∞: 0/7 (0%)
  snip    0%–0.1%: 6/43 (14%) · 0.1%–2%: 0/9 (0%) · 2%–5%: 0/9 (0%) · 5%–15%: 3/26 (12%) · 15%–∞: 0/11 (0%)
  ins     0%–0.1%: 7/76 (9%) · 0.1%–1%: 1/8 (13%) · 1%–∞: 1/14 (7%)
  phish   0%–1%: 4/57 (7%) · 1%–5%: 3/23 (13%) · 5%–9%: 2/10 (20%) · 9%–∞: 0/8 (0%)

-- 10-minute look --
  mc      $8K–$15K: 5/252 (2%) · $15K–$30K: 28/401 (7%) · $30K–$60K: 13/134 (10%) · $60K–$100K: 16/41 (39%)
  holders 0–50: 15/189 (8%) · 50–100: 2/91 (2%) · 100–200: 18/169 (11%) · 200–400: 7/88 (8%) · 400–∞: 20/291 (7%)
  vol     $0K–$10K: 32/392 (8%) · $10K–$30K: 11/208 (5%) · $30K–$60K: 4/69 (6%) · $60K–$120K: 3/31 (10%) · $120K–∞: 12/128 (9%)
  fees    0–1: 7/57 (12%) · 5–10: 0/8 (0%) · 10–∞: 2/12 (17%)
  top10   0%–10%: 38/464 (8%) · 10%–16%: 6/93 (6%) · 16%–23%: 9/70 (13%) · 23%–30%: 4/39 (10%) · 30%–35%: 0/4 (0%) · 35%–∞: 5/155 (3%)
  bund    0%–5%: 2/29 (7%) · 5%–10%: 1/5 (20%) · 10%–20%: 3/15 (20%) · 20%–30%: 1/11 (9%) · 30%–45%: 2/12 (17%) · 45%–∞: 0/5 (0%)
  snip    0%–0.1%: 6/38 (16%) · 0.1%–2%: 0/10 (0%) · 2%–5%: 2/14 (14%) · 5%–15%: 1/12 (8%) · 15%–∞: 0/3 (0%)
  ins     0%–0.1%: 9/58 (16%) · 0.1%–1%: 0/8 (0%) · 1%–∞: 0/11 (0%)
  phish   0%–1%: 3/35 (9%) · 1%–5%: 3/29 (10%) · 5%–9%: 2/9 (22%) · 9%–∞: 1/4 (25%)

-- 15-minute look --
  mc      $8K–$15K: 4/193 (2%) · $15K–$30K: 13/285 (5%) · $30K–$60K: 20/137 (15%) · $60K–$100K: 10/29 (34%)
  holders 0–50: 2/141 (1%) · 50–100: 1/37 (3%) · 100–200: 12/124 (10%) · 200–400: 7/75 (9%) · 400–∞: 25/267 (9%)
  vol     $0K–$10K: 16/279 (6%) · $10K–$30K: 9/127 (7%) · $30K–$60K: 7/114 (6%) · $60K–$120K: 1/33 (3%) · $120K–∞: 14/91 (15%)
  fees    0–1: 8/45 (18%) · 10–∞: 1/11 (9%)
  top10   0%–10%: 23/311 (7%) · 10%–16%: 7/89 (8%) · 16%–23%: 9/63 (14%) · 23%–30%: 2/30 (7%) · 30%–35%: 1/4 (25%) · 35%–∞: 5/146 (3%)
  bund    0%–5%: 2/19 (11%) · 5%–10%: 1/3 (33%) · 10%–20%: 3/17 (18%) · 20%–30%: 1/6 (17%) · 30%–45%: 2/8 (25%) · 45%–∞: 0/3 (0%)
  snip    0%–0.1%: 6/33 (18%) · 0.1%–2%: 1/8 (13%) · 2%–5%: 1/3 (33%) · 5%–15%: 0/9 (0%) · 15%–∞: 1/3 (33%)
  ins     0%–0.1%: 7/47 (15%) · 0.1%–1%: 1/4 (25%) · 1%–∞: 1/5 (20%)
  phish   0%–1%: 3/24 (13%) · 1%–5%: 4/22 (18%) · 5%–9%: 1/8 (13%) · 9%–∞: 1/2 (50%)

-- 20-minute look --
  mc      $8K–$15K: 4/162 (2%) · $15K–$30K: 12/223 (5%) · $30K–$60K: 17/131 (13%) · $60K–$100K: 11/31 (35%)
  holders 0–50: 0/139 (0%) · 50–100: 0/17 (0%) · 100–200: 8/75 (11%) · 200–400: 6/70 (9%) · 400–∞: 30/246 (12%)
  vol     $0K–$10K: 10/205 (5%) · $10K–$30K: 6/96 (6%) · $30K–$60K: 8/116 (7%) · $60K–$120K: 5/44 (11%) · $120K–∞: 15/86 (17%)
  fees    0–1: 6/44 (14%) · 2–5: 0/1 (0%) · 10–∞: 2/11 (18%)
  top10   0%–10%: 15/215 (7%) · 10%–16%: 8/98 (8%) · 16%–23%: 11/66 (17%) · 23%–30%: 3/25 (12%) · 30%–35%: 2/4 (50%) · 35%–∞: 5/139 (4%)
  bund    0%–5%: 1/22 (5%) · 5%–10%: 1/1 (100%) · 10%–20%: 4/18 (22%) · 20%–30%: 1/6 (17%) · 30%–45%: 1/6 (17%) · 45%–∞: 0/3 (0%)
  snip    0%–0.1%: 7/33 (21%) · 0.1%–2%: 0/9 (0%) · 2%–5%: 0/2 (0%) · 5%–15%: 1/9 (11%) · 15%–∞: 0/3 (0%)
  ins     0%–0.1%: 8/49 (16%) · 0.1%–1%: 0/3 (0%) · 1%–∞: 0/4 (0%)
  phish   0%–1%: 2/26 (8%) · 1%–5%: 4/18 (22%) · 5%–9%: 1/6 (17%) · 9%–∞: 1/6 (17%)

== TWITTER (TWEET-20K's stored reading, biggest linked account; catchable coins only) — runners with a reading: 107 of 162 ==
  followers no account: 15/275 (5%) · <1K: 9/148 (6%) · 1K–5K: 6/80 (8%) · 5K–20K: 7/78 (9%) · 20K–100K: 5/107 (5%) · 100K+: 17/235 (7%)


### Reading
- 162 of 15,879 new coins measured reached $100K within 6 h (1.0%, same as R4; R1–R3 1.2%). 82 (51%) were already at $100K by the 5-minute look (R1–R4 48–53%). Median runner peak $324K (R4 $318K). Biggest: OPCAT $12.1M, Snowball $12.0M, DOS $4.8M, Malaysialn $3.6M, UBF $3.0M — all at $100K within 5–15 minutes.
- Fewer coins measured than R4 (15,879 vs 24,769): the new-coin checker was stalled 12:10–14:32 UK (OLDER.md 14:42 UK), so about 2 h 20 min of this window has no looks. Rates are fine to compare; counts are not.
- Bought by the bot's books: 4 runners, 3 tickers — Trev (NEW-5M, NEW-5M-EASY, MID15-30; peak $160K), Blep (NEW-10M + NEW-20M; peak $303K), a second Blep (all five NEW books; peak $101K), Satoshi (NEW-5M-EASY + TWEET-20K; peak $253K). R4: 9.
- Base runner rate among catchable coins: 5.9% at 5 min, 7.5% at 10, 7.3% at 15, 8.0% at 20 (R4 7.9/8.4/9.1/9.2%) — the lowest of the five reports.
- DATA GAP continues: bundler/sniper/fee fields are known for few coins (bundler bands hold 98 coins at the 5-minute look; R4 146, R3 704). Every safety-field band is thin again.
- Highest bands per look (≥20 coins): 5 min — MC $60K–$100K 39% (51), snipers 0–0.1% 14% (43), phishing 1–5% 13% (23), top 10 23–30% 12% (34), snipers 5–15% 12% (26). 10 min — MC $60K–$100K 39% (41), snipers 0–0.1% 16% (38), insiders 0–0.1% 16% (58), top 10 16–23% 13% (70), fees 0–1 12% (57), holders 100–200 11% (169). 15 min — MC $60K–$100K 34% (29), fees 0–1 18% (45), snipers 0–0.1% 18% (33), phishing 1–5% 18% (22), MC $30K–$60K 15% (137), volume $120K+ 15% (91), insiders 0–0.1% 15% (47), top 10 16–23% 14% (63). 20 min — MC $60K–$100K 35% (31), snipers 0–0.1% 21% (33), top 10 16–23% 17% (66), volume $120K+ 17% (86), insiders 0–0.1% 16% (49), MC $30K–$60K 13% (131), holders 400+ 12% (246). Bundlers 10–20% was 14/20/18/22% on 14–18 coins — still about 2.5x base but under the 20-coin bar and weaker than R1–R4 (19–37%).
- Up against R4: top 10 16–23% at 10 min (7% → 13%) and 20 min (14% → 17%); volume $120K+ at 15 min (13% → 15%); fees 0–1 at 15 min (16% → 18%).
- Down against R4: holders 400+ at every look (5/10/15/20 min: 8/11/14/16% → 3/7/9/12%) — the 15-min holders 400+ band, steady at 14–16% for four reports, fell below 1.5x base; holders 50–100 at 5/10 min (13% → 7%, 13% → 2%); MC $30K–$60K at 5/10 min (11% → 6%, 13% → 10%); volume $60K–$120K at 10 min (13% → 10%, 31 coins); bundlers 10–20% (31/32/29/37% → 14/20/18/22%, small).
- Top 10 10–16% stayed at the base rate for the second window running (7/6/8/8%) — per the R4 note, drop it from the steady list.
- Steady in all five reports: MC $60K–$100K 32–43% at every look (R5 34–39%); MC $8K–$15K 2–5% (R5 2%); top 10 35%+ poor (R5 3–4%); holders under 50 at 15–20 min 0–2% (R5 0–1%); snipers 0–0.1% above base (R5 14–21%, small bands). Runners carry more holders by 15–20 min (R5 493 vs 206 at 15 min, 1,011 vs 229 at 20 min — a smaller gap than R1–R4's 3–7x at 15 min) and about 2.5x the volume by 20 min ($49.1K vs $20.0K).
- TWITTER (first report with it; from TWEET-20K's stored readings, biggest linked account): 107 of 162 runners had a reading, 78 with an account found, 44 with the tweet's poster recorded. Runner rate by followers — no account 15/275 (5%), <1K 9/148 (6%), 1K–5K 6/80 (8%), 5K–20K 7/78 (9%), 20K–100K 5/107 (5%), 100K+ 17/235 (7%). Any account 44/648 (6.8%) vs none 5.5% — only 1.2x, much weaker than the 14:20 UK finding in OLDER.md (≈3x: 6.9% vs 2.1%). Under 20K 7.2% vs 20K+ 6.4% — agrees that size above 20K does not add; 1K–20K was again the best part (8–9%), as in OLDER.md (7.1%, 12.6%).
- Caution on the Twitter rows: 45 of the 107 runner readings were taken with the coin already over $100K (several at ~$1.1M), so the account is often read after the run — those rows say who was linked, not what was visible early. Only 41 were read under $50K.
- Biggest runners with a tweet: PQC $1.36M — WatcherGuru (4.93M followers) posted the linked tweet; Warren $1.36M — Palunians (418); WAGMI $1.24M — theunipcs (340K); BTC $1.13M — cz_binance (12.9M) posted, quoting elonmusk; LORIA $1.09M — AndyAyrey (110K); GOLD $880K — _0xaryan (7.8K); Blep $868K — lebombjam (4.5K, also the poster for the bought Blep). The two $12M runners (OPCAT, Snowball) had no account found. Big names appear, but so do 0–500-follower posters on $1M+ coins.
- Caveat: "reached $100K" is not profit — from $60K the move to $100K is only +67%, and this says which coins run, not where a buy would have made money.

## Report 6 — 5 Dec 19:33 → 6 Dec 07:33 UK
== $100K RUNNERS — last 12 h (05 Dec, 19:33 → 06 Dec, 07:33 UK) ==
new coins measured: 23045 · reached $100K within 6 h of creation: 194 (0.8%) · of them bought by a NEW book: 4
(runners recorded in this window, incl. coins not measured by the looks: 200)

already at/over $100K by the 5-minute look: 68 of 194 runners (too fast for any look)

== MEDIANS: runners vs the rest, per look (catchable coins only: MC $8K–$100K, not yet at $100K) ==
5 min — runners (106): MC $26.8K · holders 113 · vol $6.5K · fees 4.2 · top 10 7.7% · bund 36.1% · snip* 9.1% · ins 0.0%
        rest (1306): MC $16.9K · holders 136 · vol $8.7K · fees 0.0 · top 10 9.1% · bund 23.9% · snip* 6.2% · ins 0.0%
10 min — runners (97): MC $27.2K · holders 184 · vol $13.8K · fees 0.6 · top 10 8.9% · bund 19.5% · snip* 0.8% · ins 0.0%
         rest (1068): MC $18.4K · holders 135 · vol $12.5K · fees 0.0 · top 10 10.2% · bund 19.9% · snip* 0.8% · ins 0.0%
15 min — runners (83): MC $37.6K · holders 310 · vol $21.9K · fees 0.0 · top 10 10.8% · bund 30.1% · snip* 0.0% · ins 0.1%
         rest (848): MC $19.0K · holders 172 · vol $16.3K · fees 0.0 · top 10 12.1% · bund 17.3% · snip* 0.2% · ins 0.0%
20 min — runners (68): MC $39.8K · holders 705 · vol $34.8K · fees 0.0 · top 10 14.3% · bund 17.7% · snip* 0.0% · ins 0.0%
         rest (677): MC $18.8K · holders 193 · vol $20.0K · fees 0.0 · top 10 16.3% · bund 15.9% · snip* 0.0% · ins 0.0%

== RUNNER RATE BY BAND (catchable coins only; runners/coins in band) ==

-- 5-minute look --
  mc      $8K–$15K: 15/548 (3%) · $15K–$30K: 41/562 (7%) · $30K–$60K: 21/224 (9%) · $60K–$100K: 29/78 (37%)
  holders 0–50: 18/376 (5%) · 50–100: 27/212 (13%) · 100–200: 20/269 (7%) · 200–400: 23/265 (9%) · 400–∞: 18/290 (6%)
  vol     $0K–$10K: 65/751 (9%) · $10K–$30K: 14/322 (4%) · $30K–$60K: 7/64 (11%) · $60K–$120K: 3/47 (6%) · $120K–∞: 17/228 (7%)
  fees    0–1: 4/47 (9%) · 1–2: 0/1 (0%) · 2–5: 2/15 (13%) · 5–10: 2/16 (13%) · 10–∞: 0/8 (0%)
  top10   0%–10%: 66/774 (9%) · 10%–16%: 5/102 (5%) · 16%–23%: 13/130 (10%) · 23%–30%: 3/58 (5%) · 30%–35%: 1/13 (8%) · 35%–∞: 16/324 (5%)
  bund    0%–5%: 0/18 (0%) · 5%–10%: 0/1 (0%) · 10%–20%: 4/18 (22%) · 20%–30%: 0/20 (0%) · 30%–45%: 4/21 (19%) · 45%–∞: 0/9 (0%)
  snip    0%–0.1%: 4/32 (13%) · 0.1%–2%: 0/1 (0%) · 2%–5%: 0/4 (0%) · 5%–15%: 2/33 (6%) · 15%–∞: 2/17 (12%)
  ins     0%–0.1%: 5/58 (9%) · 0.1%–1%: 1/7 (14%) · 1%–∞: 2/22 (9%)
  phish   0%–1%: 1/34 (3%) · 1%–5%: 3/31 (10%) · 5%–9%: 2/11 (18%) · 9%–∞: 2/11 (18%)

-- 10-minute look --
  mc      $8K–$15K: 10/364 (3%) · $15K–$30K: 41/552 (7%) · $30K–$60K: 22/182 (12%) · $60K–$100K: 24/67 (36%)
  holders 0–50: 12/336 (4%) · 50–100: 10/85 (12%) · 100–200: 30/233 (13%) · 200–400: 9/134 (7%) · 400–∞: 36/377 (10%)
  vol     $0K–$10K: 46/556 (8%) · $10K–$30K: 20/274 (7%) · $30K–$60K: 6/99 (6%) · $60K–$120K: 6/41 (15%) · $120K–∞: 19/195 (10%)
  fees    0–1: 6/43 (14%) · 2–5: 0/4 (0%) · 5–10: 3/14 (21%) · 10–∞: 1/18 (6%)
  top10   0%–10%: 53/573 (9%) · 10%–16%: 7/122 (6%) · 16%–23%: 17/117 (15%) · 23%–30%: 4/52 (8%) · 30%–35%: 0/7 (0%) · 35%–∞: 14/290 (5%)
  bund    0%–5%: 1/20 (5%) · 5%–10%: 1/1 (100%) · 10%–20%: 4/20 (20%) · 20%–30%: 0/18 (0%) · 30%–45%: 4/17 (24%) · 45%–∞: 0/3 (0%)
  snip    0%–0.1%: 4/33 (12%) · 0.1%–2%: 3/14 (21%) · 2%–5%: 0/5 (0%) · 5%–15%: 3/26 (12%) · 15%–∞: 0/1 (0%)
  ins     0%–0.1%: 6/55 (11%) · 0.1%–1%: 1/8 (13%) · 1%–∞: 3/16 (19%)
  phish   0%–1%: 2/28 (7%) · 1%–5%: 4/28 (14%) · 5%–9%: 1/11 (9%) · 9%–∞: 3/12 (25%)

-- 15-minute look --
  mc      $8K–$15K: 7/288 (2%) · $15K–$30K: 27/390 (7%) · $30K–$60K: 31/187 (17%) · $60K–$100K: 18/66 (27%)
  holders 0–50: 3/266 (1%) · 50–100: 4/37 (11%) · 100–200: 24/178 (13%) · 200–400: 13/93 (14%) · 400–∞: 39/357 (11%)
  vol     $0K–$10K: 26/399 (7%) · $10K–$30K: 23/181 (13%) · $30K–$60K: 9/150 (6%) · $60K–$120K: 6/49 (12%) · $120K–∞: 19/152 (13%)
  fees    0–1: 6/38 (16%) · 10–∞: 4/15 (27%)
  top10   0%–10%: 38/392 (10%) · 10%–16%: 11/130 (8%) · 16%–23%: 16/89 (18%) · 23%–30%: 6/49 (12%) · 30%–35%: 1/14 (7%) · 35%–∞: 11/255 (4%)
  bund    0%–5%: 0/12 (0%) · 5%–10%: 1/1 (100%) · 10%–20%: 4/19 (21%) · 20%–30%: 0/12 (0%) · 30%–45%: 5/9 (56%)
  snip    0%–0.1%: 6/25 (24%) · 0.1%–2%: 2/9 (22%) · 2%–5%: 0/1 (0%) · 5%–15%: 1/17 (6%) · 15%–∞: 1/1 (100%)
  ins     0%–0.1%: 6/42 (14%) · 0.1%–1%: 1/4 (25%) · 1%–∞: 3/7 (43%)
  phish   0%–1%: 2/21 (10%) · 1%–5%: 3/17 (18%) · 5%–9%: 3/7 (43%) · 9%–∞: 2/8 (25%)

-- 20-minute look --
  mc      $8K–$15K: 7/238 (3%) · $15K–$30K: 16/308 (5%) · $30K–$60K: 24/140 (17%) · $60K–$100K: 21/59 (36%)
  holders 0–50: 2/256 (1%) · 50–100: 4/21 (19%) · 100–200: 12/87 (14%) · 200–400: 13/87 (15%) · 400–∞: 37/294 (13%)
  vol     $0K–$10K: 10/295 (3%) · $10K–$30K: 19/119 (16%) · $30K–$60K: 11/142 (8%) · $60K–$120K: 7/66 (11%) · $120K–∞: 21/123 (17%)
  fees    0–1: 5/31 (16%) · 10–∞: 3/18 (17%)
  top10   0%–10%: 26/256 (10%) · 10%–16%: 13/119 (11%) · 16%–23%: 13/74 (18%) · 23%–30%: 6/46 (13%) · 30%–35%: 0/9 (0%) · 35%–∞: 10/239 (4%)
  bund    0%–5%: 0/9 (0%) · 5%–10%: 0/1 (0%) · 10%–20%: 5/24 (21%) · 20%–30%: 1/8 (13%) · 30%–45%: 2/7 (29%)
  snip    0%–0.1%: 6/29 (21%) · 0.1%–2%: 1/7 (14%) · 2%–5%: 0/3 (0%) · 5%–15%: 1/10 (10%)
  ins     0%–0.1%: 6/38 (16%) · 0.1%–1%: 1/4 (25%) · 1%–∞: 1/7 (14%)
  phish   0%–1%: 1/15 (7%) · 1%–5%: 5/18 (28%) · 5%–9%: 1/9 (11%) · 9%–∞: 1/7 (14%)

== TWITTER (TWEET-20K's stored reading, biggest linked account; catchable coins only) — runners with a reading: 129 of 194 ==
  followers no account: 19/281 (7%) · <1K: 23/274 (8%) · 1K–5K: 16/130 (12%) · 5K–20K: 14/122 (11%) · 20K–100K: 13/117 (11%) · 100K+: 14/188 (7%)

### Reading
- 194 of 23,045 new coins measured reached $100K within 6 h (0.8% — the lowest of six reports; R1–R3 1.2%, R4–R5 1.0%). 68 (35%) were already at $100K by the 5-minute look — well under R1–R5 (48–53%), so more runners were catchable this time (106 at 5 min vs 62 in R5). Median runner peak $148K (R5 $324K, R4 $318K).
- Bought by the bot's books: 4 runners — Pinu (pump.fun one; NEW-5M, NEW-5M-EASY, NEW-10M, NEW-15M, TWEET-20K; peak $234K), EET (every NEW book + TWEET-20K; peak $277K), CALLING (NEW-5M, NEW-5M-EASY, NEW-10M, NEW-15M, TWEET-20K; peak $113K), guy (NEW-10M/15M/20M, TWEET-20K, MID15-30; peak $111K). R5: 4. TWEET-20K was on all four.
- Base runner rate among catchable coins: 7.5% at 5 min, 8.3% at 10, 8.9% at 15, 9.1% at 20 (R5 5.9/7.5/7.3/8.0%).
- DATA NOTE (new, checked across all six CSVs): about a third of the "runners" in every window had 10 or fewer holders at their first look and no launchpad (R1–R6: 103, 79, 88, 81, 54, 69). Many show 1 holder, top 10 100% and MC ~$160K at 5 min. The top peaks this window are of that kind — MONERO $1.83B, HBAR $12.3M, SOAR $3.0M, CKB $1.5M, OKKG $1.0M (1–133 holders) — bad price readings from thin pools, not real runs. They sit mostly in the "already at $100K by 5 min" count, so the catchable-coin bands below are little affected. The real biggest were UNKN $4.7M (bags.fun), KORICA $2.5M (pump.fun), Pinu $1.57M (a different Pinu from the bought one), Warren $1.71M and LOREUM $1.36M (both met-dbc; their names are written backwards with a right-to-left character).
- DATA GAP continues: bundler bands at the 5-minute look hold 87 coins (R5 98, R4 146, R3 704); fees known for 87 catchable coins at 5 min.
- Highest bands per look (≥20 coins): 5 min — MC $60K–$100K 37% (78), holders 50–100 13% (212), snipers 0–0.1% 13% (32), volume $30K–$60K 11% (64), phishing 1–5% 10% (31), top 10 16–23% 10% (130). 10 min — MC $60K–$100K 36% (67), bundlers 10–20% 20% (20), volume $60K–$120K 15% (41), top 10 16–23% 15% (117), fees 0–1 14% (43), phishing 1–5% 14% (28), holders 100–200 13% (233), MC $30K–$60K 12% (182). 15 min — MC $60K–$100K 27% (66), snipers 0–0.1% 24% (25), top 10 16–23% 18% (89), MC $30K–$60K 17% (187), fees 0–1 16% (38), holders 200–400 14% (93), insiders 0–0.1% 14% (42). 20 min — MC $60K–$100K 36% (59), bundlers 10–20% 21% (24), snipers 0–0.1% 21% (29), top 10 16–23% 18% (74), MC $30K–$60K 17% (140), volume $120K+ 17% (123), volume $10K–$30K 16% (119), holders 200–400 15% (87).
- Up against R5: top 10 16–23% at 10/15/20 min (13/14/17% → 15/18/18%) — now above 1.5x base in two windows running; holders 400+ recovered a little (10/15/20 min 7/9/12% → 10/11/13%); holders 50–100 at 5 min 7% → 13%; MC $30K–$60K at 15/20 min (15/13% → 17/17%); bundlers 10–20% back to 20–22% at every look (R5 14–22%), crossing the 20-coin bar at 10 and 20 min.
- Down against R5: MC $60K–$100K at 15 min 34% → 27% (lowest at that look in six reports; 5/10/20 min held 36–37%); volume $120K+ at 15 min 15% → 13%.
- Top 10 10–16% at base rate for the third window running (5/6/8/11%) — dropped from the steady list.
- Steady in all six reports: MC $60K–$100K 27–43% at every look; MC $8K–$15K 2–5% (R6 2–3%); top 10 35%+ poor (R6 4–5%); holders under 50 at 15–20 min 0–2% (R6 1%); bundlers 10–20% about 2–3x base at every look (R6 20–22%, small bands); snipers 0–0.1% above base (R6 12–24%, small). Runners carry more holders by 20 min (705 vs 193, 3.7x) and more volume ($34.8K vs $20.0K, 1.7x).
- TWITTER (second report with it): 129 of 194 runners had a reading, 98 with an account found, 61 with the tweet's poster recorded. Runner rate by biggest linked account — no account 19/281 (7%), <1K 23/274 (8%), 1K–5K 16/130 (12%), 5K–20K 14/122 (11%), 20K–100K 13/117 (11%), 100K+ 14/188 (7%). Any account 80/831 (9.6%) vs none 6.8% — 1.4x (R5 1.2x; OLDER.md 5 Dec ≈3x). Under 20K 10.1% vs 20K+ 8.9%. Two reports pooled: none 6.1% (556), <1K 7.6%, 1K–5K 10.5% (210), 5K–20K 10.5% (200), 20K–100K 8.0%, 100K+ 7.3% (423). So: 1K–20K is the best part in both windows (agrees with OLDER.md), 100K+ is no better than having no account, and size above 20K does not add.
- Caution on Twitter rows: 26 of the 129 runner readings were taken with the coin already at $100K+, 61 under $50K.
- Biggest runners with a tweet poster: Warren $1.71M — Palunians (429 followers) posted it, the same poster as R5's $1.36M Warren; DOLLAR $640K — thedollarpad (0); IGU $633K — EvyyQuant (360) quoting SPYDA000 (3.3K); Blep $554K — lebombjam (4.5K, again the R5 Blep poster); Satoshi $488K — WatcherGuru (4.93M); EET $402K — Chilldev69 (4.2K) quoting orangie (444K); SOL2.0 $329K — solana (4.2M). LOREUM $1.36M and CLAUDIA $838K had only the coin's own account (40 and 4.3K followers). Small posters are again behind some of the biggest runs.
- Caveat: "reached $100K" is not profit — from $60K the move to $100K is only +67%, and this says which coins run, not where a buy would have made money.
- Next two-day check (step 4) is due at report 8.

## Dev's early buy vs $100K — 4 Dec 11:21 → 6 Dec 11:21 UK (owner 6 Dec: "link the 100K to the amount of investment the dev made in the early stages")
Tool: reports/books/tools/devbuy_chain.mjs (read-only, Helius; the run database has no dev-buy field). Job dc2026120611c. CSV: review/devbuy100k_2026-12-06_11.csv.
Real coins only: known launchpad and >10 holders at the 5-minute look — 5,262 coins, 365 runners. Read 318 runners and 503 of 1,000 sampled non-runners (497 got no RPC answer; non-runners weighted ×9.7, assumes the misses are random). "Dev early buy" = SOL the creation transaction's signers spent buying, plus their buys in the first 10 transactions.
- Runner rate by dev early buy (all / catchable at 5 min): no buy 12.3% / 8.2% · 0–0.5 SOL 0.8% / 4.4% · 0.5–1 0.6% / 2.0% · 1–2 1.0% / 7.2% · 2–5 2.1% / 6.4% · 5–10 2.4% / 4.3% · 10–20 4.4% / 6.2% · 20–50 61% / 63% (46 runners, 0 sampled non-runners) · 50+ 7.0% / 4.9%. Base 6.1% / 7.5%.
- The 20–50 SOL band is ONE pattern, all met-dbc: the same dev buy repeated (48.698 SOL 28 times, 40.013 SOL 9 times), the same tickers relaunched (bro 16, MEMESTONK 10, Seter 5, QROK 4, JAW 3), median 64 holders at 5 min, median peak $136K. The dev's own buy lifts the market cap to about the $100K line — a serial launcher, not organic demand. Treat it as a fingerprint, not a buy signal.
- The big real runs mostly had NO dev buy: 181 met-dbc runners with none, median peak $448K.
- pump.fun (22 runners): most runners had a small dev buy (KORICA 0.36 SOL → $2.5M, GI 0.11 → $1.4M, GOONER 0.29, Crime 0.11, CHAD 0.12, AI/Ark/Otto 1.0). Rates: 0–0.5 SOL 0.8%, 1–2 1.1%, 2–5 1.8%, 5–10 0.4%, 10–50 0 of ~200, 65–70 SOL "whole-curve" devs (PQSB, SCUM, NONCE, POGE, Suzy) 4.9% of ~102. No dev-buy size picks pump.fun runners clearly; 5–50 SOL was the worst.
- Dev sold within the first 10 transactions: 12.0% vs 5.7% did not (13.5% vs 6.8% catchable) — partly the serial launcher again (16 of its 46 sold).
- Caveats: 48 hours only; half the sample unread; % of supply assumes 1B tokens; met-dbc puts the dev's buy in a separate transaction, so "creation-tx buy" is ~0 there; reaching $100K is not profit.

## Report 7 — 6 Dec 07:33 → 19:33 UK
== $100K RUNNERS — last 12 h (06 Dec, 07:33 → 06 Dec, 19:33 UK) ==
new coins measured: 8328 · reached $100K within 6 h of creation: 148 (1.8%) · of them bought by a NEW book: 1
(runners recorded in this window, incl. coins not measured by the looks: 152)

already at/over $100K by the 5-minute look: 82 of 148 runners (too fast for any look)

== MEDIANS: runners vs the rest, per look (catchable coins only: MC $8K–$100K, not yet at $100K) ==
5 min — runners (50): MC $25.6K · holders 103 · vol $7.0K · fees 8.2 · top 10 7.8% · bund 43.8% · snip* 13.1% · ins 0.2%
        rest (577): MC $17.5K · holders 176 · vol $12.0K · fees 0.0 · top 10 9.4% · bund 16.2% · snip* 9.3% · ins 0.0%
10 min — runners (49): MC $24.1K · holders 173 · vol $14.4K · fees 0.3 · top 10 8.9% · bund 23.8% · snip* 0.0% · ins 0.2%
         rest (466): MC $19.3K · holders 173 · vol $14.2K · fees 0.0 · top 10 13.8% · bund 16.3% · snip* 3.4% · ins 0.0%
15 min — runners (42): MC $27.2K · holders 484 · vol $25.7K · fees 19.4 · top 10 9.4% · bund 23.3% · snip* 0.6% · ins 0.2%
         rest (377): MC $19.8K · holders 191 · vol $13.2K · fees 0.0 · top 10 16.0% · bund 15.6% · snip* 7.7% · ins 0.0%
20 min — runners (42): MC $35.3K · holders 860 · vol $34.7K · fees 0.0 · top 10 10.5% · bund 22.6% · snip* 0.0% · ins 0.0%
         rest (313): MC $19.5K · holders 189 · vol $16.0K · fees 0.0 · top 10 18.5% · bund 15.8% · snip* 7.7% · ins 0.0%

== RUNNER RATE BY BAND (catchable coins only; runners/coins in band) ==

-- 5-minute look --
  mc      $8K–$15K: 13/224 (6%) · $15K–$30K: 17/239 (7%) · $30K–$60K: 4/115 (3%) · $60K–$100K: 16/49 (33%)
  holders 0–50: 3/128 (2%) · 50–100: 22/77 (29%) · 100–200: 9/155 (6%) · 200–400: 8/134 (6%) · 400–∞: 8/133 (6%)
  vol     $0K–$10K: 36/294 (12%) · $10K–$30K: 9/168 (5%) · $30K–$60K: 0/16 (0%) · $60K–$120K: 1/34 (3%) · $120K–∞: 4/115 (3%)
  fees    0–1: 0/24 (0%) · 2–5: 0/6 (0%) · 5–10: 1/4 (25%) · 10–∞: 0/1 (0%)
  top10   0%–10%: 35/330 (11%) · 10%–16%: 1/58 (2%) · 16%–23%: 9/68 (13%) · 23%–30%: 0/21 (0%) · 30%–35%: 1/4 (25%) · 35%–∞: 4/146 (3%)
  bund    0%–5%: 0/14 (0%) · 10%–20%: 0/9 (0%) · 20%–30%: 0/2 (0%) · 30%–45%: 1/7 (14%) · 45%–∞: 0/3 (0%)
  snip    0%–0.1%: 0/10 (0%) · 0.1%–2%: 0/2 (0%) · 2%–5%: 0/4 (0%) · 5%–15%: 1/14 (7%) · 15%–∞: 0/5 (0%)
  ins     0%–0.1%: 0/28 (0%) · 0.1%–1%: 1/3 (33%) · 1%–∞: 0/4 (0%)
  phish   0%–1%: 0/11 (0%) · 1%–5%: 1/18 (6%) · 5%–9%: 0/3 (0%) · 9%–∞: 0/3 (0%)

-- 10-minute look --
  mc      $8K–$15K: 9/174 (5%) · $15K–$30K: 20/209 (10%) · $30K–$60K: 8/93 (9%) · $60K–$100K: 12/39 (31%)
  holders 0–50: 1/121 (1%) · 50–100: 6/45 (13%) · 100–200: 21/109 (19%) · 200–400: 4/71 (6%) · 400–∞: 17/169 (10%)
  vol     $0K–$10K: 18/234 (8%) · $10K–$30K: 19/115 (17%) · $30K–$60K: 5/48 (10%) · $60K–$120K: 3/15 (20%) · $120K–∞: 4/103 (4%)
  fees    0–1: 3/30 (10%) · 5–10: 0/8 (0%) · 10–∞: 1/3 (33%)
  top10   0%–10%: 28/212 (13%) · 10%–16%: 9/82 (11%) · 16%–23%: 6/50 (12%) · 23%–30%: 2/23 (9%) · 30%–35%: 0/5 (0%) · 35%–∞: 4/143 (3%)
  bund    0%–5%: 0/11 (0%) · 5%–10%: 1/1 (100%) · 10%–20%: 0/11 (0%) · 20%–30%: 3/9 (33%) · 30%–45%: 0/9 (0%)
  snip    0%–0.1%: 3/20 (15%) · 0.1%–2%: 1/2 (50%) · 2%–5%: 0/6 (0%) · 5%–15%: 0/11 (0%) · 15%–∞: 0/2 (0%)
  ins     0%–0.1%: 2/30 (7%) · 0.1%–1%: 1/5 (20%) · 1%–∞: 1/6 (17%)
  phish   0%–1%: 1/14 (7%) · 1%–5%: 1/16 (6%) · 5%–9%: 0/5 (0%) · 9%–∞: 2/6 (33%)

-- 15-minute look --
  mc      $8K–$15K: 8/150 (5%) · $15K–$30K: 16/152 (11%) · $30K–$60K: 10/81 (12%) · $60K–$100K: 8/36 (22%)
  holders 0–50: 1/115 (1%) · 50–100: 2/14 (14%) · 100–200: 10/77 (13%) · 200–400: 8/59 (14%) · 400–∞: 21/154 (14%)
  vol     $0K–$10K: 10/170 (6%) · $10K–$30K: 17/81 (21%) · $30K–$60K: 8/69 (12%) · $60K–$120K: 2/23 (9%) · $120K–∞: 5/76 (7%)
  fees    0–1: 1/16 (6%) · 10–∞: 1/3 (33%)
  top10   0%–10%: 22/146 (15%) · 10%–16%: 8/72 (11%) · 16%–23%: 6/38 (16%) · 23%–30%: 1/22 (5%) · 30%–35%: 0/9 (0%) · 35%–∞: 5/132 (4%)
  bund    0%–5%: 0/7 (0%) · 10%–20%: 0/4 (0%) · 20%–30%: 2/5 (40%) · 30%–45%: 0/3 (0%)
  snip    0%–0.1%: 1/8 (13%) · 0.1%–2%: 1/1 (100%) · 2%–5%: 0/1 (0%) · 5%–15%: 0/8 (0%) · 15%–∞: 0/1 (0%)
  ins     0%–0.1%: 1/16 (6%) · 0.1%–1%: 1/2 (50%) · 1%–∞: 0/1 (0%)
  phish   0%–1%: 0/7 (0%) · 1%–5%: 2/8 (25%) · 5%–9%: 0/2 (0%) · 9%–∞: 0/2 (0%)

-- 20-minute look --
  mc      $8K–$15K: 6/127 (5%) · $15K–$30K: 11/112 (10%) · $30K–$60K: 20/86 (23%) · $60K–$100K: 5/30 (17%)
  holders 0–50: 0/109 (0%) · 50–100: 3/12 (25%) · 100–200: 7/47 (15%) · 200–400: 7/42 (17%) · 400–∞: 25/145 (17%)
  vol     $0K–$10K: 7/135 (5%) · $10K–$30K: 11/58 (19%) · $30K–$60K: 10/58 (17%) · $60K–$120K: 7/39 (18%) · $120K–∞: 7/65 (11%)
  fees    0–1: 2/15 (13%) · 10–∞: 1/6 (17%)
  top10   0%–10%: 20/101 (20%) · 10%–16%: 8/70 (11%) · 16%–23%: 9/39 (23%) · 23%–30%: 1/15 (7%) · 30%–35%: 0/6 (0%) · 35%–∞: 4/124 (3%)
  bund    0%–5%: 0/7 (0%) · 10%–20%: 1/4 (25%) · 20%–30%: 2/6 (33%) · 30%–45%: 0/4 (0%)
  snip    0%–0.1%: 2/9 (22%) · 0.1%–2%: 1/2 (50%) · 5%–15%: 0/8 (0%) · 15%–∞: 0/2 (0%)
  ins     0%–0.1%: 2/17 (12%) · 0.1%–1%: 1/3 (33%) · 1%–∞: 0/1 (0%)
  phish   0%–1%: 0/8 (0%) · 1%–5%: 1/7 (14%) · 5%–9%: 2/3 (67%) · 9%–∞: 0/3 (0%)

== TWITTER (TWEET-20K's stored reading, biggest linked account; catchable coins only) — runners with a reading: 100 of 148 ==
  followers no account: 14/163 (9%) · <1K: 3/105 (3%) · 1K–5K: 7/67 (10%) · 5K–20K: 14/60 (23%) · 20K–100K: 6/51 (12%) · 100K+: 9/91 (10%)

### Reading
- WINDOW IS SHORT: the owner paused the old CONFIRM bot at ~13:00 UK to save Helius, and the new-coin looks stopped (last look 13:19:45 UK, OLDER.md 16:10 UK). So this report covers about 07:33–13:20 UK (≈5¾ h) — no runner was created after 13:14. Only 8,328 new coins were measured (R6 23,045). Rates are fine to compare; counts are not. **Unless the looks are restarted, the next reports will be empty.**
- 148 of 8,328 coins reached $100K within 6 h (1.8% — highest of seven reports; R1–R6 0.8–1.2%). 82 (55%) were already at $100K by the 5-minute look (R1–R5 48–53%, R6 35%). Median runner peak $357K (R6 $148K).
- The "already at $100K by 5 min" group is almost all not real runs: 52 had ≤10 holders or top 10 ≥90% (incl. 13 different QRL mints, each ~500 holders, top 10 99.7%, "$3–5M" — linked to the real QRLedger account; bad price readings), and 23 were met-dbc coins launched at a high preset market cap with under $3K volume at 5 min (e.g. a group of 9 at ~$1.2M with 105–133 holders, a group at ~$590K). This launch pattern was in every window (R1–R7: 27/39/39/36/31/6/23). The biggest real-looking runners were catchable ones: MEMESTONK $981K (the serial launcher from the dev-buy section, 7 holders at 5 min), GCC $376K, クマ (met-dbc) $359K, FOLD $273K, Warren $239K (pump.fun).
- Bought by the bot's books: 1 runner — クマ (pump.fun; NEW-5M, NEW-5M-EASY, NEW-10M, NEW-15M, NEW-20M; $100K after 76 min, peak $173K). R5–R6: 4 each. With the bot paused from 13:00 there were no buys after that.
- Base runner rate among catchable coins: 8.0% at 5 min (50/627), 9.5% at 10 (49/515), 10.0% at 15 (42/419), 11.8% at 20 (42/355) — highest of seven reports (R6 7.5/8.3/8.9/9.1%).
- DATA GAP worse: bundler bands at the 5-minute look hold 35 coins (R6 87, R3 704); fees known for 35 catchable coins. Every safety-field band is too thin to read.
- Highest bands per look (≥20 coins): 5 min — MC $60K–$100K 33% (49), holders 50–100 29% (77), top 10 16–23% 13% (68), volume $0–10K 12% (294), top 10 0–10% 11% (330). 10 min — MC $60K–$100K 31% (39), holders 100–200 19% (109), volume $10K–$30K 17% (115), snipers 0–0.1% 15% (20), top 10 0–10% 13% (212), holders 50–100 13% (45). 15 min — MC $60K–$100K 22% (36), volume $10K–$30K 21% (81), top 10 16–23% 16% (38), top 10 0–10% 15% (146), holders 200–400 and 400+ 14% (59, 154). 20 min — MC $30K–$60K 23% (86), top 10 16–23% 23% (39), top 10 0–10% 20% (101), volume $10K–$30K 19% (58), volume $60K–$120K 18% (39), holders 200–400 and 400+ 17% (42, 145).
- Up against R6: holders 50–100 at 5 min 13% → 29% (77 coins); volume $10K–$30K at 10/15/20 min (7/13/16% → 17/21/19%); top 10 0–10% at 15/20 min (10/10% → 15/20%); MC $30K–$60K at 20 min 17% → 23%; holders 400+ at 15/20 min (11/13% → 14/17%).
- Down against R6: MC $60K–$100K at every look (37/36/27/36% → 33/31/22/17%) — 15 and 20 min are the lowest in seven reports; volume $120K+ at every look (7/10/13/17% → 3/4/7/11%), now at or below base; MC $30K–$60K at 5 min 9% → 3% (115 coins); bundlers 10–20% 0/9, 0/11, 0/4, 1/4 (R6 20–22%; tiny bands).
- Steady across all seven reports: MC $60K–$100K the best or near-best band (R1–R6 27–43%, R7 17–33%; 20 min dipped to 1.4x base); top 10 35%+ poor (R7 3–4%); holders under 50 at 15–20 min 0–1%; MC $8K–$15K below base (R7 5–6%, a bit above the earlier 2–5%). Top 10 16–23% has been above base for three windows (R5–R7, 1.3–1.9x). Runners carry far more holders by 20 min (860 vs 189, 4.6x) and more volume ($34.7K vs $16.0K, 2.2x). Not steady: bundlers 10–20% (fell to ~0 on tiny counts) and volume $120K+ (fell to base).
- TWITTER (third report with it): 100 of 148 runners had a reading, 70 with an account found, 39 with the tweet's poster recorded. Runner rate by biggest linked account — no account 14/163 (9%), <1K 3/105 (3%), 1K–5K 7/67 (10%), 5K–20K 14/60 (23%), 20K–100K 6/51 (12%), 100K+ 9/91 (10%). Any account 39/374 (10.4%) vs none 8.6% — 1.2x (R5 1.2x, R6 1.4x; OLDER.md 5 Dec ≈3x). Under 20K 10.3% vs 20K+ 10.6%. Three reports pooled: none 48/719 (6.7%), <1K 6.6% (527), 1K–5K 10.5% (277), 5K–20K 13.5% (260), 20K–100K 8.7% (275), 100K+ 7.8% (514). So: 1K–20K is the best part in all three windows (5K–20K the best this time), under 1K is no better than none, and size above 20K does not add — this agrees with OLDER.md; a linked account at all is worth ~1.2–1.4x, not 3x.
- Caution on Twitter rows: 45 of the 100 runner readings were taken with the coin already at $100K+, only 32 under $50K.
- Biggest runners with a tweet poster: the high-start met-dbc coins carry the big names — YRRUC $653K MarioNawfal (4.0M followers), NAMURT $596K ABC (18.6M), EDARAP $347K CBSNews (9.9M), NOSAJ $1.22M GameSpot (6.0M), GTA $1.21M XXL (4.8M), WARS $1.21M Gizmodo (2.5M), TIGERS $1.24M pubity (338K) — news tweets attached to coins that started near those prices, not runs. Among catchable runners: クマ $359K Zeeko__Dev (1.4K) posted, Warren $239K Palunians (429; the same poster as R5 and R6's Warren), SCUM $185K elonmusk (239M) posted, IGU $704K EvyyQuant (360) quoting SPYDA000 (3.3K; the same IGU coin as R6, created 07:29). GCC $376K and FOLD $273K had no account.
- Caveat: "reached $100K" is not profit — from $60K the move to $100K is only +67%, and this says which coins run, not where a buy would have made money.
- Next two-day check (step 4) is due at report 8 — it will need the looks running again to have a window to compare.

## Report 8 — 6 Dec 19:33 → 7 Dec 07:33 UK
== $100K RUNNERS — last 12 h (06 Dec, 19:33 → 07 Dec, 07:33 UK) ==
new coins measured: 0 · reached $100K within 6 h of creation: 0 (0.0%) · of them bought by a NEW book: 0
(runners recorded in this window, incl. coins not measured by the looks: 0)

already at/over $100K by the 5-minute look: 0 of 0 runners (too fast for any look)

== MEDIANS: runners vs the rest, per look (catchable coins only: MC $8K–$100K, not yet at $100K) ==
5 min — runners (0): MC - · holders - · vol - · fees - · top 10 - · bund - · snip* - · ins -
        rest (0): MC - · holders - · vol - · fees - · top 10 - · bund - · snip* - · ins -
10 min — runners (0): MC - · holders - · vol - · fees - · top 10 - · bund - · snip* - · ins -
         rest (0): MC - · holders - · vol - · fees - · top 10 - · bund - · snip* - · ins -
15 min — runners (0): MC - · holders - · vol - · fees - · top 10 - · bund - · snip* - · ins -
         rest (0): MC - · holders - · vol - · fees - · top 10 - · bund - · snip* - · ins -
20 min — runners (0): MC - · holders - · vol - · fees - · top 10 - · bund - · snip* - · ins -
         rest (0): MC - · holders - · vol - · fees - · top 10 - · bund - · snip* - · ins -

== RUNNER RATE BY BAND (catchable coins only; runners/coins in band) ==

-- 5-minute look --
  mc      
  holders 
  vol     
  fees    
  top10   
  bund    
  snip    
  ins     
  phish   

-- 10-minute look --
  mc      
  holders 
  vol     
  fees    
  top10   
  bund    
  snip    
  ins     
  phish   

-- 15-minute look --
  mc      
  holders 
  vol     
  fees    
  top10   
  bund    
  snip    
  ins     
  phish   

-- 20-minute look --
  mc      
  holders 
  vol     
  fees    
  top10   
  bund    
  snip    
  ins     
  phish   

== TWITTER (TWEET-20K's stored reading, biggest linked account; catchable coins only) — runners with a reading: 0 of 0 ==
  followers 

### Reading
- EMPTY WINDOW: 0 new coins measured, 0 runners, 0 bought. The new-coin looks have been stopped since the old CONFIRM bot was paused (~13:00 UK 6 Dec; last look 13:19:45 UK — OLDER.md 16:10 UK). The site now runs the FLIP pages, which do not write the looks this job reads. Report 7 already flagged this. No band, Twitter or "what changed" reading is possible for this window.
- **Every report from here will be empty until the 5/10/15/20-minute looks are restarted** (or the job is pointed at FLIP's own data). The owner decides; nothing was changed.

### Two-day check (reports 1–8; R8 empty, so this uses R1–R7) — which 10/15-minute bands pick runners in EVERY window
Test as at R4: band rate at least 1.5x that window's base rate in every window, ≥20 coins in the band. Base: 10 min 7.5–9.5%, 15 min 7.3–10.1% (pooled: 10 min 662/7658 = 8.6%; 15 min 575/6098 = 9.4%).
- **MC $60K–$100K — steady, the only band that passed in all seven windows.** 10 min 3.2–5.2x base (162/458 pooled, 35%); 15 min 2.2–4.7x (171/485, 35%). But it is weakening: R7 was the lowest at both looks (10 min 3.2x, 15 min 2.2x). Inside NEW-10M (MC >$10K); NEW-15M/20M have no MC rule. Only +67% to $100K from here.
- **Top 10 16–23% at 15 min — nearly steady:** 1.2/1.9/1.4/1.7/2.0/2.0/1.6x (81/521 pooled, 15.5%); ≥1.5x in five of seven and in all of the last four (R4–R7). At 10 min weaker (0.7–1.75x). Only NEW-5M has a top-10 rule (16–30%, at 5 min); NEW-10M/15M/20M have none. Top 10 23–30% (the other half of NEW-5M's window) is at or below base (0.45–1.4x).
- Above base every time but under 1.5x: holders 400+ at 15 min 1.23–1.6x (311/2315, 13.4%; inside NEW-15M holders >200); holders 100–200 at 15 min 1.26–1.65x (144/1081, 13.3%; inside NEW-10M's >150 only in part, outside NEW-15M's >200); MC $30K–$60K at 15 min 1.22–2.0x (172/1253, 13.7%).
- Volume: $10K–$30K at 15 min was 1.4–2.1x in five of seven (R5 0.97x), 145/1067 pooled (13.6%) — OUTSIDE NEW-10M (≥$50K) and NEW-15M/20M (≥$100K). Volume $120K+ at 15 min was 1.4–2.1x in R1–R6 (inside NEW-15M) but fell to 0.66x in R7. Volume $60K–$120K at 10 min (R4's 'steady but weakening') was 1.3–2.2x, failing 1.5x in R5.
- Steady NEGATIVE bands (every window): holders 0–50 at 15 min 0.09–0.22x; top 10 35%+ 0.38–0.54x at 15 min; MC $8K–$15K 0.26–0.58x at both looks. All three are outside or mostly outside the NEW rules already (holders floors, MC >$10K cuts only the bottom of $8K–$15K).
- Earlier steady signals that did not hold: **bundlers 10–20%** (R4's proposal, 22–27% in R1–R4) cannot be tested since R5 — the bundler field was known for too few coins (R7 4–11 coins in band). **Top 10 10–16%** has stayed at about base since R4 (10 min 0.7–1.3x, 15 min 0.95–1.1x) — drop it from the steady list.
- Safety fields (snipers 0–0.1%, insiders 0–0.1%, fees 0–1, phishing 1–5%) show 1.5–2.7x in R4–R6, but on 8–88 coins a band; the data gap makes them unreadable.
- TWITTER, three windows (R5–R7; R8 none). Runner rate, biggest linked account 1K–20K vs no account: R5 13/158 (8.2%) vs 15/275 (5.5%); R6 30/252 (11.9%) vs 19/281 (6.8%); R7 21/127 (16.5%) vs 14/163 (8.6%) — 1.5x, 1.75x, 1.9x, i.e. above 'none' in every window (pooled 64/537 = 11.9% vs 48/719 = 6.7%, 1.8x). 20K+ followers: 6.4/8.9/10.6% — 1.2–1.3x 'none' every time. Under 1K: 6.1/8.4/2.9% — no better than none. So a mid-size account (1K–20K) is the steady part; follower size above 20K does not add, agreeing with OLDER.md 5 Dec; the 'any account ≈3x' figure there has not repeated (1.2–1.4x). Caveat: TWEET-20K's reading is often taken late (R7: 45 of 100 runner readings at $100K+), so this is not yet a reading a buy could use at 10–15 min.

### Proposal (NOT deployed — owner decides)
- First: restart the new-coin looks (or give this job FLIP's data). Without them there is nothing to test and every 12-hour report is empty.
- Paper-only addition to watch, once looks are back: at the 15-minute look, top 10 16–23% with holders >200 (NEW-15M's holder floor) and volume ≥$10K instead of ≥$100K, no fee floor — top 10 16–23% has been 1.6–2.0x base for four windows, and the $10K–$30K volume band beats the $100K+ band NEW-15M requires. Score it with the real cost model before any money; a $100K finish is not a profit.
- Keep R4's NEW-10M-B (bundlers 10–20%, no fee floor) on hold until the bundler field is known for most coins again.
- Twitter: if a paper test is wanted, a 1K–20K-follower linked account as an extra point, not size above 20K — but only if TWEET-20K reads the account before the 15-minute look.

## Report 9 — 7 Dec 07:34 → 19:34 UK
== $100K RUNNERS — last 12 h (07 Dec, 07:34 → 07 Dec, 19:34 UK) ==
new coins measured: 0 · reached $100K within 6 h of creation: 0 (0.0%) · of them bought by a NEW book: 0
(runners recorded in this window, incl. coins not measured by the looks: 0)

already at/over $100K by the 5-minute look: 0 of 0 runners (too fast for any look)

== MEDIANS: runners vs the rest, per look (catchable coins only: MC $8K–$100K, not yet at $100K) ==
5 min — runners (0): MC - · holders - · vol - · fees - · top 10 - · bund - · snip* - · ins -
        rest (0): MC - · holders - · vol - · fees - · top 10 - · bund - · snip* - · ins -
10 min — runners (0): MC - · holders - · vol - · fees - · top 10 - · bund - · snip* - · ins -
         rest (0): MC - · holders - · vol - · fees - · top 10 - · bund - · snip* - · ins -
15 min — runners (0): MC - · holders - · vol - · fees - · top 10 - · bund - · snip* - · ins -
         rest (0): MC - · holders - · vol - · fees - · top 10 - · bund - · snip* - · ins -
20 min — runners (0): MC - · holders - · vol - · fees - · top 10 - · bund - · snip* - · ins -
         rest (0): MC - · holders - · vol - · fees - · top 10 - · bund - · snip* - · ins -

== RUNNER RATE BY BAND (catchable coins only; runners/coins in band) ==

-- 5-minute look --
  mc      
  holders 
  vol     
  fees    
  top10   
  bund    
  snip    
  ins     
  phish   

-- 10-minute look --
  mc      
  holders 
  vol     
  fees    
  top10   
  bund    
  snip    
  ins     
  phish   

-- 15-minute look --
  mc      
  holders 
  vol     
  fees    
  top10   
  bund    
  snip    
  ins     
  phish   

-- 20-minute look --
  mc      
  holders 
  vol     
  fees    
  top10   
  bund    
  snip    
  ins     
  phish   

== TWITTER (TWEET-20K's stored reading, biggest linked account; catchable coins only) — runners with a reading: 0 of 0 ==
  followers 

### Reading
- EMPTY WINDOW again (second in a row): 0 new coins measured, 0 runners, 0 bought by a NEW book, 0 Twitter readings. The new-coin 5/10/15/20-minute looks have not run since the old CONFIRM bot was paused (~13:00 UK 6 Dec; last look 13:19:45 UK). The site runs the FLIP pages (FLIP live pilot at 0.01 SOL, OLDER.md 7 Dec), which do not write the looks this job reads.
- No band, "what changed" or Twitter comparison is possible. The last readable window is R7 (6 Dec 07:33–13:20 UK); the standing findings are those in the R1–R7 two-day check above (MC $60K–$100K the only band steady in every window but weakening; top 10 16–23% at 15 min nearly steady; Twitter: a 1K–20K-follower account ~1.8x no account, size above 20K adds nothing).
- Side note from FLIP's own data (flip_reach, OLDER.md 7 Dec 13:10 UK, different method — dev ≥1 SOL launches, $15K target, not $100K): no Twitter link 0 of 1,143 reached $15K; with a link 12 of 665 (1.8%). Same direction as the runner reports (a linked account matters), not comparable in size.
- The CSV for this window is header-only (runners100k_2026-12-07_19.csv).
- Next two-day check (step 4) is due at report 12; it will be empty too unless the looks are restarted or this job is pointed at FLIP's data. The owner decides; nothing was changed.

## Report 10 — 7 Dec 19:33 → 8 Dec 07:33 UK
== $100K RUNNERS — last 12 h (07 Dec, 19:33 → 08 Dec, 07:33 UK) ==
new coins measured: 0 · reached $100K within 6 h of creation: 0 (0.0%) · of them bought by a NEW book: 0
(runners recorded in this window, incl. coins not measured by the looks: 0)

already at/over $100K by the 5-minute look: 0 of 0 runners (too fast for any look)

== MEDIANS: runners vs the rest, per look (catchable coins only: MC $8K–$100K, not yet at $100K) ==
5 min — runners (0): MC - · holders - · vol - · fees - · top 10 - · bund - · snip* - · ins -
        rest (0): MC - · holders - · vol - · fees - · top 10 - · bund - · snip* - · ins -
10 min — runners (0): MC - · holders - · vol - · fees - · top 10 - · bund - · snip* - · ins -
         rest (0): MC - · holders - · vol - · fees - · top 10 - · bund - · snip* - · ins -
15 min — runners (0): MC - · holders - · vol - · fees - · top 10 - · bund - · snip* - · ins -
         rest (0): MC - · holders - · vol - · fees - · top 10 - · bund - · snip* - · ins -
20 min — runners (0): MC - · holders - · vol - · fees - · top 10 - · bund - · snip* - · ins -
         rest (0): MC - · holders - · vol - · fees - · top 10 - · bund - · snip* - · ins -

== RUNNER RATE BY BAND (catchable coins only; runners/coins in band) ==

-- 5-minute look --
  mc      
  holders 
  vol     
  fees    
  top10   
  bund    
  snip    
  ins     
  phish   

-- 10-minute look --
  mc      
  holders 
  vol     
  fees    
  top10   
  bund    
  snip    
  ins     
  phish   

-- 15-minute look --
  mc      
  holders 
  vol     
  fees    
  top10   
  bund    
  snip    
  ins     
  phish   

-- 20-minute look --
  mc      
  holders 
  vol     
  fees    
  top10   
  bund    
  snip    
  ins     
  phish   

== TWITTER (TWEET-20K's stored reading, biggest linked account; catchable coins only) — runners with a reading: 0 of 0 ==
  followers 

### Reading
- EMPTY WINDOW, third in a row (R8, R9, R10 — 36 hours): 0 new coins measured, 0 runners, 0 bought by a NEW book, 0 Twitter readings. The job ran normally (started 07:33:17 UTC, exit 0); the 5/10/15/20-minute looks it reads have not been written since the old CONFIRM bot was paused (~13:00 UK 6 Dec; last look 13:19:45 UK). The site runs the FLIP pages, which do not write these looks.
- No band, "what changed" or Twitter comparison is possible. Standing findings are still those of the R1–R7 two-day check (under Report 8): MC $60K–$100K the only band steady in every window (weakening in R7); top 10 16–23% at 15 min nearly steady; Twitter: a 1K–20K-follower linked account ~1.8x the rate of no account, size above 20K adds nothing.
- The CSV for this window is header-only (runners100k_2026-12-08_07.csv).
- Next two-day check (step 4) is due at report 12 (8 Dec ~19:30 → 9 Dec ~07:30 UK). It will be empty unless the looks are restarted or this job is pointed at FLIP's data. The owner decides; nothing was changed.

## Report 11 — 8 Dec 07:33 → 19:33 UK
== $100K RUNNERS — last 12 h (08 Dec, 07:33 → 08 Dec, 19:33 UK) ==
new coins measured: 0 · reached $100K within 6 h of creation: 0 (0.0%) · of them bought by a NEW book: 0
(runners recorded in this window, incl. coins not measured by the looks: 0)

already at/over $100K by the 5-minute look: 0 of 0 runners (too fast for any look)

== MEDIANS: runners vs the rest, per look (catchable coins only: MC $8K–$100K, not yet at $100K) ==
5 min — runners (0): MC - · holders - · vol - · fees - · top 10 - · bund - · snip* - · ins -
        rest (0): MC - · holders - · vol - · fees - · top 10 - · bund - · snip* - · ins -
10 min — runners (0): MC - · holders - · vol - · fees - · top 10 - · bund - · snip* - · ins -
         rest (0): MC - · holders - · vol - · fees - · top 10 - · bund - · snip* - · ins -
15 min — runners (0): MC - · holders - · vol - · fees - · top 10 - · bund - · snip* - · ins -
         rest (0): MC - · holders - · vol - · fees - · top 10 - · bund - · snip* - · ins -
20 min — runners (0): MC - · holders - · vol - · fees - · top 10 - · bund - · snip* - · ins -
         rest (0): MC - · holders - · vol - · fees - · top 10 - · bund - · snip* - · ins -

== RUNNER RATE BY BAND (catchable coins only; runners/coins in band) ==

-- 5-minute look --
  mc      
  holders 
  vol     
  fees    
  top10   
  bund    
  snip    
  ins     
  phish   

-- 10-minute look --
  mc      
  holders 
  vol     
  fees    
  top10   
  bund    
  snip    
  ins     
  phish   

-- 15-minute look --
  mc      
  holders 
  vol     
  fees    
  top10   
  bund    
  snip    
  ins     
  phish   

-- 20-minute look --
  mc      
  holders 
  vol     
  fees    
  top10   
  bund    
  snip    
  ins     
  phish   

== TWITTER (TWEET-20K's stored reading, biggest linked account; catchable coins only) — runners with a reading: 0 of 0 ==
  followers 

### Reading
- EMPTY WINDOW, fourth in a row (R8–R11 — 48 hours): 0 new coins measured, 0 runners, 0 bought by a NEW book, 0 Twitter readings. The job ran normally (started 19:33:36 UTC, finished 19:35:06 UTC, exit 0); the 5/10/15/20-minute looks it reads have not been written since the old CONFIRM bot was paused (~13:00 UK 6 Dec; last look 13:19:45 UK).
- No band, "what changed" or Twitter comparison is possible. Standing findings are still those of the R1–R7 two-day check (under Report 8): MC $60K–$100K the only band steady in every window (weakening in R7); top 10 16–23% at 15 min nearly steady; Twitter: a 1K–20K-follower linked account ~1.8x the rate of no account, size above 20K adds nothing (in line with OLDER.md 5 Dec 14:20 UK).
- The CSV for this window is header-only (runners100k_2026-12-08_19.csv).
- Next two-day check (step 4) is due at report 12 (8 Dec ~19:30 → 9 Dec ~07:30 UK). It will have no new data unless the looks are restarted or this job is pointed at FLIP's data. The owner decides; nothing was changed.

## Report 12 — 8 Dec 19:33 → 9 Dec 07:33 UK
== $100K RUNNERS — last 12 h (08 Dec, 19:33 → 09 Dec, 07:33 UK) ==
new coins measured: 0 · reached $100K within 6 h of creation: 0 (0.0%) · of them bought by a NEW book: 0
(runners recorded in this window, incl. coins not measured by the looks: 0)

already at/over $100K by the 5-minute look: 0 of 0 runners (too fast for any look)

== MEDIANS: runners vs the rest, per look (catchable coins only: MC $8K–$100K, not yet at $100K) ==
5 min — runners (0): MC - · holders - · vol - · fees - · top 10 - · bund - · snip* - · ins -
        rest (0): MC - · holders - · vol - · fees - · top 10 - · bund - · snip* - · ins -
10 min — runners (0): MC - · holders - · vol - · fees - · top 10 - · bund - · snip* - · ins -
         rest (0): MC - · holders - · vol - · fees - · top 10 - · bund - · snip* - · ins -
15 min — runners (0): MC - · holders - · vol - · fees - · top 10 - · bund - · snip* - · ins -
         rest (0): MC - · holders - · vol - · fees - · top 10 - · bund - · snip* - · ins -
20 min — runners (0): MC - · holders - · vol - · fees - · top 10 - · bund - · snip* - · ins -
         rest (0): MC - · holders - · vol - · fees - · top 10 - · bund - · snip* - · ins -

== RUNNER RATE BY BAND (catchable coins only; runners/coins in band) ==

-- 5-minute look --
  mc      
  holders 
  vol     
  fees    
  top10   
  bund    
  snip    
  ins     
  phish   

-- 10-minute look --
  mc      
  holders 
  vol     
  fees    
  top10   
  bund    
  snip    
  ins     
  phish   

-- 15-minute look --
  mc      
  holders 
  vol     
  fees    
  top10   
  bund    
  snip    
  ins     
  phish   

-- 20-minute look --
  mc      
  holders 
  vol     
  fees    
  top10   
  bund    
  snip    
  ins     
  phish   

== TWITTER (TWEET-20K's stored reading, biggest linked account; catchable coins only) — runners with a reading: 0 of 0 ==
  followers 

### Reading
- EMPTY WINDOW, fifth in a row (R8–R12 — 60 hours): 0 new coins measured, 0 runners, 0 bought by a NEW book, 0 Twitter readings. The job ran normally (started 07:33:11 UTC, finished 07:35:39 UTC, exit 0); the 5/10/15/20-minute looks it reads have not been written since the old CONFIRM bot was paused (~13:00 UK 6 Dec; last look 13:19:45 UK).
- No band, "what changed" or Twitter comparison is possible. The CSV for this window is header-only (runners100k_2026-12-09_07.csv).

### Two-day check (step 4, due at report 12) — no new windows since R7
- The saved CSVs from R8–R12 are all header-only, so the all-windows comparison is unchanged from the R1–R7 check under Report 8. Nothing new is steady or dropped.
- Standing result (R1–R7): MC $60K–$100K is the only band that picked runners above base in every window at both 10 and 15 min (10 min 3.2–5.2x, 15 min 2.2–4.7x; ~35% pooled), weakening in R7. It is INSIDE NEW-10M's MC floor (>$10K); NEW-15M/20M have no MC rule. Top 10 16–23% at 15 min is nearly steady (≥1.5x in five of seven, ~15.5% pooled); no NEW-10M/15M/20M rule uses top 10, and NEW-5M's 16–30% window is at 5 min. Volume $10K–$30K at 15 min (1.4–2.1x in five of seven) is OUTSIDE NEW-10M/15M/20M volume floors.
- Twitter (two-plus reports carried it: R5–R7): a linked account with 1K–20K followers ran ~1.8x the rate of no account in every window (pooled 11.9% vs 6.7%); 20K+ followers 1.2–1.3x; under 1K no better than none. Agrees with OLDER.md 5 Dec 14:20 UK that size above 20K does not add; the "any account ≈3x" figure has not repeated.
- Proposal (not deployed; the owner decides): none new. The R8 proposals stand. The practical blocker is data: this report cannot run on FLIP's pages until either the 5/10/15/20-minute looks are restarted or the job is pointed at FLIP's data. Nothing was changed.
- Next two-day check is due at report 16 (10 Dec ~19:30 → 11 Dec ~07:30 UK).

## Report 13 — 9 Dec 07:33 → 19:33 UK
== $100K RUNNERS — last 12 h (09 Dec, 07:33 → 09 Dec, 19:33 UK) ==
new coins measured: 0 · reached $100K within 6 h of creation: 0 (0.0%) · of them bought by a NEW book: 0
(runners recorded in this window, incl. coins not measured by the looks: 0)

already at/over $100K by the 5-minute look: 0 of 0 runners (too fast for any look)

== MEDIANS: runners vs the rest, per look (catchable coins only: MC $8K–$100K, not yet at $100K) ==
5 min — runners (0): MC - · holders - · vol - · fees - · top 10 - · bund - · snip* - · ins -
        rest (0): MC - · holders - · vol - · fees - · top 10 - · bund - · snip* - · ins -
10 min — runners (0): MC - · holders - · vol - · fees - · top 10 - · bund - · snip* - · ins -
         rest (0): MC - · holders - · vol - · fees - · top 10 - · bund - · snip* - · ins -
15 min — runners (0): MC - · holders - · vol - · fees - · top 10 - · bund - · snip* - · ins -
         rest (0): MC - · holders - · vol - · fees - · top 10 - · bund - · snip* - · ins -
20 min — runners (0): MC - · holders - · vol - · fees - · top 10 - · bund - · snip* - · ins -
         rest (0): MC - · holders - · vol - · fees - · top 10 - · bund - · snip* - · ins -

== RUNNER RATE BY BAND (catchable coins only; runners/coins in band) ==

-- 5-minute look --
  mc      
  holders 
  vol     
  fees    
  top10   
  bund    
  snip    
  ins     
  phish   

-- 10-minute look --
  mc      
  holders 
  vol     
  fees    
  top10   
  bund    
  snip    
  ins     
  phish   

-- 15-minute look --
  mc      
  holders 
  vol     
  fees    
  top10   
  bund    
  snip    
  ins     
  phish   

-- 20-minute look --
  mc      
  holders 
  vol     
  fees    
  top10   
  bund    
  snip    
  ins     
  phish   

== TWITTER (TWEET-20K's stored reading, biggest linked account; catchable coins only) — runners with a reading: 0 of 0 ==
  followers 

### Reading
- EMPTY WINDOW, sixth in a row (R8–R13 — 72 hours): 0 new coins measured, 0 runners, 0 bought by a NEW book, 0 Twitter readings. The job ran normally (started 19:33:25 UTC, finished 19:34:43 UTC, exit 0); the 5/10/15/20-minute looks it reads have still not been written since the old CONFIRM bot was paused (~13:00 UK 6 Dec; last look 13:19:45 UK).
- No band, "what changed" or Twitter comparison is possible. The CSV for this window is header-only (runners100k_2026-12-09_19.csv).
- Standing findings are unchanged from the R1–R7 check (under Reports 8 and 12): MC $60K–$100K the only band steady in every window (weakening in R7); top 10 16–23% at 15 min nearly steady; Twitter: a 1K–20K-follower linked account ~1.8x the rate of no account, size above 20K adds nothing.
- Next two-day check (step 4) is due at report 16 (10 Dec ~19:30 → 11 Dec ~07:30 UK). It will have no new data unless the looks are restarted or this job is pointed at FLIP's data. The owner decides; nothing was changed.

## Report 14 — 9 Dec 19:33 → 10 Dec 07:33 UK
== $100K RUNNERS — last 12 h (09 Dec, 19:33 → 10 Dec, 07:33 UK) ==
new coins measured: 0 · reached $100K within 6 h of creation: 0 (0.0%) · of them bought by a NEW book: 0
(runners recorded in this window, incl. coins not measured by the looks: 0)

already at/over $100K by the 5-minute look: 0 of 0 runners (too fast for any look)

== MEDIANS: runners vs the rest, per look (catchable coins only: MC $8K–$100K, not yet at $100K) ==
5 min — runners (0): MC - · holders - · vol - · fees - · top 10 - · bund - · snip* - · ins -
        rest (0): MC - · holders - · vol - · fees - · top 10 - · bund - · snip* - · ins -
10 min — runners (0): MC - · holders - · vol - · fees - · top 10 - · bund - · snip* - · ins -
         rest (0): MC - · holders - · vol - · fees - · top 10 - · bund - · snip* - · ins -
15 min — runners (0): MC - · holders - · vol - · fees - · top 10 - · bund - · snip* - · ins -
         rest (0): MC - · holders - · vol - · fees - · top 10 - · bund - · snip* - · ins -
20 min — runners (0): MC - · holders - · vol - · fees - · top 10 - · bund - · snip* - · ins -
         rest (0): MC - · holders - · vol - · fees - · top 10 - · bund - · snip* - · ins -

== RUNNER RATE BY BAND (catchable coins only; runners/coins in band) ==

-- 5-minute look --
  mc      
  holders 
  vol     
  fees    
  top10   
  bund    
  snip    
  ins     
  phish   

-- 10-minute look --
  mc      
  holders 
  vol     
  fees    
  top10   
  bund    
  snip    
  ins     
  phish   

-- 15-minute look --
  mc      
  holders 
  vol     
  fees    
  top10   
  bund    
  snip    
  ins     
  phish   

-- 20-minute look --
  mc      
  holders 
  vol     
  fees    
  top10   
  bund    
  snip    
  ins     
  phish   

== TWITTER (TWEET-20K's stored reading, biggest linked account; catchable coins only) — runners with a reading: 0 of 0 ==
  followers 

### Reading
- EMPTY WINDOW, seventh in a row (R8–R14 — 84 hours): 0 new coins measured, 0 runners, 0 bought by a NEW book, 0 Twitter readings. The job ran normally (started 07:33:24 UTC, finished 07:35:50 UTC, exit 0); the 5/10/15/20-minute looks it reads have still not been written since the old CONFIRM bot was paused (~13:00 UK 6 Dec; last look 13:19:45 UK).
- No band, "what changed" or Twitter comparison is possible. The CSV for this window is header-only (runners100k_2026-12-10_07.csv).
- Standing findings are unchanged from the R1–R7 check (under Reports 8 and 12): MC $60K–$100K the only band steady in every window (weakening in R7); top 10 16–23% at 15 min nearly steady; Twitter: a 1K–20K-follower linked account ~1.8x the rate of no account, size above 20K adds nothing.
- Next two-day check (step 4) is due at report 16 (10 Dec ~19:30 → 11 Dec ~07:30 UK). It will have no new data unless the looks are restarted or this job is pointed at FLIP's data. The owner decides; nothing was changed.
