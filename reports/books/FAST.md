# FAST-1M / FAST-3M / FAST-5M (older-11, run valid11)

Rule: a coin already on its pump.fun pool, $40K–$1M, whose pool price crosses 2x its lowest price of the last 1 / 3 / 5 minutes. Bought 1 s later, 0.2 SOL paper, the selected trailing stop, 24 h max. The GMGN gate is a label only (every one of the 58 buys "failed" it).

## 28 Nov 12:55 UK — full study on the owner's request ("all the data together… successes, failures… how we can make it profitable")
Data: published entries to 11:59 UK 28 Nov. 58 filled FAST buys, 25 Nov 14:09 → 28 Nov 09:39 (one buy can sit in several FAST books). Tools: scratchpad fast.py, fast2.py.

**Results (0.2 SOL each)**
| book | buys | 20% stop | 25% | 40% | half at 2x + 40% | won (20%) | without top 3 (20%) |
|---|---|---|---|---|---|---|---|
| FAST-1M | 22 | −0.465 | −0.624 | −1.126 | −0.979 | 6 | −0.758 |
| FAST-3M | 32 | −0.426 | −0.380 | −1.004 | −0.777 | 10 | −0.802 |
| FAST-5M | 35 | −0.646 | −0.677 | −1.041 | −0.941 | 10 | −0.976 |
| all FAST buys once | 58 | −0.958 | −0.822 | −1.604 | −1.298 | 17 | −1.334 |
Negative in both halves (−0.553 / −0.405). Wider stops are worse. "From the buy price" stops: 0 winners.

**The "it went 2–3x after we bought" trap.** The recorded high (max) is the 24-hour high, mostly reached AFTER the stop had sold: 25 of 58 later reached 1.5x and 12 reached 2x, but while the 20%-stop position was still held only about 8 reached 1.5x and 2 reached 2x (lower bound: sale ÷ 0.8). A take-profit at 1.15x–2x on top of the 20% stop gives −0.84 to −1.30 SOL — no better. Selling earlier does not fix it; the doubles mostly reverse straight away.

**Every recorded figure split in thirds (20% stop)** — cap, liquidity ÷ cap, holders, 1-h volume ÷ cap, net buyers, 5-min buyers, holder change, top 10, bundlers, snipers, fees, bot share, fresh wallets, ATH ÷ cap, seconds to double, number of FAST books fired, Twitter, age group, first vs repeat buy of a coin: **every bucket with more than 6 buys is negative.** The least bad middles: fees 9–36 SOL (16 buys, −0.054), fresh wallets middle (−0.019), top 10 21.7–29.6% (−0.247).

**Best two-figure filter found:** top 10 16–30% AND fees under 36 SOL → 23 buys, +0.157 SOL, 12 won — but by halves +0.178 then −0.021: it does not hold. top 10 16–30% AND ATH ÷ cap < 2.07 → 26 buys, −0.006. These are back-tests on the same 58 buys (LESSONS: "before" figures flatter).

**Winners** (20%): S5eZMs +73% ($252K, 1,210 holders, no Twitter), BuNeEr +62% (top10 33%, bundlers 0.5%), 2VeUSg +53% (an operator coin: bundlers/snipers/phishing 87–88%), itsmekwek +42%, 6W3H5n +39% (two books), 8sAxws +31% ($929K), SCAMSEM 1M +26%. **Biggest losers:** CfMsRJ −68% (no pool liquidity, 64 holders), 55Vr2V −51% (ATH 41x the cap — a dead coin bouncing), 4tqzkS −51%, 8sAxws (second buy) −40%, NBA −30% (later ran to 3.9x after the sale).

**Conclusion (facts):** over 3 days the FAST books lose on every stop, in both halves, and no recorded figure or simple pair of figures separates the winners well enough to hold up. 58 buys is small. Options put to the owner (nothing built): (a) leave FAST running as it is and judge again at ~150 buys; (b) a paper comparison card "FAST top10 16–30% + fees < 36" made of the same buys (no new buys, costs nothing) to test that filter forward from now; (c) switch FAST off.

## 28 Nov 13:40 UK — owner asked again: "can you find a profitable strategy on the fast coins?"
Every exit the bot records, on the same 58 buys (0.2 SOL): trailing 20 / 25 / 30% = −0.958 / −0.822 / −0.791; 40 / 50 / 60 / 65 / 70% = −1.594 / −1.966 / −4.169 / −3.103 / −3.313 (holding longer is worse); half at 2x then 20 / 25 / 40% = −0.907 / −0.834 / −1.287; stops from the buy price 20–70% = −1.56 to −3.84 with 0 winners. Every one negative in both halves. With the earlier figure splits and take-profit tests: NO profitable rule found in the recorded data. Not testable from the published data: buying the pullback after the double, or re-entering after the stop sells — that needs each coin's price path after the buy (kept on the server, not published). Proposed (not built, waiting for his word): export the FAST coins' price paths so those two entries can be tested.

## 28 Nov 13:45 UK — data + prompt for ChatGPT (owner's request); more figures split
File: reports/books/data/FAST_chatgpt_28nov.txt (prompt + CSV of the 58 buys, 44 columns). Also split in thirds now (20% stop): phishing (best middle third −0.096), insiders, GMGN liquidity, GMGN holders, top 5 (Jupiter), 1-h volume, traders, organic volume — every third negative. Dev holding is NOT recorded on pool buys (GMGN reading on these coins has no dev-hold figure).

## 28 Nov 16:10 UK — ChatGPT's four FAST experiments (owner forwarded its request); checked, NOT built
Recomputed from FAST_data.csv (scratchpad fastx.py), one first qualifying buy per coin, 0.2 SOL: FLOW 7 coins 6 won +0.934 (halves +0.614 / +0.320, w/o best 3 +0.244); ACTIVE 10 / 6 / +0.809 (+0.614 / +0.194, +0.118); QUIET 9 / 6 / +0.352 (+0.178 / +0.174, +0.021); SPEED 7 / 5 / +0.857 (+0.614 / +0.243, +0.167). EXACT match with ChatGPT. Baseline −0.95766 matches. The same five coins carry FLOW/ACTIVE/SPEED: S5eZMs +73%, itsmekwek +123%, 6W3H5n +112%, NBA +111%, 8sAxws +39% (30% stop). Fitted on these 58 rows — as ChatGPT itself says.
WHEN EACH INPUT IS KNOWN (the data-source question it asked):
- Before the buy, from the bot itself: sec_to_double, buyers_1min / buyers_5min, vol_5min (own pool feed). GMGN reading (bundlers, top10, fees): arrives ~130 ms after the signal, before the buy, on 57 of 58.
- AFTER the decision, background record: 1-hour volume and the 5-minute holder change come from the Jupiter snapshot asked at the decision (main.mjs snapshot — "never part of the decision"); missing on 15 of 58; answered up to 11 s later. So ACTIVE (5-min own-feed volume ÷ Jupiter 1-h volume — two different sources) and QUIET (Jupiter 1-h volume + holder change) use information the parent buy did not have.
- FLOW and SPEED can be made exactly as specified as views of the FAST buys (no new buys, no new requests, same fills), one per coin, scored on the 30% stop.
- ACTIVE and QUIET need a choice (put to the owner): (a) a real experimental buy that waits for the snapshot (buys a few seconds later than the parent — a different fill, needs new code in the engine), or (b) a view using the parent buy, labelled "classified with a figure that arrived after the buy" (look-ahead), or (c) leave them out.

## 28 Nov 2026 16:50 UK — the four experiments are live as cards (code 14a4bb0, owner's go 16:25 UK)
- FAST-FLOW, FAST-SPEED, FAST-ACTIVE, FAST-QUIET: cards over FAST-1M/3M/5M buys. Nothing new is bought; the three FAST books are unchanged (controls).
- One buy per coin: its first qualifying buy, worked out from the stored buys (same answer after a restart).
- Only figures in hand by the buy: GMGN reading only if timely; Jupiter snapshot only if answered by the fill (snap.t <= fill.t). Missing or late = "not known in time" (not counted), never zero. A known failing figure still rules the buy out.
- ACTIVE now uses Jupiter's own 5-minute volume against Jupiter's 1-hour volume (same answer). ChatGPT's version mixed our feed's 5-minute volume with Jupiter's hour.
- Own exits: FLOW/SPEED/ACTIVE 30% trailing, QUIET 20% trailing. Each card shows: fitted (buys to 09:40 UK) · NEW to the rule (after 09:40) · coins not known in time.
- Fitted results (58 buys, 0.2 SOL, first buy per coin): FLOW 7 coins +0.934 SOL (w/o best 3 +0.244); SPEED 7 +0.857 (+0.167); ACTIVE 10 +0.809 (+0.118), with the in-time + Jupiter-5m version 10 +0.893 (+0.203); QUIET 9 +0.352 (+0.021). Carried by S5eZMs, itsmekwek, 6W3H5n, NBA, 8sAxws.
- Judge only the "NEW to the rule" box. Proposed check points: 20 and 40 new coins per card.

## 28 Nov 17:10 UK — owner asked: would the new rules have caught BITCOINU (ATbAsd…)?
- No. It was never a FAST buy (no 2× in 1/3/5 min inside $40K–$1M), so no FAST card can see it. Bought twice by VOL100K only: 1579 at 04:57 ($811K, high 3.2×, 20% stop +3.7%, 30% -10.0%) and 1972 at 16:54 ($1.87M, high 1.32×, 20% +0.4%, 30% -14.1%).
- Rules on its figures anyway: 1579 fails all four (bundlers 72.9%; holders +75% in 5 min fails QUIET). 1972: ACTIVE would pass (bundlers 7.7%, top 10 3.5%, Jupiter 5-min $97.9K = 41% of the hour's $238K, answered in time); FLOW/SPEED can't judge (no doubling time); QUIET fails ($238K traded in the hour). Even ACTIVE's pass would have been -14% on its 30% stop.
