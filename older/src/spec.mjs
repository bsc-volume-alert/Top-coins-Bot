// spec.mjs — the FROZEN rule constants for the older-coin paper project (older-1, 20 Nov 2026 UK).
// Every number a rule depends on lives here and nowhere else. Changing one is a new spec version (SPEC_VER), never a silent edit.
// The written specification that matches this code: older/docs/SPEC.md.
export const SPEC_VER = "older-11"; // 25 Nov 2026 (owner's decisions 24–25 Nov): NOTHING changes for a run that sets none of the new settings — it decides exactly as older-10 did. New, each switched on per run (main.mjs): the run's book list (OLDER_BOOKS; + VOL100K and DIP15K), the owner's gates on one provider reading per buy signal (OLDER_GATES), and the youngest age at which the 8-hour books are evaluated (OLDER_MIN_AGE_H). See the older-11 sections at the end of this file.
// older-10: 24 Nov 2026 (ninth review, Codex on the full export): EXECUTION TRUST only, no strategy number changed — (A) a coin whose token program / Token-2022 extensions have not been read from the chain is not entered on EITHER method (was: sampled coins only), the mint-account reader serves live coins and runs without the sampled adapter, and a pending live buy is checked again at the fill; (B) FEED_MAX_LAG_S: no signal and no pricing while the stream runs more than 5 s behind the chain or its delay is unknown. Rules, thresholds, stops, exits: unchanged.
// older-9: 22 Nov 2026 17:40 UK: + BUYING AGAIN (owner's decision) — a book that has bought a coin may buy it again, on any stop on which it no longer holds it (see REBUY below). The first buy per book, coin and age group is unchanged.
// older-8: 21 Nov 2026 21:15 UK: + eight any-age books (owner's decision): VOL300K / VOL500K (5-minute volume, with and without a price-up condition, $40K–$2M) and RUG450 / RUG950 (80% below a peak, bought at the level and on a 30% bounce); evaluated from migration on, incl. the first 8 hours (age group A0). 29 families, 1,240 rows. Previous: older-7 // 21 Nov 2026 16:40 UK: + HH-BREAK-4H (owner's decision: HH-BREAK's buys, sold at 4 hours if still open; 21 families, 840 rows; the existing HH-BREAK buys are carried into it, sales past 4 h estimated from minute bars and marked). Previous: older-6 // 21 Nov 2026 16:00 UK: + HH30-5M, HH30-10M, HH15-5M (owner's decision: faster volume breakouts, no dollar floor; 20 families, 800 comparison rows). Previous: older-5 // 21 Nov 2026 (afternoon): + a 60% trailing stop (owner's decision; 5 stops, 680 comparison rows) and website-only stake views. Previous: older-4 // 21 Nov 2026: + FAST-10M, FAST-30M, FAST150-10M (owner's decision: fill the gap between the 5-minute and the 4-hour books); SECOND-WAVE seeds unchanged (1/3/5-minute doubles only). Previous: older-3 // 20 Nov 2026 pm: Solana-wide scope (launchpad/exchange-neutral), HH-BREAK completed-minute windows, SECOND-WAVE across age boundaries. Previous: older-2 // 20 Nov 2026: + FAST, FAST150, SECOND-WAVE, scale-out policy, 90-day ceiling, scheduled-time fills (owner + ChatGPT consensus round)

// OLD BOT PAUSED (owner 6 Dec 2026 13:15 UK: "I'm not going to use this 5, 10, 15, 20-minute chart anymore… let's save the Helius points"):
// true = no pool feed (Helius stream), no new-coin looks / measurements / discovery / runners watch, so no new paper buys and no new
// CONFIRM cards. The website, the live wallet (held coins priced on Jupiter every 2 s, their trails and the SELL buttons) and the data stay.
// false = everything as before.
export const OLD_BOT_PAUSED = true;
export const STAKE_SOL = 0.2;                 // paper stake per entry
export const TX_COST_SOL = 0.0005;            // declared network/priority cost per transaction side (assumption, not measured for this project)
export const BAND_LO_USD = 40_000, BAND_HI_USD = 1_000_000; // entry market-cap band, inclusive lo, inclusive hi
export const MIN_AGE_S = 8 * 3600;            // since TOKEN creation (not pool creation)

// Age groups: [id, from (incl), to (excl)] in seconds of token age. A4 ends at 90 days (entry ceiling; open positions are not closed by it).
export const AGES = [["A1", 8 * 3600, 16 * 3600], ["A2", 16 * 3600, 24 * 3600], ["A3", 24 * 3600, 36 * 3600], ["A4", 36 * 3600, 90 * 86400]];
export const ageGroupOf = (ageS) => { for (const [id, a, b] of AGES) if (ageS >= a && ageS < b) return id; return null; };
export const ageStartOf = (id) => AGES.find((g) => g[0] === id)[1];
// A0 = from migration to 8 hours old. Only the ANY-AGE books (older-8) are evaluated there; every other book still starts at 8 h.
export const AGE_YOUNG = ["A0", 0, MIN_AGE_S], ALL_AGES = [AGE_YOUNG, ...AGES];
export const ageGroupAny = (ageS) => (ageS >= 0 && ageS < MIN_AGE_S ? "A0" : ageGroupOf(ageS));

export const STOPS = [0.20, 0.25, 0.30, 0.40, 0.50, 0.60, 0.65, 0.70]; /* 65% and 70% added 26 Nov 2026 11:18 UK (owner, after Elonmas was sold by the 60% stop on a 62% fall from its high and then ran to 8x: "add a 65 and 70% stop loss… just to see") */ // trailing stops on after-cost liquidation value (60% added in older-5; 50% added 26 Nov 2026 07:01 UK, owner: "Just do the 50%" — he asked for 10% and 50%, and dropped 10% after seeing that the price is typically 5–9% past a stop when it is noticed). A stop added later exists only on buys made after it: older buys keep the rows they were opened with, and the page counts that stop from its own start (store.since).
// STAKE VIEWS (website only, never a decision input): the page can re-price every pool-priced trade at these stakes from the pool
// reserves saved at its buy, its half-sale and its exit. The paper trade itself is always STAKE_SOL.
export const STAKE_VIEWS = [0.2, 0.5, 1, 2, 5];
export const MAX_HOLD_S = 24 * 3600;          // from the simulated FILL
export const BUY_DELAY_MS = 1000;             // buy scheduled 1 s after the signal
export const SELL_DELAY_MS = 700;             // sell scheduled 0.7 s after an exit trigger
export const BUY_PRICING_TIMEOUT_S = 5;       // no trustworthy pool state within 5 s after the scheduled buy → pricing/data timeout, entry cancelled (NOT "untradeable")
// THE VOLUME TEST (owner's go 27 Nov 2026 20:31 UK: "let's add these books and see what happens. Start fresh… do a different colour, maybe purple, so we
// know that they are one group… reset everything on that"). CARDS, NOT BOOKS: the three volume books go on buying exactly as before; each card is a
// selection of THEIR buys made from this moment on (earlier buys stay in the books and in the notes, never deleted, and are not shown on these cards).
// The definitions were frozen with a second opinion on 27 Nov (reports/books/OLDER.md) and must not be tuned on the buys they are judged on:
//   clean   = at least buyers_min different buyers in the 5 minutes (own feed) AND cap >= cap_ath_min x the provider's all-time-high cap
//   CONTROL = clean AND holders up more than growth_min % in 5 minutes (Jupiter) AND 1-hour volume / 1-hour trades over $per_trade_min — judged on t40
//   BARE    = CONTROL whose reading (in time) shows bundlers and snipers under 3%, fees under 3 SOL, top 10 at 24%+ — judged on h40
//   OPER    = CONTROL whose reading (in time) shows bundlers and snipers both 40%+ — judged on t20 (t25 beside it)
//   REST    = clean, not CONTROL — the group expected to keep losing, judged on t20
//   ADAPTIVE (a line on CONTROL, not a card): BARE on h40, every other CONTROL buy on t20
// A reading that is missing or late makes the type UNKNOWN (20% stop in ADAPTIVE), kept apart from a genuine NEITHER. A buy whose buyers, all-time
// high, holder growth or trade size was not recorded is UNCLASSED and sits on no card (counted on CONTROL). Decision at about 200 CONTROL buys; 30 / 60 /
// 100 are looks only. BARE with no new buy: warning at 24 h, dormant at 48 h, retired from expectations at 72 h (its records stay).
export const VOLG = { t: 1795811460, since: "27 Nov, 20:31", books: ["VOL100K", "VOL300K", "VOL500K"], buyers_min: 200, cap_ath_min: 0.15, growth_min: 70, per_trade_min: 72,
  bare: { bund_max: 0.03, snip_max: 0.03, fees_max: 3, top10_min: 0.24 }, oper: { bund_min: 0.40, snip_min: 0.40 },
  exits: { t20: ["trail", 0.20], t25: ["trail", 0.25], t40: ["trail", 0.40], h40: ["scale", 0.40] },
  cards: { "VOL-CONTROL": "t40", "VOL-BARE": "h40", "VOL-OPER": "t20", "VOL-REST": "t20" }, checkpoints: [30, 60, 100, 200], bare_last_before: 1795800710, bare_quiet_h: [24, 48, 72],
  hide_books: true }; // hide_books (owner, 27 Nov 20:50 UK): while the test's cards are shown, the three volume books are not cards of their own — they go on buying exactly as before (the test is made of their buys) and nothing is deleted
// THE FAST EXPERIMENTS (second opinion, 28 Nov 2026 16:02 UK; owner's go 16:25 UK: "Why don't we do all four?… Let's go for it"). Four FIXED
// rules over the buys of FAST-1M / FAST-3M / FAST-5M — selections of buys those books make anyway: nothing extra is bought, the books are unchanged.
// One buy per coin: each coin's FIRST qualifying buy (later buys of the same coin are never counted). Each rule uses only figures in hand by the
// time of the buy: the provider reading only if it arrived in time (gate.timely); Jupiter's snapshot only if it was ANSWERED by the moment of the
// fill (snap.t <= fill.t); a figure not recorded or late is UNKNOWN, never zero — a rule with an unknown figure counts the buy as "not known in
// time" (not bought by the rule), unless a known figure already fails it. Fitted on the 58 FAST buys up to fit_t (09:39 UK); every buy after
// that is new to the rules. Volumes in ACTIVE are both Jupiter's (5 minutes and 1 hour, the same answer), so the ratio is like with like.
// THE HIT50-NOW RISK SPLIT (owner's word 29 Nov 2026 03:40 UK, after two second opinions): HIT50-NOW's buys shown as three cards by the risk read
// at the buy — every coin is still bought ("never miss a runner"); the HIT50-NOW card itself is not shown while they are (its total is the three
// added together). normal: under 2,500 sells in the coin's last hour AND top 10 holders under 35%; risky: one of the two, or a figure unknown;
// danger: 5,000+ sells, or both. History to 29 Nov 01:49 (247 buys, 20% trail, 0.5 SOL): normal 154 buys −0.64 SOL (3 rugs, 18 runners ≥3×),
// risky 37 −4.26 (7, 5), danger 56 −16.59 (26 rugs, 5 runners, 3 won). The lines were drawn on that history: only buys from t on test them.
// PAUSED BOOKS (owner 29 Nov 2026 06:46 UK: "I'm not trading… pause the big losses… put a P sign next to it… to reanalyse… so we can get a more
// profitable strategy on these different books"): these books make NO new buy from now on; their cards, records and open buys stay (open buys are
// still sold by their rules). Undo = take a book out of the list. Last 6 h (wallet, 06:42): FARM-90K −2.82, VOL100K −1.87, RUG450 −0.34; whole run
// VOL100K −14.50 and RUG450 −8.13 (both halves negative), FARM-90K −1.13 (+1.93 in the second half — a book for when he trades).
// 29 Nov 23:36 UK (owner: "pause… but keep the data running… we're going to clarify those and add them on slowly"): the four delayed HIT books (worse than
// HIT50/100-NOW on the same coins; add no coin with the screen), RUG950, VOL300K, VOL500K, FAST-1M/3M/5M, WAIT5-UP and CONFIRM-15/20/30 join them.
export const PAUSED = { t: 1795934824, since: "29 Nov, 06:47", books: ["FARM-90K", "VOL100K", "RUG450", "HIT50-5M", "HIT50-10M", "HIT100-5M", "HIT100-10M", "RUG950", "VOL300K", "VOL500K", "FAST-1M", "WAIT5-UP", "CONFIRM-15", "CONFIRM-20", "CONFIRM-30", "NEW5M-FEE"],
  when: { "HIT50-5M": "29 Nov, 23:40", "HIT50-10M": "29 Nov, 23:40", "HIT100-5M": "29 Nov, 23:40", "HIT100-10M": "29 Nov, 23:40", RUG950: "29 Nov, 23:40", VOL300K: "29 Nov, 23:40", VOL500K: "29 Nov, 23:40", "FAST-1M": "29 Nov, 23:40", "WAIT5-UP": "29 Nov, 23:40", "CONFIRM-15": "29 Nov, 23:40", "CONFIRM-20": "29 Nov, 23:40", "CONFIRM-30": "29 Nov, 23:40", "NEW5M-FEE": "30 Nov, 12:10" } };
// THE HIT SCREEN (owner 29 Nov 2026 23:11–23:36 UK, after ChatGPT's check; GMGN's reading at the buy). History to 29 Nov 06:06 (0.5 SOL, half at 2× + 20%):
// HIT50-NOW NORMAL + top 10 ≥14%: 92 buys +1.26 SOL (halves +0.05 / +1.21), 18 runners ≥3×, 0 rugs — without its best three −1.09 (not proven).
// HIT50/100-NOW trading screen + top 10 ≥14%: 123 buys +0.62, 22 runners, 1 rug (14% is the best line: 12% / 16% / 18% give −0.08 / −0.43 / −0.01).
//   SLEEP        HIT50-NOW, BACK50, BACK100: sells in the last hour under 2,500 AND top 10 from 14% to under 35%.
//   SURF/TRENCH  HIT50-NOW, HIT100-NOW: sells under 2,500 AND top 10 at least 14% AND (top 10 under 35% OR phishing under 9%).
// 1 Dec 2026 00:33 UK (owner: "don't want these risky coins", after ELBOCA: top 10 57%, phishing 0.05%, bought in TRENCH): the phishing exception is REMOVED —
// top 10 must be 14% to under 35% in every mode (on the 407-buy history it added ~8 coins: 3 rugs, 2 runners, about −1.1 SOL). phish_max is kept only as a record.
// REMOVED FROM THE PAGE (owner 30 Nov 2026 12:09 UK: "remove them all… let's not have too many books for no reason"): the follow-up books and their
// views are not shown and make no new buy (all in PAUSED above). Nothing is deleted: their buys stay in the database and in
// reports/books/exports/FOLLOW_books_buys.csv. Why: 21 follow-up runners were all bought first, cheaper, by NEW-5M/10M/20M (live); on the same 168
// coins waiting cost ~12–14 SOL; two independent searches (Claude, ChatGPT 554,557 masks) found no rule that holds on later coins. Undo = empty the list.
export const REMOVED = { since: "30 Nov, 12:10", cards: ["CONFIRM-15", "CONFIRM-20", "CONFIRM-30", "WAIT5-UP", "NEW5M-FEE", "CONFIRM-15-FEE1", "CONFIRM-20-FEE1", "CONFIRM-30-FEE1", "FARM-90K",
  /* 30 Nov 12:58 UK (owner: "remove all these lot completely… remove rug 450 as well"; VOL100K analysis exports/VOL100K_research_3011.txt: no profitable rule) */ "VOL100K", "VOL300K", "VOL500K", "VOL-CONTROL", "VOL-BARE", "VOL-OPER", "VOL-REST", "HIT50-5M", "HIT50-10M", "HIT100-5M", "HIT100-10M", "RUG950", "RUG450",
  /* 30 Nov 13:19 UK: FAST-1M (no unique runner; the owner's hand sales on it lost) */ "FAST-1M",
  /* 30 Nov 21:00 UK (views review exports/VIEWS_review_3011.txt; ChatGPT build plan step 5, owner's go 20:36): views that did not hold up — page only, buying untouched */ "20M-FEE1", "5M-LOWCONC", "5M-LOWCONC-SNIP", "BUNDLED-RUNNER", "5M-FEE107", "5M-FEE100", "HIT50-NOW-FEE2", "HIT-ALL-FEE2", "TOP10-16-20", "LIQUID-SMALLCAP",
  /* 30 Nov 21:21 UK (owner: risky/danger "super risky"; review in OLDER.md: 124 buys, 49 rugs, −22.11 SOL, 1 unique runner; NORMAL = HIT50-NOW since the screen; HIT50-ALL covers every signal from now) */ "HIT50-NORMAL", "HIT50-RISKY", "HIT50-DANGER"] }; // FARM-90K added 30 Nov 12:49 UK (owner: "remove, obviously we don't need farm 90k"; its profitable part under $21K is FARM-21K)
// TRENCH ONLY (owner 30 Nov 2026 12:49 UK "keep the other one in trench mode for now"): these books buy only while the mode is TRENCH; a buy already held keeps its own sale rules in every mode
// + FAST-3M / FAST-5M (owner 30 Nov 13:19 UK "add them to the trench"; exports/FAST_research_3011.txt: 4 runners no live book bought, losers on the rules' sales) — un-paused, buy only in TRENCH
export const TRENCH_ONLY = []; // owner 2 Dec 14:30 UK: every remaining book buys in every mode — the modes differ only in how the wallet sells
// PAPER ONLY (owner 2 Dec 14:30 UK: "Farm 21, we'll just not use it anymore. Let's put it in the paper trade"): a buy made by these books
// alone is a research buy — on paper only, never the wallet, never live. A coin another wallet book also buys stays that book's wallet buy.
export const PAPER_ONLY = ["FARM-21K", "COMEBACK"]; // COMEBACK: paper only from its start (owner 3 Dec 00:58 UK)
export const HITSCREEN = { sells: 2500, top10_min: 0.14, top10_max: 0.35, phish_max: 0.09, sleep_books: ["HIT50-NOW", "HIT100-NOW"] /* owner 2 Dec 14:30 UK: the same screen in every mode (was HIT50-NOW, BACK50, BACK100 in SLEEP) */, trade_books: ["HIT50-NOW", "HIT100-NOW"], since: "29 Nov, 23:40",
  /* BUNDLERS 10% TO UNDER 30% (owner 2 Dec 19:21 UK: "the bundle should be between 10 and 30%"), HIT50-NOW only, every mode. Paper since 26 Nov inside the screen: 79 buys +6.8% under SLEEP (halves +14.7 / +2.4; without the best three +0.03 SOL) vs the screen alone 253 −2.2%; real HIT50 buys it keeps 26 at −0.083 SOL vs 48 removed at −0.306. Picked on the same data — a forward test, not proven. */
  bund_min: 0.10, bund_max: 0.35, bund_books: ["HIT50-NOW"] }; // 5 Dec 01:34 UK: under 35% (P=NIS, 34.0%, refused at $51.6K, then went 25×)
// SAFE / DEGEN — the owner's switch at the top of the page (29 Nov 2026 07:27 UK: "the website to press safe and it's safe mode… safe mode and
// degen mode… make it a bit fun right at the top"). Only NEW BUYS change; selling, stakes (0.5 SOL), records and every card stay as they are.
//   DEGEN = the run as before (every running book buys).
//   SAFE  = for when he is asleep / away: HIT50-NOW buys only NORMAL coins (GMGN's last-hour sells below 2,500 AND top 10 below 35%, both
//           known in time — the same class as the later reading on 261 of 262 buys), and the later / follow-up books make no new buy
//           (they mostly buy coins another book turned down or already bought, which is how DANGER coins came back in). History
//           (wallet, half at 2× + 20%): NEW + HIT50-NOW NORMAL ≈ −8.5 SOL over the run at 0.5 vs ≈ −29 for every running book — smaller, not break-even.
// The chosen mode and every switch (with the time) are kept in <OLDER_OUT>/mode.json, so a restart keeps it.
// THREE MODES (owner 29 Nov 2026 16:12–16:15 UK: "sleep mode… surf… trench… when I'm trenching, I don't need to take the 20% trailing stop loss,
// and I don't need to take the half… the moment you change it, the conditions change"): SLEEP = the old SAFE, SURF = the old DEGEN, TRENCH = he is
// trading by hand. Buying: SLEEP as below; SURF and TRENCH every running book. Selling (the WALLET row, policy "mode", see book.mjs): SLEEP and
// SURF = half at 2×, the rest on a 20% trailing stop; TRENCH = no automatic sale except a rug guard (TRENCH_GUARD below the row's high). Leaving
// TRENCH: the 20% stop (and half at 2×) take over from that moment — the high starts again from the price then. Old names are read as the new.
// CONFIRM (owner 2 Dec 2026 23:00–23:55 UK): a 4th mode on the page. The paper side runs exactly as SLEEP; the WALLET never buys by itself —
// every wallet buy signal becomes a card (BUY / SKIP, expires after wait_s = SKIP). BUY gets a fresh quote; a market cap moved ask_move or more
// since the signal asks "still buy?" first. A coin bought this way sells on its OWN stop, measured from the real buy: a trail (default 40%,
// buttons 25 / 40 / 50, or off), "half at 2×" on or off, his sell 50% / 100% buttons, and the 24-hour limit.
// trail: null since 3 Dec 14:10 UK (owner: "I don't like the stop loss at all. Remove that stop loss. If I want a stop loss, I can add it") —
// a coin bought from a card or the buy-back button has NO automatic stop; the 25 / 40 / 50 buttons add one. The 24-hour sale stays.
// trail: 0.40 again from 3 Dec 18:15 UK (owner, after QCOIN / qSHIT / qDog rugged with no stop: "if we had to stop, I'm happy to do that").
// trail: 0.70 from 3 Dec 19:11 UK (owner: "put a 70% trading stop loss… I'm missing out on a few good runners… just do it"; paper data shown
// him first: t70 averaged −48% on the card books against −20% for t40). 60% and 70% buttons added.
export const CONFIRM_MODE = { wait_s: 180, ask_move: 0.40, trail: 0.70, trails: [0.25, 0.40, 0.50, 0.60, 0.70], half_x: 2, max_hold_s: 24 * 3600, poll_ms: 2000 /* owner 5 Dec 18:45 UK: "price refreshed every 2 seconds" (was 3 s) — one Jupiter price call for all held coins */, follow_s: 1260, rug_low: 0.3 };
export const MODE_OLD = { safe: "sleep", degen: "surf" }, TRENCH_GUARD = 0.6, MODE_STOP = 0.2, SURF_STOP = 0.6; /* owner 2 Dec 14:01 UK: SURF trails 60% (was 50%); TRENCH sells nothing automatically — the rug guard is gone */ // SURF_STOP (owner 1 Dec 16:02 UK): in SURF every wallet buy trails 50% (half at 2× kept) — he trades actively by hand in SURF; SLEEP stays 20%
// SURF WIDER (owner 29 Nov 2026 23:47 UK "go"): in SURF the wallet row of a HIT50-NOW / HIT100-NOW / BACK buy trails 30% (half at 2× kept); a buy
// a NEW book shares stays at 20%. History to 29 Nov 06:06, screened HIT buys (123): half at 2× + 20% +0.62 SOL, + 30% +0.72, + 25% −0.99, + 40% −6.14;
// the NEW books' wallet buys (410): + 20% −7.48, + 30% −19.17 — so the NEW books stay at 20%. SLEEP stays 20%; TRENCH stays the rug guard.
export const SURF_WIDE = { stop: 0.3, books: ["HIT50-NOW", "HIT100-NOW", "BACK50", "BACK100", "HIT50-ALL"] }; // HIT50-ALL: its research buys sell like HIT50-NOW
export const MODES = { modes: ["sleep", "surf", "trench"], start: "surf", safe_off: ["HIT50-5M", "HIT50-10M", "HIT100-5M", "HIT100-10M", "CONFIRM-15", "CONFIRM-20", "CONFIRM-30", "WAIT5-UP", "FAST-1M", "VOL300K", "VOL500K", "RUG950"] /* owner 2 Dec 14:30 UK: HIT100-NOW, FAST-3M and FAST-5M now buy in SLEEP too */ };
export const H50SPLIT = { t: 1795923840, since: "29 Nov, 03:44", book: "HIT50-NOW", sells: 2500, danger_sells: 5000, top10: 0.35,
  exits: { t20: ["trail", 0.20], h30: ["scale", 0.30] }, cards: { "HIT50-NORMAL": "normal", "HIT50-RISKY": "risky", "HIT50-DANGER": "danger" } };
export const FASTX = { fit_t: 1795858800, fit: "28 Nov, 09:40", books: ["FAST-1M", "FAST-3M", "FAST-5M"],
  exits: { t20: ["trail", 0.20], t30: ["trail", 0.30] }, cards: { "FAST-FLOW": "t30", "FAST-SPEED": "t30", "FAST-ACTIVE": "t30", "FAST-QUIET": "t20" },
  flow: { bund_max: 0.10, move_max_s: 240, b1_share_max: 0.6 }, speed: { bund_max: 0.10, top10_max: 0.26, move_max_s: 240 },
  active: { bund_max: 0.10, top10_max: 0.35, v5_share_min: 0.10 }, quiet: { fees_max: 35, hc5_max: 5, vol1h_max: 100000 } };
export const NO_ROUTE_RUN = 10, NO_ROUTE_EVERY_S = 30;
// LIVE LIQUIDITY BESIDE EVERY OPEN POSITION (owner 27 Nov 2026 23:53 UK: "we need to have the live liquidity, because the moment they
// take liquidity out, the coin dumps… so I can sell if I need to"). Display only: no rule reads it. A pool-priced position's figure is
// the pool itself (2 × its SOL side), at every trade, at no cost. A quote-priced position's figure is Jupiter's own liquidity figure
// for the coin: ONE price request for up to 50 held coins every LIQ_EVERY_S seconds (1 credit each: 720 credits an hour at 5 s).
// LIQ_WARN / LIQ_BAD: how far below the figure at the buy the page turns it amber / red.
// WRITE-OFF (owner 28 Nov 2026 01:10 UK: Democat — "I tried to sell it, but liquidity had already gone… it rugged… we lost the money on it"): a buy
// priced from routed quotes that has had NO sale price for WRITE_OFF_MIN_S can be closed by the owner as a total loss (book.mjs, writeOff).
// A position that still has a sale price is sold, never written off.
export const WRITE_OFF_MIN_S = 600;
// A POOL-PRICED buy (HIT / RUG / FAST / VOL / FARM…) is priced by every trade in its pool; a drained or dead pool has no trades, so a sale order
// waits for ever (owner 29 Nov 2026 12:54 UK: three such sales, 4.6–11 h without a trade, "the cross doesn't work"). Such a buy can be written
// off too, but only after an HOUR without any trade in its pool — never a coin that is merely quiet for a few minutes.
export const WRITE_OFF_POOL_MIN_S = 3600;
// BANNED NAMES (bans.mjs; owner 28 Nov 2026 02:06 UK): his own list, by his hand only. BAN_MAX names at most; the last BAN_KEEP coins a ban kept out are listed.
export const BAN_MAX = 200, BAN_KEEP = 40;
export const LIQ_EVERY_S = 5, LIQ_WARN = 0.2, LIQ_BAD = 0.5; // a held position answered "no route" this many times in a row is asked about only this often (polled.mjs) — never dropped
export const SELL_UNRESOLVED_S = 24 * 3600;   // a triggered sale that cannot be priced for 24 h is shown as unresolved exposure (never silently closed)

// ───────── NEW-COIN BOOKS (owner 25 Nov 2026, 16:07, 16:10 and 18:37 UK) — off unless a run switches them on (main.mjs, OLDER_NEWCOINS=1) ─────────
// A coin is measured ONCE at each of two ages, counted from its creation, and paper-bought there if every one of that age's
// rules holds. Any launchpad the provider's "new coins" list shows (in practice mostly pump.fun coins still on their launch curve).
//   at_s         the age of the measurement, seconds from creation
//   mc_min_usd   market cap OVER this                       (Jupiter token data, read at the measurement)
//   holders_min  holders OVER this                          (Jupiter)
//   vol_min_usd  bought + sold since creation AT LEAST this (Jupiter: the 1-hour statistics, which for a coin minutes old is its whole life)
//   fees_min_sol total fees AT LEAST this, in SOL           (GMGN token info — the only source of fees)
//   top10        top 10 holders inside this range, inclusive (GMGN token info, the figure the owner's other checks use)
//                16–30% since 27 Nov 2026 14:15 UK (owner: "the top 10 should be 16% and above for all analysis … otherwise we're
//                missing runners") — it was 20–30%. Of 100 checks refused by that floor alone, 19 were of coins that went on to
//                $100K, every one with a top 10 of 16.1–19.9%. A buy made inside 16–20% is one the old floor refused: the page
//                shows those buys as their own view (page.mjs VIEWS) so it can be seen whether they earn or lose.
// GMGN is asked only for a coin that has already passed market cap, holders and volume (its allowance is small). The coin's real
// age is checked on GMGN's creation time when it gives one. No reading, or a reading that fails: not bought, and counted as such.
// Bought and sold on ROUTED QUOTES for the exact 0.2 SOL size (a launch curve is not on the pool feed): the ordinary 1 s buy
// delay, the five trailing stops under both exit policies, the 24-hour limit — and the owner's own sell button. There is NO
// forced sale at 45 minutes (owner 16:10: "we don't have to come out because we've got an automatic sell button").
// One buy per book and coin (each age is measured once). A0 is their only age group.
export const NEW_COIN = [
  { family: "NEW-5M", at_s: 300, mc_min_usd: 10_000, holders_min: 100, vol_min_usd: 30_000, fees_min_sol: 2, top10: [0.16, 0.30] },   // holders: 150 at 16:07, changed to 100 by the owner at 18:37
  { family: "NEW-10M", at_s: 600, mc_min_usd: 10_000, holders_min: 150, vol_min_usd: 50_000, fees_min_sol: 3.5, top10: [0.16, 0.30] }, // "fees around 3.5" → at least 3.5; top holders taken as the 5-minute book's 20–30%
  // 15 and 20 minutes (owner 25 Nov 2026 23:32 UK, after a coin that first crossed $10K at ~15 minutes was missed): "volume about 100K,
  // fees 5 SOL, top 10 keep it at 20 to 30, holders 200 … four separate books for now". The same numbers at both ages; market cap over
  // $10K as in the other two (he did not restate it).
  { family: "NEW-15M", at_s: 900, mc_min_usd: 10_000, holders_min: 200, vol_min_usd: 100_000, fees_min_sol: 5, top10: [0.16, 0.30] },
  { family: "NEW-20M", at_s: 1200, mc_min_usd: 10_000, holders_min: 200, vol_min_usd: 100_000, fees_min_sol: 5, top10: [0.16, 0.30] },
];
// THE COMBINED VIEW (owner 23:27–23:32: "one combined … a separate calculation, so we can work out where the money is"): NOT a
// book and not extra trades — on the site, each coin's FIRST filled buy by any of the new-coin books, i.e. what one book that
// buys a coin once, at the first age it passes, would have made; every row says which age bought it.
export const NEW_ALL = "NEW-COMBINED";
// NEW-5M-EASY (owner 3 Dec 2026 13:46 UK: "conditions are a bit lower at the moment, slower… volume 20K, market cap 9K, fees 1.5… 5-minute
// easy"): the 5-minute look with lower bars; holders and top 10 as NEW-5M. A coin that passes NEW-5M too is bought once (first buy wins).
// Kept OUT of NEW_COIN (whose four books the tests pin) and handed to the new-coin module with them by main.mjs (NEW_RULES).
// 14:05 UK (owner): "8K market cap and holders over 85" (was $9K and over 100).
export const NEW_EASY = { family: "NEW-5M-EASY", at_s: 300, mc_min_usd: 8_000, holders_min: 85, vol_min_usd: 20_000, fees_min_sol: 1.5, top10: [0.16, 0.30] };
// MID15-30 (owner 4 Dec 2026 12:28 UK: "a coin that is over 15 minutes old but under 30 minutes old, with a market cap between 15 and 30k… a buy
// alert… we can buy and choose to buy"): looks at 15, 20, 25 and 30 minutes; the first look with the market cap $15K–$30K is a card. No holder,
// volume, fee or top-10 rule — an alert; the card shows every reading. One card per coin.
export const MID = { family: "MID15-30", mc_min_usd: 15_000, mc_max_usd: 30_000 };
const MID_RULES = [900, 1200, 1500, 1800].map((at) => ({ family: MID.family, key: MID.family + "@" + at / 60, at_s: at, mc_min_usd: MID.mc_min_usd - 0.01, mc_max_usd: MID.mc_max_usd, holders_min: -1, vol_min_usd: 0, fees_min_sol: 5, top10: [0.14, 0.30], bund_max: 0.30, ins: [0, 0.03], holders_max: 2500, no_pre: true })); // 13:56 UK: GMGN top 10 14-30%, bundlers under 30%, insiders 0-3%, holders under 2,500; 13:59 UK: fees at least 5 SOL
// TWEET-20K (owner 4 Dec 2026 18:56–18:58 UK: "if there's a tweet that's linked to Alon or anybody that's big in Twitter… over 20k followers…
// any coin… I can always confirm the buy"): at the 5, 10, 15 and 20-minute looks, any coin whose Twitter link (the tweet's author, or the account
// it quotes, reposts or replies to, or the coin's own account) or a tweet of its contract address comes from an account with 20,000+ followers →
// a card naming the account and its followers. No market-cap, holder, volume, fee or top-10 rule. One card per coin.
export const TWEET = { family: "TWEET-20K", min_followers: 20_000 };
const TWEET_RULES = [300, 600, 900, 1200].map((at) => ({ family: TWEET.family, key: TWEET.family + "@" + at / 60, at_s: at, mc_min_usd: 8000, holders_min: 100, holders_max: 2500, vol_min_usd: 0, fees_min_sol: 2, top10: [0.14, 0.30], bund_max: 0.40, ins: [0, 0.07], no_pre: true, tweet_min: TWEET.min_followers }));
// 19:14 UK the same day ("I'm getting a lot of Twitter 20k [cards]"): GMGN top 10 14–30%, bundlers under 35%, insiders under 7%, holders over 100 and under 2,500, fees at least 2 SOL (the 5-minute book's holders and fees). 20:25 UK: bundlers under 40% (P=BQP, @MartinShkreli 639K, had 38.6% at 5 min).
export const NEW_RULES = [NEW_COIN[0], NEW_EASY, ...NEW_COIN.slice(1), ...MID_RULES, ...TWEET_RULES];
export const NEW_BOOKS = [...new Set(NEW_RULES.map((x) => x.family))];
export const TOP10_OLD_FLOOR = 0.20;   // the floor until 27 Nov 2026 14:15 UK (display only: which buys the old rule would have refused)
// THE FOLLOW-UP BOOKS (owner 27 Nov 2026 12:37 UK: "our usual look and then wait 5 minutes, and if the price goes up, we buy. If the
// price goes down, we don't buy … let's go ahead and see how they do"; 14:15 UK: "Yes, 100%. Add those"). Paper books of their own,
// off unless a run lists them. They buy NOTHING at a look: a look that passes (one of the four new-coin books bought there — that
// buy is "the look's own buy") only STARTS them, and each then decides for itself, once, on what the coin does next.
//   CONFIRM-15 / -20 / -30  bought at the first routine valuation that shows the look's own buy worth 1.15× / 1.20× / 1.30× what
//                           it cost (its 20%-trailing row, valued by real sell quotes every few seconds) — never if that row is
//                           sold first, i.e. the coin fell 20% from its high before rising that far. This is the rule measured
//                           on the first 300 buys (27 Nov: 125 of them never rose 5% and lost about 25% each); there the price
//                           paid was ASSUMED (6% over the trigger). Here the buy is priced like every new-coin buy — a real
//                           routed quote for 0.2 SOL asked a second after the trigger — so what it really costs is measured:
//                           each buy records the look's own buy price beside its own.
//   WAIT5-UP                judged once, WAIT seconds after the look: one reading of the provider's price; bought if it is higher
//                           than the price at the look, never if it is the same or lower.
// One buy per book and coin (the first look that leads to one). A0 only. The fees, top 10, bundler, sniper and phishing figures
// on such a buy are the LOOK's reading (GMGN is not asked again); the provider's cap, holders and volume a second after the buy
// are on it like on every buy (entry.snap). [family, value of the look's own buy ÷ cost] · [family, wait seconds]
export const CONFIRM = [["CONFIRM-15", 1.15], ["CONFIRM-20", 1.20], ["CONFIRM-30", 1.30]], CONFIRM_STOP = 0.20;
export const WAIT_UP = [["WAIT5-UP", 300]];
// NEW5M-FEE (owner 30 Nov 2026 00:44 UK "add it on… add it to the sleep mode"; research 29 Nov 23:59, frozen cohort ids ≤2940): a follow-up of NEW-5M
// only. When NEW-5M buys, it waits for Jupiter's 1-hour statistics (the snapshot taken at that buy) and buys — a fresh routed quote, like every
// follow-up — only if GMGN's total fees at the look are at least FEE_PER_10K.min SOL per $10,000 of that 1-hour volume (buy + sell). Never waits more
// than FEE_PER_10K.wait_s. History (first NEW buy per coin, h20, 0.5 SOL): ≥1.07 124 coins +4.30 (halves +2.04/+2.25, without best 3 +1.10) vs <1.07
// 179 −10.61; before the 27 Nov rule change 73 +4.00 vs 127 −6.12; NEW-5M buys ≥1.07 108 +3.53. Paper test: review at 100 coins, decide at 200.
export const FEE_PER_10K = { book: "NEW5M-FEE", look: "NEW-5M", min: 1.07, wait_s: 30 };
export const FOLLOW_BOOKS = [...CONFIRM.map((x) => x[0]), ...WAIT_UP.map((x) => x[0]), FEE_PER_10K.book], FOLLOW_EVERY_S = 1;
// FARM-90K (owner 27 Nov 2026 14:36 UK: "make another book and include all the rug tokens… buy as early as possible and sell at 90k
// or 100k… try to get a 3x on each"; 16:18 UK: "Yes, do all three"). A paper book of its own, off unless a run lists it.
//   WHY       of the first 65 coins that reached $100K, 45 were rugs by his own list, and most of those show one shape at the
//             5–20-minute looks: about 2,000 holders on almost no volume (wallets handed out, not buyers). In the last 8.3 hours
//             27 coins showed it and 6 reached $100K (22%) — from $14–15K (6× at a $90K sale) and $33–37K (2.4–2.7×).
//             What the other 21 lose has never been measured: the other books refuse these coins (volume, fees). This book
//             exists to measure exactly that. Break-even on those figures: the 21 may lose about 68% each on average.
//   BUYS      at the FIRST of the four looks where the coin has `holders` (inclusive) holders, has traded UNDER vol_max_usd since
//             it was created, and is worth more than mc[0] and less than mc[1] (above that a $90K sale is under 2×) — Jupiter's
//             figures at the look, nothing else: no fees rule, no top-10 rule (GMGN's reading is kept on the buy for the record).
//             One buy per coin, on a routed quote like every new-coin buy.
//   SELLS     everything still held the moment the whole position is worth target_usd ÷ (the cap at the buy) times its cost
//             (reason "target") — e.g. 3× for a buy at $30K — priced by a real sell quote like every sale; because that
//             multiple is of COST, the coin is then a little over $90K. Until then the ordinary rows apply, so each stop
//             shows what the coins that never get there cost.
export const FARM = { family: "FARM-90K", holders: [1800, 2800], vol_max_usd: 40_000, mc: [10_000, 45_000], target_usd: 90_000 };
// FARM-21K (owner 30 Nov 2026 12:31 UK "go"; analysis exports/FARM_research_3011.txt): the same holder pattern, ONLY at a market cap of $10K–21K,
// and ONE way out: everything at $85K (the target), no trailing stop, no half at 2× — the wallet row keeps only a safety stop 70% under the
// buy price (every mode alike). History (FARM-90K buys under $21K, 28): h20 +9.67 SOL, thirds +5.92 / +1.89 / +1.86, without best 3 +3.91;
// no-stop estimate at $85K ≈ +9.92; none of the 28 coins was bought by a live book. Forward (looks 30 Nov 02:56–12:09): 9 such coins, 2 reached $100K.
export const FARM_LOW = { family: "FARM-21K", holders: [1800, 2800], vol_max_usd: 40_000, mc: [10_000, 21_000], target_usd: 85_000, safety_stop: 0.70 };
export const FARM_BOOKS = [FARM.family, FARM_LOW.family];
// NEW-FOUND (owner 30 Nov 2026 16:40–17:10 UK, after the missed SLOP — ChatGPT reviews exports/CHATGPT_missed_SLOP_answer_3011.md and
// CHATGPT_discovery_fix_answer_3011.md): new coins the newest-coins list did NOT show us, found instead by (a) the PumpSwap feed we already
// receive — a canonical pump.fun pool quoted in ANY token (SLOP was quoted in HIGGSFIELD, and the feed drops every non-SOL pool before it is
// saved) — or (b) a reconciliation of Jupiter's top-traded and top-trending 5-minute lists. Such a coin is measured at the same 5 / 10 / 15 / 20
// minute looks with the same rules as the NEW books, and the first look it passes is bought by THIS book only (its own card and tab on the page),
// paper, priced by routed quotes like every new-coin buy. Discovery only: the pool is never priced from its reserves; the HIT books stay SOL-only.
// The newest-coins list itself is now read every NEW_LOOK_S = 5 s on its own clock (it holds only 30 coins; 61 were launched in SLOP's minute).
export const FOUND = { family: "NEW-FOUND", since: "30 Nov, 17:30", recon_every_s: 60, lists: ["toptraded", "toptrending"], interval: "5m", limit: 100, pending_every_s: 10, keep_misses: 40 };
// COMEBACK (owner 3 Dec 2026 00:58 UK, after Stonker: bought by NEW-5M at $17.7K, sold by the trail 39 s later, sat at $7–9K, then graduated
// and ran to $60.7K an hour later): PAPER ONLY. A coin the paper wallet's NEW-book buy SOLD, that then fell to low_x of that buy or lower and
// later comes back to back_x (worth its cost again) within within_s of the sale — bought again on paper the first time that happens.
// Measured by the after-sale follow (once a minute, newcoin.runnerPass, the estimate of what the original buy would be worth).
export const COMEBACK = { family: "COMEBACK", since: "3 Dec, 01:20", low_x: 0.6, back_x: 1.0, within_s: 6 * 3600 };
export const FOUND_BOOKS = [FOUND.family], COMEBACK_BOOKS = [COMEBACK.family];
// DOUBLE-30K-1H (owner 4 Dec 2026 08:51–09:11 UK, after Pois / SHRINCS / RIP.BUFFETT: "if a price doubles and it's under 30k… within the first 8 hours…
// same parameters… bundles, fees, top 10… within our range… at least a buy alert… post 1 hour… outside our parameters at the moment"): coins 1 h to 8 h old
// (no FAST book buys under $40K, none under 6 h); the pool price reaches 2× its lowest price of the last 5 minutes with the market cap $5K–$30K at the
// crossing; then the GMGN reading at the buy must show top 10 16–30%, total fees ≥ 1.5 SOL, bundlers 10% to under 30% (NEW-5M-EASY's / HIT50-NOW's ranges).
// A card like every wallet book: he confirms each buy. (Replaces FAST-5M-1H, 09:00–09:15, $10–20K, no GMGN ranges.)
// PUMP30-OLD (owner 4 Dec 2026 11:05–12:28 UK: "a 30% increase in market cap on an old coin between 10 and 40k… give me an alert and call it a special
// word, and then we can choose whether to buy it"): any coin over 1 hour old; the pool price reaches 1.3× its lowest price of the last 5 minutes
// with the market cap $10K–$40K at the crossing. An alert: a card, no GMGN rule. (3-day test on late migrations: ~29 a day; 2× after 29%, half of
// them at a quarter or less within 6 h — his pick decides.)
export const PUMP30 = { family: "PUMP30-OLD", since: "4 Dec, 12:40", min_age_s: 3600, window_s: 300, x: 1.3, mc_lo: 10_000, mc_hi: 40_000 }, PUMP30_BOOKS = [PUMP30.family];
// DIPBACK-45M (owner 4 Dec 2026 18:37 UK: "hits 50k, 75k or 100k… within the first half an hour… goes down back to between 5 and 20k… give me an
// alert… all within the first 35 to 45 minutes"): a coin whose market cap reached $50K or more while under 30 minutes old, then trades at
// $5K–$20K while under 45 minutes old → a card (an alert; the card names the peak: 50K / 75K / 100K tier). One card per coin.
export const DIPBACK = { family: "DIPBACK-45M", since: "4 Dec, 18:45", peak_by_s: 1800, peak_min: 50_000, dip_lo: 5_000, dip_hi: 20_000, by_s: 2700 }, DIPBACK_BOOKS = [DIPBACK.family];
export const FAST_1H = { family: "DOUBLE-30K-1H", since: "4 Dec, 09:15", min_age_s: 3600, max_age_s: 8 * 3600, window_s: 300, x: 2, mc_lo: 5_000, mc_hi: 30_000, top10: [0.16, 0.30], fees_min_sol: 1.5, bund: [0.10, 0.30] }, FAST_1H_BOOKS = [FAST_1H.family];
// HIT50-ALL, THE RESEARCH SHADOW (owner's go 30 Nov 2026 20:36 UK, after ChatGPT's build plan): every HIT50-NOW signal is bought on paper.
// A coin the HIT screen passes is HIT50-NOW's ordinary wallet buy and carries HIT50-ALL beside it; a coin the screen refuses (or that had no
// reading in time) is bought by HIT50-ALL ALONE as a RESEARCH buy (e.research): never the wallet's position, never in the wallet totals, never
// the "first buy" BACK50/100 look at, no chain check of its fill, no extra provider call (the audit and statistics were already asked at the
// signal). It sells by the same wallet rules (mode row) and shows in Held now with a RESEARCH label so he can sell it by hand; his sales stay
// beside the rule's results, as for every buy. The decision evidence (mode, screen verdict, readings, in time or not) is frozen at the buy.
// The cards (page VIEWS, group "hra") are fixed now: S = sells <2,500 and 14% <= top 10 <35% (the SLEEP screen, in every mode).
export const HIT_ALL = { family: "HIT50-ALL", of: "HIT50-NOW", since: "30 Nov, 21:00", sells: 2500, top10_min: 0.14, top10_max: 0.35,
  wide: { sells: 2500, top10_max: 0.5, holders_max: 1000 }, fresh_min: 0.15, review: { extra: 150, fresh: 50, control: 100 } };
export const RESEARCH_BOOKS = [HIT_ALL.family];
// LIVE TRADING SWITCH (owner 30 Nov 2026 22:38 UK: "I'd say go and you do it" — no Termius). Real trading runs when this is true (or LIVE=1
// in the env file) AND the bot wallet file exists on the droplet; a push of this line is how it is switched on or off. The limits live in
// src/live/controller.mjs LIMITS. First real test trade: 30 Nov 22:35 UK (0.01 SOL of JUP, bought and sold).
export const LIVE = { on: true /* 30 Nov 23:33 UK (owner: "a button on the website… controlled by me directly"): the wallet is LOADED and its balance shown; real trading STARTS only when he presses Start on the page (standby until then) */,
  altRouters: false /* owner 5 Dec 18:36 UK: when Jupiter's own router has no route ("Failed to get quotes"), ask again with OKX / DFlow / JupiterZ allowed and sign only after a simulation proves the result — OFF until he has seen the read-only check */,
  rpc: "https://api.mainnet-beta.solana.com" /* public, free: the wallet balance only, every 2 minutes (no Helius) */,
  limits: { books: ["*"] /* owner 1 Dec 08:26 UK: live buys exactly what the paper wallet buys, in every mode */, modes: ["sleep", "surf", "trench"], stake_sol: 0.05, reserve_sol: 0, spend_to_end: true, min_last_sol: 0.01 /* the last buy uses what is left (≥ 0.01 SOL) — */ /* owner 6 Dec 03:05 UK: "remove the 0.03 float… spend until we have nothing left" (was 0.03); each buy still needs its own stake + 0.0075 SOL for its fees and token account */, max_positions: 1000, max_open_sol: 1000 /* owner 1 Dec 17:26 UK "unlimited buys": only the wallet (and its 0.03 SOL sell-fee reserve) limits buying */ /* owner 1 Dec 07:26 UK: as many as the wallet allows — the wallet (and the 0.03 SOL reserve kept for sell fees) is the limit */, daily_loss_sol: null /* owner 1 Dec 17:05 UK: no daily loss limit for now (was 0.3) */, reserve_sol: 0.03,
    // LIVE PILOT (owner 7 Dec 2026, ChatGPT 08:28 UK): the shared controller itself is held to the pilot — ONLY the FLIP live book may buy (the old
    // page buy / add / re-buy / card paths are refused at the controller), 0.01 SOL, one position including pending, no last-buy resizing
    flip_only: true, stake_sol: 0.01, max_positions: 1, max_open_sol: 0.011, spend_to_end: false, reserve_sol: 0.02 },
  start: null /* owner 1 Dec 07:40 UK (ChatGPT check of 47769df, point 7): GO LIVE / PAPER on the page decide, and the choice is KEPT over deploys and restarts. true / false here would force it at every start. */, page_start: true /* owner 1 Dec 03:11 UK: "a button that says go live" — on the page, with a confirmation (0.05 SOL a buy, the wallet is the limit, no withdrawals; plain http accepted by the owner for now) */ /* fees measured 0.0016 SOL per round trip: 3.2% at 0.05 */ };
// THE LATEST RULE CHANGE (owner 27 Nov 2026 17:17 UK: "can we have something since the rule change… the accurate pricing… an idea
// of how we're actually doing"). Every card and the top of the page show the result of buys made SINCE this moment beside the
// older totals. t = the start of the first process that ran with the 16% top-10 floor (14:34:48 UK, 27 Nov 2026). Pricing had
// by then been as accurate as it gets here: positions looked at every 3 s (26 Nov 11:40 UK) and no multi-second pauses of the
// program since 10:53 UK that day. Move t when a rule next changes; nothing else reads it (display only).
export const RULE_CHANGE = { t: 1795790088, what: "top-10 floor 16–30% on all four new-coin looks; positions priced every 3 seconds with no long pauses" };
export const NEW_LOOK_S = 5;           // the provider's list of new coins is read this often, on its own clock (it holds only 30 coins: at 61 launches a minute that is ~30 s; was 20 s in one loop with the checks until 30 Nov 2026)
export const NEW_LOOP_GUARD_S = { look: 60, check: 180, discovery: 180 }; // watchdog (5 Dec 2026): a pass not finished within this long is given up and its loop goes on (newcoin.mjs guard)
export const NEW_CHECK_S = 10;         // the due age-point measurements are made this often (their own loop since 30 Nov 2026)
export const NEW_CHECK_LATE_S = 90;    // a coin that could not be measured within this long after its age point is NOT judged (counted "too late") — never judged on later figures
// THE FULL PICTURE OF A NEAR MISS (owner 26 Nov 2026 12:29–12:36 UK: "for the 100k coins that we're missing, list all the factors
// that didn't pass the filters, not just one… the fees, the bundle, the snipe, everything. We need to know the initial conditions…
// we need to get the fees info as well, just to get completely right"). Until then GMGN was asked only for a coin that had passed
// market cap, holders, volume and the first look, so a coin refused on volume had no fees, top 10, bundler or sniper figure — and
// GMGN gives today's figures only, so they could never be recovered. Now: at every check of a coin OVER the market-cap line that
// fails another Jupiter-side rule, GMGN is read once FOR THE RECORD (NEW_EVIDENCE = true), in the ordinary lane (never ahead of
// a reading a buy is waiting for), and the answer is kept on the check with a pass / fail for fees and top 10. It decides
// nothing: such a coin is not bought whatever the reading says. A coin under the cap line is still not read (thousands an hour).
export const NEW_EVIDENCE = true, NEW_EVIDENCE_WAIT_S = 60;
export const NEW_GMGN_WAIT_S = 30;     // the GMGN reading must arrive within this long of being asked for, or the coin is not bought
export const NEW_AGE_SLACK_S = 180;    // GMGN's creation time may put the coin at most this much past the age point when the buy is decided (else: not a new coin by GMGN's clock)
export const NEW_POP = "new-coins";    // how these buys are tagged (entry.pop)
// GMGN IS ASKED ONLY WHEN THE COIN COULD STILL PASS (25 Nov 2026, after the first two hours live): about 90 coins an hour passed
// market cap, holders and volume, nearly all of them with fees near zero and top 10 holders at 4–13% — and that many readings
// crowded the other books' own buy-checks (refusals 17 in two hours against 1 in the three hours before). Jupiter's own
// top-holders figure agreed with GMGN's top 10 to within 3.2 points on every candidate read (median 0.16), so a coin whose
// Jupiter figure is OUTSIDE this wider range is not asked about and not bought (counted "top holders, GMGN not asked").
// Inside it, or when Jupiter gives no figure, GMGN is asked and decides on the rule's own range (16–30% since 27 Nov 2026).
// Checked against the 16% floor on 3,000 measurements (27 Nov): of 88 with a GMGN top 10 of 16–20%, Jupiter put 1 under 15% — the range stays.
export const NEW_TOP_PRE = [0.15, 0.35];
// AFTER EVERY ROW OF A NEW-COIN BUY IS SOLD its value is still followed for the rest of the 24 hours ("how high did it go"),
// but no longer by one routed quote a minute each (at 7 buys an hour that alone would need more requests than the key's 60 a
// minute within a few hours): every NEW_RUNNER_S seconds the provider's token data is read for all such buys together (100 coins
// a request) and the value is ESTIMATED as price × tokens bought − the transaction cost. No fees or price impact are in it,
// so it is an upper estimate; the buy is marked (runner.est). Open rows are priced by routed quotes exactly as before.
export const NEW_RUNNER_S = 60;
// AFTER THE SALE (owner 26 Nov 2026 06:01–06:07 UK: "can we have a time scale on this… what was the highest we could have got within
// the last hour or 2 hours… to know if we sold too early" · "we don't need 24 hours… 2 hours is fine"). A new-coin buy is followed
// for NEW_FOLLOW_S after its LAST row is sold, looked at every NEW_RUNNER_S seconds — once a minute, as before (owner 06:20 UK: "I just
// need a price, what it could have potentially been. I don't need to be super checking it… it's free") — instead of 24 hours from the
// buy. A coin that is still worth more than it cost at that 2-hour mark — the rare runner — is looked at every
// NEW_FOLLOW_LONG_EVERY_S up to NEW_FOLLOW_LONG_S after the last sale; every other buy is finished at the 2-hour mark.
// Every look is kept as the highest value per NEW_TRACK_S of the buy's life (e.track), from its first sale on, so the page can
// say for every sale how high the coin went in the 15 minutes, the hour and the two hours AFTER it, and when.
// THE RUNNERS LIST (owner 26 Nov 2026 07:18–07:20 UK: "any coins that hit 100k and that we missed, just to have a list of those… and
// to see why we missed them… to make sure we're not missing any runners on our filters"). A coin the new-coin books measured that
// reaches RUN_LINE_USD on the pool feed (a pump.fun coin is on its pool by then — nothing extra is asked of any provider) is
// written down with the time; the page lists the ones that got there within RUN_WINDOW_S of their creation, each with what
// every check said, and — so the list cannot mislead — how many checks each rule rejected and how many of THOSE got there.
// THE QUOTE BUDGET (26 Nov 2026 11:10 UTC: Jupiter at 58 requests a minute of the key's 60 with 4 refusals — one coin, konnichiwa,
// held by all four new-coin books and past 2×, so each of its four positions needed two quotes a look). Routine looks at open
// quote-priced positions share QUOTE_BUDGET_PER_MIN requests a minute. While they fit, every position is looked at every
// quoteSlow seconds as before. When they do not, positions bought in the last QUOTE_YOUNG_S keep that pace (most stops are hit
// in the first minutes) and the OLDER ones are looked at proportionally less often, so the total stays inside the budget and
// the new-coin looks, the measurements and the sales (always first) are never crowded out. A sale is still priced by its own
// quote asked for after the stop is noticed; the look before each trigger is on the row (v.trig.before), so the cost is measurable.
export const QUOTE_BUDGET_PER_MIN = 36, QUOTE_YOUNG_S = 300;
// A PAID JUPITER PLAN (26 Nov 2026 11:40 UK: the owner bought the Developer plan — 10 requests a second, 25M credits a month —
// "let's make this bot far more accurate"). The loss measured that morning was in NOTICING a fall: positions were looked at every
// 10 s, and when a 25% stop was noticed the price was already a median 6.7% past it (88 of 99 such sales came within 5 minutes
// of the buy). With a key paced at QUOTE_FAST_PLAN_RPS or more (JUP_RPS in his settings), a position bought in the last
// QUOTE_YOUNG_S is looked at every QUOTE_YOUNG_EVERY_S, the older ones share what is left of the budget (never faster than the
// young ones), the budget is QUOTE_PLAN_SHARE of the key's requests, and QUOTE_PAR positions are asked about at the same time
// (one after another, a 3-second pace cannot be kept: each answer takes a few tenths of a second). On the free key nothing
// changes: 10 s for every position, 36 a minute, one at a time. A sale is priced exactly as before, by its own quote.
export const QUOTE_FAST_PLAN_RPS = 5, QUOTE_YOUNG_EVERY_S = 3, QUOTE_PLAN_SHARE = 0.8, QUOTE_PAR = 8, JUP_CREDIT_BURST = 60;
/** the routine-quote settings for a key paced at `rps` requests a second: { young, budget, par } (quoteSlow = the free-key pace) */
export const quotePlan = (rps, quoteSlow = 10) => (rps >= QUOTE_FAST_PLAN_RPS ? { young: Math.min(quoteSlow, QUOTE_YOUNG_EVERY_S), budget: Math.round(60 * rps * QUOTE_PLAN_SHARE), par: QUOTE_PAR } : { young: quoteSlow, budget: QUOTE_BUDGET_PER_MIN, par: 1 });
export const RUN_LINE_USD = 100_000, RUN_WINDOW_S = 6 * 3600, RUN_PEAK_STEP = 1.1, RUN_LIST = 150;
// SIX HOURS (owner 29 Nov 2026 16:12–16:15 UK: "record the coins up to 4 hours after selling to find the highest market cap… extend it to 4, maybe 6
// hours, so we really know what the coin does"): every sold buy is now followed for six hours after its last sale (was two), once a minute, and the
// page shows the highest in the 4 and 6 hours after each sale beside the 15 min / 1 h / 2 h. NEW_FOLLOW_LONG_S stays six hours, so it no longer adds time.
export const NEW_FOLLOW_S = 6 * 3600, NEW_FOLLOW_LONG_S = 6 * 3600, NEW_FOLLOW_LONG_EVERY_S = 300, NEW_TRACK_S = 30;
export const AFTER_WINDOWS = [["m15", 900], ["h1", 3600], ["h2", 7200], ["h4", 14400], ["h6", 21600]]; // the windows after a sale shown on the page
// A new high from the price alone is an ESTIMATE (price × tokens: no fees, no price impact). When such a high is NEW_CONFIRM_X
// times cost or more and NEW_CONFIRM_STEP above the last confirmed one, ONE real sell quote for the whole original holding is
// asked — what it would actually have fetched — at most NEW_CONFIRM_MAX per look.
// NEW_CONFIRM_MAX = 0: SWITCHED OFF (owner 06:20 UK — a rough price is enough, no extra requests). The code stays for later.
export const NEW_CONFIRM_X = 1.5, NEW_CONFIRM_STEP = 1.1, NEW_CONFIRM_MAX = 0;
export const NEW_LOG_KEEP = 3000;      // measurements of coins over the market-cap line kept for the site and the published file (all of them are in the log file beside the database)

// Families. 21 families × 4 ages + 10 any-age families × 5 ages = 134 book-ages; × 5 stops × 2 exit policies = 1,340 comparisons (VOL100K and DIP15K added in older-11).
// + the four new-coin books in A0 only = 138 book-ages, 1,380 comparisons. + the six HIT books in A0 only (27 Nov 2026) = 144 book-ages.
// + the four follow-up books in A0 only (27 Nov 2026) = 148 book-ages. + FARM-90K in A0 only (27 Nov 2026) = 149 book-ages.
// BACK50 / BACK100 (owner 29 Nov 2026 17:26–17:29 UK: "if it's picked up by new 5 minute, new 10, new 15, new 20… and it's sold by me, or it hit
// the 20% stop loss, but it hit the 50K or the 100K, it's an immediate rebuy… it's not as risky as just hitting 50K and buying… it's buying because we
// bought it before"): a coin a NEW book bought earlier, whose position has been SOLD (his hand sale, or the 20% stop of the wallet's rule), is
// bought BACK the moment its pool first reaches $50K / $100K after migrating (the HIT books' own line crossing). History to 29 Nov 17:20 UK
// (HIT50-NOW's buys of coins a NEW book bought first): 37 buys −0.88 SOL, 0 rugs, 7 runners of 3× or more — against 42 FARM-found ones −7.95 with
// 14 rugs. A BACK buy is a new position of the wallet (the earlier one is sold). Not stopped by SLEEP.
export const BACK = [["BACK50", 50_000], ["BACK100", 100_000]], BACK_BOOKS = BACK.map((x) => x[0]);
export const FAMILIES = ["AGE-DOUBLE", "LOW4H", "CONT", "SLOW-BUILD", "HH-BREAK", "CONT-STALL", "LOW4H-LIQ25K",
  "FAST-1M", "FAST-3M", "FAST-5M", "FAST-10M", "FAST-30M", "FAST150-1M", "FAST150-3M", "FAST150-5M", "FAST150-10M", "SECOND-WAVE", "HH30-5M", "HH30-10M", "HH15-5M", "HH-BREAK-4H",
  "VOL100K", "VOL300K", "VOL300K-UP", "VOL500K", "VOL500K-UP", "RUG450", "RUG450-BOUNCE", "RUG950", "RUG950-BOUNCE", "DIP15K", ...NEW_BOOKS,
  "HIT50-NOW", "HIT50-5M", "HIT50-10M", "HIT100-NOW", "HIT100-5M", "HIT100-10M", // the six HIT books (27 Nov 2026) — see HIT below; A0 only
  ...BACK_BOOKS, // BACK50 / BACK100 (29 Nov 2026) — see BACK above; A0 only
  ...FOLLOW_BOOKS, // the four follow-up books (27 Nov 2026) — see FOLLOW_BOOKS above; A0 only
  ...FARM_BOOKS, ...FOUND_BOOKS, ...RESEARCH_BOOKS, ...COMEBACK_BOOKS, ...FAST_1H_BOOKS, ...PUMP30_BOOKS, ...DIPBACK_BOOKS]; // COMEBACK (3 Dec 2026, paper only) // FARM-90K (27 Nov 2026) — see FARM above; A0 only
// ANY-AGE BOOKS (older-8, owner's decisions 21 Nov 2026 21:11 UK). Migrated coins only (this feed sees nothing else), any age after
// migration: the first 8 hours (A0) and the four age groups. One entry per family per coin per age group, as everywhere.
// VOL: USD volume over the last VOL_WIN_S seconds (exact observations, rolling) ≥ the threshold; the -UP version also needs the
//      price above the exact price VOL_WIN_S ago. Market cap $40K–$2M at the buy (the owner's upper limit for these books).
// [family, threshold USD, needs price up]
export const VOL = [["VOL100K", 100_000, false], ["VOL300K", 300_000, false], ["VOL300K-UP", 300_000, true], ["VOL500K", 500_000, false], ["VOL500K-UP", 500_000, true]];
export const VOL_WIN_S = 300, VOL_BAND_HI_USD = 2_000_000;
// RUG: the coin's highest observed market cap ≥ the peak threshold, and the market cap FRESHLY crosses down to (1 − RUG_FALL) × that
//      peak, with observation unbroken from the peak to the crossing (the state is in memory only and starts again after any
//      break or restart). "knife" buys at that crossing. "bounce" is armed by it, follows the low, and buys at the first fresh crossing up
//      through RUG_BOUNCE_X × the low within RUG_BOUNCE_EXPIRE_S. Usual band ($40K–$1M) at the buy. The books nest: a $950K peak
//      also qualifies for the $450K books.
// [family, peak threshold USD, kind]
export const RUG = [["RUG450", 450_000, "knife"], ["RUG450-BOUNCE", 450_000, "bounce"], ["RUG950", 950_000, "knife"], ["RUG950-BOUNCE", 950_000, "bounce"]];
export const RUG_FALL = 0.80, RUG_BOUNCE_X = 1.30, RUG_BOUNCE_EXPIRE_S = 24 * 3600, RUG_MIN_PEAK_USD = 450_000;
// DIP15K (older-11, owner 25 Nov 2026 09:32 and 10:43): a coin that HAS BEEN to $100,000 or more and comes down into $5,000–$15,000
//   is bought when its market cap freshly crosses down through DIP_HI_USD (the observation before it above the line, this one at
//   or under it, nothing unobserved in between) and is still at or above DIP_LO_USD — at once, however long the fall took. Any
//   age after migration. It has its OWN band: the $40K floor of the other books does not apply to it.
//   "Has been to $100K": the watched peak (the highest market cap observed without a break — the same state the RUG books keep)
//   is at least DIP_PEAK_USD, OR the run uses the owner's gates, where the provider's all-time high is tested at the buy (gates.mjs).
//   A coin that is already inside the band when it is first seen is not bought there: nothing was watched arriving.
export const DIP = "DIP15K", DIP_HI_USD = 15_000, DIP_LO_USD = 5_000, DIP_PEAK_USD = 100_000;
export const ANY_AGE = new Set([...VOL.map((x) => x[0]), ...RUG.map((x) => x[0]), DIP, "PUMP30-OLD"]);
// HIT books (older-11, owner 27 Nov 2026 11:50 UK: "if it hits 50k, buy it once, or wait 5 minutes … wait 10 minutes … and then we do
// the same for 100 … have these separate tests running"; 11:55: every buy keeps its full reading — fees, snipers, bundlers,
// phishing, top 10, holders, volume — "so we can analyse for the next leg").
//   WHICH COINS : a pump.fun coin whose MIGRATION THIS PROCESS WATCHED (its pool-creation event arrived on the feed), observed from
//                 at most HIT_START_S after that event, and seen UNDER the line before it reached it. A coin first observed at or
//                 over the line never "hit" it in front of us and is never bought by that line's books.
//   THE HIT     : the first FRESH crossing up through the line — the observation before it under the line, this one at or over
//                 it, nothing unobserved between them or since the first observation — within HIT_WINDOW_S of the migration.
//   wait 0      : bought at the hit.
//   wait N > 0  : judged ONCE, at the first observation at or after hit + N seconds (its lateness is recorded): bought if the
//                 market cap is at or over the line there; otherwise never ("fell under the line by the end of the wait").
// One buy per book and coin. No market-cap band of their own: the line is the rule. They need no creation time (the clock is
// the migration), so they are judged on their own pass (signals.evaluate with opts.hit) before the age-based books.
// State is in memory only: after a restart only pools created afterwards are followed, and a wait still running is dropped.
// [family, line USD, wait seconds]
export const HIT = [["HIT50-NOW", 50_000, 0], ["HIT50-5M", 50_000, 300], ["HIT50-10M", 50_000, 600], ["HIT100-NOW", 100_000, 0], ["HIT100-5M", 100_000, 300], ["HIT100-10M", 100_000, 600]];
export const HIT_BOOKS = HIT.map((x) => x[0]), HIT_LINES = [...new Set(HIT.map((x) => x[1]))], HIT_WINDOW_S = 8 * 3600, HIT_START_S = 120, HIT_WAIT_MAX_S = Math.max(...HIT.map((x) => x[2]));
// THE BOOKS ADDED ON THE DAY OF THAT CHANGE (owner, same message: "highlight the new projects in a different colour so we can
// actually see them… then we can work on the older ones") — marked NEW on the page, with every view (all written that day).
export const NEW_TODAY = { day: "27 Nov", books: [...HIT_BOOKS, ...FOLLOW_BOOKS, ...FARM_BOOKS] };
export const agesOf = (family) => (NEW_BOOKS.includes(family) || HIT_BOOKS.includes(family) || BACK_BOOKS.includes(family) || FOLLOW_BOOKS.includes(family) || FARM_BOOKS.includes(family) || FOUND_BOOKS.includes(family) || RESEARCH_BOOKS.includes(family) || COMEBACK_BOOKS.includes(family) || FAST_1H_BOOKS.includes(family) || DIPBACK_BOOKS.includes(family) ? [AGE_YOUNG] : ANY_AGE.has(family) ? ALL_AGES : AGES);
export const POLICIES = ["trail", "scale", "buy"];   // trail = the original pure trailing stop; scale = sell half at 2× cost, trail the rest; buy = the stop from the BUY PRICE (below)
// THE STOP FROM THE BUY PRICE (owner 26 Nov 2026 11:45–11:55 UK: "stop from the buy price… just as a comparison tool… just keep
// it open… it'll just sell if it reaches its own price. Simple as that"). A third exit beside the two trailing ones, on the
// same buys and the same stop percentages: the row is sold when the holding is worth X% LESS THAN WHAT WAS PAID for it — never
// because it fell from a high. Nothing else sells it but the 24-hour limit every row has always had (MAX_HOLD_S). It can never
// sell before the trailing row of the same percentage (the high is never below the buy price), so the two differ only on a coin
// that rose first. 24 rows on every buy from the start that has it; older buys keep theirs.
// These rows stay open for hours where the trailing ones are out in minutes, and every open quote-priced position costs
// requests. So that they never slow the looks at fresh buys: a quote-priced position on which ONLY buy-price rows are still
// held, bought more than BUY_SLOW_AFTER_S ago, is looked at every BUY_SLOW_EVERY_S (less often when so many are open that this
// would take more than BUY_SLOW_SHARE of the quote budget). A pool-priced buy costs nothing to hold and is priced trade by trade.
export const POLICY_KEY = { trail: "t", scale: "h", buy: "b" }, POLICY_NAME = { trail: "pure trailing stop", scale: "half sold at 2×, rest trailed", buy: "stop from the buy price" };
export const BUY_SLOW_AFTER_S = 6 * 3600, BUY_SLOW_EVERY_S = 60, BUY_SLOW_SHARE = 0.25;
export const SCALE_AT_X = 2, SCALE_FRACTION = 0.5;
// FAST: fresh crossing of X × the lowest pool spot price in the preceding window (receive-time clock, exact observations)
// [family, window seconds, multiple, seeds SECOND-WAVE]. The 10- and 30-minute books (older-4) use the same exact-observation rules;
// they do NOT seed SECOND-WAVE, which stays "after a 1/3/5-minute double" as in older-3. The longest window (30 min) is inside RAW_KEEP_S.
export const FAST = [["FAST-1M", 60, 2, true], ["FAST-3M", 180, 2, true], ["FAST-5M", 300, 2, true], ["FAST-10M", 600, 2, false], ["FAST-30M", 1800, 2, false],
  ["FAST150-1M", 60, 1.5, false], ["FAST150-3M", 180, 1.5, false], ["FAST150-5M", 300, 1.5, false], ["FAST150-10M", 600, 1.5, false]];
// SECOND-WAVE: seeded by the first 2× FAST trigger in the age group; pullback to ≤ 0.75 × running high freezes that high; buy strictly above it; expires 60 min after the seed
export const SW_PULLBACK = 0.75, SW_EXPIRE_S = 3600;
export const STARTUP_TAG_S = 24 * 3600;       // entries in the first 24 h after the project's first start are tagged "startup" (kept in totals, shown separately)
export const EVIDENCE_OBS_CAP = 1500;         // observations saved with a FAST / SECOND-WAVE trigger (stored once per entry)
export const AGE_DOUBLE_X = 2;
export const LOW4H_WIN_S = 4 * 3600, LOW4H_X = 2;
export const CONT_LOOKBACK_S = 15 * 60, CONT_RISE = 1.30, CONT_HI_WIN_S = 3600, CONT_NEAR_HI = 0.95;
export const SLOW_MIN_ELAPSED_S = 30 * 60, SLOW_MAX_CANDLE_GAIN = 0.20; // gain ABOVE 0.20 rejects; exactly 0.20 allowed
export const HH_HI_WIN_S = 3600, HH_VOL_WIN_S = 15 * 60, HH_BASE_WINDOWS = 16, HH_VOL_X = 2; // 16 × 15 min = the preceding 4 h
// Faster volume breakouts (older-6, owner's decision 21 Nov 2026): the HH-BREAK rule on shorter clocks.
// [family, high window seconds, signal minutes n, baseline buckets K]: price strictly above the preceding high-window high, and
// the volume of the last n COMPLETED minutes ≥ HH_VOL_X × the median of the K adjacent n-minute buckets before them.
// No dollar floor (owner's decision). As in HH-BREAK, a zero baseline (the median bucket had no volume) is recorded and not entered.
export const HH_FAST = [["HH30-5M", 1800, 5, 24], ["HH30-10M", 1800, 10, 12], ["HH15-5M", 900, 5, 12]]; // baselines: 2 h, 2 h, 1 h
export const STALL_AT_S = 3600, STALL_MIN_PEAK_X = 1.15;
// CLOCK BOOKS: a book that shares another book's buys (base) and adds a timed sale to its own exit versions.
//   tag     = the value those versions carry in v.stall (plain versions carry false)
//   minPeak = sold at `at` seconds only if the position never reached this multiple of cost; null = sold at `at` if still open
// CONT-STALL (older-1): CONT's buys, sold at 60 min if never 1.15×.  HH-BREAK-4H (older-7): HH-BREAK's buys, sold at 4 h.
export const CLOCK = {
  "CONT-STALL": { base: "CONT", tag: true, at: STALL_AT_S, minPeak: STALL_MIN_PEAK_X, reason: "stall" },
  "HH-BREAK-4H": { base: "HH-BREAK", tag: "4h", at: 4 * 3600, minPeak: null, reason: "clock" },
};
export const clockTag = (family) => CLOCK[family]?.tag ?? false;
export const clockOf = (tag) => Object.values(CLOCK).find((c) => c.tag === tag) ?? null;
export const LIQ_MIN_USD = 25_000, LIQ_MAX_RT_IMPACT = 0.05;

// Runner outcome tracking (separate from realised profit): liquidation value / stake over 24 h after the fill.
export const RUNNER_X = [2, 3, 5, 10], RUNNER_HORIZON_S = 24 * 3600;
// Severe-loss thresholds shown on the page (−40% is the project's existing severe-loss measure).
export const LOSS_X = [0.40, 0.50, 0.60];

// Memory / storage bounds (not rules; operating limits).
export const RAW_KEEP_S = 65 * 60;            // exact observations kept in memory per coin (covers the 15-min and 60-min windows)
export const RAW_CAP = 6000;                  // per coin; beyond it, older observations within the same second are merged — the merged entry keeps their lowest, highest and last price and its first and last time; the newest observation always stays exact
export const BAR_KEEP_S = 4 * 3600 + 30 * 60; // in-memory minute bars (covers LOW4H's 4 h and HH-BREAK's 4 h 15 min)
export const BAR_RETAIN_DAYS = 10;            // minute bars kept in the database
export const BUYERS_PER_BAR_CAP = 300;
export const QUOTE_CHAIN_TOL = 1e-3;           // quote-side chain check: a mismatch above 0.1% of effective reserves is a discontinuity (smaller = fee dust, counted)
export const FEE_MAX = 0.10;                  // a measured pool fee outside 0–10% is a failed measurement: counted, NOT installed
export const BACKFILL_MAX_HOLE_S = 300;       // back-filled minute bars prove a window only where consecutive bars are ≤ 5 min apart
export const OMIT_DROP_AFTER = 10;             // a sampled token the price provider omits this many times in a row (no position, no setup) leaves the watch list
export const SCALE_QUOTE_MAX_SPREAD_S = 5;    // the routed quotes of one half-sale must have been requested within 5 s of each other
// STREAM FRESHNESS (ninth review, B) — an operating limit for execution trust, NOT a strategy filter and not tuned on results.
// Our clock is receive time; each transaction also carries its block time. Normal delay is about 1.0–1.3 s. Above this limit
// (or with no measurement in the last FEED_MAX_LAG_S seconds, or none since the last connect) the stream is not CURRENT:
// no signal, no peak or stop, no order priced. The same number is the time measurements must stay within the limit before a
// late spell is over. See Engine.noteLag / freshAt.
export const FEED_MAX_LAG_S = 5;
export const CHECKPOINT_S = 1;                // open positions' peaks are saved at most this long after they change
export const BUYER_RAW_KEEP_S = 6 * 60;       // exact per-trade buyer wallets kept this long (the 1/3/5-minute entry measurements)
export const BUYERS_KEEP_S = 20 * 60;          // per-bar buyer wallet lists kept this long (the features read 15 minutes); older bars keep the count only
// TRANSFER-FEE COINS (owner's decision, 22 Nov 2026): a Token-2022 coin whose creator takes a fee on every transfer may be entered
// when that fee is at most this (5%); above it the coin stays blocked. The fee is taken off the paper result twice — off the
// tokens received at the buy and off the proceeds of every sale — and every such trade is marked on the page. Sampled method
// only (pool-state fills do not model the fee). Other transfer restrictions (hooks, freeze, permanent delegate…) stay blocked.
export const XFER_FEE_MAX_BPS = 500;
// THE INCLUSION ASSUMPTION (eighth review, B2): does a routed quote's output already have the coin's transfer fee taken off?
// true  = the quote is net: nothing more is deducted here.  false = the quote is gross: the fee is deducted here, once per transfer.
// MEASURED 22 Nov 2026 21:13 UK on the server (scripts/fee-probe.mjs, quotes only): 8 fee coins (3% and 4.2%) over 8 different
// routes — FluxBeam, Raydium CP, Raydium CLMM, Whirlpool, Meteora DLMM, BisonFi, Kipseli and mixed routes. A 0.2 SOL round trip
// lost 7.9%–10.2% against 0.2%–2.8% for 4 control coins (median 2.4%): the extra loss was 5.5%–7.8%, i.e. about 2 × the coin's fee
// (6.0% / 8.4%) in every case. So Jupiter's quotes ALREADY INCLUDE the transfer fee on both the buy and the sale → true.
// The raw quoted amounts, the fee and this value are still stored on every fill and sale, and the probe can be re-run at any time.
export const XFER_FEE_IN_QUOTE = true;
export const RISK_REFRESH_S = 600; // a sampled coin with a pending or open position has its transfer restrictions read again this often
// Reporting only: every buy of a transfer-fee coin is shown in ONE separate book and left out of the rule books' own totals
// and rows (owner, 22 Nov 2026: "a separate book so we can analyse those separately"). The entry still records the rule(s) that bought it.
export const FEE_BOOK = "FEE-COINS";
// WARM RESTART (owner's decision, 22 Nov 2026): a planned stop writes each coin's price memory to disk and the next start reads
// it back, so a restart no longer empties the hour-scale windows. The time the program was away stays UNOBSERVED: it is kept
// as a gap, and that gap is TOLERATED — for hour-scale windows only — when it is at most this long. Exact (seconds-scale)
// windows and fresh crossings never span it. Longer away than this: the gap is an ordinary outage and nothing spans it.
export const WARM_MAX_GAP_S = 60;
// BUYING AGAIN (older-9, owner's decisions 22 Nov 2026 17:37–17:45 UK). Until now a book bought a coin once per age group, sold or
// not. From older-9 the FIRST buy is exactly as before, and after it the book may buy the coin again whenever its rule fires and
// it no longer holds the coin — judged SEPARATELY ON EACH STOP AND EXIT (the 20% row can be back in while the 60% row still holds
// its first buy). No waiting time (owner: "no wait"). A re-buy carries only the rows that are free, is marked (`again`) and is
// reported apart from first buys everywhere, so the older-8 comparison (first buys only) stays intact.
// REBUY_MAX_PER_DAY is a safety limit for the server, not a strategy rule: one book cannot re-buy one coin more often than this in 24 hours.
export const REBUY_MAX_PER_DAY = 50;

// ───────────────────────── older-11: WHICH BOOKS BUY (owner's decisions 24–25 Nov 2026) ─────────────────────────
// A run chooses its books (main.mjs, OLDER_BOOKS):
//   unset or "legacy" : the 29 books of older-10, exactly as before. VOL100K and DIP15K, the books added in older-11, stay off.
//   "older-11"        : BOOKS_11 below — the owner's list for the scored week (the pool books; the launch-curve books are not
//                       in it because this feed cannot observe or price a coin before it migrates).
//   "A,B,C"           : exactly those books.
// A book that is not active makes NO new buy. Nothing else changes for it: its open positions are managed to their exits by the
// same rules, its history stays in the database and in the reports. Every other book decides exactly as it would have decided
// with all books active (the list is applied to the finished candidates, after every book has been evaluated).
// VOL100K: the VOL rule at $100,000 of volume in 5 minutes, any age after migration, $40K–$2M at the buy (owner, 24 Nov).
export const NEW_IN_11 = ["VOL100K", "DIP15K"];
export const BOOKS_11 = ["HH-BREAK", "HH-BREAK-4H", "VOL100K", "VOL300K", "VOL500K", "FAST-1M", "FAST-3M", "FAST-5M", "RUG450", "RUG950", "LOW4H", "SLOW-BUILD", "DIP15K"];
export const BOOKS_LEGACY = FAMILIES.filter((f) => !NEW_IN_11.includes(f) && !NEW_BOOKS.includes(f) && !HIT_BOOKS.includes(f) && !BACK_BOOKS.includes(f) && !FOLLOW_BOOKS.includes(f) && !FARM_BOOKS.includes(f) && !FOUND_BOOKS.includes(f) && !RESEARCH_BOOKS.includes(f) && !COMEBACK_BOOKS.includes(f) && !FAST_1H_BOOKS.includes(f) && !PUMP30_BOOKS.includes(f) && !DIPBACK_BOOKS.includes(f)); // the new-coin books are never part of "legacy": they buy only when a run switches them on
/** the active books for a run name; throws on an unknown book or a clock book without the book whose buys it shares */
// THE YOUNGEST AGE OF THE "OLDER" BOOKS IN A RUN (older-11; a run sets it with OLDER_MIN_AGE_H, main.mjs). MIN_AGE_S (8 hours)
// stays the age-group boundary and the default. A run may evaluate the books that normally start at 8 hours from an earlier
// age: MIN_AGE_11_S (6 hours) is the value of the older-11 run. Between that age and 8 hours a coin is in age group A0, as it
// already is for the any-age books; AGE-DOUBLE is not evaluated there (it needs an age-group start, and A0 has none).
// The any-age books (VOL, RUG, DIP15K) are unaffected: they are evaluated from migration on in every run.
export const MIN_AGE_11_S = 6 * 3600;
// what a run name switches on (scripts/start.sh passes these to main.mjs; each can also be set on its own)
export const RUNS = { "older-11": { books: "older-11", gates: "older-11", rebuy: false, min_age_h: MIN_AGE_11_S / 3600 } };
// A GROUP WORD in a book list stands for its books (27 Nov 2026 — so a list typed on a phone stays short): HIT = the six HIT
// books, FOLLOW = the four follow-up books.
export const BOOK_GROUPS = { HIT: HIT_BOOKS, FOLLOW: FOLLOW_BOOKS, FARM: FARM_BOOKS, FOUND: FOUND_BOOKS, RESEARCH: RESEARCH_BOOKS, COMEBACK: COMEBACK_BOOKS };
/** a run's book list after a change typed as "+A,B" (add) or "-A,B" (take off); group words allowed. `current` = the list now. */
export function editBooks(current, change) { const ch = (change ?? "").trim(), sign = ch[0]; if (sign !== "+" && sign !== "-") return booksOf(ch);
  if (!(current ?? "").trim()) throw new Error("this run has no book list of its own yet: give the whole list once");
  const names = booksOf(ch.slice(1)), cur = booksOf(current); return booksOf((sign === "+" ? [...cur, ...names] : cur.filter((f) => !names.includes(f))).join(",")); }
export function booksOf(name) {
  const n = (name ?? "").trim();
  const list = !n || n === "legacy" ? BOOKS_LEGACY : n === "older-11" ? BOOKS_11 : n.split(",").map((x) => x.trim()).filter(Boolean).flatMap((x) => BOOK_GROUPS[x] ?? [x]);
  for (const f of list) { if (!FAMILIES.includes(f)) throw new Error(`unknown book "${f}"`); const base = CLOCK[f]?.base; if (base && !list.includes(base)) throw new Error(`${f} shares the buys of ${base}, which is not in the list`); }
  return [...new Set(list)];
}

// ───────────────────────── older-11: THE OWNER'S GATES (decisions of 24–25 Nov 2026) ─────────────────────────
// At a buy signal the engine asks the token-data provider for ONE reading of the coin (gates.mjs). The pending buy is filled
// only if that reading had ARRIVED BY THE TIME OF THE BUY (decision + BUY_DELAY_MS + GATE_WAIT_S) and every gate passes for at
// least one of the books that fired. A reading that is missing, failed or late is never treated as zero: the buy is cancelled
// and the reason recorded; a late reading is still stored on the cancelled entry, marked late, so it can be seen what it said.
// Fractions are 0–1; ranges are inclusive [low, high], high = null for "no upper limit"; exclusiveHi makes the upper limit strict.
//   buy    — the range that admits a buy: the UNION of the owner's main range and his second option
//   main / second — his two options; every filled buy records which of them it satisfies, so both are reported from the same buys
// byFamily — a book's own settings replace the common ones (a clock book uses its base book's). The rug books are defined by a
//   watched peak of $450K / $950K, so "has reached $100K" is not asked of them, and the owner gave them their own top-10 rule (under 12%).
//   Fees of at least 5 SOL apply to every book, the rug books included (owner, 25 Nov 10:43).
// A run switches the gates on with OLDER_GATES=older-11 (main.mjs); without it nothing is asked and nothing is gated.
export const GATE_WAIT_S = 0; // extra seconds after the scheduled buy within which a reading still counts (0 = it must be there at the buy)
export const GATES_11 = {
  top10: { buy: [0.18, 0.30] },                                                    // owner 25 Nov 09:22: "between 18% and 30%"; never under 10% is implied
  bundlers: { buy: [0.05, 0.50], main: [0.07, 0.50], second: [0.05, 0.20] },       // owner 24 Nov 16:02 (7–50%) and 25 Nov 09:22 (second option 5–20%)
  insiders: { buy: [0.025, 0.40], main: [0.025, 0.25], second: [0.025, 0.40] },    // owner 24 Nov 16:02 (2.5–25%) and 25 Nov 09:22 (second option 2.5–40%)
  snipers: { buy: [0, 0.05], exclusiveHi: true },                                  // "snipers under 5%"
  fees_sol: { buy: [5, null] },                                                    // owner 25 Nov 09:22: "fees I want to increase to 5 SOL"
  twitter: true,                                                                   // a Twitter link of any kind (a single tweet counts)
  ath_usd: { buy: [100_000, null] },                                               // "has reached $100K before" — the provider's all-time high
  bothZeroBlocks: true,                                                            // "zero bundles, zero insiders, never buy" (already implied by the minimums)
  byFamily: { // rug books — owner 25 Nov 10:49: top 10 UNDER 12% (read at the buy, i.e. after the fall: the large wallets have sold); no floor; no "$100K" test (their own peak rule is stricter)
    RUG450: { top10: { buy: [0, 0.12], exclusiveHi: true }, ath_usd: null }, RUG950: { top10: { buy: [0, 0.12], exclusiveHi: true }, ath_usd: null },
    "RUG450-BOUNCE": { top10: { buy: [0, 0.12], exclusiveHi: true }, ath_usd: null }, "RUG950-BOUNCE": { top10: { buy: [0, 0.12], exclusiveHi: true }, ath_usd: null } },
};

