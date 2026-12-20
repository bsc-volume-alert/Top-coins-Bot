# JACK DUVAL — side-wallet research (started 9 Dec 2026)

Owner's aim: find the wallets that buy before Jack Duval's public buy (his "side wallets") so their buys can be followed.
Public wallet (owner confirmed 9 Dec 18:25 UK): BAr5csYtpWoNpwhUjixX7ZPHXkUciFZzjBp9uNxZXJPh
Tools (all read-only, reports/books/tools/): jd_probe.mjs, jd_coins.mjs, jd_window.mjs, jd_reverse.mjs. Job outputs in older-data jobs/.

## 9 Dec 2026 19:30–19:55 UK — pilot (owner's go 18:50)
Plan agreed with ChatGPT's two reviews: overlap only ranks candidates; reverse check; before AND after his buy; money link needed before calling a wallet his.

### Step 1 — his own trades, 10 days (job jd194020)
- The address gets ~14,000 txs a day that only reference it (read-only, program DhpyNW…); it signs ~150 a day itself. 3,088 token accounts. Balance 26.6 SOL.
- 247 coins with a SOL buy 29 Nov → 9 Dec (9 Dec: 44). First buy median 2.0 SOL at a market cap of ~120 SOL ≈ $7.2K (SOL $61); only 10 first buys ≥ $20K. NOT the $20–60K entry the owner expected.
- Pattern: first buy, 3–8 more buys within 1–2 min, one sell of everything, often 30–150 s after the first buy.
- Result on the 158 coins fully sold: 752.8 SOL in → 509.3 out = −243.5 SOL, 4 winners. 89 coins not fully sold (415 SOL in). Not hand-checked on a single transaction, but consistent with the price path below.
- Plain transfers: received 1,000.9 SOL from 2UPzAimP…Mt4s (a high-volume service wallet: 114,000 SOL through it in 5 days — not informative); sent 535 SOL to 2U718GKJ…3mq7 (7 Dec 04:06–05:20; that wallet now empty, no plain transfers out) and 100.5 SOL to 7uTT8Xi5…i8pZ (very busy address).
- Earlier listing of "SOL sent to 109 addresses" was mostly bonding-curve payments inside buys — ignore.

### Step 2 — buyers before / after his first buy, 24 coins 5–9 Dec, window −30 min / +10 min (job jw194426)
- Coin age at his first buy: median 25 s (20 of 24 under 60 s). ~125 distinct buyers ahead of him. Price 10 min later: median 0.51× his entry; +60 s 0.95×.
- GROUP A (bought before him on 21/24, ~2.5 SOL each, median lead 13 s, still holding at his buy on 19–21, SELL IN THE SAME SECOND HE SELLS):
  HSeCG7T2KCTuVAARGXZuxBNZg6pas1EdJdjn7Xyy1ENB · 6QGRJVuAGg9AGLLSf5HvFd7KCYV1Hfb43xkGjo8eHcYx · ENGkTtUanFtqD5avHk5jJARwZNz5DX1AZ8TGQqASw8CT · 5m1GCXJqvYv9wC5qf8njetG39pBwCSTb11XwY3sQkW7a
- GROUP B (20/24, same size and lead, SELL 4–14 s AFTER HIS BUY — into the followers):
  HUVgCACkyBREwS2NcCWKvPHiMEX6ifV4SQ27QGjK1qV4 · ENmPKafBRwEkXoApr3zDoZMbr3LQmo1DigxX8ib9ynHS · BUNCsjq3mTPho1cnBqsz8F3tZNRewhJft5oD38m1rsEP
- Each holds ~2–3% of supply at his buy (7 wallets ≈ 15–20%).
- Not his: haqq6qnV…qqqq and G9PvVCC9… (snipers, already out at his buy); D7ViDF8o… (see step 3).
- Launch wallets 55zWLAZp…, gP9rFwXW…, DHr6UAXD…, 8KqruPiE… are among the first 5 buyers on 14/24 coins → most of these coins come from one launcher.
- 100–600 new buyers arrive after his buy.
- Pricing: 136,112 full rows.

### Step 3 — reverse check and money links, 5 days (job jr194913)
| wallet | its coins | also Jack's | share of ITS coins | share of JACK's 115 | before him | result on Jack's coins |
|---|---|---|---|---|---|---|
| HSeCG7 (A) | 133 | 111 | 83% | 97% | 111 | +20.6 SOL |
| 6QGRJV (A) | 133 | 112 | 84% | 97% | 112 | +7.9 |
| ENGkTt (A, read back to 7 Dec only) | 63 | 55 | 87% | 48% | 54 | +20.2 |
| 5m1GCX (A) | 116 | 95 | 82% | 83% | 95 | +78.0 |
| HUVgCA (B) | 112 | 92 | 82% | 80% | 91 | +128.8 |
| ENmPKa (B) | 110 | 90 | 82% | 78% | 89 | +84.0 |
| BUNCsj (B) | 110 | 90 | 82% | 78% | 89 | +117.9 |
| D7ViDF | 1137 | 37 | 3% | 32% | 37 | −0.7 → a mass sniper, dropped |
- The 7 together: about +457 SOL on Jack's coins in 5 days; roughly flat on their other coins. Median lead 11–12 s. Balances 45–170 SOL each.
- Money: no direct transfer between any of the 7 and the public wallet in 5 days, no shared funder or collector found. Each sent profits once to a different address. TIMING: on 7 Dec 04:06 UK the public wallet started sending 535 SOL out, 5m1GCX sent 72.5 SOL and HUVgCA sent 89.7 SOL in the same minute; ENmPKa sent 36 SOL at 05:24 (public wallet's second leg 05:19–05:20).
- Pricing: 576,150 full rows (two very busy addresses hit the time cut).

### Conclusion so far
- The 7 wallets are one operator (same size, same second, same coins) and they trade around the public wallet: in ~11 s before it, group B out into its followers, group A out with it. The public wallet itself loses.
- Same-operator-as-Jack is supported by the sell timing and the 7 Dec cash-out minute, NOT yet by a money link. Alternative not excluded: a separate bot team that front-runs a signal Jack also follows and copy-sells on his sell.
- LESSON: the owner's picture of the target (entry $20–60K, waits) was wrong for this wallet — check the wallet's own trades before designing windows.

### Next (proposed, waiting for the owner)
1. Second hop on the cash-out addresses (9G2tnUoa…, 5JgBBtaY…, HpTFooG7…, EfyDuvE7…, 4gRbPLB2…, Eb3VmVb1…, F2bNq1ex…, 6iTzxKjq…, CdwN5Rju…, 2U718GKJ…) — do they meet?
2. Who funded the 7 originally (their first transactions).
3. Paper test of following them: buy when 3+ of the 7 buy the same new coin; exits at Jack's buy +5 s / with group B; realistic fills.

## 10 Dec 2026 04:16–04:25 UK — "even if they're not Jack's: how profitable are they, how often do they buy, can we copy them and sell at 2x?" (job jc041809, tool jd_copy.mjs)
Owner's point: ownership doesn't matter; they buy before Jack almost every time and look very profitable.
5 days (5 Dec 04:18 → 10 Dec 04:18 UK), own-signed trades:
| wallet | coins | /day | won / lost | win % | SOL in → out | result | median return | median hold |
|---|---|---|---|---|---|---|---|---|
| A1 HSeC | 142 | 28 | 44 / 82 | 35% | 396.5 → 377.5 | −19.0 (one coin −39.1) | 0.76x | 86 s |
| A2 6QGR | 142 | 28 | 48 / 79 | 38% | 367.2 → 385.5 | +18.4 | 0.83x | 80 s |
| A3 ENGk | 140 | 28 | 47 / 82 | 36% | 371.7 → 407.3 | +35.6 | 0.80x | 80 s |
| A4 5m1G | 125 | 25 | 55 / 67 | 45% | 342.3 → 415.2 | +72.9 | 0.93x | 71 s |
| B1 HUVg | 120 | 24 | 75 / 45 | 63% | 382.2 → 518.2 | +136.1 | 1.16x | 27 s |
| B2 ENmP | 118 | 24 | 68 / 50 | 58% | 389.1 → 480.4 | +91.3 | 1.08x | 24 s |
| B3 BUNC | 118 | 24 | 65 / 53 | 55% | 366.3 → 487.7 | +121.4 | 1.08x | 24 s |
- Total +456.7 SOL on ~2,615 SOL turned over (+17%). Group B (sell ~25 s in, into Jack's followers) makes 76% of it; group A (holds to Jack's sell) wins only 35–45% of coins.
- Signals (3+ of the 7 in the same coin): 138 in 5 days (12–47 a UK day), all 7 on 116. They buy IN THE SAME SLOT (median spread 0 slots) = one bundled block. Active 00:00–15:00 UK, nothing 16:00–24:00. Jack bought 115 of the 138 (83%), median 20 s after the signal.
- COPY TEST (buy at the first market trade ~1 / 2 / 4 s after the signal; path = others' trades ≥0.05 SOL for 10 min; 7% round trip):
  - Our entry price vs theirs: 1.34x / 1.28x / 1.22x (the price sags after their block, so later is cheaper).
  - Reached 2x: 27–30% of coins; 2x without first falling 30%: 15–19%. Median high 1.44–1.54x, median low 0.33–0.36x.
  - 2x or −30% stop: win 16–20%, avg 0.84–0.89x, net −18% to −23% a trade. 1.5x/−30%: net −14% to −20%. 1.3x/−25%: net −15% to −18%. Hold 10 min: avg 0.75x.
  - Best rule: sell 5 s after Jack's buy — avg 1.00–1.03x gross, net −4% to −7%. On the 114 coins Jack bought 1.11–1.14x; on the 23 he didn't 0.47x (cannot be known at entry).
- CONCLUSION: copying them after the fact loses on every exit tested. Their profit is the same-block entry (22–34% cheaper than a copier) sold into Jack's followers; a 2x target is reached too rarely.
- Caveats: target fills assumed at the target price; one dust-price glitch (flatters); 20 coins hit the page cap before 10 min; no hand-check against an explorer; 5 days only.
- Untested idea from the data: since price sags after their block and Jack buys ~20 s after the signal, a later entry (8–15 s) sold 5 s after Jack's buy may be better than 1–4 s. Proposed next test, waiting for the owner.

## 10 Dec 2026 04:35–04:50 UK — "are they fresh wallets or a long history with Jack?" (job jh044628, tool jd_history.mjs)
- AGE: group A created 27 Jul (A2) and 4 Aug 2026 (A1, A3, A4) = 128–136 days. Group B: B1 and B3 16 Oct, B2 26 Oct = 45–54 days. Jack's public wallet: 15 Feb 2025 (663 days), first trade 22 Apr 2025.
- FIRST FUNDER: 6 of the 7 were first funded by the SAME wallet 5tzFkiKscXHK5ZXCGbXZxdw7gTjjD1mBwuoFbhUvuAi9 (18.6–28.7 SOL each) and traded within minutes. B2 was first funded from 2UPzAimP… (the high-volume service wallet that also sent Jack's public wallet 1,000 SOL — weak link, it serves thousands). → the 7 are one operator, now with a money link between themselves. Still no direct money link to Jack's public wallet.
- OVERLAP WITH JACK, sample 12-hour windows (02:00–14:00 UK); group A coins / also Jack's / before him:
  - 12 Aug: 1–2 / 0–1 / 0 (Jack bought 14) — NOT on his coins yet.
  - 11 Sep: 24–28 / 12–15 / 11–14 (Jack 26) — about half.
  - 11 Oct: 12 / 8 / 8 (read cut short).
  - 26 Oct: nobody traded.
  - 10 Nov: 4 / 4 / 4. 19 Nov: 10–11 / 10 / 8–9. 24 Nov: 19–22 / 19–22 / 7–10 (all his coins, before him on about half). 28 Nov: 19–21 / 16–18 / 14–15. 2 Dec: 3 / 3 / 2–3.
  - Group B joined mid/late Oct; first seen on his coins 10 Nov (B2), all three by 28 Nov.
- So: not fresh. They have traded Jack's coins since at least early/mid September (~3 months), not in the wallets' first weeks, and near 100% of their coins from November.
- Caveat: single 12-hour samples, not full history; two windows cut short. Next: look at 5tzFki… (who funded it, what else it funds).

## 10 Dec 2026 05:00–05:06 UK — "who buys before the bundle of 7? anyone over 70%?" (job jb050234, tool jd_prior.mjs)
Owner dropped the copy-the-bundle idea ("no point, we want profit") and asked to go one step back.
118 bundle coins in 5 days (3+ of A1, A4, B1, B2, B3). The bundle buys a median 21 slots (8.4 s) after launch (quarter points 11 / 78 slots); a median 27 buyers and 22.7 SOL are already in.
- 7 wallets are ahead of the bundle on ≥70% of its coins:
  - haqq6qnV…qqqq 89% — mass sniper (2,234+ coins in 24 h, 0% of them bundle coins). Noise.
  - DHr6UAXDTjY7rwdqWZy6c6mPWzeHs94btnbbNQ3v1qRr 72% (85 coins) — THE CREATOR of 84 of the 116 coins whose launch was seen; first buyer every time, ~0.01 SOL.
  - 8KqruPiE…Y4wW, 55zWLAZp…s6Af, EVNLe3KY…3qWy, gP9rFwXW…6PwH, E2tQsWbC…Rsce — 72% each, all in the LAUNCH BLOCK of DHr6's coins (84 of 85) = the creator's own launch bundle.
- So 72% of the bundle's coins come from ONE launcher (DHr6UA). 29 creators in all; 26 of them made one coin only.
- Reverse, last 24 h: DHr6 launched ~26–30 coins; the bundle of 7 bought about half of them (10–14). Bundle coins in those 24 h: 39.
- Others: HWZKUBLB 39% (23% reverse), GuSv8Fpu 32% (11%), 76VnVYPU 31% (6%), G9PvVCC9 31%, GAZ57VGo 30% (1%) — snipers, not followers of the bundle's picks.
- Chain as it stands: DHr6 creates + 5 launch-block wallets → ~5.6 s later the bundle of 7 → ~20 s after that Jack's public wallet → 100–600 followers → dump. One operation is the simplest reading; no money link checked between DHr6 and the 7 yet.
- Nobody "copy-trades into" the bundle: the only consistent wallets ahead of it are the launcher's own. The upstream signal is "DHr6UA created a coin".
- Proposed test (waiting for the owner): every DHr6 launch in the last 5 days, buy 2–5 slots after launch, exits at bundle / Jack's buy +5 s / 2x, split by whether the bundle came.

## 10 Dec 2026 05:07–05:45 UK — launch-sniping test on the launcher DHr6UA… (owner's go 05:07; tool jd_launch.mjs; final job jl053805)
- First run (jl050859) was cut off at 05:12 by a bot redeploy from another chat (pm2 log: older / older-pub exited via SIGINT at 04:06, 04:52, 05:12, 05:27 — deliberate restarts, exit 0; no out-of-memory lines; 2.3 GB free). Not caused by the job. LESSON: a redeploy kills the running research job and leaves a .txt.tmp; just repost.
- Second run's averages were distorted by a few bad price prints (2–6x swings between entry delays); third run uses trades ≥0.1 SOL, the middle price of the entry slot +2, and shows averages capped at 5x. Figures below are from the third run.
- 181 confirmed DHr6 launches in 5 days (17–60 a UK day). Bundle of 7 came on 93 (51%), median 6.8 s after launch (within 16 s on 70). Jack bought on 89 (49%), median 29.6 s after launch. Launch block: median 3.0 SOL bought; the launcher or its 5 launch wallets start SELLING a median 2.0 s after launch. Buyers in 10 min: 226 with the bundle, 56 without.
- Price from entry (1.2–2 s after launch): reached 2x on 33%, 2x without first falling 30% on 23%; median high 1.43–1.48x, median low ~0.5x.
- Exits (181 trades, 7% round trip, capped avg):
  | exit | 0.4 s | 1.2 s | 2 s | 3.2 s |
  |---|---|---|---|---|
  | 2x or −30% stop | −20.0% | −12.7% | −13.2% | −17.3% |
  | 1.3x or −25% stop | −21.4% | −15.9% | −15.9% | −19.0% |
  | ~1 s after the bundle buys (30 s if none) | +0.7% | +5.2% | +5.9% | +0.9% |
  | 5 s after Jack's buy (60 s if none) | −1.9% | +2.4% | +3.2% | −1.2% |
  | hold 30 s | −4.0% | −0.8% | −0.6% | −3.8% |
  | watch rule (bundle within 16 s → sell 5 s after Jack; none → sell at 16 s) | +0.2% | +5.0% | +5.6% | +0.8% |
- "Sell ~1 s after the bundle" at 1.2–2 s entry: avg 1.12–1.13x, median 1.09–1.16x, win 51–52%. Bundle came: 1.60x, 96% win. Didn't: 0.62–0.63x.
- Watch rule by UK day at 0.1 SOL (1.2 s entry): 5 Dec −0.01, 6 Dec +0.12, 7 Dec −0.30, 8 Dec +0.76, 9 Dec +0.19, 10 Dec +0.71 = +1.47 SOL on 181 trades.
- VERDICT: the first test in this study that is positive on paper, but thin (+5% a trade) and only in a 1.2–2 s entry window; outside it ≈ 0. Everything rides on the bundle arriving (a coin flip, unknown at entry). Not in the figures: real landing delay and slippage in the first seconds (7% is probably too low there), our own price impact, failed transactions. Fixed 2x targets lose.
- Proposed (waiting for the owner): a live PAPER book on the bot — buy when DHr6 creates, sell ~1 s after the 3rd bundle wallet buys, else at 16 s — recording real landing delay; no real money until the paper fills match.

## 10 Dec 2026 14:22–14:30 UK — ChatGPT's review of the whole study, and the corrected replay (tool jd_launch2.mjs, job jm142406)
ChatGPT's verdict: paper-test; the replay had faults. Checked against the code — it was RIGHT on:
- entry price used the entry slot plus the next two (look-ahead);
- the "sell after the bundle" exit used a bundle arriving any time in 10 min, even after the 30 s timeout (hindsight);
- trade prints are not our quote; jd_copy removed the 7 and Jack from the price path;
- the daily watch-rule total (+1.47 SOL = +8.1% a trade) was uncapped while the table (+5.0%) was capped — same trades, two bases. My inconsistency.
Corrected replay: fills on the bonding-curve state (curve token balance + 73M virtual, k = 30 × 1.073e9) at the END of a named slot; exit = first thing seen (3rd bundle wallet, or timeout), sell lands 1/2/4 slots later; fee 1.25% a leg + 0.001 SOL a leg; uncapped, capped and without-best-3 from the same trades.
- Curve model check on 13,482 real buys: SOL paid ÷ model = median 1.03 (10–90%: 1.014–1.905) → fits for most; real cost of a buy ≈ 3%, a tail fits badly (multi-leg transactions).
- 162 launches priced. Bundle seen within ~18 s of launch on 66 (41%) — not the 51% of the hindsight version. Jack bought on 78.
- RULE "bundle seen or 16 s timeout", net at 0.1 SOL:
  | buy lands | per trade | total 162 trades | without best 3 | win |
  |---|---|---|---|---|
  | 1.2 s | −0.2% | −0.05 SOL | −0.48 | 43% |
  | 2.0 s | +5.7% | +0.92 SOL | +0.51 | 48% |
  | 2.4 s | +6.2% | +1.01 SOL | +0.57 | 47% |
  | 2.8 s | +6.5% | +1.05 SOL | +0.64 | 46% |
  Sell landing 1, 2 or 4 slots after the decision makes almost no difference. Bundle seen in time: +55% a trade, ~100% wins. Not seen: −29% a trade.
- 30 s timeout: about the same (+5.6% to +6.9% at 2–2.8 s).
- "Hold to Jack's buy" rule: +42% a trade uncapped but about −0.1 SOL without its best 3 trades → three outliers, not a rule.
- Base case by UK day (2.0 s buy): 6 Dec −0.03, 7 Dec +0.16, 8 Dec −0.03, 9 Dec +0.21, 10 Dec +0.61 SOL.
- READING: the edge survives the corrections at about +6% a trade, but only from a 2.0 s entry (1.2 s ≈ 0), on 5 days, with two-thirds of the profit on one day. Break-even bundle arrival ≈ 35%; observed 41%. In money: about +0.006 SOL a trade ≈ 0.2 SOL a day at 0.1 SOL. Size cannot grow much: the curve holds ~33 virtual SOL at entry, so 1 SOL moves the price ~3% each way.
- Still not modelled: whether our transactions land at all, failed sells, the real delay in seeing the bundle.
- Next (ChatGPT and I agree): a live shadow/paper book with frozen rules, 200+ launches over 10+ days; then the same bundle at its other launchers. Funder trace deferred. Waiting for the owner's go (bot code change).

## 10 Dec 2026 16:35–16:45 UK — has the launcher stayed the same? can the bundle's arrival be predicted? (tool jd_predict.mjs, job jq163636)
Owner: predicting the bundle is "a great idea"; wants Jack's wallet tracked continuously because the launcher may change.
A. THE LAUNCHER IS NEW. DHr6UA… first seen 1 Dec 2026 00:56 UK (10 days old), first funded 18.68 SOL from 2UPzAimP… (the busy service wallet), first coin two minutes later.
- Who created the coins bundle wallet A1 bought (12-hour samples): 8 Dec 12 of 16 by DHr6 (75%); 5 Dec 13 of 24 (54%); 2 Dec 2 of 3. Before 1 Dec: 0%.
- Before DHr6: 28 Nov 21 coins from 15 creators (Bjr89zvd…BHJr ×7); 24 Nov 21 coins / 18 creators; 19 Nov 10 / 9 (Bjr89z ×2); 11 Oct 18 / 17; 26 Sep 12 / 11; 11 Sep 21 / 19. Mostly one-coin creators, with a repeat launcher now and then (Bjr89z in late Nov).
- So the launcher is NOT fixed for months: the current one is 10 days old and the previous repeat one lasted about 10 days. LESSON: the launch-sniping test (5 days) covers half this launcher's whole life. Any rule tied to one launcher wallet has a short shelf life; the durable handle is "whoever creates the coins the 7 buy".
B. PREDICTING THE BUNDLE (166 launches; base rule = buy lands 5 slots after launch, sell 2 slots after the bundle is seen or at 16 s; all launches: bundle 40%, +5.4% a trade, +0.90 SOL; FIRST HALF +1.1%, SECOND HALF +9.7% — the edge is nearly all 9–10 Dec).
- Holds in BOTH halves: 3+ outside buyers in slots 1–4 → 100 launches, bundle 45%, +11.0% a trade (+8.0% / +13.8%), +1.10 SOL; under 3 → 66 launches, −3.0% (−8.8% / +3.1%). 7+ buyers in the launch block → +7.6% (+3.9% / +11.3%); 6 or fewer → +0.3%.
- Hours: 06:00–09:00 UK +16% in both halves (28 launches); 09:00–12:00 about −2% in both (55 launches); 12:00–16:00 about 0.
- Gap 10–60 min since its previous launch: negative in both halves (36 launches, −3.5%).
- Flip between halves (not usable): previous-launch bundle, launch-block SOL, launch wallet already sold, curve level, gap under 2 min.
- READING: no strong predictor. "3+ outsiders buying in the first 1.6 s" is the only filter that helps in both halves, lifting arrival from 40% to 45% and the result from +5% to +11% — found in-sample on 166 launches, so unproven. Filters were not combined (over-fitting).
- Proposed, waiting for the owner: a daily check (after their trading hours) of Jack's wallet, the 7 and the current launcher, flagging any change; and the paper book only once a launcher has been stable for a few days.

## 10 Dec 2026 16:41–16:50 UK — "what are the other launchers?" + daily tracker (tool jd_daily.mjs, first run job jt164333)
Owner: move on with the tracked wallets; asked what creates the coins the known launcher doesn't; wants Jack and the wallets ahead of him tracked continuously, because the wallets and the launcher may change.
- The other creators (5 days, 116 bundle coins — job jb050234): DHr6 ×84 (72%); 29yFzeBZgxf5zqrAkKXwgZtQehRf4pL8WbV2nRJikbw8 ×3; F5XvCe…wagQ ×3; 26 creators with ONE coin each. No second big launcher.
- 29yFze… is an old wallet (first seen 5 Apr 2026) FIRST FUNDED BY 5tzFkiKs…UvuAi9 — the same wallet that funded 6 of the 7 bundle wallets. So it is the same team's occasional launcher (also seen 10 Nov and 5 Dec).
- Last 24 h (9 Dec 16:43 → 10 Dec 16:43 UK): Jack first-bought 16 coins, 53.7 SOL in → 37.7 out. Bundle (3+ of the 7) ahead of him on 14 of 16 (88%); coin age at his buy 13 s. Creators of his coins: DHr6 ×14, AgmL…zN51 ×1, 29yF…kbw8 ×1.
- Bundle wallet B1: 14 coins, 51.6 SOL in → 57.0 out, Jack also bought 13; 12 of 14 (86%) made by DHr6; the other two by C99rS3Zx… (created today) and 29yFze….
- NEW wallets ahead of Jack on half or more of his coins: Gdfyi9hH, 95cS1UrM, Efpip1em, 6Nn8eqym, 6Z91Dgiz — all buy 200–970 coins a day with 0–7% of them Jack's → snipers. TO WATCH: 2kjhcf7dNpF292zB3NisW2GR3CQymFXKmXFqDXjKVGGr (ahead on 9, in the bundle's block on 5, 0.36 SOL) and Fhbh1DTUDKt6qu9zVg8Q5VgnZa1WWWbxBxG6pCoJoggA (ahead on 8, in the bundle's block on 6, 0.04 SOL) — small sizes, not confirmed as part of the chain.
- Scheduled task "Jack Duval daily tracker" created: every day 15:08 UK, runs jd_daily.mjs for the last 24 h, appends here, reports changes.

## 10 Dec 2026 16:48–16:55 UK — the two "to watch" wallets (tool jd_follow.mjs, job jf164928, 10 days)
Owner asked whether 2kjh… and Fhbh… are doing what we want to do: P&L, and how long they have followed.
- 2kjhcf7dNpF292zB3NisW2GR3CQymFXKmXFqDXjKVGGr: first seen 25 Nov 2026 (15 days), funded 0.5 SOL by 12345xpD…; balance 2.83 SOL. 988 coins in 10 days, 0.05 SOL a buy, 10 s median hold. Bundle coins are 6% of its coins (57; it bought 27% of the bundle's 208). Same block as B1 on 32, 1–5 slots after on 18, before on 7. On bundle coins: won 9 / lost 18, −0.47 SOL; other coins −0.48 SOL; ALL TRADES −1.02 SOL in 10 days. Bundle coins per day: 0–2 until 6 Dec, then 19 / 11 / 15 / 9 (7–10 Dec). → a broad launch sniper that overlaps the bundle by timing, not a follower; it loses.
- Fhbh1DTUDKt6qu9zVg8Q5VgnZa1WWWbxBxG6pCoJoggA: first seen 13 Aug 2026 (119 days), funded 15 SOL by FBvxneTq…; balance 35 SOL. 19,976 trade transactions in 10 days, 80% of them two coins at once, 2,960 coins, median buy 1.5 SOL, 5 s hold. Bundle coins are 2% of its coins (64). Same block as B1 on 40. P&L NOT RELIABLE: wallet-level net −538.9 SOL (−464.7 of it on 30 Nov alone, likely a non-trade movement) while its clean single-coin trades show +51.5 SOL. → a large high-frequency bot; not following the bundle.
- Neither is doing the trade we tested (buy before the bundle, sell into it): both buy in or just after the bundle's block, i.e. at the already-raised price. Dropped from the watch list as followers; the daily tracker will still list them.
- LESSON: "same block as the bundle" alone flags broad launch snipers too; a real addition to the chain should also have most of ITS OWN coins be the bundle's.

## 10 Dec 2026 16:53–17:05 UK — deep dive: the wallets ahead of the bundle, 20 days (tool jd_deep.mjs job jg165655; profiles jd_follow.mjs job jf165946)
Owner: are any snipers ahead of the bundle consistent? fresh? linked to the launcher? Two separate calculations: snipers vs launcher, snipers vs cluster.
Universe 20 Nov → 10 Dec: 266 bundle coins (B1 bought): 130 made by DHr6, 136 by other creators, 68 before 1 Dec. 273 DHr6 launches: bundle bought 130 (48%), skipped 143. Median 32 buyers ahead of the bundle; 6,890 distinct outside wallets seen ahead.
The launcher's team: DHr6 born 1 Dec, funded by the busy service wallet 2UPz…; its 5 launch wallets born 8 Oct – 26 Nov, each first funded 0.06–0.13 SOL by a DIFFERENT wallet (whag…, ADBr…, EMMR…, HVEe…, DTCa…) → prepared in advance, no common funder at first hop.
CALCULATION 1 — snipers vs THE LAUNCHER (273 launches):
- haqq6qnV… 77% of launches (mass sniper, 0% of its own buying) — noise.
- HWZKUBLBhdanhqxKkrSCmWcYMoY9t4rnbTS5RJrbdJ93: early on 147 launches (54%), IN THE LAUNCH BLOCK on 90, 0.32 SOL; 49% of its own buying in the last 48 h is DHr6's coins; on DHr6 coins from 1 Dec (the launcher's first day), 0–1% on other creators' or pre-Dec bundle coins. 56 days old, funded 0.2 SOL by HeUP…. → a sniper DEDICATED to this launcher. No funding link to the team found; being on it from day one and in the launch block is either very good tooling or inside knowledge — not settled.
- Cq3SNgtE… 25% (launch block 37, 4 SOL median, only DHr6 coins, active 1–6 Dec then stopped). GuSv8Fpu… 37% (10% of its buying). 76VnVYPU… 34% (14%). 9gxVB1g5… 19% (2.5 SOL buys, born 1 Dec). 6AHvixSi… 19%.
- BBQ6…/BtHn…/E8B7…/DNio…/CWry… = one 5-wallet sniper set (identical figures; CWry funded by BBQ6), 18%, 5% of its buying.
- Everyone buys launches the bundle later takes and launches it skips at about the same rate (e.g. HWZK 59% vs 49%) → none of them knows in advance which the bundle will buy.
CALCULATION 2 — snipers vs THE CLUSTER (266 bundle coins):
- On OTHER creators' coins / coins BEFORE 1 Dec, the only wallets repeatedly ahead of the bundle are mass snipers: haqq 55% / 50%, nnnLxEzV 26% / 38%, 3qvuM3U5 27% / 31%, nnnFV4D5 23% / 28%, G9PvVCC9 26% / 26%, A75rmp59 15% / 22% — each buys 1,000–2,500 coins per 48 h with 0–2% of them the bundle's.
- The launcher-focused ones vanish there: HWZK 1% / 0%, GuSv8 0% / 0%, 76VnV 2% / 1%, Cq3S 0% / 0%.
- → no outside wallet is tied to the CLUSTER across launchers. Consistency ahead of the bundle comes from the LAUNCHER, not from the 7.
Funding: none of the 26 candidates was first funded by the launcher's team, the bundle, their funders or Jack. Shared funders only inside sniper groups (iGdF… → Efpip + GAZ57; Fpfs… → A75r + EmAv).
REAL-MONEY RESULTS of the launcher-focused snipers, 10 days:
| wallet | size | all trades | on bundle coins | on its other coins |
|---|---|---|---|---|
| HWZKUBLB | 0.32 SOL | +3.27 SOL | 84 coins, won 46 / lost 38, +12.00 SOL | 179 coins, won 47 / lost 132, −9.47 SOL |
| Cq3SNgtE | 2–2.5 SOL | +0.74 SOL | 36 coins, won 32 / lost 4, +50.12 SOL | 106 coins, won 29 / lost 77, −49.38 SOL (stopped after losing 5–6 Dec) |
| GuSv8Fpu | 0.30 SOL | +36.61 SOL | 56 coins, won 37 / lost 19, +6.74 SOL | 986 coins, +28.83 SOL (broad sniper) |
| 76VnVYPU | 0.15 SOL | +5.95 SOL | few clean trades | broad sniper |
| 9gxVB1g5 | 2.5 SOL | +10.53 SOL | 13 clean, +1.01 SOL | same-second flips, broad |
- HWZK and Cq3S are doing the trade we tested, with real money: they win when the bundle comes and give most of it back when it doesn't. HWZK nets about +0.33 SOL a day at 0.32 SOL a buy; Cq3S at 2+ SOL broke even and quit → matches the paper finding (thin edge, does not scale).
- Next (not done): HWZK's entry timing in detail and whether its launch-block buys are bundled with the create transaction (would show inside access).

## 10 Dec 2026 17:15–17:35 UK — ChatGPT's 2nd review (three-layer brief) and the benchmark replay of books A, B, D (tool jd_launch3.mjs, job jn172702)
Owner asked for a full second opinion and "a few paper strategies, not one", knowing the launcher rotates.
ChatGPT: paper-test A (launch baseline), B (outside buying), D (post-cluster pullback); E (launcher discovery) as the rule that feeds A/B; drop C (time band) as a book; F (HWZK) as an alert only. Its code findings, checked — all four correct:
1. "16 s" ran from our entry (slot +45 from launch) and a buy after the cluster was allowed → fixed here: one clock from the launch block, skip if the cluster is already seen.
2. Cluster definition differed between scripts (3 wallets across slots vs B1 as proxy) → here: 3 distinct bundle wallets in ONE slot.
3. HWZK's 59% vs 49% used unequal windows, and jd_follow calls a coin "sold" after any sale → NOT fixed yet; treat HWZK's per-coin figures as approximate (its wallet-level +3.27 SOL stands).
4. Curve inferred from the largest holder, fixed formula, wallet-level SOL in the model check → NOT fixed; still the main fill uncertainty.
BENCHMARK (10 days = the launcher's whole life, 272 launches, 0.1 SOL, fee 1.25% a leg + 0.001 SOL a leg, sell lands 2 slots after the decision):
- Same-slot cluster within 40 slots of launch: 106 (39%), median 18 slots, never before slot 5. 3+ outside buyers by slot +4: 161 launches (59%).
- BOOK A: buy lands +5 → +8.8% a launch, TOTAL +2.39 SOL (without best 3: +1.86), win 47%, median fill −4.6%. +6 → +10.4% (+2.82). +7 → +11.2% (+3.02). Sell delay 1/2/4 slots: 2.28 / 2.39 / 2.40 SOL.
  - 1–5 Dec (never used in earlier tuning): 105 launches, +14.8%, +1.56 SOL. 6–10 Dec: 167 launches, +5.0%, +0.84 SOL. Positive on 8 of 10 days (worst −0.05 SOL).
- BOOK B: filled 161, skipped 111 → +12.0% a fill, +7.1% a launch, TOTAL +1.93 SOL (without best 3: +1.52), win 52%, median fill +0.9%; positive on all 10 days. 1–5 Dec +15.0% a fill; 6–10 Dec +10.2%.
  - A on the launches B skipped: +4.6% a trade, +0.51 SOL, but 0.00 without the best 3 and median −12.2% → B drops the weak half; it earns less in total than A because it trades less.
- BOOK D (all creators, 207 cluster signals): filled 107 → +2.4% a fill, TOTAL +0.26 SOL, +0.05 without the best 3. Not filled: group B sold first 50, price never 10% better 37, Jack first 10. Exits on Jack +5 s: +0.83 SOL (74); on group B's sell: −0.43 (21); 30 s: −0.13 (12). Only 8 fills on other creators' coins. → about zero; weakest of the three.
- READING: A and B hold over the whole 10 days including the 5 days no rule was tuned on; about +0.2 to +0.3 SOL a day at 0.1 SOL. Still replay on curve states: landing, failures and the curve model are unproven. D does not earn a place on this evidence but costs nothing to log.
PROPOSAL (waiting for the owner's go — this is new code on the server): a separate paper-only process with books A, B, D on one feed, launcher list supplied by rule E, live alerts for a new launcher or a changed bundle wallet; frozen rules as written in jd_launch3.mjs.

## 10 Dec 2026 17:35–17:45 UK — owner: small real trades + a website with P&L; tracker every 6 hours
- Owner: "always better to do real trades on a small amount"; the wallet is already set up; wants a page with profit and loss and the timing of buys and sells; wants the Jack ↔ bundle ↔ creator check every 6 hours "to make sure we don't make any false trades".
- DONE: the scheduled tracker now runs every 6 hours (renamed "Jack Duval 6-hourly tracker"; next 18:36 UK, then 00:36 / 06:36 / 12:36). Each run reads the last 24 h (rolling) with jd_daily.mjs and compares with the previous entry.
- NOT BUILT YET (needs the owner's go — bot code, shared with the FLIP chat):
  - The live wallet and order machinery live inside the `older` bot (src/live/controller.mjs, src/flip/live.mjs): one signer for the wallet, ONE position at a time, one buy per 60 s, stake 0.01 SOL, orders through Jupiter; live is currently OFF there (DEMAND-60 book). So the JD books must be added inside that bot, not as a separate program, and share the single position slot.
  - That code was last pushed by the other chat at 16:54 UK today (older-11-review / deploy-ready, auto-deploy). Two chats changing it at once is a collision risk.
  - Measured round-trip cost of real 0.01 SOL trades there: about 4.6–7.4% (OLDER.md). Order speed for a 2-second entry has never been measured on this bot.
  - Proposed order: (1) paper books JD-A, JD-B, JD-D on the FLIP engine's live stream (real curve, real receive times, own page); (2) real trades on one book at a stake the owner sets, with a buy cap and day-loss cap; (3) guard inside the book: a creator is tradable only after the bundle bought 3 of its coins in 24 h, and trading pauses when the bundle has missed N launches in a row.

## 10 Dec 2026 evening — fresh project built, real trading on (UK times)
- 17:43 owner: fresh project, books A, B, D. Code in `reports/books/jd/` (engine.mjs, live.mjs, run.mjs, test.mjs); server folder `/root/jd`, pm2 app `jd`, own page on port 8792, own settings file. Tools: jd_deploy, jd_status, jd_replay, jd_livetest, jd_liveon, jd_debug.
- The old bot (pm2 `older`) also carries the owner's Twitter/story project: it was stopped 17:51 by mistake and restarted 18:03; its real trading was switched off 18:09 (LIVE=0 in /root/older/.env, copy kept as .env.bak-liveoff). Owner 18:12: keep completely away from that project.
- Fault found 18:32: the launcher's and bundle's transactions are **version 1**; the feed asked for version 0 only and saw nothing. Fixed 18:33 (maxSupportedTransactionVersion 1).
- Replay of the launcher's 18:10 coin (ET9Zf…pump) through the deployed engine: launch seen, 8 outside buyers, cluster and Jack at 7.6 s; books A and B +17.4% on paper (buy 1.6 s, 4 slots), D skipped (Jack bought first). The launcher itself sold its 118M coins from 1.6 s.
- Real trading (owner 18:25, same wallet 5oyKto…P31h): 0.05 SOL a buy, mirrors books B and D, one coin at a time, PumpPortal local API (0.5%, built in ~25–35 ms) → checked → simulated → signed → Helius. Limits: wallet floor 0.25 SOL, day loss stop 0.25 SOL, 45 s force-sell, sale retries 30/50/80/95% slippage then self-pause + alert, coin account closed after the sale (rent back). Dry run 18:31: simulation OK, wallet −0.0528 SOL for a 0.05 buy (0.002 is account rent, returned on close). Switched ON 18:41.
- Not done yet: page restyle to the owner's book-page format; equal-window HWZK check; first real trade not yet seen.

## 10 Dec 2026 18:36–18:52 UK — 6-hourly tracker (job jt184839, jd_daily.mjs, last 24 h = 9 Dec 18:49 → 10 Dec 18:49 UK)
- NO CHANGE lines. Map unchanged against the 16:43 run (jt164333).
- Jack (BAr5…ZXPh): first-bought 20 coins, 82.0 SOL in → 45.4 out; 129 signed transactions, active 00:09–18:10 UK. Coin age at his buy: median 12 s.
- Bundle (3+ of the 7) ahead of him on 16 of 20 coins (80%; 88% at 16:43). All 7 wallets ahead on 15–17 coins each, in one block on 15–16. Threshold for "bundle may have changed" is under 30%.
- Creators of Jack's 20 coins: known launcher DHr6…1qRr ×18, AgmL…zN51 ×1, 29yF…kbw8 ×1 (the 5tzFki-funded occasional launcher, already known).
- Bundle's own coins (B1 HUVg…1qV4): 18 coins, 64.1 SOL in → 77.0 out, Jack also bought 17 (94%). Made by DHr6: 16 of 18 (89%; 86% at 16:43), B1 +13.1 SOL on them. Others: C99r…XJGo ×1 (created 10 Dec 01:41, Jack did not buy) and 29yF…kbw8 ×1 — the same two as at 16:43. No other creator with 3 or more coins. No funder shared by the other creators.
- Wallets marked NEW ahead of Jack on half or more of his coins: Gdfy…55Qr (221 coins a day, 7% Jack's), Efpi…V1nk (1,036, 2%), 95cS…f8f3 (187, 3%), 6Nn8…ha1V (592, 3%), 6Z91…tVAb (584, 1%) — the same five as at 16:43, none in the bundle's block on any coin → snipers, not new. 2kjh…VGGr and Fhbh…oggA are no longer on half of his coins.
- Observation, not a map change: Jack's and the bundle's counts each rose by 4 coins since the 16:43 run (16 → 20; B1 14 → 18; DHr6 14 → 18 of Jack's) although the window only moved by two hours, and Jack was active to 18:10 UK — some trading inside their usual quiet hours (16:00–24:00) today.
- Run notes: first line (jt183736, 18:37) was overwritten by another chat's job 12 s later and never ran; requeued as jt184839, ran in 14 s. Real trading on the JD books was switched on at 18:41 by the other chat (section above); this run found nothing against the map it relies on.

## 10 Dec 2026 22:37 UK — new wallet from the owner: DYAn4XpAkN5mhiXkRB7dGq4Jadnx6XYgu8L5b3WGhbrt (first look, jobs jb223447, jc223549)
- Jack-type public wallet, not a FLIP-type bot: 145,953 transactions referenced it in 3 days (~48,600 a day) but it signed only 244; copy-trade programs (BevFQ2…, 50 different fee payers) reference it constantly. Holds 220 SOL and 3,524 coin accounts.
- Own trades, 3 days: 63 coins bought; first buy median 3.4 SOL at ~140 SOL market cap (~$8K); 23 coins under 100 SOL cap, 30 at 100–400, 10 over 400; median 181 s from first buy to first sale. 60 fully sold: 300.2 SOL in → 284.2 out (−16.0 SOL), 19 winners of 60. Best DonateGG +18.0, Washington +10.8, TAXLESS +5.1; worst SEAL −6.8.
- Sent 438.1 SOL to CAL6Hd4ugc6NNihXpSfr9iANFGwkKssVKSnpwhufiuck on 10 Dec 10:59 (two transfers); most other "sent" lines are payments inside buys.
- Not checked yet: who buys ahead of it (the Jack-style side-wallet test).

## 10 Dec 2026 22:42 UK — second wallet from the owner: FM1YCKED2KaqB8Uat8aB1nsffR1vezr7s6FAEieXJgke (first look, jobs jb223933, jc224…)
- A hands-on fast trader, not a copied public wallet: it signed 1,800 of the 2,281 transactions that mention it in 3 days. Holds 52 SOL, only 31 coin accounts (it closes them).
- Own trades, 3 days: 230 coins (118 on 8 Dec, 32 on 9 Dec, 79 on 10 Dec); first buy median 2.0 SOL at ~86 SOL market cap (~$5K), 136 of 230 under 100 SOL cap; median 78 s to first sale. 227 fully sold: 1,370.2 SOL in → 1,393.6 out (+23.5 SOL, +1.7% of turnover), 76 winners of 227 (33%). Best Retail +27.3, ballhog +24.3, Quanticular +17.2; worst NEURABOOK −23.7.
- Money: 318.0 SOL in / 257.7 out with EJCKi9Kg…1Eqd (27 each way — a paired wallet); 263.1 SOL received from 2UPzAimP… (the busy service wallet that also paid Jack and first funded launcher DHr6 — weak link on its own); 168.9 SOL in 77 payments to 462A8WLi…px7h (not identified).

## 10 Dec 2026 23:02 UK — who buys before the two new wallets (tool jd_ahead.mjs, 3 days; jobs ja224633, ja225922)
- **DYAn4X… (public, copied wallet):** 67 coins, 392.1 SOL in → 322.5 out. Two wallets stand out: `4EfrJy7JWdJUaRt1DPNcYrbx5bn1993WwbnyDRHTwr3g` (ahead on 22 coins, median 0.0 s = same block, 2.9 SOL; 42 of the 46 coins it bought are DYAn's = 91%; own result 150.0 in → 136.9 out) and `9TMnkkT1vfSWrV7dFxB9Z5u5P1QC71ThVF5JGsYTBfK` (ahead on 19, same block, 3.3 SOL; 39 of 43 = 91%; 124.4 → 122.0). Reading: one operator buying with three wallets in the same block; all three lose. Every other wallet ahead of it is a broad bot (the target's coins are 0–1% of what it buys). Jack's bundle ahead on 0.
- **FM1YCK… (hands-on trader):** 231 coins, 1,453.3 SOL in → 1,477.9 out. No side wallet: every wallet ahead on 15%+ of its coins is a broad bot (0–4% share). But its coins' creators repeat: `EJCKi9Kg…1Eqd` created 20 of them (the wallet it swaps SOL with), FM1YCK itself created 14, launcher DHr6 created 6. Reading: it is a launch team's own trading wallet — it buys coins that it or its partner wallet creates (34 of 184 with the launch seen), plus others.
- The same 14 broad bots are ahead of both wallets (haqq6q 53–55%, GAZ57V, nnnFV4, E2x1ew, 3qvuM3, nnnLxE…) — market-wide snipers, each roughly break-even on thousands of coins (e.g. E2x1ew 3,686 → 3,954 SOL, nnnLxE 6,047 → 6,276).
- In/out figures include coins not yet sold. Reverse checks marked "+" were cut at 12,000 transactions.

## 10 Dec 2026 23:18 UK — third wallet from the owner: 86AEJExyjeNNgcp7GrAvCXTDicf5aGWgoERbXFiG1EdD (jobs jb2316…, ja231642; 3 days)
- Hands-on trader through Axiom (signed 1,187 transactions; few others reference it). 274 coins, median coin age 25 s at its buy; 1,560.5 SOL in → 1,330.4 out (−230 SOL, unsold coins included); wallet now holds 0.20 SOL.
- It created 45 of its own coins itself (launch seen on 229). Other repeat creators: bwam…fSXa ×13, 29yFze…kbw8 ×5 (the Jack group's second launcher), DHr6 ×4.
- No side wallet: every wallet ahead on 15%+ of its coins is a market-wide bot (target's coins 0–8% of what each buys). Same bots as for the other two wallets (haqq6q 57%, nnnFV4, E2x1ew, GAZ57V, HK3J9z, nnnLxE, 13bEQb…).

## 10 Dec 2026 23:23 UK — 86AEJE…'s own launches (tool jd_dev.mjs, 5 days; job jv232253)
- 43 coins created, all on 9 Dec (19) and 10 Dec (24), often several a minute (7 between 04:47 and 04:49 on 10 Dec). Typical launch: it buys 1.02 SOL in the create and sells 1–2 s later for 0.96. Own result on its launches 58.5 SOL in → 63.2 out (+4.7); on other people's coins 280 coins, 1,638.1 → 1,398.1 (−240.0).
- The coins go nowhere: curve peak in the first 120 s median 35 SOL market cap (start 28); only 1 of 43 passed 60 SOL (78 at 48 s), none 100; median 5 buyers in 120 s.
- Three wallets buy in the create's own block on 13 launches each with 1.27 SOL — `G2EdofNRMvqx5CumsajtSexU7LEtEYEjHBXXcRfp8MBW`, `DXrQ7DuiybfS5bSNCUaKfV9Kygkn8hzGos6XaLc49QDc`, `7s4fd9xJ3V6dtzrjzVUZmth4kHERCJ3kRjcwsncMtKDG` — its own bundle; inside 120 s they made −0.1, −1.7, −3.6 SOL. Snipers on its launches: GpNYcY… 27 of 43 (16.2 → 16.2), 76VnVY… 16 (2.4 → 2.3), EmAvjuW… 10 (+1.0). Nobody profits.
- Money: 428.7 SOL received from `F7p3dFrjRTbtRp8FRF6qHLomXbKRBzpvBLjtQcfcgmNe` (17 transfers); 429.9 SOL sent to `7uTT8Xi5RWXzy7h9XL244GRgEycDYDhLjr3ZyNdXi8pZ` (26) — the same start/end as the address Jack sent 100.5 SOL to (7uTT8Xi5…i8pZ); not identified (could be a shared service such as an exchange deposit). 43.5 SOL from Axiom in 193 payments (rebates/fees back).
- Verdict: no trade in its launches.

## 10 Dec 2026 23:33 UK — fourth wallet from the owner: ACTbvbNm5qTLuofNRPxFPMtHAAtdH1CtzhCZatYHy831 (jobs ja232936, jv233144)
- Trader with some followers (signs 294 of its last 500 mentions; 188 are others referencing it). Holds 40.7 SOL, 1,402 coin accounts. 3 days: 75 coins, median coin age 18 s at its buy, 379.1 SOL in → 272.8 out (unsold included). 5 days: 89 coins, 379.1 → 279.7 (−99.3). Creates no coins.
- A trio moves with it: `GHwtcZXPgnDyAMM15ezWNcvYAM8p5nSQybpX9G1hruoe`, `28rvjuf5WAVa5LcP3ASQBQAxRytdAwZZK2Leq7mqBLAB`, `FcHTqktzms5qiPnRoGei9v54csVbMxGVAAffGjiSePwd` — each ahead on 17 of its 75 coins by a median 16.0 s with ~1.3 SOL, and 85% of what each buys (28–29 of 33–34 coins) are this wallet's coins. Their results: 55.3 → 47.0, 54.1 → 45.3, 51.8 → 44.6 — all three lose.
- Repeat creators of its coins: bwam…fSXa ×14 (also 13 of 86AEJE's and 3 of FM1YCK's coins; itself buys ~15 SOL at a time, 816+ coins in 3 days, 8,298 → 7,916 SOL), Ce8x…VaTM ×7.
- Everyone else ahead of it is a market-wide bot (0–2% share). Jack's bundle ahead on 1.

## 11 Dec 2026 00:20 UK — MARKET SCAN for launch teams like Jack's (tool jd_scan.mjs, 24 h; job jq001021; 2.70M rows, 563 s)
- Method: coins bought in 24 h by five market-wide snipers (5,221 coins) → 2,766 launches read (first 40 blocks) → 1,363 creators, 127 with 4+ launches, **94 with a repeating group** (3+ wallets each on half or more of that creator's launches). Only the top 25 were printed. First run (jq233811) was killed by another chat's redeploy.
- The pattern is common. Most teams bundle in the create's own block (block +0) — nothing to get ahead of. Jack's launcher DHr6 is found by the scan (8 launches seen, its 5 launch wallets at block +0), which checks the method.
- Teams with a SECOND wave a few blocks later (the part that resembles the Jack trade — predictable buying after the launch):
  - `8ZN71XTdVo8yRovnGLmNgW3Tgniw6A4J3JGLvPD686FP` — 25 launches 10 Dec 17:23–23:50; 4 wallets at block +0 (2.5–3.7 SOL each, dev 8.1); then EV84hB…, DYdFxB…, E7jS3q…, 3dizKd… at block +7 with ~1.5 SOL each on 17 of 25.
  - `DqeVuNmymZEqzNQmFUvMGAL6xaB49TN7yCmx3h3FpYaK` — 13 launches 12:11–17:46; 3 wallets at +0; then 4acNmF…, Da5Hb4…, 3ZKzut… at block +4 with ~1.3–1.5 SOL on 9 of 13.
  - `7gRgFE531zymDuzmK72zimTHz5yJ6sVyKMxEX29ok9Rj` — 12 launches 10:03–16:25; 3 wallets at block +12 with ~1.1 SOL on 6 of 12.
  - `AtZ424xr2EskdYUN7y6zCb6ZMD3STkc8CPBYyaG6NvCq` — 8 launches 04:52–23:57; 4 wallets at block +10 with ~1.2–1.3 SOL on 5 of 8.
- Not done: profit of these groups, whether a public wallet follows them, and a replay of "buy after the launch, sell into the second wave" on each.

## 11 Dec 2026 00:36–01:02 UK — 6-hourly tracker (job jt005825, jd_daily.mjs, last 24 h = 10 Dec 00:59 → 11 Dec 00:59 UK)
- NO CHANGE lines. Map unchanged against the 18:49 run (jt184839).
- Jack (BAr5…ZXPh): first-bought 19 coins, 77.4 SOL in → 42.6 out; 119 signed transactions. Last first-buy still 10 Dec 18:10 UK — nothing new since the 18:49 run, which is his usual quiet stretch (16:00–24:00). The lower counts (20 → 19 coins) are only the window rolling forward. Coin age at his buy: median 12 s.
- Bundle (3+ of the 7) ahead of him on 15 of 19 coins (79%; 80% at 18:49). All 7 ahead on 14–16 coins each, in one block on 14–15. Threshold for "bundle may have changed" is under 30%.
- Creators of Jack's 19 coins: known launcher DHr6…1qRr ×17, AgmL…zN51 ×1, 29yF…kbw8 ×1 — the same three as before. The launcher and its 5 launch wallets were in 17 of his 19 coins.
- Bundle's own coins (B1 HUVg…1qV4): 17 coins, 56.3 SOL in → 69.4 out, Jack also bought 16 (94%). Made by DHr6: 15 of 17 (88%; 89% at 18:49), B1 +13.3 SOL on them. Others: C99r…XJGo ×1 and 29yF…kbw8 ×1 — the same two as in both earlier runs. No other creator with 3 or more coins; no shared funder.
- Wallets marked NEW ahead of Jack on half or more of his coins: Gdfy…55Qr (211 coins a day, 6% Jack's), Efpi…V1nk (1,212, 1%), 6Nn8…ha1V (699, 2%), 95cS…f8f3 (105, 5%), 6Z91…tVAb (612, 0%) — the same five as in both earlier runs, none in the bundle's block on any coin → snipers, not new.
- To see at the 06:36 run, not a change now: by 00:59 UK on 11 Dec neither Jack nor B1 had bought a coin today (on 10 Dec Jack's first buy was at 00:09). Under an hour into their normal hours, so too early to read anything into it.
- Run notes: the queue was held by another chat's job (ja003417, jd_ahead.mjs, queued 00:34) which sat as "still running" until that chat replaced it at 00:56; the server published nothing 00:34–00:45. This job was queued at 00:58 and ran in 10 s.

## 11 Dec 2026 01:03 UK — three more wallets from the owner (quick diagnosis; jobs ja003417 (cut), ja00…)
- `FAicXNV5FVqtfbpn4Zccs71XcfGeyxBSGbqLDyDJZjke` — very public wallet: ~200,000 transactions mention it in under 2 days (one bot, 5LaMVHes…, 181 times in an hour), 9,994 coin accounts, 31.6 SOL. It trades rarely: 19 own transactions and 4 coins in what could be read, 20.4 SOL in → 8.5 out; e.g. bought 10.0 SOL at 23:40, sold for 5.77 at 23:49. Too few own trades to test for side wallets; none seen.
- `7j7AA3HZR2zEjwAQEKPFh2qucLY4fqZpB9iodf39w8xW` — hands-on Axiom trader, 120 SOL. 3 days: 114 coins, median age 34 s, 213.1 SOL in → 218.1 out (+5.0). Companion wallets: trio 3Nvif9…, EmDZbt…, AQnK8F… (same block, ~0.9 SOL, 105 of each one's 107 coins are its coins = 98%; each 105 → 86, about −19 SOL); trio 7fcKWS…, mbCE1K…, AsrqY9… (25 s ahead, 60 of 85 = 71%; −2 to −8 SOL each); pair HCE72u…, 8fDNGs… (26 s ahead, 52 of 96; −11, −13). Repeat creators of its coins: 8YeH…siH5 ×12, C2N2…p7rc ×11, bwam ×5.
- `DiteanBYbNvdSWhaKWfuQ9S5VGoKZY1kd5smByVu59Cu` — small wallet, 0.06 SOL, 200 transactions in 6 days. Mostly swaps coins against USDT through another program (not read by the SOL test). On SOL: 9 coins in 7 days, 28.4 in → 20.7 out; created 2 of them itself. Nobody regularly ahead of it.

## 11 Dec 2026 01:33 UK — AUDIT + REPLAY of the four second-wave candidates (tool jd_audit.mjs, 5 days each; jobs ju012731 …; design reviewed twice by ChatGPT)
Rules frozen before the run: roster built chronologically (wallet joins after buying 0.8+ SOL at slot +3 or later alongside 2+ others on two earlier launches); wave = 3+ roster wallets in one slot; first 3 launches unscored; entry at end of slot +3…+8; exit 2 slots after the wave, else slot +42; 0.05 SOL; 1.75% + 0.001 SOL a leg. Launches whose first-24 s read hit the 400-row cap before slot +44 are UNKNOWN and unscored.
| creator | launches | scored | unknown | wave came | wave slot (median) | wave SOL | lift at wave slot | best entry: per ELIGIBLE launch | on wave launches / no-wave launches | fixed 22-slot hold |
|---|---|---|---|---|---|---|---|---|---|---|
| 7gRgFE…ok9Rj | 105 | 89 | 13 | 33% | +15 | 4.35 | +20% | −8.5% (+8); −11.1% (+3) | +10 to +14% / −19 to −21% | −10 to −12% |
| AtZ424…NvCq | 49 | 26 | 20 | 62% | +12 | 5.04 | +29% | −2.0% (+3) | +10% / −21% | −10 to −14% |
| 8ZN71X…86FP | 203 | 179 | 21 | 45% | +9 | 6.02 | +27% (+45% two slots later) | −14.4% (+8); −15.9% (+3) | +26 to +28% / −38 to −50% | −19 to −24% |
| DqeVuN…pYaK | 167 | 125 | 39 | 38% | +4 | 4.24 | +15% | −8.4% (+8); −13.0% (+3) | +6 to +15% / −16 to −23% | −8 to −14% |
- **All four fail the gate**: negative SOL per eligible launch at every entry slot, on nearly every day. The wave pays when it comes (+6 to +28% a fill) but it comes on only a third to two thirds of launches, and on the others the creator's own 3–8 SOL buy is sold from about slot +4 to +13 and the position loses 16–50%.
- Selling into the wave beats the fixed hold on every candidate, so seeing the wave does help; the problem is the launches without one.
- Limits: 12–43% of launches unknown (the busiest coins hit the read cap — they are excluded, which may hide the better launches); the roster rule let in 112 wallets on 8ZN71X and 29 on AtZ424 (snipers landing together), so "wave" is over-counted there; no predictor of the wave was tested (for Jack's team the predictor was 3+ outside buyers in the first 1.6 s).
- Lesson for the next scan: a team is tradeable only if the wave arrives on a large share of launches OR something visible before entry predicts it, and the creator does not dump early on the others. Jack's launcher differs on exactly that.
- Cost: about 16,400 credits for the four (2,910 + 1,860 + 6,550 + 5,050).

## 11 Dec 2026 01:46 UK — SAME-RULES AUDIT OF JACK'S OWN LAUNCHER (jd_audit.mjs on DHr6, 10 days; job ju0145…; asked for by ChatGPT's final review)
- 260 launches found (1–10 Dec); **only 130 scored — 127 hit the 400-row read cap before slot +44** (Jack's coins are busy), so this is the quieter half. Automatic roster let in 189 wallets (too loose); the 7 known bundle wallets joined on 1 Dec 06:02. Wave on 71% of scored launches, median slot +13, 4.5 SOL, lift +20% at the wave slot, +26% two slots later.
- Per ELIGIBLE launch, 0.05 SOL, sell 2 slots after the wave else slot +42:
  | entry | fee 1.25% (old) | fee 1.75% (live) | on wave launches / no-wave (live fee) |
  |---|---|---|---|
  | +3 | −5.0% | −6.0% | +7.7% / −39.1% |
  | +5 (book A) | +2.8% | +1.8% (without best 3: −0.037 SOL) | +16.9% / −31.9% |
  | +7 | +6.7% | +5.7% (without best 3: +0.220 SOL) | +24.3% / −31.0% |
  | book-B form (3 outside buyers in slots +1…+4) | +6.7% (+14.3% a fill, 61 fills) | +6.1% (+13.1% a fill) | +27.6% / −27.7% |
  | fixed 22-slot hold, entry +5 | −6.3% | −7.3% | |
- **"Jack's no-wave launches cost little" is FALSE**: they lose about 30% a fill, like the other teams. Jack's team passes where the four failed because the wave comes more often (71% vs 33–62%) and the outside-buyer filter removes many no-wave launches (16 of 61 fills).
- By day at entry +5, live fee (SOL): 1 Dec +0.121, 2 +0.057, 3 +0.041, 4 +0.077, 5 +0.028, 6 −0.061, 7 −0.032, 8 −0.033, 9 −0.182, 10 +0.098 → +0.324 over 1–5 Dec, −0.210 over 6–10 Dec. The edge is weaker in the second half.
- Later entry is better (+7 > +5 > +3): the launch wallets sell before the wave on 85 of 92 wave launches, so the price is lower a second or two later.
- Against the old replay (jn172702: +8.8% a launch at +5 on 272 launches, 1.25% fee): same sign, smaller size, on half the launches. The gap is not yet explained: missing busy launches, the looser roster, and wave-slot rules all differ. Live fee costs about 1 point.
- Cost 8,790 credits. Not done: a full-coverage rerun (larger read) to score the 127 missing launches.

## 11 Dec 2026 01:55 UK — FULL-COHORT audit of Jack's launcher (jd_audit.mjs "full"; job ju0154…; 19,490 credits; per-launch records saved at /root/jd/data/audit-DHr6UAXD.json)
All 260 launches of 1–10 Dec read through slot +46 (median 671 rows, max 2,000); 257 scored (first 3 = discovery), 0 unresolved; 127 of them are the launches the capped read had dropped. 0.05 SOL, live fee 1.75% + 0.001 SOL a leg, sale 2 slots after the wave else slot +42. Net per ELIGIBLE launch (skips count as zero):
| rule for the wave | book | ALL | 1–5 Dec (88) | 6–10 Dec (169) | previously capped (127) | previously scored (130) | fills | total SOL | without best 3 |
|---|---|---|---|---|---|---|---|---|---|
| audit's own roster (frozen; 302 wallets, loose) | B | +6.4% | +14.1% | +2.3% | +7.0% | +5.8% | 121 (+13.5% a fill) | +0.816 | +0.607 |
| same | A, entry +5 | +5.7% | +15.4% | +0.6% | +10.0% | +1.4% | 227 | +0.728 | +0.489 |
| 3 of the 7 known bundle wallets in one slot (what the LIVE book uses) | B | **+11.3%** | +16.8% | **+8.4%** | +10.5% | +12.0% | 156 (+18.5% a fill) | +1.447 | +1.231 |
| same | A, entry +5 | +11.3% | +19.7% | +6.9% | +15.6% | +7.1% | 256 | +1.453 | +1.193 |
| same (exploratory, picked after the fact) | entry +7 | +13.9% | +25.0% | +8.2% | | | 253 | +1.791 | +1.536 |
- The missing half did NOT erase the result: the previously capped launches score about the same as the others or better.
- Book B stays positive in the second half under both wave rules (6–10 Dec: +0.195 SOL / +0.709 SOL; without best 3 +0.067 / +0.530), but the edge roughly halves from the first half to the second.
- Why the live rule scores higher: the loose roster treats sniper clusters as "the wave" and sells early (wave fills +22.7%); waiting for the real 7-wallet cluster sells into a bigger move (wave fills +56.3%) but the wave then comes on only 50% of launches and no-wave fills lose 28%.
- Caveats: the 7 wallets were identified from data through 10 Dec (hindsight for the early days, though they have traded Jack's coins since about September); end-of-slot fills; no real fill yet. At 1.25% fees book B (live rule) is +12.0% a launch — the earlier replay (jn172702, different tool) gave +7.1%.

## 11 Dec 2026 02:06 UK — CORRECTION to the full-cohort figures, roster sensitivity, early-exit test (jd_saved.mjs on the saved records; no credits)
- **Flaw found in the 01:55 run:** when the 7-wallet wave landed AFTER the slot +40 timeout the replay still waited for it and sold into it — information the bot would not have. Corrected (a wave after slot +40 = no wave, sold at +42). The audit-rule figures for the four other teams had the same flaw; correcting it can only lower them, so their verdict stands.
- **Book B, live rule, corrected** (0.05 SOL, 1.75% + 0.001 a leg, per ELIGIBLE launch): ALL 257 → **+6.9%** (156 fills at +11.3%, +0.881 SOL, without best 3 +0.668, win 51%); 1–5 Dec +8.3% (+0.365 SOL); 6–10 Dec +6.1% (+0.516 SOL, without best 3 +0.337). Wave fills 69 at +57.5%, no-wave fills 87 at −25.4%. Positive on all 10 days (SOL: 0.086, 0.006, 0.023, 0.154, 0.096, 0.034, 0.173, 0.005, 0.063, 0.241). This agrees with the first replay (jn172702: +7.1% a launch, +12.0% a fill, 10 of 10 days, at 1.25% fees) — two different tools, same answer. The +11.3% quoted at 01:55 is withdrawn.
- **Roster sensitivity (hindsight check):** a roster built only from 1–5 Dec launches (1+ SOL, in a slot with 3+ such buyers, on a quarter of launches) returns exactly the 7 known wallets and nothing else; on 6–10 Dec it gives the identical result (same wave slot on all 73 waves). The 7-wallet list carries no measurable hindsight.
- **Early exit (rule frozen before the run: at slot +21, no wave received and a launch wallet has sold since entry → sell, lands +23): REJECTED.** Used on 100 of 156 fills; saved 0.270 SOL on no-wave launches, gave up 0.423 SOL on 18 fills where the wave came after slot +20; net −0.153 SOL = −1.2 points per eligible launch (1–5 Dec +1.7, 6–10 Dec −2.7). A launch wallet sells before slot +20 on 82 of the 87 no-wave fills but also on most wave fills, so it does not separate them. Waves by slot among wave fills: 28 by +10, 22 at +11…+20, 19 after +20.

## 11 Dec 2026 02:08 UK — free create logger started; decision rules adopted (owner's go 02:06, after ChatGPT's final review)
- pm2 app `jd-creates` (reports/books/jd/creates.mjs; no key, no wallet; own PumpPortal connection): one line per new coin in /root/jd/data/creates-YYYY-MM-DD.jsonl (receive time, mint, creator, opening buy SOL, signature, ticker; the feed supplies no slot), connects/disconnects/silences in creates-gaps.jsonl. First 40 s: 6 coins. The live books (pm2 `jd`) were not restarted (up since 10 Dec 18:38).
- Break-even wave rate, recalculated from the corrected replay (book B, live rule, live fees): wave fills +57.5%, no-wave fills −25.4% → break-even when the wave comes on **31%** of fills (25.4 / 82.9); history ran at 44% (69 of 156). On 6–10 Dec alone: +53.3% / −27.8% → break-even 34%, ran at 47%. Worse real fills push the break-even up.
- Decision rules now in force: pause at −0.25 SOL in a day or on an unaccounted position; at 20 completed round trips review EXECUTION only (each real trade paired with its paper twin, failed and missed attempts included); review again at 50; consider 0.1 SOL only after about 100 fills over 5+ active sessions, positive per eligible launch and without the best session; a week of silence → pause the live book, keep the logger. Early warnings: waves per fill (against 31–34%) and paired live-minus-paper result. Early exit rejected; book B stays at 0.05 SOL.

## 11 Dec 2026 02:18 UK — daily discovery scan set up (owner + ChatGPT 02:15)
- Tool `jd_disc.mjs DB <hours> <credit cap>`: free create-logger list → repeat creators (4+ launches) and possible rotating teams (same unusual opening buy from 4+ creator wallets) → capped reads of up to 12 recent launches each → blind +5→+42 result, insider selling by +12, post-create buying group, wave rate/slot/SOL, book-B-form replay per eligible launch and with one more slot of delay → flag. Candidates and wallet maps saved to /root/jd/data/disc-<date>.json. Test run on the logger's first 10 minutes (63 launches): works, 150 credits, nothing found (as expected).
- Scheduled task "Jack Duval daily discovery scan", every day 08:47 UK, cap 10,000 credits, research only, reports a table and appends here; it does not add anything to the books. First run 11 Dec 08:47 on about 6.5 hours of logger data (this is the "overnight pass").
- Limits known in advance: scores come from the same launches that nominate a candidate (discovery only); rotating teams are caught only through a repeated unusual opening-buy amount — a team that varies creator AND amount is not seen; cross-creator grouping of all buyers is not affordable inside the cap.

## 11 Dec 2026 06:36–06:45 UK — 6-hourly tracker (job jt063702, jd_daily.mjs, last 24 h = 10 Dec 06:37 → 11 Dec 06:37 UK)
- **ALERT — JACK AND THE BUNDLE HAVE BEEN SILENT IN THEIR NORMAL HOURS.** Jack's last first-buy is still 10 Dec 18:10 UK; nothing on 11 Dec by 06:37 (on 10 Dec his first buy was at 00:09). Bundle wallet B1 (HUVg…1qV4) likewise: its 5 coins in the window are all Jack's from 16:06–18:10 on 10 Dec, nothing since. That is about 12.5 hours without a buy, 6.5 of them inside their usual 00:00–15:00 trading hours. Another chat's 10-hour run at 04:15 (jt041418) showed the same: Jack signed 0 transactions and B1 bought nothing 18:15 → 04:15.
- The tool printed no CHANGE line (Jack still has 6 coins inside the 24 h window, so its "bought nothing" test did not fire); the silence is read from the times.
- No new wallet in the chain and no new launcher seen — but there has been no trading to see one in. The map is UNCONFIRMED for today, not shown wrong.
- Jack (BAr5…ZXPh): first-bought 6 coins, 36.5 SOL in → 14.7 out; 65 signed transactions; all 6 between 16:06 and 18:10 UK on 10 Dec (19 coins / 77.4 → 42.6 at the 00:59 run — the fall is the window rolling past the early hours of 10 Dec). Coin age at his buy: median 13 s. Note: the window shows no first-buy between 06:37 and 16:06 on 10 Dec either, then trading at 16:06–18:10, outside the usual hours — the timing pattern had already shifted yesterday.
- Bundle (3+ of the 7) ahead of him on 3 of 6 coins (50%; 79% at 00:59). Above the 30% line, but on 6 coins only; no single bundle wallet was ahead on 5 or more of the 6.
- Creators of Jack's 6 coins: known launcher DHr6…1qRr ×6 (100%); the launcher and its 5 launch wallets were in all 6.
- Bundle's own coins (B1): 5 coins, 22.6 SOL in → 31.7 out, Jack also bought 5 (100%). Made by DHr6: 5 of 5 (100%; 88% at 00:59), B1 +9.1 SOL. No other creator at all.
- Wallet marked NEW: Dy199LkgDbGLh9qED8pNVNdnnjf3WWwZf5RZtESk8h81 — ahead of Jack on 5 of 6, about 4 blocks after the launch, 0.05 SOL a buy, never in the bundle's block; bought 23 coins in 24 h, 5 of them Jack's (22%). Not a mass sniper (23 coins, not hundreds) and not a chain candidate by the rule (22% of its coins, not most; not in the bundle's block). First time listed. Size and timing look like a small launcher-focused sniper of the HWZK kind. TO WATCH; whether its other 18 coins are DHr6 launches was not checked.
- The five snipers of the earlier runs (Gdfy, Efpi, 6Nn8, 95cS, 6Z91) are not on half of his coins in this window.
- NOT KNOWN from this job: whether launcher DHr6 has created coins since 18:10 (the free create logger on the server would show it). If it is launching while the bundle stays away, the live book B is buying no-wave launches (about −25% a fill in the replay).
- Run notes: queue was free (box062401 finished); queued 06:37:02, ran in 2 s.

## 11 Dec 2026 07:21 UK — early discovery scan at the owner's request (jd_disc.mjs, cap 4,000; job jx072005; 2,440 credits)
- Logger 02:07–07:21 UK: 912 launches from 436 creators, 38 creators with 4+ launches, 2 logger gaps. About 175 launches an hour overnight.
- 12 candidates read (8 busiest repeat creators, 3 opening-amount patterns, 1 more creator): **none has a repeating buying group after launch; nothing to paper-test.** The busiest creators (F4cc…2cZc 52 launches, EToa…4qjv 50, AHds…fXXT 44, Cep1…TqLy 35) are launch spam with no buyers at all (a blind trade only loses its fees, −5 to −11%). 4DsT…NfAJ sells its own buy by slot +12 on every launch; 9s53…HvKt on 73% (blind −16.8%).
- The "rotating team" amounts it flagged (0.988, 2.963, 4.938, 3.951 SOL) are just 1, 3, 5 and 4 SOL typed into a launch form less the fee — not a fingerprint. Filter corrected so round amounts net of the fee are ignored.

## 11 Dec 2026 08:50–08:57 UK — DAILY DISCOVERY SCAN, first scheduled run (jd_disc.mjs DB 24 10000; job jx084958; status job jx085038)
- **LOGGER PROBLEM FIRST: the free create logger (pm2 `jd-creates`) has written nothing since some time between 03:24 and 05:24 UK.** The scan saw 912 launches from 436 creators, first logged 02:07 — exactly the same 912 as the 07:21 run. Three small probe runs of the same tool bound it: last 5.5 h (from 03:23) = 433 launches; last 3.5 h (from 05:24) = 0; last 2 h = 0 (jobs jx085308, jx085420, jx085210). pm2 still shows `jd-creates` online, 80 MB, 0 restarts, and the gaps file has only 2 entries, both between 03:23 and 05:24 and none after — so it is a silent stall (process up, no lines, and its own 90-second silence check is not firing or not writing). Cause not known from here; not restarted (this task is read-only). **Needs a fix/restart of `jd-creates` before tomorrow's scan, otherwise that scan will be empty.**
- Correction to the 07:21 entry: "about 175 launches an hour overnight" is wrong — the logger had already stopped. 479 launches were logged 02:07–03:23 (about 380 an hour), 433 after 03:23.
- So today's scan covers roughly 1.3 to 3.3 hours of launches (02:07 → the stall), not 24, and it is the SAME data the 07:21 scan read. Nothing new was scanned.
- Launches seen: 912 · creators 436 · with 4+ launches 38 · gaps counted 2 · rotating-team amounts: none (round-amount filter from 07:21 working).
- Candidates read (9, up to 12 launches each; 0.05 SOL, 1.75% + 0.001 SOL a leg):
  | creator | launches | scored | blind +5→+42 | creator sells by +12 | repeat group | wave came | book-B form per eligible launch | flag |
  |---|---|---|---|---|---|---|---|---|
  | F4cc…2cZc | 52 | 12 of 12 | −5.1% | 0% | 0 | 0% | no fills | no repeating group |
  | EToa…4qjv | 50 | 12 of 12 | −5.0% | 0% | 0 | 0% | no fills | no repeating group |
  | AHds…fXXT | 44 | 12 of 12 | −7.8% | 0% | 0 | 0% | no fills | no repeating group |
  | Cep1…TqLy | 35 | 12 of 12 | −10.7% | 0% | 0 | 0% | no fills | no repeating group |
  | HhLB…NoQW | 19 | 12 of 12 | −6.5% | 0% | 0 | 0% | no fills | no repeating group |
  | 14on…vYuC | 19 | 12 of 12 | −7.5% | 17% | 0 | 0% | no fills | no repeating group |
  | 3ekX…gUNn | 18 | 12 of 12 | −0.3% | 0% | 0 | 0% | no fills | no repeating group |
  | 4DsT…NfAJ | 17 | 12 of 12 | −7.8% | 100% | 0 | 0% | no fills | no repeating group |
  | 9s53…HvKt | 15 | 11 of 11 | −16.8% | 73% | 0 | 0% | −9.8% (9 fills at −11.9%, all no-wave; −9.5% with one more slot of delay) | no repeating group |
- **Worth a paper test: NONE.** No candidate has a group of wallets that buys together after launch on repeat launches, so there is no wave to sell into: the first seven are launch spam with no buyers (a blind trade just loses its fees), 4DsT sells its own buy by slot +12 on every launch, 9s53 on 73% and loses 10% a launch in book-B form. Same verdict as 07:21, as expected on the same data.
- Credits: about 1,800 for the scan (108 calls, 10,380 rows; cap 10,000) + about 70 for the probes = about 1,870.
- Live Jack book (jd_status 08:51 UK): real trading ON, not paused, **0 real trades**, no open position, wallet 1.1646 SOL, day result 0, no errors. Paper books A, B, D: 0 trades. Feed up (4 socket breaks since 10 Dec 18:38, all reconnected within 2 s; last message 6 s before the check). Engine has seen **0 creates from the launcher since the process started 10 Dec 18:38 UK** — the launcher has been silent about 14 hours, in line with the 06:37 alert on Jack and the bundle. Rule in force: a week of silence → pause the live book, keep the logger.
- Nothing added to the paper or live books; no code changed; nothing restarted.

## 11 Dec 2026 10:22 UK — create logger stall diagnosed and fixed
- Cause seen in its log: the PumpPortal connection dropped at 04:35:01 UK (after one silent spell and reconnect at 04:32–04:34) and the logger never reconnected — it reported "DOWN" every 10 minutes from then on with the process still running. 912 coins were logged 02:07–04:35 (about 370 an hour); nothing 04:35–10:22.
- Fix: watchdog in creates.mjs — if no coin has been written for 3 minutes the process records "stalled-restart" in the gaps file and exits, and pm2 starts a fresh one. Redeployed 10:22 (pm2 `jd-creates` restarted; live books `jd` not touched): 5 coins in the first 40 s.
- Same weakness to check in the live runner (run.mjs reconnects the Helius socket the same way; it has reconnected 4 times without trouble, and its page/health show DOWN if it ever fails) — a similar watchdog is proposed, not yet made.
- 10:19 status: live book ON, 0 trades; Jack and B1 signed nothing in the last 6 h (jd_daily DB 6) — 16 hours of silence.

## 11 Dec 2026 10:42 UK — CORRECTION: 5tzFki… is an exchange hot wallet, not a team funder
Found while profiling unrelated wallets (reports/books/WATCHLIST.md): 5tzFkiKscXHK5ZXCGbXZxdw7gTjjD1mBwuoFbhUvuAi9 holds 4,350 token accounts, moved 155,030 SOL in a single transaction and funds many unrelated wallets. Every earlier statement here that "the bundle and the second launcher share a funder, so they are one team" is withdrawn: it only shows they withdrew from the same exchange. The seven bundle wallets acting as one group now rests on their same-slot buying alone (which is strong: the 1–5 Dec roster test recovers exactly those seven). The capped funding test on 5tzFki is dropped. Nothing in the book B replay depends on the funder.

## 11 Dec 2026 11:24 UK — create logger: root cause fixed, free check tool, hourly check (owner 10:35: "fix that… check it every half an hour")
- Root cause of the 04:35 stall, reproduced off the server: when a reconnect attempt failed, the error handler's close() raised "error" again and the handler called itself until the stack overflowed ("Maximum call stack size exceeded"); the 3-second retry was never booked, so the process sat "DOWN" with nothing pending. The 10:22 watchdog (exit after 3 minutes without a coin) recovers from this but loses 3 minutes each time.
- Fix (commit cc098866, deployed 11:13 by job jl111250; only `jd-creates` restarted, live books `jd` untouched, up since 10 Dec 18:38): the error handler runs once per socket, the retry is booked before anything that can throw, and the 30-second check reconnects when there is no socket and no retry pending. Off-server test with the connection blocked: 60 retries in 3 minutes, no overflow, then the watchdog exit. The watchdog stays as the backstop.
- New free tool `jd_logger.mjs DB` (no Helius): coins written in the last 10/30/60 minutes, last coin time, gap events, process state, and LOGGER OK / LOGGER PROBLEM. 11:23 run (jl112303): 41 coins in 10 min, 232 in 60 min, last coin 19 s before, no gap events in the hour → LOGGER OK.
- Scheduled task "Create logger hourly check" (every hour at :12, first 12:12 UK): runs jd_logger, texts the owner each time, and on LOGGER PROBLEM restarts `jd-creates` once and reports. The scheduler's shortest interval is one hour, not the half hour asked for.
- Logger data lost today: 04:35–10:22 UK. Tomorrow's 08:47 scan will have about 22.5 hours (10:22 onward) plus 02:07–04:35.
- Rate seen: about 370 launches an hour 02:07–04:35, about 230 an hour 10:22–11:23.

## 11 Dec 2026 12:36–12:42 UK — 6-hourly tracker (job jt123652, jd_daily.mjs, last 24 h = 10 Dec 12:37 → 11 Dec 12:37 UK)
- **ALERT CONTINUES — JACK AND THE BUNDLE STILL SILENT.** Jack's last first-buy is still 10 Dec 18:10 UK. No buy on 11 Dec by 12:37: about 18.5 hours of silence, 12.5 of them inside the usual 00:00–15:00 trading hours — nearly the whole of today's normal session. Bundle wallet B1 (HUVg…1qV4) the same: its 5 coins are all from 16:06–18:10 on 10 Dec. The figures are identical to the 06:37 run (jt063702) because nothing has traded since.
- The tool printed no CHANGE line (the 6 coins of 10 Dec 16:06–18:10 are still inside the 24 h window, so its "bought nothing" test does not fire; they leave the window from 16:06 today). The silence is read from the times.
- No new wallet in the chain and no new launcher seen — but no trading to see one in. The map is UNCONFIRMED for today, not shown wrong. If they have moved to new wallets or a new launcher, this job cannot see it: it only follows the known addresses.
- Jack (BAr5…ZXPh): first-bought 6 coins, 36.5 SOL in → 14.7 out; 65 signed transactions; active 16:06–18:10 UK on 10 Dec only. Coin age at his buy: median 13 s.
- Bundle (3+ of the 7) ahead of him on 3 of 6 coins (50%; same as 06:37). Above the 30% line, on 6 coins only.
- Creators of Jack's 6 coins: known launcher DHr6…1qRr ×6 (100%); the launcher and its 5 launch wallets in all 6.
- Bundle's own coins (B1): 5 coins, 22.6 SOL in → 31.7 out, Jack also bought 5 (100%). Made by DHr6: 5 of 5 (100%), B1 +9.1 SOL. No other creator.
- Wallet marked NEW: Dy19…8h81 again (first listed 06:37) — ahead of Jack on 5 of 6, never in the bundle's block, 0.05 SOL a buy; 21 coins in 24 h, 5 of them Jack's (24%; 23 coins / 22% at 06:37). The tool itself now labels it "looks like a sniper". Not a chain candidate by the rule; still to watch. Nothing else new; the five earlier snipers are not on half of his coins.
- NOT KNOWN from this job: whether launcher DHr6 has created coins since 18:10 on 10 Dec (at 08:51 the live engine had seen none since 18:38).
- Run notes: queue was free (jn122432 finished); queued 12:36:52, ran in 2 s, first try.

- 11 Dec 13:27 UK live check: jd up, real trading ON, not paused, 0 paper / 0 real trades, wallet 1.164552803 SOL, feed up (6 short reconnects since start). Jack and B1 signed nothing 07:27–13:27 — silent since 18:10 on 10 Dec (19 h). Create logger alive after the 10:22 watchdog fix: 351 launches in the last hour, 1 gap event.

- 11 Dec 16:31 UK live check: jd up, real trading ON, not paused, 0 paper / 0 real trades, wallet 1.164552803 SOL, feed up (7 short reconnects, last 15:11). Jack and B1 signed nothing 10:31–16:31 — silent since 18:10 on 10 Dec (22 h). Create logger alive: 643 launches in the last hour, 0 gaps.

## 11 Dec 2026 18:36–18:42 UK — 6-hourly tracker (job jt183650, jd_daily.mjs, last 24 h = 10 Dec 18:37 → 11 Dec 18:37 UK)
- **ALERT CONTINUES, NOW A FULL EMPTY WINDOW — JACK AND THE BUNDLE BOUGHT NOTHING IN 24 HOURS.** Two CHANGE lines, the first the tool has printed in this silence: "Jack's public wallet bought NOTHING in this period" and "bundle wallet B1 bought NOTHING in this period". Both are true and are the same event reported at 06:37 and 12:37, not a new one: the 6 coins of 10 Dec 16:06–18:10 have now left the window.
- Jack (BAr5…ZXPh): first-bought 0 coins, 0.0 SOL in → 0.0 out; signed 2 transactions in 24 h (what they were is not shown by this job; not buys of a new coin). Last first-buy still 10 Dec 18:10 UK = about 24.5 hours of silence, including the whole of today's usual 00:00–15:00 session.
- Bundle ahead of Jack: 0 of 0 coins — no share can be worked out, so the "under 30%" test does not apply. No wallet ahead of him, new or known.
- Bundle's own coins (B1 HUVg…1qV4): 0 coins, 0.0 SOL in → 0.0 out. Creators: none; known launcher DHr6…1qRr 0 coins, other creators 0 — no launcher share can be worked out, and no other creator appeared.
- No wallet marked NEW. Dy19…8h81 (listed 06:37 and 12:37) is not listed, only because Jack has no coins in the window.
- READING: no new wallet in the chain and no new launcher seen, but there was no trading to see one in. The map is UNCONFIRMED, not shown wrong. This job only follows the known addresses (Jack, the 7, DHr6): if the team has moved to new wallets or a new launcher it cannot see it. Trades tied to the old map should not be trusted until Jack or the bundle is seen trading again and the chain is re-checked.
- NOT KNOWN from this job: whether launcher DHr6 has created coins since 10 Dec 18:10 (the live engine had seen none up to 08:51; the 13:27 and 16:31 live checks showed 0 paper and 0 real trades), and whether the other 6 bundle wallets traded (the tool reads B1 as the proxy).
- Run notes: queue was free (jl182217 finished); queued 18:36:50, ran at 18:37:29 in under 1 s, first try.

- 11 Dec 19:37 UK live check: jd up, real trading ON, not paused, 0 paper / 0 real trades, wallet 1.164552803 SOL, feed up (8 short reconnects). Create logger alive: 507 launches in the last hour, 0 gaps. **Jack signed again for the first time since 18:10 on 10 Dec: two sales of coin 7jHGjfwer6d7eMjvPuHJdxpRxsQk7TDZ7BxVyHEFpump at 17:48:41 and 17:48:54 UK for 48.73 + 48.20 SOL (3.7M tokens each).** No new buys by Jack; B1 bought nothing 13:35–19:35.

- **11 Dec 22:55 UK live check — JACK'S TEAM IS BACK AND THE REAL BOOK TRADED.** Launcher DHr6UAXD active again from 21:24 (alert "cluster bought a coin from a creator not on the list" 21:24:43; re-added as eligible 21:35:37 after 3 cluster hits). jd_daily 16:49–22:49: Jack signed 75 transactions, first-bought 11 coins (38.9 SOL in → 18.5 out), active 21:25–22:48; the known bundle was ahead of him on 10 of 11; new wallet 3iCDHk4RMPw6iEP5dp7KtYVkYWuXfi3geDzZAU3Wgkox ahead on 11 of 11 (median 4.04 SOL) alongside the five launch wallets.
  - REAL (0.05 SOL): 6 round trips, 4 up, **+0.1109 SOL recorded**: D TRUMP +0.0639 (+127.8%), D TRUMP −0.0113 (−22.6%), D BABYTRUMP −0.0241 (−48.3%), B 4utr8T +0.0087 (+17.4%), B FTCTMH +0.0305 (+61.1%), B 4TgThe +0.0432 (+86.4%, 16 s timeout). Book B buys landed 0.50–0.62 s after the signal (2–3 blocks; paper assumes 1.6 s / 9 blocks); book D 8.3–9.3 s. Sells landed in 0.22–0.98 s, one try each. Wallet 1.2445 SOL at 22:52 (1.1646 before tonight). Not paused.
  - REFUSED BUYS: 9 — one by the cost guard ("simulation shows the wallet paying 0.0646 SOL"), eight with "simulation error Custom 6063". Diagnosed by dry run (jd_simbuy job jv225307, nothing sent): **pump.fun error 6063 = UnsupportedQuoteMint** — those coins (Token-2022 mints, e.g. 36ZUoq, DFF6DY/OAI, HNQXMo/MOGGED, FVpgfg/PERPINU, 5zy26V) are not priced in SOL, so PumpPortal's SOL buy cannot buy them (same error with pool "pump" and "auto"). Not a timing fault; the guard stopped every one before sending; no money lost. About half of tonight's launches from this team are of this type, so the real book can only trade the SOL-priced half until a buy route for the other quote currency exists (not researched).
  - PAPER (0.1 SOL): book A 9 trades, 5 up, +0.0665 SOL; book B 8 trades, 5 up, +0.1057 SOL; book D 8 trades, 2 up, −0.0178 SOL (5 skips).
  - Feed up (9 short reconnects), 450 MB today. Create logger alive: 1,188 launches in 2 h, 0 gaps. Execution review due at 20 real round trips (now 6).

- **11 Dec 23:05 UK — CORRECTION: the real-trade log doubles every result. True real profit tonight is +0.0799 SOL, not +0.160.** Wallet reconciliation (jd_recon job jr230326, read-only): balance 1.164553 → 1.244460 = **+0.079907 SOL** over 7 round trips, 5 up, 2 down. Per coin, true net (log said): TRUMP 6Q5oQk +0.03195 (+0.0639); TRUMP 5p6fMw −0.00566 (−0.0113); BABYTRUMP Ex5Bu5 −0.01207 (−0.0241); 4utr8T +0.00435 (+0.0087); FTCTMH +0.01527 (+0.0305); 4TgThe +0.02159 (+0.0432); 64V93K (22:48, book B) +0.02451 (+0.0490). True returns on 0.05 SOL: +64%, −11%, −24%, +9%, +31%, +43%, +49%. The figures I gave at 22:55 (+0.111 SOL, +128% etc.) were the doubled log values — wrong.
  - Fault 1 (reporting only): live.mjs's profit calculation counts the result twice. Trades themselves are correct. Side effect: the −0.25 SOL daily-loss pause would trip at a true −0.125.
  - Fault 2: the account-closing transaction after every sale FAILS (7 of 7), so about 0.002 SOL of rent per trade stays locked (36 token accounts open, 0.0539 SOL locked in total, most from before tonight). Likely cause: these coins are Token-2022 mints and the close is sent to the old token program. Recoverable once fixed.
  - Network fees paid tonight 0.0071 SOL. The true net above already includes fees and the locked rent.
  - Paper book B over the same evening: 9 trades, 6 up, +0.135 SOL at 0.1 SOL a trade (= +0.067 at 0.05). Real book B: 4 trades, all up, +0.0657 SOL — real entries landed 0.5–0.6 s after the signal against 1.6 s assumed on paper.

- 11 Dec 23:30 UK — why some of the team's coins cannot be bought (jd_quote job jq232417, read-only). pump.fun now lets a coin be launched priced in something other than SOL: USDC, a listed token, or another pump coin ("custom pairs", create_v2 / buy_v2). Tonight the team launched several coins priced in **their own token PreweJYECqtQwBtpxHL171nL2K6umo692gTm7Q3rpgF** (created 21:52; our book D logged it as "PreweJYE SKIP") — e.g. OAI DFF6DY at 22:14:58: the launch wallets paid 0.04–0.07 PreweJYE each, outsiders paid through USDC or SOL in a multi-step swap. One coin at 23:07 (2RMJtEyt) was priced in pumpCmXq… (the PUMP token). Our buy route (PumpPortal's SOL buy, legacy instruction) is rejected for these with error 6063 UnsupportedQuoteMint, for pool "pump" and "auto" alike.
  - Share: of the launcher's last 9 launches (23:04–23:22) 8 were priced in SOL and 1 in PUMP; earlier (21:52–22:21) five of our signals were PreweJYE-priced: MOGGED, FILES, PERPINU, OAI, PRIVACY.
  - Paper book B on those five: +15.5%, −29.6%, −19.8%, −12.4%, +36.0% = about −2% average (and the paper price for them is in the quote token, not SOL, so even that is unreliable). No evidence we missed profit.
  - Fixing it means building buys and sells ourselves with pump.fun's new multi-step instructions (SOL → quote token → coin and back) — real work on the live money path — and it adds a risk: the quote token is the team's own, so its price can be moved against us during the hold. Recommendation: do not trade them; detect the quote currency up front and log "skipped: not priced in SOL" instead of an error; keep their paper results in a separate count; revisit only if they become most of the launches and look profitable.

- **12 Dec 00:30 UK live check — the evening is now about break-even.** Wallet reconciliation since 21:00 (jd_recon): 1.164553 → **1.172812 = +0.0083 SOL over 17 real round trips (10 up, 7 down)**. First 7 trades (to 22:48) +0.0799; next 10 (23:04–23:52) −0.0717: 3c3QrE +0.0183, GCF7k9 +0.0131, 4D7Rsw +0.0067, 8TbSxn +0.0277, FU7HLd −0.0295, 4Xx3t9 −0.0339, 9qdRqk −0.0360 (16 s timeout), Hn2wK9 −0.0313 (16 s timeout), 5bMtTs +0.0004, BryUK9 −0.0066. Four losses of 59–72% of the stake — far worse than the −25% a no-wave launch cost in the historical replay. Network fees paid 0.0178 SOL; 18 failed account-closing transactions.
  - Refused buys: 11 of the last 15 attempts (6 book B, 5 book D), all "simulation error" — the not-priced-in-SOL type has become common again after 23:25 (roughly 11 such coins tonight against 17 SOL-priced coins traded).
  - Paper since 21:24 (0.1 SOL): book A 29 trades, 18 up, +0.089; book B 28 trades, 18 up, +0.128 (+4.6% a trade); book D 19 trades, 5 up, **−0.126** (11 skips). Real is 0.05 SOL and only on the SOL-priced coins, so the two are not like for like; the 20-trade execution review will pair them.
  - Not paused; feed up; logger alive (511 launches in the last hour, 1 gap). New creators seen with the cluster: bwamJzzt… (22:48) and BPr1koSL… (23:36).
  - Owner at 00:26: wants 0.1 SOL a trade ("clearly profitable"). Not changed: the premise was the +0.08 figure from 23:05; the agreed rule is no increase before ~100 fills over 5+ sessions; put back to him with the new numbers.

## 12 Dec 2026 00:36–00:42 UK — 6-hourly tracker (job jt003643, jd_daily.mjs, last 24 h = 11 Dec 00:37 → 12 Dec 00:37 UK)
- **THE SILENCE ALERT OF 06:37 / 12:37 / 18:37 IS LIFTED: Jack, the 7 bundle wallets and launcher DHr6 are all trading again, in the same order as before.** First tracker run to see it (the live checks of 22:55 and 00:30 already had). All of it happened 21:25 → 00:32 UK, i.e. inside what used to be their quiet hours (16:00–24:00) — the timetable has moved, the map has not.
- Jack (BAr5…ZXPh): first-bought 21 coins, 77.8 SOL in → 40.0 out; 149 signed transactions; active 21:25–00:32 UK. Coin age at his buy: median 17 s (12–13 s on 10 Dec).
- Bundle (3+ of the 7) ahead of him on 20 of 21 coins (95%; 79–88% on 10 Dec). All 7 ahead on 20–21 coins each, in one block on 19–20. Threshold for "bundle may have changed" is under 30%.
- Creators of Jack's 21 coins: known launcher DHr6…1qRr ×20 (95%), 97K6…zqK4 ×1 (old wallet, first seen 12 May; first time listed here). The launcher and its 5 launch wallets were in 20 of 21.
- Bundle's own coins (B1 HUVg…1qV4): 28 coins, 76.5 SOL in → 58.1 out, Jack also bought 20 (71%; 94% on 10 Dec). Made by DHr6: 25 of 28 (89% — same as 10 Dec; threshold under 30%). Others, one coin each: 97K6…zqK4, BPr1…CAGP (born 10 Dec; seen by the live book 23:36), bwam…fSXa (the big 15-SOL buyer already known from the other wallets' coins; seen 22:48). No other creator with 3 or more coins; no funder shared between them. → no new launcher.
- Different from 10 Dec, not a map change: **B1 is down on the window, −16.6 SOL on the launcher's coins and −1.8 on the others** (it was +13 SOL a day on 10 Dec; unsold coins count as losses here). The bundle bought 8 coins Jack did not follow (2 on 10 Dec).
- CHANGE lines (2), my reading:
  - `3iCDHk4RMPw6iEP5dp7KtYVkYWuXfi3geDzZAU3Wgkox` — ahead of Jack on 20 of 21, median 4.04 SOL, about one block after the launch (80 slots ahead of Jack; the launch wallets 81), never in the bundle's block; 35 coins in 24 h, 19 of them Jack's (54%). First seen at the 22:55 live check (11 of 11 then); not in any tracker run before the silence. **A REAL CANDIDATE, but at the LAUNCH end of the chain, not in the bundle**: it passes "most of its coins are Jack's" and fails "same block as the bundle". At 4 SOL it is the largest early buyer after the launcher itself (7.17 SOL) — either a sixth launch-side wallet of the team or a launcher-dedicated sniper of the Cq3S kind (which bought 2–4 SOL in the launch block on 1–6 Dec). Not settled: its age, funder and when it sells were not checked. It matters for the books because 4 SOL bought, and later sold, in the first blocks moves the price our entry sees.
  - `Dy199LkgDbGLh9qED8pNVNdnnjf3WWwZf5RZtESk8h81` — ahead on 20 of 21, 0.05 SOL, one block after launch, never in the bundle's block; 31 coins, 20 Jack's (65%; 22–24% on 11 Dec when Jack had 6 coins). Listed since 11 Dec 06:37. A small launcher-dedicated sniper (HWZK kind); too small to be the team's. Keep watching, not a chain change.
- Marked "new but looks like a sniper" by the tool: nu9D…1H5y (47 coins, 36% Jack's, 0.10 SOL), Gdfy…55Qr (232, 6% — known), 4BHB…PqHP (23 coins, 48% Jack's, 2.54 SOL — just under half; the next one to look at if it stays), D1P9…fAS (119, 11%).
- Others marked NEW on half or more of his coins, no CHANGE line: **5oyK…P31h is OUR OWN trading wallet** (ahead of Jack on 12, 0.05 SOL — the real book's buys); Cq3S…Y1kQ is the launcher-sniper of 1–6 Dec, back at 0.21 SOL (ahead on 11); A75r…Wgaz, EmAv…rPBy, Efpi…V1nk known snipers. In the bundle's own block on a few coins: 6666…Ksfj (5), 8ueF…niGU (5), E5Tp…VMrq (3), 34YU…mXhh (2), MCmC…CmC (1), 6Dsk…Zfgp (1) — small sizes (0.00–0.78 SOL), 1–5 coins of 21, their daily coin counts were not printed; nothing like the 19–20 of a bundle wallet.
- Not visible to this job: the coins priced in the team's own token or PUMP instead of SOL (11 Dec 23:30 entry) — whether they are counted in the figures above is not known.
- Run notes: queue was free (jc002750 finished); queued 00:36:43, ran at 00:37:42 in 8 s, first try.

- **12 Dec 02:40 UK — 20-TRADE EXECUTION REVIEW (jd_review job jw023515; wallet reconciliation jd_recon).** Since 21:24 on 11 Dec: **22 real round trips, 15 up, wallet 1.164553 → 1.236418 = +0.0719 SOL** (per-trade sum +0.0725; difference = fees of failed account-closing transactions). Stake 0.05, unchanged (owner confirmed 00:33).
  - Execution: every buy that was sent landed except one (SEINFELD 23:22 "buy never landed", no money moved); **22 of 22 sells went through first try**, typical landing 0.33–0.39 s; no self-pause; no stuck position. Book B buys landed 3 blocks after launch (615 ms after the signal) against 9 blocks assumed on paper; book D 43 blocks against 46.
  - **Book B: 18 trades, 13 up, +0.0526 SOL, average +6% a trade** (typical +13%, best +72%, worst −72%). Paper on the same 18 coins also +6% → real minus paper 0 points (real better on 5 of 18): landing earlier did not add or cost anything on average.
    - Wave arrived on 13 of 18 (72%): 12 up, average **+25%**. No wave (16 s timeout) on 5: 1 up, average **−44%**. In the 1–10 Dec replay it was +57.5% / −25.4% with waves on 44%. Tonight's payoffs need a wave on about 64% of fills to break even; it ran 72%. Thinner margin than the history, and the losing side is bigger.
  - **Book D: 4 trades, 2 up, +0.0199 SOL, average +10%**; paper on the same 4 was −11% (real better on 4 of 4). Paper book D overall this period: 24 trades, 8 up, +3% a trade, 13 skips.
  - Refused: 29 attempts on 20 coins = **47% of the coins we had a signal on were never bought** (almost all "not priced in SOL", plus the cost guard). Paper on those: book B −4% a trade (9 of 19 up), book D 0% — in quote-token terms, a rough guide only.
  - By hour: 21:00 +0.034 (5 trades), 22:00 +0.046 (2), 23:00 −0.071 (10, the four timeouts), 00:00 +0.006 (1), 01:00 +0.058 (4, all up).
  - Verdict on execution: sound — fast, complete, no failed sale. Open faults unchanged: profit log doubles figures; account-closing transaction fails (23 failures, rent stays locked); non-SOL coins logged as errors. Next review at 50 round trips. No size increase.
  - Logger alive: 377 launches in the last hour, 0 gaps. Feed up, 638 MB today.

## 12 Dec 05:45 UK — live check (wallet reconciliation)

- Wallet 1.164553 → 1.226202 = **+0.0616 SOL** since 21:24 on 11 Dec; 26 real round trips, 17 up. No failed sale, not paused, feed up, logger alive (313 launches in the last hour, 0 gaps).
- Since 02:33: 4 real trades, all book B, 2 up, **−0.0102 SOL**: QUANTS −0.0312 (16 s timeout), 2027 −0.0318 (16 s timeout), TERPBOT +0.0256, DV +0.0272. Team quiet 01:40–04:00.
- Real beat paper on TERPBOT and DV: real buys landed 6–7 blocks after launch and sold ~0.85 s later for about +50% each; paper book B (entry 9–10 blocks) shows −14% and −25% on the same coins. Two coins only.
- Found in live.mjs (`onOpen`): the program holds one position at a time and waits 3 s after a sale, and it skips silently (no row in live.jsonl). So book D gets no real trade when book B has just traded the same coin or another coin is open. Real book D missed NANCY (+140% paper), KEEGAN (+61%), TERPBOT (+37%), DV (−49%), TWINS (+11%) this way. Real book D is still only 4 trades — too few to judge, and it will stay thin while this holds. Not changed; a fourth item for the owner's decision.
- Account-close still fails after every sale (27 failed transactions); 36 token accounts open, 0.0539 SOL rent locked.
- Next full review at 50 round trips.

## 12 Dec 2026 06:36–06:42 UK — 6-hourly tracker (job jt063651, jd_daily.mjs, last 24 h = 11 Dec 06:37 → 12 Dec 06:37 UK)
- **NO CHANGE TO THE MAP against the 00:37 run (jt003643).** Jack, the 7 bundle wallets and launcher DHr6 traded in the same order as before. The two CHANGE lines are the same two wallets as at 00:37, nothing new.
- Jack (BAr5…ZXPh): first-bought 31 coins, 128.9 SOL in → 65.7 out; 266 signed transactions; active 21:25 (11 Dec) → 04:35 UK (21 coins / 77.8 → 40.0 at 00:37, so 10 more coins since). Coin age at his buy: median 16 s. The window still holds none of the old 00:00–15:00 daytime pattern from before the silence: all of it is one session from 21:25.
- Bundle (3+ of the 7) ahead of him on 28 of 31 coins (90%; 95% at 00:37). All 7 ahead on 28–29 coins each, in one block on 27–28. Threshold for "bundle may have changed" is under 30%.
- Creators of Jack's 31 coins: known launcher DHr6…1qRr ×28 (90%), then one coin each from 97K6…zqK4 (listed at 00:37), BKXx…EWhk (first seen 24 Oct; first time listed) and BoEV…gUwQ (first seen 18 Feb, first funded from 5tzFki… = the exchange hot wallet, so no link in that; first time listed). The launcher and its 5 launch wallets were in 28 of 31.
- Bundle's own coins (B1 HUVg…1qV4): 38 coins, 103.9 SOL in → 83.7 out, Jack also bought 29 (76%; 71% at 00:37). Made by DHr6: 33 of 38 (87%; 89% at 00:37; threshold under 30%). Others, one coin each: BKXx…EWhk, BoEV…gUwQ, 97K6…zqK4, BPr1…CAGP, bwam…fSXa. No other creator with 3 or more coins; none of the five created in the last 24 h; no funder shared between them. → no new launcher.
- Still different from 10 Dec, not a map change: B1 is down on the window, −19.7 SOL on the launcher's coins (−16.6 at 00:37; +13 a day on 10 Dec; unsold coins count as losses here) and −0.5 on the others. The bundle bought 9 coins Jack did not follow.
- CHANGE lines (2), my reading — both carried over from 00:37:
  - `3iCDHk4RMPw6iEP5dp7KtYVkYWuXfi3geDzZAU3Wgkox` — ahead of Jack on 25 of 31 (81%; 20 of 21 at 00:37), median 4.04 SOL, in the launch block's neighbourhood (76 slots ahead of Jack, the same as the launcher and its launch wallets), never in the bundle's block; 47 coins in 24 h, 24 of them Jack's (51%; 54% at 00:37). Still a REAL CANDIDATE at the LAUNCH end of the chain (a sixth launch-side wallet, or a launcher-dedicated sniper of the Cq3S kind), still not settled: age, funder and selling not checked. Its share of Jack's coins fell slightly — it missed 6 of his 31.
  - `Dy199LkgDbGLh9qED8pNVNdnnjf3WWwZf5RZtESk8h81` — ahead on 27 of 31, 0.05 SOL, never in the bundle's block; 46 coins, 27 Jack's (59%; 65% at 00:37). Listed since 11 Dec 06:37. Small launcher-dedicated sniper; not a chain change.
- Marked "new but looks like a sniper" by the tool: 6666…Ksfj (442 coins a day, 5% Jack's; in the bundle's block on 6), Gdfy…55Qr (211, 10% — known), 6Dsk…Zfgp (784, 3%), Efpi…V1nk (954, 2% — known). Agreed: snipers.
- Others marked NEW on half or more of his coins, no CHANGE line and no daily coin count printed: 5oyK…P31h is OUR OWN trading wallet (ahead on 19, 0.05 SOL); Cq3S…Y1kQ (17, 0.21 SOL), nu9D…1H5y, A75r…Wgaz, EmAv…rPBy, HK3J…KHrT, nnnL…PSUA known snipers; first time on the list: MCmC…CmC, E5Tp…VMrq, 78eA…wh9c, 4ZBC…fh1F, Fsws…A43t, DxhR…CVdE, LM1o…jKVH, 8ueF…niGU, 2fqT…kdpW, ssss…Q57E, ESGf…Xvvj, E5RN…yxrM, BbFV…BAgr, 4bUv…QtKH — sizes 0.01–0.78 SOL. In the bundle's own block on a few coins: 8ueF…niGU 7, 6666…Ksfj 6, DxhR…CVdE 5 (0.40 SOL; first time listed), E5Tp…VMrq 3, Fsws…A43t 3 — against 27–28 for a real bundle wallet. The tool raised no CHANGE line for any of them. 4BHB…PqHP (2.54 SOL, flagged at 00:37 as the next to look at) is no longer on half of his coins.
- Not visible to this job: coins priced in the team's own token or PUMP instead of SOL (11 Dec 23:30 entry).
- Run notes: queue was free (box061540 finished); queued 06:36:51, ran at 06:37:24 in 12 s, first try.

## 12 Dec 08:50 UK — live check (wallet reconciliation)

- Wallet 1.164553 → 1.235821 = **+0.0713 SOL** since 21:24 on 11 Dec; 29 real round trips, 19 up. No failed sale, not paused, feed up.
- Since 05:45: team quiet until 08:14, then 3 real trades (all book B), 2 up, **+0.0096 SOL**: normie +0.0101 (no wave, but up at the 16 s timeout), Boar +0.0260 (wave), GOAT 08:44 −0.0264 (16 s timeout).
- Refused, not priced in SOL (6063): BKC 08:14 (paper −28%) and GOAT 08:38 for both books (paper B +52%, D +39%).
- Launch logger: 267 launches in the last hour but **4 gaps** logged (0 at the earlier checks). Logger process online, restarts unchanged (2). Watch at the next check.
- Account-close still fails after every sale (30 failed transactions); 36 token accounts open, 0.0539 SOL rent locked.

## 12 Dec 2026 08:51–08:56 UK — DAILY DISCOVERY SCAN, second scheduled run (jd_disc.mjs DB 24 10000; job jx085133; status job jx085249)
- **Worth a paper test: NONE.** 12 candidates read, none has a group of wallets that buys together after launch, so there is no wave to sell into.
- Logger: 9,630 launches from 2,699 creators, 349 creators with 4+ launches. First line 11 Dec 10:22 UK, so the window is 22.5 hours, not 24 (08:51–10:22 is the tail of yesterday's stall, fixed 10:22/11:13). **12 gap events in the period** (4 of them in the last hour, per job jz0844c at 08:47) — the logger kept writing (about 430 launches an hour), so coverage is good but not complete; how long each gap lasted is not printed by this tool.
- Candidates read (up to 12 launches each; 0.05 SOL, live fees):
  | candidate | launches 24 h | scored | blind +5→+42 | insiders sell by +12 | repeat group | wave came | book-B form per eligible launch (fills) | flag |
  |---|---|---|---|---|---|---|---|---|
  | 7JXZ…MxZs | 878 | 12 of 12 | −8.0% | 0% | 0 | 0% | no fills | no repeating group |
  | FjLa…83e5 | 324 | 12 of 12 | −7.4% | 0% | 0 | 0% | no fills | no repeating group |
  | Dy1H…t1nH | 139 | 12 of 12 | −4.0% | 0% | 0 | 0% | no fills | no repeating group |
  | HhLB…NoQW | 131 | 12 of 12 | −0.8% | 0% | 0 | 0% | no fills | no repeating group |
  | DFPJ…GSKz | 121 | 12 of 12 | −7.4% | 0% | 0 | 0% | no fills | no repeating group |
  | DYd3…DSm5 | 120 | 12 of 12 | −7.8% | 0% | 0 | 0% | no fills | no repeating group |
  | 58Zm…aLrE | 117 | 12 of 12 | −8.2% | 0% | 0 | 0% | no fills | no repeating group |
  | opening buy 0.863 SOL (29 creators) | 29 | 12 of 12 | −10.8% | 83% | 0 | 0% | −3.4% (2 fills, both no-wave, −20.6%) | no repeating group |
  | opening buy 1.466 SOL (35 creators) | 35 | 11 of 12 | −11.5% | 91% | 0 | 0% | −6.5% (3 fills, all no-wave, −24.0%) | no repeating group |
  | opening buy 0.593 SOL (28 creators) | 30 | 12 of 12 | −9.1% | 33% | 0 | 0% | −7.2% (8 fills, all no-wave, −10.8%; −9.7% with one more slot of delay) | no repeating group |
  | 9s53…HvKt | 150 | 6 of 11 | −16.4% | 100% | 0 | 0% | −16.2% (6 fills, all no-wave) | no repeating group |
  | BubU…moyk | 231 | 0 of 0 | — | — | — | — | — | too few complete reads to score |
- Why they failed: the seven busiest creators are launch spam with no outside buyers (nothing to fill against; a blind trade just loses its fees). The three "rotating" opening-buy patterns are real repeats across 28–35 different creator wallets, but the creator sells its own buy by slot +12 on 83%, 91% and 33% of launches and no buying group follows; book-B form loses 3–7% a launch. 9s53 (also read on 11 Dec) sells by +12 every time, −16% a launch. BubU (231 launches) could not be read completely — unscored, not cleared.
- Flagged as possible rotating teams but NOT read (the tool reads 12 candidates): 0.543 SOL ×29 from 29 creators, 2.550 ×29 from 29, 0.504 ×23 from 19, 1.805 ×20 from 9, 0.889 ×19 from 18. Unknown, not failed. Also unread: the repeat creators ranked below the top by launch count (Ctbp ×108, J1Hy ×90, BkLi ×82, 7np5 ×74, time…Lsyn ×71, DPxX ×67 and the rest of the 349). Limit of the tool as built: candidates are picked by launch count, so spam fills most of the 12 places.
- Credits: about 4,000 of the 10,000 cap (144 calls, 30,912 rows, 6 s). Status job: none.
- Live Jack book (jd_status 08:53 UK): real trading ON, not paused, no open position, no errors, **wallet 1.256193 SOL = +0.0916 SOL since 21:24 on 11 Dec, 30 real round trips** (one more since the 08:50 check: 5Nwdg7/Hashcover 08:51, wave, wallet +0.0204). The log's own day figure (+0.167) is the known doubled number — not used. Refused, not priced in SOL (6063): 4 more attempts 08:38–08:47 (two GOAT coins, both books). No new alert since 11 Dec 23:36. Paper since the process start: A 51 trades 27 up +0.040; B 50 trades 27 up +0.084; D 30 trades 11 up +0.045 (15 skips). Feed up (12 short breaks since 10 Dec 18:38). `jd-creates` online, restarts 2 (unchanged).
- Nothing added to the paper or live books; no code changed; nothing restarted.

## 12 Dec 11:55 UK — live check (wallet reconciliation)

- Wallet 1.164553 → 1.255974 = **+0.0914 SOL** since 21:24 on 11 Dec; 45 real round trips, 29 up. No failed sale, not paused, feed up.
- Since 08:50: busy spell 08:51–09:43, then quiet. 16 real trades, 10 up, **+0.0202 SOL**. Five 16 s timeouts lost 0.026–0.036 each (−0.156 together); eleven others made +0.176. Two were book D: CI +0.0021, Po (second) −0.0083.
- Refused, not priced in SOL (6063): POINT (paper D +13%), MERT (paper B +40%, D +119%), Pizza 10:18 (paper −50%).
- Paper since restart at 0.1 SOL: A 73 trades +0.106; B 72 trades, 38 up, +0.150; D 41 trades, 19 up, +0.287.
- Launch logger: 362 launches in the last hour, 1 gap (4 in the hour to 08:47). Running; restarts unchanged.
- Account-close still fails after every sale (46 failed transactions); rent locked 0.0539 SOL in 36 accounts (unchanged — to be checked why it is not growing).
- 5 trades short of the 50-trade review.

## 12 Dec 2026 12:36–12:42 UK — 6-hourly tracker (job jt123704, jd_daily.mjs, last 24 h = 11 Dec 12:37 → 12 Dec 12:37 UK)
- **NO CHANGE TO THE MAP against the 06:37 run (jt063651).** Jack, the 7 bundle wallets and launcher DHr6 traded in the same order as before. Three CHANGE lines, all wallets already known (one is our own); nothing new in the chain, no new launcher.
- Jack (BAr5…ZXPh): first-bought 50 coins, 220.7 SOL in → 108.3 out; 406 signed transactions; active 21:25 (11 Dec) → 09:48 UK (31 coins / 128.9 → 65.7 at 06:37, so 19 more coins since). Coin age at his buy: median 16 s. Nothing since 09:48 (under 3 hours; the live check of 11:55 saw the same quiet after 09:43) — not read as a change.
- Bundle (3+ of the 7) ahead of him on 47 of 50 coins (94%; 90% at 06:37). All 7 ahead on 47–48 coins each, in one block on 46–47. Threshold for "bundle may have changed" is under 30%.
- Creators of Jack's 50 coins: known launcher DHr6…1qRr ×46 (92%), then one coin each from 97K6…zqK4, BKXx…EWhk, BoEV…gUwQ (all three listed before) and 3At9…US5e (old wallet, first seen 3 Apr; first time listed). The launcher and its 5 launch wallets were in 46 of 50.
- Bundle's own coins (B1 HUVg…1qV4): 58 coins, 184.4 SOL in → 148.8 out, Jack also bought 48 (83%; 76% at 06:37). Made by DHr6: 51 of 58 (88%; 87% at 06:37; threshold under 30%). Others, one coin each from 7 creators: 3At9…US5e and 23B4…7qdQ (first seen 11 Dec 12:17; Jack did not buy it) are first-time; BKXx…EWhk, BoEV…gUwQ, 97K6…zqK4, BPr1…CAGP, bwam…fSXa as before. No other creator with 3 or more coins; no funder shared between them. → no new launcher.
- Still different from 10 Dec, not a map change: B1 is down on the window, −32.6 SOL on the launcher's coins (−19.7 at 06:37, −16.6 at 00:37; +13 a day on 10 Dec; unsold coins count as losses here) and −3.0 on the others. The bundle bought 10 coins Jack did not follow.
- CHANGE lines (3), my reading:
  - `Dy199LkgDbGLh9qED8pNVNdnnjf3WWwZf5RZtESk8h81` — ahead on 38 of 50, 0.05 SOL, never in the bundle's block; 64 coins, 37 Jack's (58%; 59% at 06:37). Listed since 11 Dec 06:37. Small launcher-dedicated sniper; not a chain change.
  - `5oyKtoSiGVX6VjYQ1fffnvjH5JvqxYKmZ2MdJY6LP31h` — OUR OWN trading wallet (ahead on 31, 0.05 SOL; 45 coins, 31 Jack's). First time the tool gives it a CHANGE line; it is the real book's buys. Not a chain change.
  - `Cq3SNgtEudS3zK2h8D91UdiJNxr6ozN9nDP1P9JuY1kQ` — ahead on 30 of 50, median 0.51 SOL (0.21 at the last two runs), never in the bundle's block; 52 coins, 30 Jack's (58%). First CHANGE line for it, but the wallet is known: the launcher-dedicated sniper of 1–6 Dec (10 Dec deep dive), back since the team returned. Not a chain change; it has raised its size.
- `3iCDHk4RMPw6iEP5dp7KtYVkYWuXfi3geDzZAU3Wgkox` (the 4 SOL launch-end candidate of 00:37 and 06:37): NO CHANGE line this run. Still ahead on 25 of Jack's coins — the same count as at 06:37 while Jack bought 19 more, so it has been on none of his coins since about 04:35. Share fell 81% → 50%. It appears to have stopped; age, funder and selling still unchecked.
- Marked "new but looks like a sniper" by the tool: EmAv…rPBy (945 coins a day, 3% Jack's), D1P9…fAS (146, 21%), HK3J…KHrT (2,406, 1%). Agreed: snipers, all listed before.
- Others marked NEW on half or more of his coins, no CHANGE line, all listed at earlier runs: 6666…Ksfj, A75r…Wgaz, Gdfy…55Qr, 2fqT…kdpW, 4ZBC…fh1F, ESGf…Xvvj, E5Tp…VMrq, DxhR…CVdE, Fsws…A43t — sizes 0.10–0.64 SOL. In the bundle's own block on a few coins: 6666…Ksfj 7, DxhR…CVdE 6, E5Tp…VMrq 5, Fsws…A43t 5 — against 46–47 for a real bundle wallet. No first-time wallet on the list.
- Not visible to this job: coins priced in the team's own token or PUMP instead of SOL (11 Dec 23:30 entry).
- Run notes: queue was free (jl121244 finished); queued 12:37:04, ran at 12:37:12 in 16 s, first try.

## 12 Dec 13:00 UK — winners against losers (45 real trades; data in JACKDUVAL_WL.md, tool jd_wl.mjs)

- The whole difference is whether the team's buying wave came. Real book B: wave came 24 trades, 23 up, avg +35%; no wave (16 s timeout) 14 trades, 2 up, avg −49%. Break-even wave rate at these payoffs ≈ 58%; got 63% (24 of 38). Paper, every signal incl. unbuyable: wave on 47 of 72 (65%).
- Nothing recorded BEFORE the buy separates them: same creator (DHr6UA on every book-B trade), opening buy 0 on all logged, hour, gap since previous launch, block of our fill — none splits cleanly on 38 trades. Curve-at-entry and outsiders/txs are measured after the fact and are not usable as filters.
- Speed finding: when the wave arrives early (under 2.0 s) paper (entry 1.6 s) loses — 11 trades, 1 up, avg −18% — but real (entry ~0.6 s) wins — 6 trades, 6 up, avg +49%. Real's faster buy is what makes early-wave coins pay.
- Late waves (4 s or later) still pay: paper 13 trades, 11 up, +26%; real 4 trades, 3 up, +26%. So a shorter timeout would lose those; cannot be judged without the price path of the no-wave coins.
- Same-ticker relaunches within a minute: Steve (no wave → relaunch 10 s later, wave), DECEL (no wave → 14 s later, wave), SAFE (no wave → 55 s later, wave), CARROT (wave → 29 s later, no wave), GOAT ×3. Paper launches under 1 min after the previous: 9 trades, 7 up, +20%. First launch after a 30+ min break: 0 of 3 up. Small counts — hypotheses only.
- Book D real: 7 trades, 4 up, avg +6%.
- Missing data to test a real filter: what happened in blocks 0–2 before our buy (outside buyers, SOL in, curve at our fill) and the second-by-second price on no-wave coins. Read-only chain pull of the 72 coins ≈ 1,500 credits (estimate). Not run yet.

## 12 Dec 13:35 UK — sell-price path of the 38 real book-B trades and exit-rule replay (tool jd_path.mjs)

- Method: each coin's transactions from 3 s before our buy to 22 s after; curve rebuilt after every transaction (same constants as the paper engine: K = 30 × 1.073e9, offset 73M); our real token amount quoted at each block; scaled by real-sell ÷ quote = 0.987 (range 0.985–0.999 across all 38 sells, so the rebuild matches what we were paid). First run used a wrong offset (279.9M; calibration 1.43–2.10) and was discarded. Cost 5,770 credits a run, 11,540 for both — I had told the owner about 1,500.
- ChatGPT's pilot rule (from 6 s after launch, no wave seen, sale down 25%+ → sell, landing one block later): **0.1179 SOL against 0.0708 actual = +0.0472** on the same 38 entries. Cut 13 losers (12 of the 14 timeouts and AI 23:52) saving 0.150; cut 3 winners (BABYCOIN +9%, CATINU +71%, PRUNCE +23%) giving up 0.103.
- NOT robust: neighbouring settings swing widely — 5 s/25% +0.117, 6 s/15% −0.016, 6 s/35% −0.012, 8 s/25% +0.042, 10 s/25% −0.006, 4 s/25% +0.004. The two timeout winners (AI 22:01 +43%, normie +20%) were worst −23% and −24% before recovering at about 10 s, i.e. they survive a −25% stop by 1–2 points. A −50% stop from any start ≤ 8 s: +0.017 to +0.021, cutting one winner.
- Clock-only exits ("sell at S s if no wave") are worse or flat: 6 s −0.045, 8 s −0.019, 10 s +0.003; 5 s +0.039.
- Shape: for the first 3–4 s timeouts and wave trades look the same (sale value −15% and −13% at 3 s). Timeouts then slide steadily: −29% at 6 s, −37% at 8 s, −47% at 14 s, about −60% at the real sale. No timeout loser ever offered a sale better than +3%; most were never above −5%. Late-wave winners dip hard first (BABYCOIN −58%, CATINU −46%, PRUNCE −42%, leap −47%).
- Verdict: frozen candidate = 6 s / −25%. Do not put on the live program from 38 trades. Test out-of-sample by rerunning jd_path.mjs on the NEXT trades only (no change to the live program needed; about 150 credits a trade).

## 12 Dec 14:58 UK — live check

- No new real trades since 09:43; team quiet since the 10:18 Pizza launch (refused, not priced in SOL). Wallet unchanged at 1.255974 SOL = +0.0914; 45 round trips, 29 up. Not paused, feed up, no errors. Wallet reconciliation and logger scan not run (job queue in use by another chat; balance and trade count identical to 11:55).

## 12 Dec 15:35 UK — CORRECTION to the 13:35 exit-rule replay: blocks are 200 ms, not 400 ms

- Solana's slot time has been 200 ms since 9 Oct 2026 (solana.com/upgrades/reduced-slot-times). Our own rows agree: real buys land 3 blocks after launch in about 600 ms; book D 48 blocks in 10.5 s. jd_path.mjs converted seconds to blocks at 0.4 s, so every "S seconds" in the 13:35 entry is really S/2.
- Relabelled (same run, real seconds), rule "from S s, no wave, down 25%+ → sell": 1 s +0.016 · 1.5 s +0.004 · 2 s +0.004 · 2.5 s +0.117 · 3 s +0.047 · 4 s +0.042 · 5 s −0.006 · **6 s −0.064** (cuts 13 losers saving only 0.022, cuts 2 winners giving up 0.085). ChatGPT's pilot rule as written (6 s) would have LOST against the actual exit. What I reported as "+0.047 for 6 s" was the 3 s version.
- Clock-only: 2.5 s +0.039 · 3 s −0.045 · 4 s −0.019 · 5 s +0.003 · 6 s −0.074 · 7 s −0.086. −50% stop: about +0.02 from any start up to 4 s, −0.003 at 6 s.
- Sale value by real second: winners and losers the same for the first 1.5–2 s (about −14%); timeouts −29% at 3 s, −37% at 4 s, −47% at 7 s, about −60% at the 16 s sale. The table did not cover 7–16 s.
- Verdict: no exit rule is supported by these 38 trades. The "frozen 6 s / −25% candidate" is withdrawn. If retested, fix the tool to 0.2 s blocks and cover the full 16 s first.
- Other places the 0.4 s assumption was used: the Punch burst replay (jd_burst.mjs: "25 blocks = 10 s" was a 5 s window; "entry 3 blocks later" was 0.6 s, not 1.2 s) — see WATCHLIST.md.

## 12 Dec 18:00 UK — live check (wallet reconciliation)

- No new real trades; the team has not launched since Pizza at 10:18 (about 7.5 h). Wallet 1.255974 SOL = +0.0914 since 21:24 on 11 Dec; 45 round trips, 29 up. Not paused, feed up, no errors. Logger: 553 launches in the last hour, 0 gaps. Open token accounts 35 (36 before), rent locked 0.0532 SOL.

## 12 Dec 2026 18:36–18:42 UK — 6-hourly tracker (job jt183659, jd_daily.mjs, last 24 h = 11 Dec 18:37 → 12 Dec 18:37 UK)
- **NO CHANGE TO THE MAP against the 12:37 run (jt123704).** The figures are the same as at 12:37 because neither Jack nor the bundle has bought a coin since 09:48 UK. Three CHANGE lines, the same three known wallets as at 12:37 (one is our own); nothing new in the chain, no new launcher.
- Jack (BAr5…ZXPh): first-bought 50 coins, 220.7 SOL in → 108.3 out; 404 signed transactions; active 21:25 (11 Dec) → 09:48 UK. Coin age at his buy: median 16 s. No buy for about 8 h 50 min (09:48 → 18:37). Not read as a change: since the team came back its sessions have run from the evening into the morning (21:25 → 09:48), 16:00–24:00 was always its quiet stretch, and the 18:00 live check saw no launch from the team since 10:18. To check at the 00:36 run: on 11 Dec it restarted at 21:24.
- Bundle (3+ of the 7) ahead of him on 47 of 50 coins (94%; same as 12:37). All 7 ahead on 47–48 coins each, in one block on 46–47. Threshold for "bundle may have changed" is under 30%.
- Creators of Jack's 50 coins: known launcher DHr6…1qRr ×46 (92%), then one coin each from 97K6…zqK4, 3At9…US5e, BKXx…EWhk, BoEV…gUwQ — the same four as at 12:37. The launcher and its 5 launch wallets were in 46 of 50.
- Bundle's own coins (B1 HUVg…1qV4): 58 coins, 184.4 SOL in → 148.8 out, Jack also bought 48 (83%). Made by DHr6: 51 of 58 (88%; same as 12:37; threshold under 30%). Others, one coin each from the same 7 creators as at 12:37: 3At9…US5e, 23B4…7qdQ, BoEV…gUwQ, BKXx…EWhk, 97K6…zqK4, BPr1…CAGP, bwam…fSXa. No other creator with 3 or more coins; none created in the last 24 h; no funder shared between them. → no new launcher.
- Still different from 10 Dec, not a map change: B1 is down on the window, −32.6 SOL on the launcher's coins and −3.0 on the others (unsold coins count as losses here). The bundle bought 10 coins Jack did not follow.
- CHANGE lines (3), my reading — all carried over from 12:37, counts unchanged:
  - `Dy199LkgDbGLh9qED8pNVNdnnjf3WWwZf5RZtESk8h81` — ahead on 38 of 50, 0.05 SOL, never in the bundle's block; 64 coins, 37 Jack's (58%). Listed since 11 Dec 06:37. Small launcher-dedicated sniper; not a chain change.
  - `5oyKtoSiGVX6VjYQ1fffnvjH5JvqxYKmZ2MdJY6LP31h` — OUR OWN trading wallet (ahead on 31, 0.05 SOL; 45 coins, 31 Jack's). Not a chain change.
  - `Cq3SNgtEudS3zK2h8D91UdiJNxr6ozN9nDP1P9JuY1kQ` — ahead on 30 of 50, median 0.51 SOL, never in the bundle's block; 57 coins, 30 Jack's (53%; 52 coins / 58% at 12:37). The known launcher-dedicated sniper of 1–6 Dec. Not a chain change.
- `3iCDHk4RMPw6iEP5dp7KtYVkYWuXfi3geDzZAU3Wgkox` (the 4 SOL launch-end candidate of 00:37 and 06:37): no CHANGE line; still ahead on 25 of 50 (50%), median 4.04 SOL — unchanged since 06:37, so on none of Jack's coins after about 04:35. Age, funder and selling still unchecked.
- Marked "new but looks like a sniper" by the tool: EmAv…rPBy (1,040 coins a day, 3% Jack's), D1P9…fAS (142, 22%), 6666…Ksfj (435, 7%; in the bundle's block on 7). Agreed: snipers, all listed before.
- Others marked NEW on half or more of his coins, no CHANGE line, all listed at earlier runs: HK3J…KHrT, A75r…Wgaz, Gdfy…55Qr, 2fqT…kdpW, 4ZBC…fh1F, ESGf…Xvvj, E5Tp…VMrq, DxhR…CVdE, Fsws…A43t — sizes 0.10–0.64 SOL. In the bundle's own block on a few coins: 6666…Ksfj 7, DxhR…CVdE 6, E5Tp…VMrq 5, Fsws…A43t 5 — against 46–47 for a real bundle wallet. No first-time wallet on the list.
- Not visible to this job: coins priced in the team's own token or PUMP instead of SOL (11 Dec 23:30 entry); whether launcher DHr6 has created coins since 10:18.
- Run notes: queue was free (jl181253 finished); queued 18:36:59, ran at 18:37:27 in 15 s, first try.

## 12 Dec 21:08 UK — live check (wallet reconciliation)

- No new real trades; the team has not launched since Pizza at 10:18 (about 11 h). Wallet 1.255974 SOL = +0.0914 since 21:24 on 11 Dec; 45 round trips, 29 up. Not paused, feed up, no errors. Logger: 679 launches in the last hour, 0 gaps.

## 13 Dec 00:12 UK — team back 22:08–23:37 on 12 Dec; real money now NEGATIVE; 50-trade review (jd_review.mjs DB 1797022800000 -0.051481)

- Wallet 1.164553 → 1.113072 = **−0.0515 SOL** since 21:24 on 11 Dec; 59 real round trips, 33 up. Tonight (22:08–23:37): 14 trades, 4 up, **−0.143 SOL** — book B 10 trades, 2 up, −0.181; book D 4 trades, 2 up, +0.038. After 22:46: 8 B/D trades, 0 up. Not paused (day tally reset at midnight; true 12 Dec total ≈ −0.06, so the −0.25 day limit was not reached). Every sale first try. Logger 643 launches/h, 1 gap.
- 50-trade review: **book B real 48 trades, 27 up, −0.110 SOL, −5% a trade** (paper on the same coins −6%). Wave 27 of 48 = 56%: wave trades 25 of 27 up, avg +33%; timeouts 21, 2 up, avg −53%. Break-even wave rate at these payoffs ≈ 62%. Tonight B had the wave on 3 of 10 (earlier 63%); at p = 0.63, 3 or fewer of 10 has about a 2% chance — likely a change in the team's behaviour or a bad session, not settled. **Book D real 11 trades, 6 up, +0.060 SOL, +11% a trade** (paper +3% on the same coins; all paper D signals +7% over 48). Execution: 59 of 59 sales first try; B buys 3 blocks after launch (625 ms after the signal); 35% of attempted coins refused (not priced in SOL).
- Proposed to the owner (needs his go): stop real book B, keep book B on paper, keep real book D at 0.05 SOL.

## 13 Dec 2026 02:27 UK — TRANSFER OUT (not a trade)
- Owner's explicit yes 02:26 UK: 0.5 SOL moved from the Jack Duval live wallet to the news-burst wallet 4C5Wc31G4YZiP4TrfhS4kWB6etpVaq3WeqvRiNgN5oy2.
- Signature 4vphtzSpczmcW1HpdbP4cmr72bYEwDihU413TGkNzrcyP3bLaDjR5te3mnjhi4MFwpqSosnVfdPSXMcfrcMSkcY9 (finalized). Wallet 1.011601 → 0.511596 SOL.
- Every reconciliation from now on must ADD BACK 0.5 SOL. Balance was 1.011601 before the move, down from 1.113072 at the 00:12 check (−0.101 since) — to be explained by the 03:16 check.

## 13 Dec 2026 03:19 UK check
- Wallet 0.524539 SOL + 0.5 moved to the burst wallet = 1.024539 equivalent → since start (1.164553): −0.140 SOL; since 00:12 (1.113072): **−0.0885 SOL**. Not paused, no failed sale. True day loss well under −0.25.
- Real trades since 00:12: 11 completed + 2 not sent (PumpPortal 400 / sim error). Book B 8 trades, 3 up (5 × "16 s timeout" losses ~−50%); book D 3 trades: beater (big win), varn, Crossy (losses). Program's own figures double (dayPnl −0.176 ≈ 2 × −0.088).
- Logger: 545 launches/h, 0 gaps. Proposal (stop real B, keep D) still unanswered.

## 13 Dec 2026 06:27 UK check
- Wallet 0.500905 (+0.5 moved = 1.000905) → since 03:19: −0.0236 (1 real trade, book B 16 s timeout −); since start −0.164; not paused. Proposal (stop real B) still unanswered.

## 13 Dec 2026 09:32 UK check
- Wallet 0.559143 (+0.5 moved = 1.059143) → since 06:27: **+0.0582 SOL**; since start (1.164553): −0.105. Not paused, no failed sale. Since 06:27 book B: DJxU 16 s timeout −, 7LW8 cluster seen +, wFdN cluster seen +; 3 buys not sent (6063, coin not priced in SOL). Logger 342 launches/h, 0 gaps.

## 16 Dec 2026 09:27 UK — launch logger restarted (hourly health check)
- 16 Dec 09:13 UK: logger check said LOGGER PROBLEM — process `jd-creates` stopped, last coin 01:32:54 UK (7 h 40 min with nothing written), log tail normal up to 01:28 with no error line, 0 gap events.
- 16 Dec 09:14 UK: restarted only `jd-creates` with jd_deploy_creates (commit cc098866, job jl091421). 09:27 UK re-check (job jl092708): LOGGER OK, 89 coins in 10 min, last coin 09:27:08. Launches 01:33–09:14 UK are missing from the log.
- 16 Dec 09:14 UK: the same output shows the books process `jd` as stopped (health port not answering). Not touched; owner told.

## 16 Dec 2026 12:36–12:42 UK — 6-hourly tracker (job jt123708, jd_daily.mjs, last 24 h = 15 Dec 12:38 → 16 Dec 12:38 UK)
- **NO CHANGE lines. Map holds on every threshold, but the launcher's share is the lowest recorded here.** The last tracker entry in this file is 12 Dec 18:37 (jt183659), so this is compared with a run 3 days 18 hours old, not 6 hours old; what happened in between is not in this file.
- Jack (BAr5…ZXPh): first-bought 15 coins, 68.7 SOL in → 24.8 out; 104 signed transactions; active 13:14 (15 Dec) → 03:28 UK (16 Dec). Coin age at his buy: median 24 s (16 s on 12 Dec). No buy since 03:28 (about 9 h, inside his usual hours) — on 12 Dec he also stopped in the morning (09:48); to check at the 18:36 and 00:36 runs.
- Bundle (3+ of the 7) ahead of him on 10 of 15 coins (67%; 94% on 12 Dec; threshold under 30%). All 7 present: A3 ENGk…w8CT 11, A1 HSeC…1ENB / A2 6QGR…HcYx / B1 HUVg…1qV4 / B2 ENmP…ynHS / B3 BUNC…rsEP 10 each, A4 5m1G…kW7a 9; in one block on 9–10; 2.4–2.6 SOL each, as before.
- Creators of Jack's 15 coins (launch seen on 13): known launcher DHr6…1qRr ×7 (54% of 13; 92% on 12 Dec), then one coin each from 6 creators: BN2S…rfFu, GKjU…d9rD, 4E7b…cqhM, 9UYZ…FFdF and two the tool does not name.
- Bundle's own coins (B1 HUVg…1qV4): 14 coins, 48.6 SOL in → 90.5 out, Jack also bought 12 (86%). Made by DHr6: 9 of 14 (64%; 88% on 12 Dec; lowest tracker figure so far; threshold under 30%). Others, ONE coin each from 5 creators, all first-time in this file: BYjF…RXdH (first seen 23 Sept), 5KhM…a1WV (24 Oct; first funded by the busy service wallet 2UPz…Mt4s, as DHr6 was — not informative), 9UYZ…FFdF (first seen 16 Dec 01:47, i.e. made today; funded by 3pLh…moCC), GKjU…d9rD (7 Dec), BN2S…rfFu (8 Dec). No creator with 3 or more coins; no funder shared by two or more of them. → no new launcher by the rule.
- Different from 12 Dec, not a map change by the rule: the money has moved to the other creators' coins. B1 −7.2 SOL on the launcher's 9 coins, +49.1 SOL on the 5 others (GKjU +27.0, 5KhM +14.3, 9UYZ +6.7, BN2S +1.9, BYjF −0.9); Jack bought all 5. If the next runs show DHr6 falling further or one of these creators repeating, the launcher is changing.
- Wallets marked NEW ahead of Jack on half or more of his coins (2), both tagged "looks like a sniper" by the tool, neither in the bundle's block on any coin:
  - `nnnFV4D5oHRRNjntDpyjrCp27ytxiEDWZGMySEFrKti` — ahead on 9, 0.60 SOL; 1,740 coins in 24 h, 9 Jack's (1%). Known mass sniper (10 Dec deep dive). Not a chain change.
  - `4E7b5fP6tzn1s68SqhceU4t15xzJEUzZBzTzxH3fcqhM` — ahead on 8, median 2.01 SOL; 282 coins in 24 h, 12 Jack's (4%). First time in this file. By the rule a sniper, but TO WATCH: its size is close to a bundle wallet's (2.4–2.6 SOL) and the tool lists it as the CREATOR of one of Jack's coins. Age and funder unchecked.
- haqq…qqqq (known sniper since 9 Dec): ahead on 11, 0.31 SOL, never in the bundle's block.
- Not on the list this run: Dy19…8h81, Cq3S…Y1kQ, 3iCD…gkox, and our own wallet 5oyK…P31h (the 09:27 entry today found the books process `jd` stopped).
- Not visible to this job: coins not priced in SOL; launches 01:33–09:14 UK are missing from the create logger (09:27 entry), which does not affect this job (it reads the chain).
- Run notes: queue was free (bnb0398 finished); queued 12:37:08, ran at 12:38:06 in 13 s, first try.

## 16 Dec 2026 18:36–18:42 UK — 6-hourly tracker (job jt183729, jd_daily.mjs, last 24 h = 15 Dec 18:38 → 16 Dec 18:38 UK)
- **NO CHANGE lines; no new wallet in the chain and no new launcher. But JACK AND THE BUNDLE HAVE NOT BOUGHT SINCE 03:28 UK — about 15 hours, 12.5 of them inside the 00:00–16:00 hours.** Every figure below is the 12:38 run (jt123708) less the one coin of 15 Dec 13:14 that left the window; nothing has been added since. The tool prints no CHANGE line for this (Jack still has 14 coins in the window); the silence is read from the times. The map is UNCONFIRMED since 03:28, not shown wrong.
- How unusual: since the team came back on 11 Dec its sessions have been irregular (11 Dec 21:25 → 12 Dec 09:48, then 22:08 → 23:37; in this window 00:25 → 03:28 only), so a 15-hour gap is not new by itself — the 10–11 Dec gap was 27 hours and the map was the same afterwards. This job only follows the known addresses: if the team has moved wallets it cannot see it.
- Jack (BAr5…ZXPh): first-bought 14 coins, 65.2 SOL in → 22.6 out; 97 signed transactions; active 00:25–03:28 UK on 16 Dec. Coin age at his buy: median 25 s.
- Bundle (3+ of the 7) ahead of him on 9 of 14 coins (64%; 67% at 12:38; threshold under 30%). All 7 present: A3 ENGk…w8CT 10, A1 HSeC…1ENB / A2 6QGR…HcYx / B1 HUVg…1qV4 / B2 ENmP…ynHS / B3 BUNC…rsEP 9 each, A4 5m1G…kW7a 8; in one block on 8–9; 2.3–2.6 SOL each.
- Creators of Jack's 14 coins (launch seen on 12): known launcher DHr6…1qRr ×6 (50% of 12; 54% at 12:38), then one coin each from 6 creators: BN2S…rfFu, GKjU…d9rD, 4E7b…cqhM, 9UYZ…FFdF and two the tool does not name — the same as at 12:38.
- Bundle's own coins (B1 HUVg…1qV4): 13 coins, 45.6 SOL in → 87.2 out, Jack also bought 11 (85%). Made by DHr6: 8 of 13 (62%; 64% at 12:38, 88% on 12 Dec; again the lowest tracker figure; threshold under 30%). Others, one coin each from the same 5 creators as at 12:38: BYjF…RXdH, 5KhM…a1WV, 9UYZ…FFdF (made 16 Dec 01:47), GKjU…d9rD, BN2S…rfFu. No creator with 3 or more coins; no funder shared by two or more. → no new launcher by the rule.
- Unchanged from 12:38: the money is on the other creators' coins — B1 −7.4 SOL on the launcher's 8 coins, +49.1 SOL on the 5 others (GKjU +27.0, 5KhM +14.3, 9UYZ +6.7, BN2S +1.9, BYjF −0.9); Jack bought all 5. Still the thing to watch: DHr6 falling further, or one of these creators repeating.
- Wallets marked NEW ahead of Jack on half or more of his coins (3), all tagged "looks like a sniper" by the tool, none in the bundle's block on any coin:
  - nnnF…rKti — ahead on 9, 0.60 SOL; 1,563 coins in 24 h, 9 Jack's (1%). Known mass sniper.
  - 4E7b…cqhM — ahead on 8, median 2.01 SOL; 313 coins in 24 h, 12 Jack's (4%). Listed at 12:38 as TO WATCH (bundle-like size, and creator of one of Jack's coins); counts unchanged, age and funder still unchecked.
  - ARYd…5Foi (`ARYdwdWpRGXhsAfDVRnL7KaZtfCcSa7X6pTzZHVy5Foi`) — ahead on 7, 0.04 SOL; 396 coins in 24 h, 7 Jack's (2%). First time listed, only because Jack's coin count fell from 15 to 14 and 7 is now half. Sniper, not a chain change.
- haqq…qqqq (known sniper): ahead on 10, 0.50 SOL, never in the bundle's block.
- Not visible to this job: coins not priced in SOL; whether launcher DHr6 or any other creator has launched since 03:28; whether the books process `jd` (found stopped at 09:14 today) is running.
- To check at the 00:36 run: whether Jack and the bundle are back, and on whose coins.
- Run notes: waited for another chat's job (bnb0562) to finish; queued 18:37:29, ran at 18:38:21 in 17 s, first try.

## 17 Dec 2026 00:36–00:42 UK — 6-hourly tracker (job jt003728, jd_daily.mjs, last 24 h = 16 Dec 00:38 → 17 Dec 00:38 UK)
- **NO CHANGE lines. THE SILENCE NOTED AT 18:38 IS OVER: Jack and the bundle bought again on the evening of 16 Dec (Jack's last signed activity 22:03 UK), in the same order as before and on the known launcher's coins.** No new wallet in the chain, no new launcher. Compared with the 18:38 run (jt183729).
- Jack (BAr5…ZXPh): first-bought 16 coins, 72.8 SOL in → 25.9 out; 102 signed transactions; active 00:46–22:03 UK on 16 Dec (14 coins / 65.2 → 22.6 at 18:38, when his last buy was 03:28). At least one early coin (00:25) has left the window, so at least 3 coins are new since 18:38; the job does not print their times, only that he was active up to 22:03. Coin age at his buy: median 24 s.
- Bundle (3+ of the 7) ahead of him on 11 of 16 coins (69%; 64% at 18:38; threshold under 30%). All 7 present: A3 ENGk…w8CT 12, A1 HSeC…1ENB / A2 6QGR…HcYx / B1 HUVg…1qV4 / B2 ENmP…ynHS / B3 BUNC…rsEP 11 each, A4 5m1G…kW7a 10; in one block on 10–11; 2.3–2.6 SOL each.
- Creators of Jack's 16 coins (launch seen on 14): known launcher DHr6…1qRr ×8 (57% of 14; 50% at 18:38), then one coin each from 6 creators: BN2S…rfFu, GKjU…d9rD, 4E7b…cqhM, 9UYZ…FFdF and two the tool does not name — the same as at 18:38. The launcher and its 5 launch wallets were in 8 of his 16 (6 at 18:38).
- Bundle's own coins (B1 HUVg…1qV4): 15 coins, 49.9 SOL in → 91.2 out, Jack also bought 13 (87%). Made by DHr6: 10 of 15 (67%; 62% at 18:38, 64% at 12:38 — the fall has stopped; 88% on 12 Dec; threshold under 30%). Others, one coin each from the same 5 creators as at 12:38 and 18:38: BYjF…RXdH, 5KhM…a1WV, GKjU…d9rD, 9UYZ…FFdF (made 16 Dec 01:47), BN2S…rfFu. None of them repeated; no creator with 3 or more coins; no funder shared by two or more. → no new launcher. The evening's new bundle coins were the known launcher's (DHr6 8 → 10, other creators 5 → 5).
- Money, unchanged in shape: B1 −7.8 SOL on the launcher's 10 coins (−7.4 on 8 at 18:38), +49.1 SOL on the 5 others (same five results as before); Jack bought all 5.
- Wallets marked NEW ahead of Jack on half or more of his coins. Tagged "looks like a sniper" by the tool, none in the bundle's block on any coin:
  - nnnF…rKti — ahead on 12, 0.58 SOL; 1,764 coins in 24 h, 12 Jack's (1%). Known mass sniper.
  - 4E7b…cqhM — ahead on 10 (8 at 18:38), median 1.01 SOL (2.01 before); 257 coins in 24 h, 14 Jack's (5%). The TO WATCH wallet of 12:38 (also creator of one of Jack's coins). Still a sniper by the rule; its size has moved away from the bundle's 2.4–2.6 SOL. Age and funder still unchecked.
  - `2whKT3cUZ7Ei9VqQow4AKF54CqRQDHxYm15MVSDywkMc` — ahead on 9, 0.01 SOL; 92 coins in 24 h, 9 Jack's (10%). First time listed. Dust-size; sniper, not a chain change.
  - HK3J…KHrT (2,354 coins, 0%) and ssss…Q57E (1,518, 1%) — known snipers.
  - `8n8oRThW59hxcnbFNoUtPXnPqGsQQkwEYE2U6PEBymLn` — ahead on 8, 0.68 SOL; 1,729 coins in 24 h, 9 Jack's (1%). First time listed. Mass sniper.
- Marked NEW on exactly half of his coins (8 of 16), no sniper line and no CHANGE line from the tool, daily coin counts not printed: 3qvu…tqKr (0.51 SOL; known mass sniper, 10 Dec deep dive), 78eA…wh9c (0.01; listed 12 Dec), and first-time: EBdz…H6tW (`EBdz26S4VFGe96WMVHrdt5pRyRt5wgDhpgLMkwmSH6tW`, 0.39 SOL), 6VJJ…Kq26 (0.01), CVxU…Jev8 (0.01; in the bundle's block on 1), **GY93…woby (`GY93bf4TjAWorvJ6UzpLFV4bmtJyiXe8zPM8f1fLwoby`, 0.42 SOL; in the bundle's block on 3 of his coins)**. GY93 is the only one worth a second look: 3 same-block coins against 10–11 for a real bundle wallet, a sixth of the bundle's size, and how many coins it buys a day is not known — the same pattern as 6666…Ksfj, DxhR…CVdE and 8ueF…niGU on 12 Dec, which were snipers. TO WATCH, not a chain change.
- haqq…qqqq (ahead on 11, 0.31 SOL) and GAZ5…saLC (9, 0.48 SOL): known snipers, never in the bundle's block. ARYd…5Foi (listed 18:38) is no longer on half of his coins.
- Not on the list: Dy19…8h81, Cq3S…Y1kQ, 3iCD…gkox, our own wallet 5oyK…P31h.
- Not visible to this job: coins not priced in SOL; the exact times of the evening's buys; whether the books process `jd` (found stopped 16 Dec 09:14) is running.
- Run notes: waited for another chat's job (bnb0772) to finish; queued 00:37:28, ran at 00:38:13 in 22 s, first try.

## 17 Dec 2026 06:36–06:42 UK — 6-hourly tracker (job jt063720, jd_daily.mjs, last 24 h = 16 Dec 06:38 → 17 Dec 06:38 UK)
- **NO CHANGE lines. Map holds, and more cleanly than at any run since 12 Dec: bundle ahead of Jack on 92% of his coins, every one of his coins with a seen launch made by the known launcher.** No new wallet in the chain, no new launcher. Compared with the 00:38 run (jt003728).
- Jack (BAr5…ZXPh): first-bought 13 coins, 42.4 SOL in → 21.0 out; 48 signed transactions; active 20:15 (16 Dec) → 06:13 UK (17 Dec). The 16 Dec 00:46–03:28 session has left the window (16 coins / 72.8 → 25.9 at 00:38), so the 13 coins are the evening of 16 Dec plus the night since; he was still trading 25 minutes before this run (last activity 22:03 at the 00:38 run). The job does not print how many of the 13 are after 00:38. Coin age at his buy: median 20 s (24 s at 00:38).
- Bundle (3+ of the 7) ahead of him on 12 of 13 coins (92%; 69% at 00:38, 64% at 18:38; threshold under 30%). All 7 present with 12 each — A1 HSeC…1ENB, A2 6QGR…HcYx, A3 ENGk…w8CT, A4 5m1G…kW7a, B1 HUVg…1qV4, B2 ENmP…ynHS, B3 BUNC…rsEP — in one block on all 12; 2.36–2.55 SOL each; 71–72 slots ahead of him.
- Creators of Jack's 13 coins (launch seen on 12): known launcher DHr6…1qRr ×12 (100% of 12; 57% at 00:38, 50% at 18:38). No one-coin creators. The launcher (6.14 SOL) and its 5 launch wallets (gP9r…6PwH, 55zW…s6Af, 8Kqr…Y4wW, EVNL…3qWy, E2tQ…Rsce, 1.84–1.88 SOL) were in 12 of his 13.
- Bundle's own coins (B1 HUVg…1qV4): 14 coins, 36.8 SOL in → 33.9 out, Jack also bought 12 (86%). Made by DHr6: 13 of 14 (93%; 67% at 00:38, 62% at 18:38 — the fall of 16 Dec is fully reversed; threshold under 30%). One other creator, one coin: bwam…fSXa (first seen 15 Jul, funded by BigrT9DA…nvTu; already recorded here on 11–12 Dec as a one-coin creator), Jack did not buy it, B1 −0.5 SOL. No creator with 3 or more coins; no shared funder. → no new launcher. The five one-coin creators of 16 Dec (BYjF, 5KhM, GKjU, 9UYZ, BN2S) have left the window and none came back.
- Money: B1 −2.5 SOL on the launcher's 13 coins, −0.5 on the other one; the +49.1 SOL on other creators' coins seen on 16 Dec is out of the window. Bundle wallet B1 is slightly down in this window (−2.9 SOL), Jack −21.4 SOL.
- Wallets marked NEW ahead of Jack on half or more of his coins: 14. None in the bundle's block on any coin. With a "looks like a sniper" line from the tool:
  - 4E7b…cqhM — ahead on 9, 1.00 SOL; 305 coins in 24 h, 9 Jack's (3%). The TO WATCH wallet of 16 Dec; no longer a creator of any of Jack's coins in this window. Sniper.
  - 8n8o…ymLn (1,770 coins, 1%), nnnF…rKti (1,809, 0%), HK3J…KHrT (2,414, 0%) — known mass snipers.
  - ESGf…Xvvj — ahead on 8, 0.30 SOL; 83 coins, 8 Jack's (10%). Listed 12 Dec. Sniper.
  - **`3RbvZRJCKD2Pf6wki1JW89mYpWX2GVQmkQ8GbnghbKYS` — ahead on 9, 0.25 SOL; only 23 coins in 24 h, 9 of them Jack's (39%). First time in this file.** Not the usual mass sniper: it buys few coins and a large part are this team's, and its median lead (94 slots) is the same as the launcher's and launch wallets', i.e. it buys at or near the launch itself, well before the bundle (71–72 slots). Against it being part of the chain: never in the bundle's block, a tenth of a bundle wallet's size, and 61% of its coins are not Jack's. Most likely someone sniping DHr6's launches. TO WATCH (age, funder, whether it repeats), not a chain change.
- Marked NEW with no sniper line (daily coin counts not printed), none in the bundle's block: EaZA…FG6D (`EaZAJG1KFXS4HmHCXaLYtbVq3CJfuBeDWN92f63yFG6D`, ahead on 8, 1.21 SOL), AGM3…k28u (`AGM38jsLui7Qw8KTKiESeZ6bHytkAqk3qXunHUpYk28u`, 8, 0.27), J4kC…8ZeR (`J4kCBqHSbv7wpAtXPbTLVu1ugeG9oNqoDjyaKzZg8ZeR`, 8, 0.49), 7gDw…WyFS (`7gDwrnMtMaNgHzgnU7ZGCmC2rjc3NXLgVbLDQ6tNWyFS`, 7, 0.50) — all four first-time; Gdfy…55Qr (7, 0.20; sniper since 10 Dec), 78eA…wh9c (7, 0.01), 3qvu…tqKr (7, 0.50; known mass sniper). EaZA is the largest of the first-timers at about half a bundle wallet's size; nothing else ties it to the chain.
- haqq…qqqq (ahead on 11, 0.30 SOL) and GAZ5…saLC (7, 0.47): known snipers, never in the bundle's block.
- GY93…woby (TO WATCH at 00:38, in the bundle's block on 3) is not on the list this run; nor are 2whK…ywkMc, EBdz…H6tW, 6VJJ…Kq26, CVxU…Jev8, Dy19…8h81, Cq3S…Y1kQ, 3iCD…gkox, or our own wallet 5oyK…P31h.
- Not visible to this job: coins not priced in SOL; the times of individual buys; whether the books process `jd` (found stopped 16 Dec 09:14) is running.
- Run notes: waited for another chat's job (box063559) to finish; queued 06:37:20, ran at 06:38:05 in 12 s, first try.

## 17 Dec 2026 12:36–12:42 UK — 6-hourly tracker (job jt123747, jd_daily.mjs, last 24 h = 16 Dec 12:38 → 17 Dec 12:38 UK)
- **NO CHANGE lines. Map holds: bundle ahead of Jack on 81% of his coins, known launcher made 19 of his 20 coins with a seen launch.** No new wallet in the chain, no new launcher. Compared with the 06:38 run (jt063720).
- Jack (BAr5…ZXPh): first-bought 21 coins, 71.1 SOL in → 27.0 out; 88 signed transactions; active 20:15 (16 Dec) → 07:50 UK (17 Dec) (13 coins / 42.4 → 21.0 / 48 transactions at 06:38). He had no buys between 03:28 and 20:15 on 16 Dec, so nothing has left the window: the 8 extra coins were bought between 06:38 and 07:50. Nothing signed since 07:50 (4 h 48 min at this run, inside his usual hours; on 12 Dec and 16 Dec he also stopped in the morning). Coin age at his buy: median 20 s (same as 06:38).
- Bundle (3+ of the 7) ahead of him on 17 of 21 coins (81%; 92% at 06:38; threshold under 30%). All 7 present: A1 HSeC…1ENB and A2 6QGR…HcYx 19 each, A3 ENGk…w8CT / A4 5m1G…kW7a / B1 HUVg…1qV4 / B2 ENmP…ynHS / B3 BUNC…rsEP 17 each; in one block on 17; 2.32–2.53 SOL each. On 2 coins only A1 and A2 were ahead of him (2 of the 7, so not counted as the bundle); the job does not say which coins or whether the other five bought later.
- Creators of Jack's 21 coins (launch seen on 20): known launcher DHr6…1qRr ×19 (95% of 20; 100% of 12 at 06:38), and one coin from wGiq…8zTj (the tool prints only the short form; first time in this file). The launcher (6.14 SOL) and its 5 launch wallets (gP9r…6PwH, 55zW…s6Af, 8Kqr…Y4wW, EVNL…3qWy, E2tQ…Rsce, 1.84–1.88 SOL) were in 19 of his 21.
- Bundle's own coins (B1 HUVg…1qV4): 19 coins, 53.4 SOL in → 47.0 out, Jack also bought 17 (89%). Made by DHr6: 18 of 19 (95%; 93% at 06:38; threshold under 30%). One other creator, one coin: bwam…fSXa (the same coin as at 06:38; Jack did not buy it, B1 −0.5 SOL). The bundle did not buy wGiq's coin (B1 has no coin from it). No creator with 3 or more coins; no shared funder. → no new launcher.
- Money: B1 −5.9 SOL on the launcher's 18 coins (−2.5 on 13 at 06:38), −0.5 on the other one; B1 −6.4 SOL in this window, Jack −44.1 SOL.
- Wallets marked NEW ahead of Jack on half or more of his coins: 8, all but two with a "looks like a sniper" line from the tool:
  - **3Rbv…bKYS (`3RbvZRJCKD2Pf6wki1JW89mYpWX2GVQmkQ8GbnghbKYS`) — ahead on 13 of 21, 0.25 SOL; 27 coins in 24 h, 13 of them Jack's (48%; 9 of 23 = 39% at 06:38).** The TO WATCH wallet of 06:38, and it has repeated: all 4 coins it added since 06:38 are Jack's. Median lead 87 slots against 88 for the launcher and launch wallets and 63–70 for the bundle, i.e. it buys at the launch. Never in the bundle's block; a tenth of a bundle wallet's size. By the rule not a chain wallet (not mostly Jack's coins, not in the bundle's block), most likely someone sniping DHr6's launches — but close to half its coins are now this team's. Age and funder still unchecked. TO WATCH, not a chain change.
  - AGM3…k28u (`AGM38jsLui7Qw8KTKiESeZ6bHytkAqk3qXunHUpYk28u`) — ahead on 12, 0.29 SOL; 41 coins in 24 h, 12 Jack's (29%); in the bundle's block on 1; median lead 84 slots (launch time). First listed at 06:38 with no coin count. Same pattern as 3Rbv, weaker. TO WATCH.
  - J4kC…8ZeR — ahead on 12, 0.48 SOL; 3,231+ coins in 24 h (0% Jack's). Listed 06:38 with no count; mass sniper.
  - 8n8o…ymLn (1,709 coins, 1%), nnnF…rKti (1,745, 1%), HK3J…KHrT (2,337, 1%; in the bundle's block on 1) — known mass snipers.
  - No sniper line, counts not printed: ESGf…Xvvj (ahead on 11, 0.30 SOL; sniper at 06:38, 83 coins) and 78eA…wh9c (11, 0.01 SOL; listed since 12 Dec). Neither in the bundle's block.
- haqq…qqqq (known sniper): ahead on 16, 0.30 SOL, never in the bundle's block.
- Not on the list this run: 4E7b…cqhM, EaZA…FG6D, 7gDw…WyFS, Gdfy…55Qr, 3qvu…tqKr, GAZ5…saLC, GY93…woby, Dy19…8h81, Cq3S…Y1kQ, 3iCD…gkox, our own wallet 5oyK…P31h.
- Not visible to this job: coins not priced in SOL; the times of individual buys; which 2 coins had only A1 and A2 ahead; wGiq's full address, age and funder; whether the books process `jd` (found stopped 16 Dec 09:14) is running.
- To check at the 18:36 run: whether Jack has traded since 07:50 (18:36 is in his usual quiet hours, so silence then is not a change); whether 3Rbv's share keeps rising; whether wGiq repeats.
- Run notes: waited for another chat's job (box123633) to finish; queued 12:37:47, ran at 12:38:31 in 21 s, first try.

## 17 Dec 2026 18:36–18:42 UK — 6-hourly tracker (job jt183700, jd_daily.mjs, last 24 h = 16 Dec 18:37 → 17 Dec 18:37 UK)
- **NO CHANGE lines. Map holds, and the figures are the same as at the 12:38 run (jt123747) because neither Jack nor the bundle has bought a coin since 07:50 UK.** No new wallet in the chain, no new launcher.
- Jack (BAr5…ZXPh): first-bought 21 coins, 71.1 SOL in → 27.0 out; 88 signed transactions; active 20:15 (16 Dec) → 07:50 UK (17 Dec) — identical to 12:38. Nothing signed for 10 h 47 min (07:50 → 18:37), about 8 h of it before 16:00. Not read as a change: since the team came back on 11 Dec its sessions have started in the evening and stopped in the morning (12 Dec stopped 09:48, restarted 22:08; 16 Dec stopped 03:28, restarted 20:15), and 16:00–24:00 was always its quiet stretch. Coin age at his buy: median 20 s.
- Bundle (3+ of the 7) ahead of him on 17 of 21 coins (81%; same as 12:38; threshold under 30%). All 7 present: A1 HSeC…1ENB and A2 6QGR…HcYx 19 each, A3 ENGk…w8CT / A4 5m1G…kW7a / B1 HUVg…1qV4 / B2 ENmP…ynHS / B3 BUNC…rsEP 17 each; in one block on 17; 2.32–2.53 SOL each.
- Creators of Jack's 21 coins (launch seen on 20): known launcher DHr6…1qRr ×19 (95% of 20), wGiq…8zTj ×1 (the same single coin as at 12:38; it has not repeated). The launcher (6.14 SOL) and its 5 launch wallets (1.84–1.88 SOL) were in 19 of his 21.
- Bundle's own coins (B1 HUVg…1qV4): 19 coins, 53.4 SOL in → 47.0 out, Jack also bought 17 (89%). Made by DHr6: 18 of 19 (95%; same as 12:38; threshold under 30%). One other creator, one coin: bwam…fSXa (same coin as at 06:38 and 12:38; Jack did not buy it; B1 −0.5 SOL). No creator with 3 or more coins; no shared funder. → no new launcher.
- Money: B1 −5.9 SOL on the launcher's 18 coins, −0.5 on the other one; Jack −44.1 SOL in the window. Unchanged.
- Wallets marked NEW ahead of Jack on half or more of his coins: 8, the same eight as at 12:38, no first-time wallet:
  - 3Rbv…bKYS (`3RbvZRJCKD2Pf6wki1JW89mYpWX2GVQmkQ8GbnghbKYS`) — ahead on 13 of 21, 0.25 SOL; 27 coins in 24 h, 13 Jack's (48%) — exactly as at 12:38, so it has bought no coin at all since then. Buys at the launch (87 slots ahead of Jack; launcher 88), never in the bundle's block. Still TO WATCH (launcher-dedicated sniper by the rule; age and funder unchecked), not a chain change.
  - AGM3…k28u — ahead on 12, 0.29 SOL; 42 coins in 24 h, 12 Jack's (29%; 41 coins at 12:38); in the bundle's block on 1. TO WATCH, weaker.
  - Mass snipers, as before: 8n8o…ymLn (1,755 coins, 1%), nnnF…rKti (1,749, 1%), HK3J…KHrT (2,444, 1%; in the bundle's block on 1), J4kC…8ZeR (3,036+, 0%).
  - No sniper line, counts not printed, neither in the bundle's block: ESGf…Xvvj (11, 0.30 SOL), 78eA…wh9c (11, 0.01 SOL).
- haqq…qqqq (known sniper): ahead on 16, 0.30 SOL, never in the bundle's block.
- Not visible to this job: coins not priced in SOL; the times of individual buys; whether launcher DHr6 has launched since 07:50; whether the books process `jd` (found stopped 16 Dec 09:14) is running.
- To check at the 00:36 run: whether Jack and the bundle are back (the last two restarts were 22:08 and 20:15), and on whose coins.
- Run notes: queue was free (box182521 finished); queued 18:37:00, ran at 18:37:34 in 30 s, first try.

## 18 Dec 2026 00:36–00:50 UK — 6-hourly tracker (job jt004640, jd_daily.mjs, last 24 h = 17 Dec 00:47 → 18 Dec 00:47 UK)
- **ONE CHANGE line, on a wallet already under watch: "NEW WALLET IN THE CHAIN? 3Rbv…bKYS" (12 of its 24 coins are Jack's = 50%). Read as NOT a chain change. Otherwise the map holds: Jack and the bundle are back since the 18:37 run, in the same order, on the known launcher's coins.** No new launcher. Compared with the 18:37 run (jt183700).
- Jack (BAr5…ZXPh): first-bought 24 coins, 121.7 SOL in → 43.4 out (−78.3); 157 signed transactions; active 02:34 (17 Dec) → 00:46 UK (18 Dec), i.e. still trading one minute before the job ran (21 coins / 71.1 → 27.0 / 88 transactions at 18:37, last activity 07:50). The evening of 16 Dec has left the window, so more than 3 coins are new since 18:37; the job does not print when he restarted. Coin age at his buy: median 16 s (20 s at 18:37).
- Bundle (3+ of the 7) ahead of him on 19 of 24 coins (79%; 81% at 18:37; threshold under 30%). All 7 present: A1 HSeC…1ENB and A2 6QGR…HcYx 21 each, A3 ENGk…w8CT / A4 5m1G…kW7a / B1 HUVg…1qV4 / B2 ENmP…ynHS / B3 BUNC…rsEP 19 each; in one block on 19; 2.35–2.48 SOL each; 57–58 slots ahead of him.
- Creators of Jack's 24 coins (launch seen on 22): known launcher DHr6…1qRr ×19 (86% of 22; 95% of 20 at 18:37), and one coin each from wGiq…8zTj (listed since 17 Dec 12:38, has not repeated), uTjY…ZJoL and 8Ycb…d7SJ (both first time in this file). The launcher (6.14 SOL) and its 5 launch wallets (gP9r…6PwH, 55zW…s6Af, 8Kqr…Y4wW, EVNL…3qWy, E2tQ…Rsce, 1.84–1.88 SOL) were in 19 of his 24.
- Bundle's own coins (B1 HUVg…1qV4): 23 coins, 84.5 SOL in → 74.0 out (−10.5), Jack also bought 20 (87%). Made by DHr6: 19 of 23 (83%; 95% at 18:37; threshold under 30%). Others, 4 coins from 4 creators, none made today, none with 3 or more:
  - `8YcbyX92UHTU23HZv3ccP9o13qibErQkKaUjoxqxd7SJ` — 1 coin, Jack bought it, B1 −0.1 SOL; creator first seen 12 Feb; first funded by 5tzF…uAi9.
  - `uTjYQMxWFLS26fdYTeNYbJhSYzcwCKEwKKb1xkEZJoL` — 1 coin, Jack bought it, B1 +2.3; first seen 20 Feb; first funded by 5tzF…uAi9.
  - `CAQnWyCe8KngMk9HUN5haya4cMjhzj2YtAMcffG8MtYA` — 1 coin, Jack bought it, B1 −5.2; first seen 12 May; first funded by BtUj…WZmb.
  - bwam…fSXa — 1 coin, Jack did not buy it, B1 −0.5 (the one-coin creator seen since 17 Dec 06:38).
  - The tool printed "funders shared by 2+ of the other creators: 5tzF…uAi9 → 2 creators" (8Ycb and uTjY) — the first shared-funder line in these tracker runs. 5tzF…uAi9 is the exchange hot wallet of the 11 Dec 10:42 correction, so this shows only that both withdrew from the same exchange. Two one-coin creators, not a second launcher by the rule (3 or more coins). To watch: whether 8Ycb or uTjY launches again.
  - → no new launcher.
- Money: B1 −7.1 SOL on the launcher's 19 coins, −3.4 on the 4 others.
- The CHANGE line — `3RbvZRJCKD2Pf6wki1JW89mYpWX2GVQmkQ8GbnghbKYS`: ahead of Jack on 12 of 24, 0.25 SOL; 24 coins in 24 h, 12 Jack's (50%; 13 of 27 = 48% at 12:38 and 18:37; 9 of 23 = 39% at 06:38 on 17 Dec, when it was first listed and marked TO WATCH). The share reached the tool's line because the window moved, not because the wallet changed what it does. It still buys at the launch (82 slots ahead of Jack; launcher 83; bundle 57–58), is never in the bundle's block (0 of 12) and is a tenth of a bundle wallet's size. Reading: a sniper dedicated to DHr6's launches, the same kind as Cq3S…Y1kQ (CHANGE line 12 Dec 12:37 at 58%, also judged not a chain change). It fails the test for a real chain wallet (not mostly the team's coins, never in the bundle's block). Age and funder still unchecked — that check would settle it. TO WATCH, not a chain change.
- Other wallets marked NEW ahead of Jack on half or more of his coins (7 in all), every one with a "looks like a sniper" line except the last:
  - `BBA2nqxEXpq4hGUe13CC5MBYuKkKvJ911JKB4HxzF64W` — ahead on 13, 0.50 SOL; 1,167 coins in 24 h, 14 Jack's (1%). First time in this file. Mass sniper.
  - J4kC…8ZeR — ahead on 13, 0.48 SOL; 3,066+ coins (0%). Known mass sniper.
  - AGM3…k28u — ahead on 12, 0.52 SOL (0.29 at 18:37); 59 coins, 12 Jack's (20%; 29% at 18:37); in the bundle's block on 1. Its share is falling; sniper.
  - 78eA…wh9c — ahead on 12, 0.01 SOL; 30 coins, 12 Jack's (40%) — first time its coin count is printed. Dust size, never in the bundle's block, and it buys after the bundle (45 slots ahead of Jack against 57–58). Listed since 12 Dec. Not a chain wallet; noted because of the 40%.
  - nnnF…rKti — ahead on 12, 0.50 SOL; 1,779 coins (1%). Known mass sniper.
  - 4bUv…QtKH (`4bUvS6JSps7fyQoegh9Uy3abn6qQHNfGgaiG9H95QtKH`) — ahead on 12, 0.02 SOL, 35 slots ahead (after the bundle), never in the bundle's block; no sniper line, coin count not printed. Listed once before, 12 Dec. Dust size.
- haqq…qqqq (known sniper): ahead on 19, 0.30 SOL, never in the bundle's block.
- Not on the list this run: 8n8o…ymLn, HK3J…KHrT, ESGf…Xvvj, 4E7b…cqhM, GY93…woby, Dy19…8h81, Cq3S…Y1kQ, 3iCD…gkox, our own wallet 5oyK…P31h.
- Not visible to this job: coins not priced in SOL; the times of individual buys (so when Jack restarted after 18:37); wGiq's full address; whether the books process `jd` (found stopped 16 Dec 09:14) is running.
- To check at the 06:36 run: 3Rbv's share and whether it ever lands in the bundle's block; whether 8Ycb, uTjY or CAQn make a second coin; DHr6's share of the bundle's coins (83% now).
- Run notes: the queue was busy with another chat's jobs (bnb1292, bnb1293). First try (jt004117) was not pushed — the branch had moved — so it never ran; second try queued 00:46:40 after bnb1293 finished, ran at 00:47:10 in 46 s.

## 18 Dec 2026 06:36–06:42 UK — 6-hourly tracker (job jt063658, jd_daily.mjs, last 24 h = 17 Dec 06:37 → 18 Dec 06:37 UK)
- **TWO CHANGE lines, both "NEW WALLET IN THE CHAIN?": 3Rbv…bKYS (carried over from 00:47) and 4bUv…QtKH (first CHANGE line for it). Both read as NOT a chain change — neither buys in the bundle's block and both are tiny. Otherwise the map holds: the 7 bundle wallets ahead of Jack on 67% of his coins, known launcher made 80% of the bundle's coins.** No new launcher. Compared with the 00:47 run (jt004640).
- Jack (BAr5…ZXPh): first-bought 18 coins, 109.8 SOL in → 41.4 out (−68.4); 142 signed transactions; active 06:41 (17 Dec) → 00:55 UK (18 Dec) (24 coins / 121.7 → 43.4 / 157 transactions at 00:47, last activity 00:46). The 17 Dec 02:34–06:37 trades have left the window, which is why the counts fell. His last signed transaction is 00:55, nine minutes after the previous run: nothing signed for 5 h 42 min (00:55 → 06:37). Not read as a change: his sessions since 11 Dec have stopped at irregular times in the night or morning (16 Dec 03:28, 17 Dec 07:50, 12 Dec 09:48); this is the earliest stop of them. Coin age at his buy: median 14 s (16 s at 00:47).
- Bundle (3+ of the 7) ahead of him on 12 of 18 coins (67%; 79% at 00:47; 64–69% on 16 Dec; threshold under 30%). All 7 present: A1 HSeC…1ENB and A2 6QGR…HcYx 14 each, A3 ENGk…w8CT / A4 5m1G…kW7a / B1 HUVg…1qV4 / B2 ENmP…ynHS / B3 BUNC…rsEP 12 each; in one block on 12; 2.27–2.53 SOL each. On 2 coins only A1 and A2 were ahead (as at the last three runs).
- Creators of Jack's 18 coins (launch seen on 16): known launcher DHr6…1qRr ×13 (81% of 16; 86% of 22 at 00:47), and one coin each from wGiq…8zTj, uTjY…ZJoL and 8Ycb…d7SJ — the same three single coins as at 00:47; none has made a second coin. The launcher (6.14 SOL) and its 5 launch wallets (gP9r…6PwH, 55zW…s6Af, 8Kqr…Y4wW, EVNL…3qWy, E2tQ…Rsce, 1.84–1.88 SOL) were in 13 of his 18.
- Bundle's own coins (B1 HUVg…1qV4): 15 coins, 59.0 SOL in → 47.6 out (−11.4), Jack also bought 14 (93%). Made by DHr6: 12 of 15 (80%; 83% at 00:47, 95% at 18:37 on 17 Dec; threshold under 30%). Others, 3 coins from 3 creators, the same coins as at 00:47, none made today: 8Ycb…d7SJ (B1 −0.1 SOL), CAQn…MtYA (−5.2), uTjY…ZJoL (+2.3); Jack bought all 3. bwam…fSXa's coin has left the window. No creator with 3 or more coins. The tool again printed "funders shared by 2+ of the other creators: 5tzF…uAi9 → 2 creators" (8Ycb and uTjY) — the exchange hot wallet of the 11 Dec 10:42 correction, so not a link. → no new launcher.
- Money: B1 −8.4 SOL on the launcher's 12 coins, −3.0 on the 3 others.
- CHANGE lines (2), my reading:
  - `4bUvS6JSps7fyQoegh9Uy3abn6qQHNfGgaiG9H95QtKH` — ahead of Jack on 10 of 18, median 0.02 SOL; 20 coins in 24 h, 11 of them Jack's (55%); in the bundle's block on 1 of the 10. First CHANGE line (listed 12 Dec and at 00:47 with no coin count). It passes "most of its own coins are the team's" and fails "same block as the bundle": its median lead is 25 slots against 26 for A1/A2 and 37 for the other five, so it typically buys just AFTER the bundle, at about a hundredth of a bundle wallet's size. Reading: a dust-size follower of the bundle or of this launcher's coins, not a wallet in the chain and not ahead of the bundle. Age and funder unchecked. TO WATCH, not a chain change.
  - `3RbvZRJCKD2Pf6wki1JW89mYpWX2GVQmkQ8GbnghbKYS` — ahead on 9 of 18, 0.25 SOL; 14 coins in 24 h, 9 Jack's (64%; 12 of 24 = 50% at 00:47, 48% and 39% on 17 Dec). Its share of the team's coins keeps rising and is now clearly most of what it buys, but mainly because it buys fewer other coins (24 → 14). Still buys at the launch (64 slots ahead of Jack; launcher 65), never in the bundle's block (0 of 9), a tenth of a bundle wallet's size. Reading unchanged: a sniper dedicated to DHr6's launches (the Cq3S / Dy19 kind) — at the launch end, not in the bundle. Age and funder still unchecked; that check would settle whether it is the team's own. TO WATCH, not a chain change.
- Other wallets marked NEW ahead of Jack on half or more of his coins (4), all with a "looks like a sniper" line, all listed before:
  - 78eA…wh9c — ahead on 10, 0.01 SOL; 28 coins, 11 Jack's (39%; 40% at 00:47). Same median lead as 4bUv (25 slots), same dust size, same count of Jack's coins (11) — the two may be one operator; not checked.
  - J4kC…8ZeR (2,956+ coins, 0%) and BBA2…F64W (1,174 coins, 1%) — mass snipers.
  - AGM3…k28u — ahead on 9, 0.53 SOL; 54 coins, 9 Jack's (17%; 20% at 00:47); in the bundle's block on 1. Share still falling; sniper.
- haqq…qqqq (known sniper): ahead on 10, 0.75 SOL (0.30 before), never in the bundle's block.
- Not on the list this run: nnnF…rKti, 8n8o…ymLn, HK3J…KHrT, ESGf…Xvvj, 4E7b…cqhM, GY93…woby, Dy19…8h81, Cq3S…Y1kQ, 3iCD…gkox, our own wallet 5oyK…P31h.
- Not visible to this job: coins not priced in SOL; the times of individual buys; wGiq's full address; whether launcher DHr6 has launched since 00:55; whether the books process `jd` (found stopped 16 Dec 09:14) is running.
- To check at the 12:36 run: whether Jack and the bundle have traded since 00:55; 4bUv's and 3Rbv's shares and whether either ever lands in the bundle's block on more than a coin; whether 8Ycb, uTjY, CAQn or wGiq make a second coin.
- Run notes: queue was free (box063028 finished); queued 06:36:58, ran at 06:37:40 in 25 s, first try.

## 18 Dec 2026 12:36–12:42 UK — 6-hourly tracker (job jt123749, jd_daily.mjs, last 24 h = 17 Dec 12:38 → 18 Dec 12:38 UK)
- **NO CHANGE lines. Map holds on every threshold: the 7 bundle wallets ahead of Jack on 67% of his coins, no new wallet in the chain, no creator with more than one coin besides the known launcher. But the known launcher's share of the bundle's coins is down to 63% (80% at 06:37, 95% on 17 Dec 18:37) — equal to the low of 16 Dec (62–64%), which reversed the next day.** Compared with the 06:37 run (jt063658).
- Jack (BAr5…ZXPh): first-bought 18 coins, 139.3 SOL in → 42.4 out (−96.9); 134 signed transactions; active 23:11 (17 Dec) → 10:17 UK (18 Dec). He HAS traded since the 06:37 run (last activity then 00:55). Everything from the morning of 17 Dec has left the window, so all 18 coins are from this one session, which started 23:11; about 10 of them were already in the 06:37 run, so roughly 8 are new since then (estimate — the job does not print buy times). Nothing signed for 2 h 21 min before this run (10:17 → 12:38); he has stopped in the morning on most days since 11 Dec. Coin age at his buy: median 16 s (14 s at 06:37).
- Bundle (3+ of the 7) ahead of him on 12 of 18 coins (67%; same as 06:37; threshold under 30%). All 7 present: A1 HSeC…1ENB and A2 6QGR…HcYx 13 each, A3 ENGk…w8CT / A4 5m1G…kW7a / B1 HUVg…1qV4 / B2 ENmP…ynHS / B3 BUNC…rsEP 12 each; in one block on 12; 2.32–2.53 SOL each; 26–27 slots ahead of him. On 1 coin only A1 and A2 were ahead (2 coins at the last runs).
- Creators of Jack's 18 coins (launch seen on 14): known launcher DHr6…1qRr ×9 (64% of 14; 81% of 16 at 06:37, 86% at 00:47), then one coin each from 5 creators: uTjY…ZJoL and 8Ycb…d7SJ (the same single coins as at 00:47 and 06:37), AgmL…zN51 (a one-coin creator already seen on 10 Dec), FHpc…7wCT (first time in this file; the tool prints only the short form) and one the tool does not name. wGiq…8zTj has left the window without a second coin. The 5 launch wallets (gP9r…6PwH, 8Kqr…Y4wW, 55zW…s6Af, E2tQ…Rsce, EVNL…3qWy, 1.84–1.88 SOL) were in 10 of his 18, the launcher itself (6.14 SOL) in 9.
- Bundle's own coins (B1 HUVg…1qV4): 16 coins, 56.9 SOL in → 41.0 out (−15.9), Jack also bought 15 (94%). Made by DHr6: 10 of 16 (63%; 80% at 06:37, 83% at 00:47, 95% on 17 Dec 18:37; threshold under 30%). Others, 6 coins from 6 creators, ONE each, Jack bought all 6:
  - carried over, still one coin each: `8YcbyX92UHTU23HZv3ccP9o13qibErQkKaUjoxqxd7SJ` (B1 −0.1 SOL), `CAQnWyCe8KngMk9HUN5haya4cMjhzj2YtAMcffG8MtYA` (−5.2), `uTjYQMxWFLS26fdYTeNYbJhSYzcwCKEwKKb1xkEZJoL` (+2.3).
  - first time as a creator of a bundle coin: `D9Z4gmwaP8F4CxGq4XZWQtv4rDP9CxdztGeiWNLsAfk` (first seen 23 Jul; funded by EAPJ…9N9Q; B1 −2.4), `timeworn2X1EwMLSzeVhdVTbVSzSCKuibKd2kQ2Lsyn` (first seen 26 May; funded by BmFd…ymy6; B1 −2.6; this is the "time…Lsyn" of the 12 Dec discovery scan, a busy repeat creator with 71 launches that day), `8RuxCiRdurKwUmYa2h4sFzPj6NbSdNeAsBjbu1Zk3FGf` (**created today, 18 Dec 08:46**; funded by GJRs…7npE; B1 −1.6).
  - No creator with 3 or more coins, none with even 2. Shared funder line again: 5tzF…uAi9 → 2 creators (8Ycb and uTjY) — the exchange hot wallet, not a link (11 Dec 10:42). → no new launcher by the rule.
- Money: B1 −6.3 SOL on the launcher's 10 coins, −9.5 on the 6 others (unlike 16 Dec, when the other creators' coins were +49 SOL for B1).
- Reading of the launcher's share: three new one-coin creators since 06:37 against at most a few new DHr6 coins, so the session since 00:55 leaned on outside creators. Same shape as 16 Dec (5 one-coin creators, DHr6 62–64%), which was back to 93% a day later. Above the 30% line and nobody repeating, so not a launcher change — but it is the thing to watch.
- Wallets marked NEW ahead of Jack on half or more of his coins: ONE — J4kC…8ZeR, ahead on 10, 0.48 SOL, never in the bundle's block; 2,758+ coins in 24 h, 12 Jack's (0%). Known mass sniper (listed since 17 Dec). No first-time wallet.
- The two CHANGE-line wallets of 06:37 are both off the list (no longer ahead on half of his coins; the job prints nothing more about them): 3Rbv…bKYS (the launch-time sniper) and 4bUv…QtKH (dust-size follower). Also not on the list: 78eA…wh9c, AGM3…k28u, BBA2…F64W, haqq…qqqq, nnnF…rKti, 4E7b…cqhM, Dy19…8h81, Cq3S…Y1kQ, 3iCD…gkox, our own wallet 5oyK…P31h.
- Not visible to this job: coins not priced in SOL; the times of individual buys; FHpc's full address, age and funder; whether launcher DHr6 has launched since 10:17; whether the books process `jd` (found stopped 16 Dec 09:14) is running.
- To check at the 18:36 run (his usual quiet hours, so silence then is not a change): DHr6's share of the bundle's coins (63% now); whether 8Rux, D9Z4, timeworn, 8Ycb, uTjY, CAQn or FHpc make a second coin.
- Run notes: queue was free (box122051 finished); queued 12:37:49, ran at 12:38:17 in 34 s, first try.

## 18 Dec 2026 18:36–18:40 UK — 6-hourly tracker (job jt183646, jd_daily.mjs, last 24 h = 17 Dec 18:37 → 18 Dec 18:37 UK)
- **NO CHANGE lines. Map holds, and every figure is the same as at the 12:38 run (jt123749) because neither Jack nor the bundle has bought a coin since 10:17 UK.** No new wallet in the chain, no new launcher, no creator with a second coin.
- Jack (BAr5…ZXPh): first-bought 18 coins, 139.3 SOL in → 42.4 out (−96.9); 134 signed transactions; active 23:11 (17 Dec) → 10:17 UK (18 Dec) — identical to 12:38. Nothing signed for 8 h 20 min (10:17 → 18:37), about 5 h 40 min of it before 16:00. Not read as a change: same shape as 17 Dec (stopped 07:50, back in the evening) and 16:00–24:00 is his usual quiet stretch. Coin age at his buy: median 16 s.
- Bundle (3+ of the 7) ahead of him on 12 of 18 coins (67%; same as 12:38 and 06:37; threshold under 30%). All 7 present: A1 HSeC…1ENB and A2 6QGR…HcYx 13 each, A3 ENGk…w8CT / A4 5m1G…kW7a / B1 HUVg…1qV4 / B2 ENmP…ynHS / B3 BUNC…rsEP 12 each; in one block on 12; 2.32–2.53 SOL each; 26–27 slots ahead of him.
- Creators of Jack's 18 coins (launch seen on 14): known launcher DHr6…1qRr ×9 (64% of 14), then one coin each from uTjY…ZJoL, 8Ycb…d7SJ, AgmL…zN51, FHpc…7wCT and one the tool does not name — the same as at 12:38. The 5 launch wallets (gP9r…6PwH, 8Kqr…Y4wW, 55zW…s6Af, E2tQ…Rsce, EVNL…3qWy, 1.84–1.88 SOL) were in 10 of his 18, the launcher itself (6.14 SOL) in 9.
- Bundle's own coins (B1 HUVg…1qV4): 16 coins, 56.9 SOL in → 41.0 out (−15.9), Jack also bought 15 (94%). Made by DHr6: 10 of 16 (63%; same as 12:38; 80% at 06:37, 95% on 17 Dec 18:37; threshold under 30%). Others, 6 coins from 6 creators, one each, Jack bought all 6, the same six as at 12:38: 8Rux…3FGf (created 18 Dec 08:46; B1 −1.6 SOL), D9Z4…sAfk (−2.4), time…Lsyn (−2.6), 8Ycb…d7SJ (−0.1), CAQn…MtYA (−5.2), uTjY…ZJoL (+2.3). None has made a second coin. Shared funder line again: 5tzF…uAi9 → 2 creators (8Ycb and uTjY) — the exchange hot wallet, not a link (11 Dec 10:42). → no new launcher.
- Money: B1 −6.3 SOL on the launcher's 10 coins, −9.5 on the 6 others. Unchanged.
- Wallets marked NEW ahead of Jack on half or more of his coins: ONE, the same as at 12:38 — J4kC…8ZeR, ahead on 10, 0.48 SOL, never in the bundle's block; 2,606+ coins in 24 h, 4 Jack's (0%). Known mass sniper. No first-time wallet.
- Not on the list: 3Rbv…bKYS, 4bUv…QtKH (the two CHANGE-line wallets of 06:37), 78eA…wh9c, AGM3…k28u, BBA2…F64W, haqq…qqqq, nnnF…rKti, our own wallet 5oyK…P31h.
- Not visible to this job: coins not priced in SOL; the times of individual buys; FHpc's full address; whether launcher DHr6 has launched since 10:17; whether the books process `jd` (found stopped 16 Dec 09:14) is running.
- To check at the 00:36 run: whether Jack and the bundle are back (last restarts 23:11, 20:15, 22:08) and on whose coins — DHr6's share of the bundle's coins (63% now) is still the thing to watch; whether 8Rux, D9Z4, timeworn, 8Ycb, uTjY, CAQn or FHpc make a second coin.
- Run notes: queue was free (box181453 finished); queued 18:36:46, ran at 18:37:21 in 21 s, first try.

## 19 Dec 2026 00:36–00:42 UK — 6-hourly tracker (job jt003659, jd_daily.mjs, last 24 h = 18 Dec 00:37 → 19 Dec 00:37 UK)
- **NO CHANGE lines. Map holds on every threshold; no new wallet in the chain, no new launcher, no creator with a second coin. Neither Jack nor the bundle has bought a coin since 10:17 UK on 18 Dec, so nothing new could be seen since the 12:38 and 18:37 runs (jt123749, jt183646).** The figures are lower than at 18:37 only because the 17 Dec 23:11 → 18 Dec 00:37 part of the session has left the window.
- Jack (BAr5…ZXPh): first-bought 14 coins, 100.0 SOL in → 32.1 out (−67.9); 110 signed transactions; active 00:43–10:17 UK on 18 Dec (18 coins / 139.3 → 42.4 / 134 transactions at 18:37). Nothing signed for 14 h 20 min (10:17 → 00:37). Not read as a change yet: the evening restarts since 11 Dec were 21:24, 22:08, 20:15 and 23:11, so he is later than on any of those days, but the gaps of 16 Dec (03:28 → 20:15, about 17 h) and 10–11 Dec (27 h) were longer and the map was the same afterwards. Coin age at his buy: median 12 s (16 s at 18:37).
- Bundle (3+ of the 7) ahead of him on 9 of 14 coins (64%; 67% at 18:37; threshold under 30%). All 7 present: A1 HSeC…1ENB and A2 6QGR…HcYx 10 each, A3 ENGk…w8CT / A4 5m1G…kW7a / B1 HUVg…1qV4 / B2 ENmP…ynHS / B3 BUNC…rsEP 9 each; in one block on 9; 2.27–2.49 SOL each; 27 slots ahead of him. On 1 coin only A1 and A2 were ahead (as at 12:38 and 18:37).
- Creators of Jack's 14 coins (launch seen on 11): known launcher DHr6…1qRr ×7 (64% of 11; 64% of 14 at 18:37), then one coin each from AgmL…zN51, FHpc…7wCT, 8Rux…3FGf and 8Ycb…d7SJ — all four already listed on 18 Dec (8Rux is named here for the first time among Jack's creators; it was already among the bundle's). uTjY…ZJoL has left the window. The 5 launch wallets (8Kqr…Y4wW, 55zW…s6Af, EVNL…3qWy, gP9r…6PwH, E2tQ…Rsce, 1.84–1.88 SOL) were in 8 of his 14, the launcher itself (6.14 SOL) in 7.
- Bundle's own coins (B1 HUVg…1qV4): 12 coins, 32.1 SOL in → 19.7 out (−12.4), Jack also bought 11 (92%). Made by DHr6: 8 of 12 (67%; 63% at 12:38 and 18:37, 80% at 06:37 on 18 Dec; threshold under 30%). Others, 4 coins from 4 creators, one each, Jack bought all 4, all four carried over from 18:37: D9Z4…sAfk (B1 −2.4 SOL), time…Lsyn (−1.9; −2.6 at 18:37), 8Rux…3FGf (created 18 Dec 08:46; −1.6), 8Ycb…d7SJ (−0.1). CAQn…MtYA and uTjY…ZJoL have left the window without a second coin. No creator with 3 or more coins, none with 2. Shared funders: none (the 5tzF… exchange line has gone with uTjY). → no new launcher.
- Money: B1 −6.5 SOL on the launcher's 8 coins, −6.0 on the 4 others.
- Wallets marked NEW ahead of Jack on half or more of his coins: 2, both with a "looks like a sniper" line from the tool:
  - J4kC…8ZeR — ahead on 8, 0.46 SOL, never in the bundle's block; 2,701+ coins in 24 h, 4 Jack's (0%). Known mass sniper (listed since 17 Dec).
  - LM1o…jKVH (`LM1o5j6agyQvQ6BCgpHE8z9WsYC5bFcVw1mupWLjKVH`) — ahead on 7, 0.15 SOL; 549 coins in 24 h, 8 Jack's (1%); in the bundle's block on 1. Listed once before (12 Dec 06:37, no count). On the list only because Jack's coin count fell to 14 and 7 is now half. Mass sniper, not a chain change.
- Not on the list: 3Rbv…bKYS, 4bUv…QtKH (the two CHANGE-line wallets of 18 Dec 06:37), 78eA…wh9c, AGM3…k28u, BBA2…F64W, haqq…qqqq, nnnF…rKti, our own wallet 5oyK…P31h.
- Not visible to this job: coins not priced in SOL; the times of individual buys; FHpc's full address; whether launcher DHr6 has launched since 10:17; whether the team has moved to wallets this job does not follow; whether the books process `jd` (found stopped 16 Dec 09:14) is running.
- To check at the 06:36 run: whether Jack and the bundle are back. If they are still silent then (20 h, 6.5 of them after midnight) it becomes a silence alert as on 11 Dec. Also DHr6's share of the bundle's coins (67% now) and whether 8Rux, D9Z4, timeworn, 8Ycb or FHpc make a second coin.
- Run notes: waited for another chat's job (bnb1496) to finish; queued 00:37:00, ran at 00:37:43 in 16 s, first try.

## 19 Dec 2026 06:36–06:42 UK — 6-hourly tracker (job jt063704, jd_daily.mjs, last 24 h = 18 Dec 06:37 → 19 Dec 06:37 UK)
- **NO CHANGE lines; no new wallet in the chain, no new launcher, no creator with a second coin. But NO NEW BUY BY JACK OR THE BUNDLE CAN BE SEEN SINCE 10:17 UK ON 18 DEC — about 20 h 20 min, 6.5 h of it after midnight — and the known launcher's share of the bundle's coins is 57%, the lowest tracker figure so far (on 7 coins only).** This is the silence flagged at the 00:37 run (jt003659) as "an alert if still there at 06:36". It is not a complete silence: Jack signed something at 01:46 UK today and B1 took money out of an old coin (below). The map is UNCONFIRMED since 10:17 on 18 Dec, not shown wrong.
- Why I read it as no new buy: against the 00:37 run Jack went 14 → 9 coins and B1 12 → 7, five fewer each, and the creators that dropped out match (B1: DHr6 8 → 4 and 8Ycb gone; Jack: DHr6 7 → 4, 8Ycb gone, one coin with no launch seen). That is exactly the coins of 18 Dec 00:43–06:37 leaving the window with nothing added. The job does not print buy times, so one new coin hidden behind a sixth old one leaving cannot be ruled out.
- Jack (BAr5…ZXPh): first-bought 9 coins, 62.3 SOL in → 10.7 out (−51.6); 40 signed transactions; active 07:45 (18 Dec) → 01:46 UK (19 Dec) (14 coins / 100.0 → 32.1 / 110 transactions at 00:37, last activity then 10:17). What he signed at 01:46 is not shown; with no new coin it is most likely a sale or transfer. Coin age at his buy: median 27 s (12 s at 00:37; launch seen on 7 of 9).
- Bundle (3+ of the 7) ahead of him on 6 of 9 coins (67%; 64% at 00:37; threshold under 30%). All 7 present: A1 HSeC…1ENB and A2 6QGR…HcYx 7 each, A3 ENGk…w8CT / A4 5m1G…kW7a / B1 HUVg…1qV4 / B2 ENmP…ynHS / B3 BUNC…rsEP 6 each; in one block on 6; 2.38–2.60 SOL each; 63–68 slots ahead of him. On 1 coin only A1 and A2 were ahead (as at the last three runs).
- Creators of Jack's 9 coins (launch seen on 7): known launcher DHr6…1qRr ×4 (57% of 7; 64% of 11 at 00:37), then one coin each from AgmL…zN51, FHpc…7wCT and 8Rux…3FGf — all three listed on 18 Dec, none with a second coin. 8Ycb…d7SJ has left the window. The 5 launch wallets (55zW…s6Af, gP9r…6PwH, 8Kqr…Y4wW, E2tQ…Rsce, EVNL…3qWy, 1.84 SOL each) were in 5 of his 9.
- Bundle's own coins (B1 HUVg…1qV4): 7 coins, 16.9 SOL in → 28.2 out (+11.3), Jack also bought 7 (100%). Made by DHr6: 4 of 7 (57%; 67% at 00:37, 63% at 12:38 and 18:37 on 18 Dec, 62% low on 16 Dec; threshold under 30%). Others, 3 coins from 3 creators, one each, Jack bought all 3, all carried over: time…Lsyn (B1 −1.9 SOL), 8Rux…3FGf (created 18 Dec 08:46; −1.6), D9Z4…sAfk (**+16.6; it was −2.4 at 00:37**, so B1 has sold about 19 SOL of that coin since 00:37 — it had been holding it from the 18 Dec morning session). No creator with 3 or more coins, none with 2; no shared funder. → no new launcher by the rule. The fall to 57% is the window shrinking (4 DHr6 coins left it), not new coins from other creators.
- Money: B1 −1.8 SOL on the launcher's 4 coins, +13.1 on the 3 others.
- Wallets marked NEW ahead of Jack on half or more of his coins: ONE — J4kC…8ZeR, ahead on 5, 0.46 SOL, never in the bundle's block; 2,783+ coins in 24 h, 2 Jack's (0%). Known mass sniper (listed since 17 Dec). No first-time wallet. LM1o…jKVH (listed 00:37) is off the list.
- Not on the list: 3Rbv…bKYS, 4bUv…QtKH, 78eA…wh9c, AGM3…k28u, haqq…qqqq, our own wallet 5oyK…P31h.
- Not visible to this job: the times of individual buys; what Jack signed at 01:46; coins not priced in SOL; whether launcher DHr6 has launched since 10:17 on 18 Dec; whether the team has moved to wallets this job does not follow; whether the books process `jd` (found stopped 16 Dec 09:14) is running.
- How unusual: the evening restarts since 11 Dec were 21:24, 22:08, 20:15 and 23:11; this is the first evening and night since the 10–11 Dec break (27 h) with no buying session. The 16 Dec gap was about 17 h. After both earlier gaps the map was unchanged.
- To check at the 12:36 run: whether Jack and the bundle have bought again, and on whose coins (DHr6's share, 57% now); whether 8Rux, D9Z4, timeworn, FHpc or AgmL make a second coin.
- Run notes: queue was free (bnb1684 finished); queued 06:37:04, ran at 06:37:44 in 11 s, first try.

## 19 Dec 2026 12:36–12:42 UK — 6-hourly tracker (job jt123651, jd_daily.mjs, last 24 h = 18 Dec 12:37 → 19 Dec 12:37 UK)
- **NO CHANGE lines, and Jack and the bundle ARE BUYING AGAIN (the silence flagged at 06:37 is over). But the known launcher made only 2 of the bundle's 6 coins (33%) — the lowest tracker figure so far and just above the 30% line — and for the first time since the trackers restarted on 16 Dec another creator, 2Sss…E8GN, has made TWO of the bundle's coins (the rule is 3 or more).** No threshold is crossed, on a very small sample (5 and 6 coins). The tool's own alerts for "launcher under 30%" and "bundle wallet missing" only fire with 8 or more coins, so the absence of CHANGE lines says less than usual this run. Compared with the 06:37 run (jt063704).
- Jack (BAr5…ZXPh): first-bought 5 coins, 23.6 SOL in → 11.5 out (−12.1); 26 signed transactions; active 01:46–09:04 UK today. Everything from 18 Dec has left the window (his last buy then was 10:17, before the window starts at 12:37), so all 5 coins were bought today, between 01:46 and 09:04. Either all 5 came after the 06:37 run, or the 06:37 reading "no new buy" missed one or more bought from 01:46 on (that run could not rule out a new coin hidden behind an old one leaving; the job prints no buy times). Nothing signed for 3 h 33 min before this run (09:04 → 12:37); he has stopped in the morning on most days. Coin age at his buy: median 17 s (launch seen on 3 of 5).
- Bundle (3+ of the 7) ahead of him on 4 of 5 coins (80%; 67% at 06:37; threshold under 30%). The job printed no per-wallet rows this run: a wallet is only listed when it is ahead on at least 5 coins, and no wallet was ahead on all 5. So the per-wallet counts for A1–B3, their SOL size and their lead in slots are NOT confirmed this run, and "no new wallet ahead of him on half or more of his coins" is a weak statement — a new wallet would have had to be ahead on all 5 to be shown.
- Creators of Jack's 5 coins (launch seen on 3): known launcher DHr6…1qRr ×2, 2Sss…E8GN ×1.
- Bundle's own coins (B1 HUVg…1qV4): 6 coins, 15.8 SOL in → 19.0 out (+3.2), Jack also bought 5 (83%; 100% at 06:37, 92% at 00:37). All 6 bought today. Made by DHr6: 2 of 6 (33%; 57% at 06:37, 67% at 00:37, 63% on 18 Dec, 62% low on 16 Dec; threshold under 30%). Others, 4 coins from 3 creators, Jack bought 3 of the 4, all three creators appear in this file for the first time:
  - `2SssDAZBovyY7bnTYH2wFLDL2tpAvQBpAcEywUfbE8GN` — **2 coins**, Jack bought 1, B1 +4.3 SOL; creator first seen 2 Dec 09:25 (one day after DHr6, first seen 1 Dec 00:56); first funded by 121U…U5vZ (`121UWWjCn5TrRWtM2yALATgUPDTNNsiVDYct2EFuU5vZ`). Different funder from DHr6 (2UPz…Mt4s, a busy service wallet).
  - `4LXAFVZUUTdcqLCmgHq2NZmgLB2arRxp9wuYVa6rnx5C` — 1 coin, Jack bought it, B1 −1.4; first seen 20 Jul; funded by Dv34…QvKM.
  - `AV7PjXHL5JXZ1YoYRoN9Dsstg1x2UciBupMCXcJP8gUz` — 1 coin, Jack bought it, B1 −0.8; first seen 1 Mar; funded by 7fxc…btB4.
  - No creator with 3 or more coins; no funder shared by two of them; none of the three creator wallets is under 24 h old. → no new launcher BY THE RULE.
  - The creators of 18 Dec (8Rux…3FGf, D9Z4…sAfk, time…Lsyn, FHpc…7wCT, AgmL…zN51) have all left the window without a second coin.
- Money: B1 +1.2 SOL on the launcher's 2 coins, +2.0 on the 4 others.
- Reading: the 16 Dec and 18 Dec dips (62–64%) were one-coin creators only and went back to 93% within a day. This one is lower (33%) and has a repeat creator, on a session about a third the usual size. It is not a launcher change by the rule, but one more 2Sss coin bought by the bundle, or a DHr6 share under 30% on a larger sample, would be. Trades that depend on "DHr6 is the launcher" are on thinner evidence today than on any day since 16 Dec.
- Wallets marked NEW ahead of Jack: none printed (see the limit above). J4kC…8ZeR, LM1o…jKVH, 3Rbv…bKYS, 4bUv…QtKH, 78eA…wh9c, AGM3…k28u, haqq…qqqq and our own wallet 5oyK…P31h are not on the list; with the 5-coin floor that says little.
- Not visible to this job: the times of individual buys; per-wallet bundle figures this run; 2Sss's other launches and whether the bundle's 7 wallets all bought its coins; whether DHr6 has launched today beyond the 2 coins seen; coins not priced in SOL; whether the books process `jd` (found stopped 16 Dec 09:14) is running.
- To check at the 18:36 run (his usual quiet hours, so no new buying then is not a change): whether 2Sss…E8GN gets a third coin; DHr6's share (33% now); whether 4LXA or AV7P make a second coin. A read-only jd_dev.mjs look at 2Sss's launches would settle whether it behaves like DHr6 (same launch wallets, same bundle); not run here.
- Run notes: queue was free (bnb1892 finished); queued 12:36:51, ran at 12:37:28 in 8 s, first try.

## 19 Dec 2026 18:36–18:42 UK — 6-hourly tracker (job jt183656, jd_daily.mjs, last 24 h = 18 Dec 18:37 → 19 Dec 18:37 UK)
- **NO CHANGE lines, and every figure is the same as at the 12:37 run (jt123651): neither Jack nor the bundle has bought a coin since 09:04 UK today.** No new wallet in the chain, no third coin from 2Sss…E8GN, no new creator. The two points flagged at 12:37 stand unchanged and unresolved: the known launcher made only 2 of the bundle's 6 coins (33%, just above the 30% line) and 2Sss…E8GN made 2 (the rule is 3 or more). As at 12:37 the sample is small (5 and 6 coins) and the tool's own "launcher under 30%" and "bundle wallet missing" alerts only fire with 8 or more coins, so the absence of CHANGE lines says less than usual.
- Jack (BAr5…ZXPh): first-bought 5 coins, 23.6 SOL in → 11.5 out (−12.1); 26 signed transactions; active 01:46–09:04 UK today — identical to 12:37. Nothing signed for 9 h 33 min (09:04 → 18:37), about 7 h of it before 16:00. Not read as a change: he stopped in the morning on 17 Dec (07:50) and 18 Dec (10:17) too, and 16:00–24:00 is his usual quiet stretch. Coin age at his buy: median 17 s (launch seen on 3 of 5).
- Bundle (3+ of the 7) ahead of him on 4 of 5 coins (80%; same as 12:37; threshold under 30%). No per-wallet rows printed again (a wallet is listed only when ahead on at least 5 coins, and none was ahead on all 5), so the per-wallet counts for A1–B3, their SOL size and their lead are NOT confirmed this run either, and "no new wallet ahead of him on half or more of his coins" is a weak statement.
- Creators of Jack's 5 coins (launch seen on 3): known launcher DHr6…1qRr ×2, 2Sss…E8GN ×1. Same as 12:37.
- Bundle's own coins (B1 HUVg…1qV4): 6 coins, 15.8 SOL in → 19.0 out (+3.2), Jack also bought 5 (83%). Made by DHr6: 2 of 6 (33%; same as 12:37; 57% at 06:37, 67% at 00:37; threshold under 30%). Others, 4 coins from 3 creators, the same three as at 12:37 with the same counts and results: 2Sss…E8GN 2 coins (Jack bought 1; B1 +4.3 SOL; funded by 121U…U5vZ), 4LXA…nx5C 1 (B1 −1.4), AV7P…8gUz 1 (B1 −0.8). No creator with 3 or more coins; no shared funder; none of the three creator wallets under 24 h old. → no new launcher by the rule.
- Money: B1 +1.2 SOL on the launcher's 2 coins, +2.0 on the 4 others. Unchanged.
- Wallets marked NEW ahead of Jack: none printed (see the limit above).
- Not visible to this job: the times of individual buys; per-wallet bundle figures; 2Sss's other launches and whether all 7 bundle wallets bought its coins; whether DHr6 or 2Sss has launched since 09:04; coins not priced in SOL; whether the books process `jd` (found stopped 16 Dec 09:14) is running.
- To check at the 00:36 run: whether Jack and the bundle are back (evening restarts so far 21:24, 22:08, 20:15, 23:11; none on 18 Dec, first buy 01:46) and on whose coins — a third 2Sss…E8GN coin, or DHr6 under 30% on a larger sample, would be a launcher change; whether 4LXA or AV7P make a second coin. Still open from 12:37: a read-only jd_dev.mjs look at 2Sss's launches; not run here.
- Run notes: queue was free (bnb1991 finished); queued 18:36:56, ran at 18:37:23 in 10 s, first try.

## 20 Dec 2026 00:36–00:42 UK — 6-hourly tracker (job jt003702, jd_daily.mjs, last 24 h = 19 Dec 00:37 → 20 Dec 00:37 UK)
- **NO CHANGE lines, and every figure is the same as at the 12:37 and 18:37 runs (jt123651, jt183656): neither Jack nor the bundle has bought a coin since 09:04 UK on 19 Dec.** No new wallet in the chain, no third coin from 2Sss…E8GN, no new creator. The two points flagged at 12:37 on 19 Dec stand unchanged and unresolved: the known launcher made only 2 of the bundle's 6 coins (33%, just above the 30% line) and 2Sss…E8GN made 2 (the rule is 3 or more). The sample is still small (5 and 6 coins) and the tool's own "launcher under 30%" and "bundle wallet missing" alerts only fire with 8 or more coins, so the absence of CHANGE lines says less than usual.
- Jack (BAr5…ZXPh): first-bought 5 coins, 23.6 SOL in → 11.5 out (−12.1); 25 signed transactions (26 at 18:37; one from the evening of 18 Dec has left the window); active 01:46–09:04 UK on 19 Dec. Nothing signed for 15 h 33 min (09:04 → 00:37). Not read as a change yet: there was no evening session (evening restarts so far 21:24, 22:08, 20:15, 23:11), but on 18–19 Dec there was none either and his first buy came at 01:46; the gaps of 16 Dec (about 17 h) and 18–19 Dec (about 15.5 h to his next signature) were as long, and the map was the same afterwards. Coin age at his buy: median 17 s (launch seen on 3 of 5).
- Bundle (3+ of the 7) ahead of him on 4 of 5 coins (80%; same as 12:37 and 18:37; threshold under 30%). No per-wallet rows printed again (a wallet is listed only when ahead on at least 5 coins, and none was ahead on all 5), so the per-wallet counts for A1–B3, their SOL size and their lead are NOT confirmed for the third run in a row, and "no new wallet ahead of him on half or more of his coins" is a weak statement.
- Creators of Jack's 5 coins (launch seen on 3): known launcher DHr6…1qRr ×2, 2Sss…E8GN ×1. Same as before.
- Bundle's own coins (B1 HUVg…1qV4): 6 coins, 15.8 SOL in → 19.0 out (+3.2), Jack also bought 5 (83%). Made by DHr6: 2 of 6 (33%; same as 12:37 and 18:37; 57% at 06:37 on 19 Dec; threshold under 30%). Others, 4 coins from 3 creators, the same three with the same counts and results: 2Sss…E8GN 2 coins (Jack bought 1; B1 +4.3 SOL; first seen 2 Dec; funded by 121U…U5vZ), AV7P…8gUz 1 (B1 −0.8), 4LXA…nx5C 1 (B1 −1.4). No creator with 3 or more coins; no shared funder; none of the three creator wallets under 24 h old. → no new launcher by the rule.
- Money: B1 +1.2 SOL on the launcher's 2 coins, +2.0 on the 4 others. Unchanged.
- Wallets marked NEW ahead of Jack: none printed (see the limit above).
- Not visible to this job: the times of individual buys; per-wallet bundle figures; 2Sss's other launches and whether all 7 bundle wallets bought its coins; whether DHr6 or 2Sss has launched since 09:04 on 19 Dec; coins not priced in SOL; whether the team has moved to wallets this job does not follow; whether the books process `jd` (found stopped 16 Dec 09:14) is running.
- To check at the 06:36 run: whether Jack and the bundle are back. From about 01:46 the 19 Dec coins start leaving the window, so if they have not bought by then the window will be nearly empty; still silent at 06:36 (21.5 h, 6.5 of them after midnight) becomes a silence alert as on 11 Dec and 19 Dec 06:37. If they are back: on whose coins — a third 2Sss…E8GN coin, or DHr6 under 30% on a larger sample, would be a launcher change; whether 4LXA or AV7P make a second coin. Still open since 19 Dec 12:37: a read-only jd_dev.mjs look at 2Sss's launches; not run here.
- Run notes: queue was free (bnb2061 finished); queued 00:37:02, ran at 00:37:56 in 6 s, first try.

## 20 Dec 2026 06:36–06:50 UK — 6-hourly tracker (job jt064236, jd_daily.mjs, last 24 h = 19 Dec 06:43 → 20 Dec 06:43 UK)
- **NO CHANGE lines, and Jack and the bundle ARE BUYING AGAIN (the silence flagged at 00:37 is over; Jack's last activity 05:52 UK today). All 7 bundle wallets are confirmed ahead of him again, for the first time since 19 Dec 06:37. No new wallet in the chain; no third coin from 2Sss…E8GN; the known launcher's share of the bundle's coins is back up to 46% (33% at the last three runs).** No threshold is crossed. Compared with the 00:37 run (jt003702).
- Jack (BAr5…ZXPh): first-bought 11 coins, 49.5 SOL in → 20.6 out (−28.9); 56 signed transactions; active 08:34 (19 Dec) → 05:52 UK (20 Dec) (5 coins / 23.6 → 11.5 / 25 transactions at 00:37). His coins bought before 06:43 on 19 Dec have left the window, so at least 6 of the 11 were bought after the 00:37 run; the job prints no buy times, so the exact number and the restart time are not shown. Nothing signed for 51 min before this run. Coin age at his buy: median 23 s (17 s at 00:37; launch seen on 9 of 11).
- Bundle (3+ of the 7) ahead of him on 10 of 11 coins (91%; 80% of 5 at 00:37; threshold under 30%). All 7 present with 10 coins each, all in one block on all 10: A1 HSeC…1ENB 2.51 SOL, A2 6QGR…HcYx 2.48, A3 ENGk…w8CT 2.54, A4 5m1G…kW7a 2.34, B1 HUVg…1qV4 2.33, B2 ENmP…ynHS 2.34, B3 BUNC…rsEP 2.43; median 67 slots ahead of him (63–68 on 19 Dec 06:37).
- Creators of Jack's 11 coins (launch seen on 9): known launcher DHr6…1qRr ×5 (56% of 9), then one coin each from bwam…fSXa, 2Sss…E8GN, 897G…mEPA and F5Xv…wagQ.
- Bundle's own coins (B1 HUVg…1qV4): 13 coins, 31.0 SOL in → 36.4 out (+5.4), Jack also bought 11 (85%; 83% at 00:37). Made by DHr6: 6 of 13 (46%; 33% of 6 at the last three runs, 57% at 06:37 on 19 Dec; threshold under 30%). Others, 7 coins from 6 creators:
  - 2Sss…E8GN — still 2 coins (Jack bought 1; B1 +4.3 SOL; funded by 121U…U5vZ). Same figures as since 19 Dec 12:37: no third coin (the rule is 3 or more).
  - 4LXA…nx5C 1 (B1 −1.4) and AV7P…8gUz 1 (B1 −0.8) — carried over, no second coin.
  - `897GsVaFTWsSqHsT8Uiwsfc7XXqDBCEGcofmq7nRmEPA` — 1 coin, Jack bought it, B1 −0.4; first seen 13 Sept; funded by 9cDD…TTAX. First time in this file.
  - F5Xv…wagQ (`F5XvCe4233m6mHRbkkq2ZsFvqrPAnRrDBExeQy2fwagQ`) — 1 coin, Jack bought it, B1 +1.4; first seen 3 Mar; funded by Cyep…ias8. Seen before: 3 of the bundle's 116 coins in the 5 days to 10 Dec.
  - bwam…fSXa — 1 coin, Jack bought it, B1 +0.5; first seen 15 Jul; funded by Bigr…nvTu. Recorded on 11–12 Dec and 17 Dec as a one-coin creator.
  - No creator with 3 or more coins; no funder shared by two of them; none of the six creator wallets under 24 h old. → no new launcher by the rule.
- Money: B1 +1.9 SOL on the launcher's 6 coins, +3.5 on the 7 others.
- Reading on the launcher: 46% is above the 30% line but below the 57–93% of 16–19 Dec, and for the second day running more than half of the bundle's coins come from other creators (7 of 13 now, 4 of 6 on 19 Dec). They are spread over six wallets, the only repeat being 2Sss with 2, so it is not a move to one new launcher; it is the bundle buying more outside DHr6's coins than it did up to 18 Dec. Trades that rely on "the coin is DHr6's" cover under half of what the bundle bought in this window.
- Wallets marked NEW ahead of Jack on half or more of his coins: 11. None bought in the bundle's block on more than 2 coins. The tool printed a "looks like a sniper" line for six (it only checks the first six):
  - `CBUdSVhGJchyZhfvyXD6om1gcDD16ESXjVVGZX18xWvk` — ahead on 9, 0.46 SOL, never in the bundle's block; 1,343 coins in 24 h, 11 Jack's (1%). First time in this file. Mass sniper.
  - `28KGSZrSFXkiAogDKSG743VxXLgcmuBTiWHpS2m5fP28` — ahead on 7, 0.00 SOL, in the bundle's block on 1; 532 coins, 7 Jack's (1%). First time in this file. Mass sniper.
  - 6Z91…VtAb — ahead on 7, 4.27 SOL, in the bundle's block on 2; 404 coins, 10 Jack's (2%). Listed as a sniper on 10 Dec.
  - J4kC…8ZeR (2,804+ coins, 0%), BBA2…F64W (569, 1%), 8n8o…ymLn (1,257, 1%) — known mass snipers, never in the bundle's block.
  - No daily count printed for five: nnnF…rKti (7, 0.46 SOL), EBdz…H6tW (7, 0.30), nnnL…PSUA (6, 1.58; in the bundle's block on 1), 78eA…wh9c (6, 0.01) — all four listed before — and `Giza5bQKwBp4SSaWQ3JqbYECpxys5VGskzzXEvWsMkBN` (6, 1.00 SOL, never in the bundle's block; 37 slots ahead of Jack, so it buys after the bundle), first time in this file. Giza is not confirmed as a sniper by a coin count, but it does not fit a chain wallet (not in the bundle's block, not the bundle's size).
  - haqq…qqqq (known sniper) ahead on 7.
- Not on the list: 3Rbv…bKYS, 4bUv…QtKH, LM1o…jKVH, AGM3…k28u, our own wallet 5oyK…P31h.
- Not visible to this job: the times of individual buys (so the restart time); Giza's daily coin count; 2Sss's other launches; whether DHr6 has launched beyond the 6 coins seen; coins not priced in SOL; whether the team has moved to wallets this job does not follow; whether the books process `jd` (found stopped 16 Dec 09:14) is running.
- To check at the 12:36 run: DHr6's share (46% now) on a full morning's coins; whether 2Sss gets a third coin or 897G, F5Xv, bwam, 4LXA or AV7P a second; whether Giza…MkBN stays on the list and gets a coin count. Still open since 19 Dec 12:37: a read-only jd_dev.mjs look at 2Sss's launches; not run here.
- Run notes: waited for another chat's jobs (kq1412w, then kq1413w, which took the queue 3 s before my first push); queued 06:42:36, ran at 06:43:25 in 35 s, second push, first run.

## 20 Dec 2026 12:36–12:42 UK — 6-hourly tracker (job jt123730, jd_daily.mjs, last 24 h = 19 Dec 12:38 → 20 Dec 12:38 UK)
- **NO CHANGE lines. The map holds: all 7 bundle wallets were ahead of Jack on every one of his 9 coins, and the known launcher's share of the bundle's coins is back up to 70% (46% at 06:43, 33% on 19 Dec).** No new wallet in the chain, no new launcher. 2Sss…E8GN, flagged since 19 Dec 12:37 with 2 coins, has left the window without a third. No threshold is crossed. Compared with the 06:43 run (jt064236).
- Jack (BAr5…ZXPh): first-bought 9 coins, 35.4 SOL in → 13.7 out (−21.7); 49 signed transactions; active 01:21–07:46 UK today (11 coins / 49.5 → 20.6 / 56 transactions at 06:43, last activity then 05:52). His coins of the morning of 19 Dec (08:34–09:04) have left the window, so all 9 were bought today from 01:21 — this fixes the restart time that the 06:43 run could not show — and he went on trading after the 06:43 run, until 07:46. Nothing signed for 4 h 52 min before this run; he has stopped in the morning on most days (07:50, 10:17, 09:04 on 17–19 Dec). Coin age at his buy: median 26 s (23 s at 06:43; launch seen on all 9).
- Bundle (3+ of the 7) ahead of him on 9 of 9 coins (100%; 91% of 11 at 06:43; threshold under 30%). All 7 present with 9 coins each, in one block on all 9: A1 HSeC…1ENB 2.46 SOL, A2 6QGR…HcYx 2.48, A3 ENGk…w8CT 2.53, A4 5m1G…kW7a 2.40, B1 HUVg…1qV4 2.41, B2 ENmP…ynHS 2.37, B3 BUNC…rsEP 2.30; median 63 slots ahead of him (67 at 06:43).
- Launcher and its five launch wallets ahead of him on 6 of 9 (67%), 108 slots ahead: DHr6…1qRr 6.14 SOL, 55zW…s6Af 1.84, 8Kqr…Y4wW 1.88, EVNL…3qWy 1.84, gP9r…6PwH 1.88, E2tQ…Rsce 1.86. Same five launch wallets as recorded before.
- Creators of Jack's 9 coins (launch seen on 9): known launcher DHr6…1qRr ×6 (67%; 56% of 9 at 06:43), then one coin each from bwam…fSXa, 897G…mEPA and F5Xv…wagQ.
- Bundle's own coins (B1 HUVg…1qV4): 10 coins, 22.5 SOL in → 22.0 out (−0.5), Jack also bought 9 (90%; 85% at 06:43). Made by DHr6: 7 of 10 (70%; 46% of 13 at 06:43, 33% of 6 on 19 Dec; threshold under 30%). Others, 3 coins from 3 creators, Jack bought all 3:
  - 897G…mEPA 1 (B1 −0.4), F5Xv…wagQ 1 (B1 +1.4), bwam…fSXa 1 (B1 +0.5) — the same three one-coin creators as at 06:43, same figures, no second coin from any of them.
  - 2Sss…E8GN (2 coins), 4LXA…nx5C and AV7P…8gUz (1 each) are no longer in the window: their coins were bought on the morning of 19 Dec. None made a further coin the bundle bought.
  - No creator with 3 or more coins; no funder shared by two of them; none of the three creator wallets under 24 h old. → no new launcher by the rule.
- Money: B1 −2.0 SOL on the launcher's 7 coins, +1.5 on the 3 others.
- Reading on the launcher: the 06:43 figure of 46% was pulled down by the 19 Dec morning coins (2Sss, 4LXA, AV7P). On today's session alone the launcher made 7 of the bundle's 10 coins, in line with 16–18 Dec (57–93%). The 19 Dec dip did not turn into a move to another launcher.
- Wallets marked NEW ahead of Jack on half or more of his coins: 22. NONE bought in the bundle's block on more than 1 coin (6Z91…VtAb and nnnL…PSUA on 1 each, all others 0), so none fits a chain wallet. The tool printed a "looks like a sniper" line for six (it only checks the first six):
  - 28KG…fP28 — ahead on 8, 0.00 SOL; 590 coins in 24 h, 8 Jack's (1%). CBUd…xWvk — 8, 0.46 SOL; 1,242 coins, 9 Jack's (1%). 8n8o…ymLn — 8, 0.46; 1,182 coins (1%). BBA2…F64W — 8, 0.50; 537 coins (1%). J4kC…8ZeR — 8, 0.48; 2,793+ coins (0%). All mass snipers, all listed before.
  - **78eA…wh9c (`78eAb291N1wgcKbHv5AbTR15pxZ9ckayUTQQ7ED8wh9c`) — ahead on 8, 0.01 SOL, never in the bundle's block; only 20 coins in 24 h, 8 of them Jack's (40%).** First coin count for this wallet. The tool's "sniper" label does not fit by count (a sniper buys hundreds a day with a few per cent Jack's). It is not a chain wallet by the rule either: it has been on this list since 12 Dec, always at 0.01 SOL (dust, against the bundle's 2.3–2.5), never in the bundle's block, and under half of its own coins are Jack's. 75 slots ahead of Jack against the bundle's 63, so it buys before the bundle. TO WATCH: a wallet that follows the launcher's coins selectively with a token-sized buy; no money figure for it from this job.
  - Giza…MkBN — still on the list: ahead on 8 (6 at 06:43), 1.00 SOL, never in the bundle's block, 37 slots ahead of Jack (so after the bundle). Still no coin count (not among the six checked). Second run on the list; not a chain wallet by block or size. TO WATCH.
  - Listed before, no count this run: HK3J…KHrT (7; 2,406 coins a day when counted earlier), nnnF…rKti (7, 0.47), EBdz…H6tW (7, 0.30), 6Z91…VtAb (6, 4.27; 404 coins at 06:43), 4bUv…QtKH (6, 0.02), AGM3…k28u (6, 0.49), nnnL…PSUA (6, 1.46).
  - First time in this file, no count printed, none ever in the bundle's block: `Udo6hLh8fRpQToSkkZDu51xLrDZGnK4X5kLxVVxFnEG` (6, 0.07 SOL), `BkNtyRcu6wqnXxii5dFnRrpBGSjfCWdD8xH7Beuse3C2` (6, 0.87), `7sNoGcoSmj18CMrhRA6a2zkTz2Yf6kAmFugdfoCBj7Tn` (6, 0.37), `5ZtzVYRuF7sEhot31S68xHRCKDMkDdFtTp1iujTRjowV` (5, 0.50), `HcikKAJBTgy5VPRpMyw9KAvns36GsVq3ebtuGwhrsQzs` (5, 0.01), `UY4dJKULfbfQDnRdGNcWfi8uBp9CDhRUUTL2Hv2uzTU` (5, 0.40; 42 slots ahead, so after the bundle). Not confirmed as snipers by a coin count; none matches the bundle's block or size.
  - haqq…qqqq (known sniper) ahead on 6.
- Not on the list: 3Rbv…bKYS, LM1o…jKVH, our own wallet 5oyK…P31h.
- Not visible to this job: the times of individual buys; coin counts for Giza and the six first-time wallets; 78eA's results in SOL and who funds it; whether DHr6 has launched beyond the 7 coins seen; coins not priced in SOL; whether the team has moved to wallets this job does not follow; whether the books process `jd` (found stopped 16 Dec 09:14) is running.
- To check at the 18:36 run (his usual quiet hours, so no new buying then is not a change): figures should be unchanged unless he trades in the afternoon. At the next active session: whether 78eA…wh9c keeps a high share of Jack's coins and whether Giza…MkBN stays; whether 897G, F5Xv or bwam make a second coin. A read-only jd_follow.mjs look at 78eA and Giza would settle what they are; not run here.
- Run notes: queue was free (bnb2181 finished); queued 12:37:30, ran at 12:38:13 in 15 s, first try.

## 20 Dec 2026 18:36–18:42 UK — 6-hourly tracker (job jt183709, jd_daily.mjs, last 24 h = 19 Dec 18:38 → 20 Dec 18:38 UK)
- **ONE CHANGE line, the first "NEW WALLET IN THE CHAIN?" line the tool has printed in this file: 78eA…wh9c (`78eAb291N1wgcKbHv5AbTR15pxZ9ckayUTQQ7ED8wh9c`). My reading: NOT a new chain wallet by the rule, and not new — but still unexplained. The bundle and launcher map itself is unchanged.** Compared with the 12:38 run (jt123730).
- The CHANGE line: 78eA ahead of Jack on 8 of his 9 coins, in the bundle's block on 0, bought 15 coins in 24 h, 8 of them Jack's (53%). At 12:38: 20 coins, the same 8 Jack's (40%), labelled "sniper" by the tool. Nothing about Jack's coins changed between the two runs (Jack did not trade); the share went over half only because 5 of 78eA's other coins, bought on the afternoon of 19 Dec, left the 24-hour window. So the alert comes from the window rolling, not from new buying.
  - For the rule (a real candidate has mostly Jack's or the bundle's coins AND buys in the bundle's block): first half now just met (53%), second half not met (0 of 8 in the bundle's block). Size 0.01 SOL (dust) against the bundle's 2.3–2.5. Median 75 slots ahead of Jack against the bundle's 63, so it buys about 12 slots BEFORE the bundle, not with it.
  - Not new: on the ahead-of-Jack list since 12 Dec, always at 0.01 SOL, never in the bundle's block.
  - Not a mass sniper either (15–20 coins a day, not hundreds). What it is stays open: a small wallet that buys the launcher's coins selectively before the bundle. TO WATCH; a read-only jd_follow.mjs look (its results in SOL, its funder, which creators' coins it buys) would settle it. Not run here.
- Jack (BAr5…ZXPh): first-bought 9 coins, 35.4 SOL in → 13.7 out (−21.7); 49 signed transactions; active 01:21–07:46 UK today. Identical to 12:38: nothing signed since 07:46 (10 h 52 min). This run falls in his usual quiet hours (about 16:00–midnight UK) and he has stopped in the morning on most days, so not a change. Coin age at his buy: median 26 s (launch seen on 9).
- Bundle (3+ of the 7) ahead of him on 9 of 9 coins (100%; same at 12:38; threshold under 30%). All 7 present with 9 coins each, in one block on all 9: A1 HSeC…1ENB 2.46 SOL, A2 6QGR…HcYx 2.48, A3 ENGk…w8CT 2.53, A4 5m1G…kW7a 2.40, B1 HUVg…1qV4 2.41, B2 ENmP…ynHS 2.37, B3 BUNC…rsEP 2.30; median 63 slots ahead of him. Unchanged.
- Launcher and its five launch wallets ahead of him on 6 of 9 (67%), 108 slots ahead: DHr6…1qRr 6.14 SOL, 55zW…s6Af 1.84, 8Kqr…Y4wW 1.88, EVNL…3qWy 1.84, gP9r…6PwH 1.88, E2tQ…Rsce 1.86. Unchanged.
- Creators of Jack's 9 coins (launch seen on 9): known launcher DHr6…1qRr ×6 (67%), then one coin each from bwam…fSXa, 897G…mEPA and F5Xv…wagQ. Unchanged.
- Bundle's own coins (B1 HUVg…1qV4): 10 coins, 22.5 SOL in → 22.0 out (−0.5), Jack also bought 9 (90%). Made by DHr6: 7 of 10 (70%; same at 12:38; threshold under 30%). Others: 897G…mEPA 1 (B1 −0.4), F5Xv…wagQ 1 (+1.4), bwam…fSXa 1 (+0.5) — same three one-coin creators, no second coin, no shared funder, none under 24 h old. → no new launcher by the rule. Money: B1 −2.0 SOL on the launcher's 7 coins, +1.5 on the 3 others.
- Wallets marked NEW ahead of Jack on half or more of his coins: 20 by count of the printout, the same 20 addresses named in the 12:38 entry (that entry's total of 22 was a miscount), same coins ahead and sizes. None in the bundle's block on more than 1 coin (6Z91…VtAb and nnnL…PSUA on 1 each).
  - Sniper lines (counts moved only with the window): 28KG…fP28 669 coins, 8 Jack's (1%); 8n8o…ymLn 1,172 (1%); CBUd…xWvk 1,179 (1%); BBA2…F64W 491 (2%); J4kC…8ZeR 2,670+ (0%). All mass snipers, all listed before.
  - Giza…MkBN — still ahead on 8, 1.00 SOL, never in the bundle's block, 37 slots ahead of Jack (after the bundle). Third run on the list, still no coin count. TO WATCH.
  - No count printed, as at 12:38: HK3J…KHrT (7), nnnF…rKti (7), EBdz…H6tW (7), 6Z91…VtAb (6, 4.27 SOL), Udo6…FnEG (6), 4bUv…QtKH (6), AGM3…k28u (6), BkNt…e3C2 (6), nnnL…PSUA (6), 7sNo…j7Tn (6), 5Ztz…jowV (5), Hcik…sQzs (5), UY4d…uzTU (5). haqq…qqqq (known sniper) ahead on 6.
- Not visible to this job: the times of individual buys; 78eA's results in SOL, its funder and the creators of its other 7 coins; coin counts for Giza and the wallets without a sniper line; whether DHr6 has launched beyond the 7 coins seen; coins not priced in SOL; whether the team has moved to wallets this job does not follow; whether the books process `jd` is running.
- To check at the 00:36 run: Jack normally restarts around 01:00–01:30, so 00:36 may still be quiet. At the next active session: whether 78eA…wh9c is again ahead on most of Jack's new coins and whether it ever buys in the bundle's block or in size; whether Giza…MkBN stays; whether 897G, F5Xv or bwam make a second coin.
- Run notes: queue was free (jl182624 finished); queued 18:37:09, ran at 18:38:15 in 22 s, first try.
