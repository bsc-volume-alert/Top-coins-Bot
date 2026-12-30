# News-burst bot (pump.fun, both venues) — notes

Owner's instructions: 12 Dec 2026 16:36 UK (live 0.05 SOL pilot, paper gate removed) and 17:19 UK (approval to BUILD; deployment go is separate).
Research behind it (Punch, feed choice, replays): `WATCHLIST.md`. This file is the bot itself.

**State at 12 Dec 2026 17:40 UK: built and tested, NOT deployed, NOT armed. No real order has been sent by this bot.**

## Exact parameters

| What | Setting |
|---|---|
| Feed | One "processed" Yellowstone gRPC transactions subscription on the pump.fun bonding curve (`6EF8…F6P`) and PumpSwap (`pAMM…XEA`); failed and vote transactions excluded; block updates for health |
| A swap | A signer whose balance of exactly ONE coin changed while its SOL/WSOL moved the other way. Paid-in-USDC and coin-for-coin trades are not swaps |
| Trigger, per coin | Inside a rolling 10 s: 10 or more different buyers AND +15 SOL net buying AND price +10% from the first print of the window |
| Trades counted | SOL leg of 0.05 SOL or more |
| Repeat | One signal per coin per 30 minutes |
| Buy | 0.05 SOL, once, slippage 25%, priority fee 0.0005 SOL |
| Position | One at a time |
| Sell — time | The whole position 30 s after the buy actually fills |
| Sell — stop | Sooner, when the middle of the last five prints (0.05+ SOL, either venue, buys or sells, not our own) is 12% or more under our actual entry, and at least three such prints have come since the fill |
| Sell slippage | 30% → 50% → 80% → 95% |
| No new buys when | feed silent 1 s (and for 10 s after it returns) · the swap is replayed/late (2 s+) · a position is open · day's tally at −0.25 SOL · 20 buys in the last hour · wallet under 0.2 SOL · the bot is paused · not armed |
| Day-loss tally | Wallet SOL after minus before for every trade, plus failed orders' fees, plus any SOL found missing while flat. Blocks new buys only |
| Armed | Only while `/root/burst/LIVE` says `on` |

## Files (`reports/books/burst/`)

- `engine.mjs` — the rule, the stop, the limits. No network, no wallet.
- `decode.mjs` — transaction → swaps (from balance changes).
- `tx.mjs` — what a transaction must look like before our wallet signs it; separate rules for PumpSwap and the bonding curve.
- `trader.mjs` — builds, checks, simulates, sends, confirms, sells, reconciles, restores after a restart.
- `run.mjs` — the running program (feed → decoder → engine → orders), minute statistics to `data/feed.jsonl`.
- `jdlive.mjs` — the Jack Duval wallet loader / parser / bonding-curve check / signer, reused unchanged (copied on deploy; the two bots share no files and no wallet).
- `test.mjs`, `fixtures.jsonl`, `orders.json` — 78 tests on real saved transactions and real PumpPortal layouts.
- Tools: `burst_check.mjs` (prelaunch check), `burst_deploy.mjs`, `burst_flag.mjs` (arm/disarm), `burst_newwallet.mjs`, `burst_replay.mjs`, `burst_txshape.mjs`, `burst_fixtures.mjs`.

## What the tests verified (12 Dec 2026)

- Decoder on six real mainnet transactions: PumpSwap buy and sell, our own bonding-curve buy and sell, and Punch's two "dust" prints (USDC-paid buys whose SOL change was only fees) → not swaps. gRPC message shape decodes identically to the RPC shape.
- Punch's real tape through the bot's own decoder and engine (server, read-only): 11,648 transactions → 1,137 swaps (157 dropped as not-swaps). One signal at $856K (10 buyers, 46.5 SOL, +19%), fill $859K, sold at 30 s at $2,089K = +135% after 3.5% fees (prints). Stall 3 s across the signal → no trade. Tape 5 s late → no trade. Every swap twice → same result.
- Order checks on five real PumpPortal layouts (PumpSwap buy/sell, bonding-curve buy/sell): all pass. Seventeen tampered versions are refused: wrong signer, second signer, wrong coin, buy/sell swapped, spend limit raised, wrap amount raised, wrap sent to a stranger, WSOL account not closed / closed to a stranger, oversized fee transfer, added token transfer, unknown program, user not us, pool not priced in SOL, priority fee raised, extra transfer on a sell, transfer from another account.
- Order path on a mocked chain: one buy per signal; position opens with the actual coin amount; the 30 s timer runs from the actual fill; the sell asks for the actual balance; P&L = wallet after − wallet before; not armed → nothing built; tampered or over-spending buy refused before signing; buy never landing → no second buy, dropped only after 45 s and a balance check; failed buy's fee counted; sell timing out → signature and balance checked, then one replacement; first sell landing late → sold once, P&L exact; late cost after close → found by the flat-wallet check; slippage ladder; all sells lost → bot pauses, keeps the position on disk, blocks new buys; restart with a coin held / five minutes late / buy in flight / coin already gone / balance unreadable; feed silent 31 s → the 30 s sale still happens; stale feed and replayed swaps cannot trigger; hourly cap; day-loss stop.
- The stop: 0.03 SOL prints ignored; two absurd prints among the last five do not fire it; our own prints excluded; on a steady 3%-a-print fall it fires two prints after a single-print stop would (−19% instead of −14% in the made-up tape at one print per 0.2 s); a sudden 33% crash fires on the third crash print. On Punch's real tape, forced in at the top ($2,207K and $2,193K): it fired two prints after the first single print, in the same 0.2 s block, 0.7 and 1.6 points lower.
- Buy route dry run on Punch with the existing wallet (nothing sent): PumpSwap buy builds in 111–134 ms and simulates OK at about 0.052 SOL.

## UNVERIFIED until the feed key, the wallet and a real round trip exist

- Shyft: connection, message shape on the wire, speed, completeness, replay depth, keep-alive (the ping/reply behaviour of the stream is written from the library's types, not seen live).
- A real PumpSwap SELL (cannot be simulated without holding the coin), and a real bonding-curve round trip through this bot.
- Real time from trigger to landed buy on an older PumpSwap coin (Jack Duval's ~0.6 s is new bonding-curve coins).
- Whether the rent of the coin account comes back after a sale (it is inside the P&L either way).
- Whether the strategy makes money. One coin (Punch) is the whole evidence.

## Known weaknesses, left as they are

- The trigger's "+10%" compares single prints (first of the window against the latest). The stop uses a five-print middle; the trigger does not.
- Buys paid in USDC or another token do not count toward buyers or the +15 SOL (by the owner's rule: SOL/WSOL only).
- Tips and platform fees stay inside a print's SOL leg (small against 0.05+ SOL).

## To launch (owner's steps and words needed)

1. Shyft key on the server, typed into Termius by the owner (never in chat) — one line that asks for the address and the token and writes `/root/burst/.env`.
2. A separate wallet: `burst_newwallet.mjs` makes it on the server and prints only the address; the owner funds it (0.5 SOL suggested).
3. Owner's deployment go → `burst_deploy.mjs <commit>` (installs, runs the 78 tests on the server, starts pm2 app `burst`, watching only).
4. `burst_check.mjs` → feed, wallet, routes.
5. Owner's arming go → `burst_flag.mjs on`.

## 12 Dec 2026 17:55 UK — ChatGPT's scope note (pasted by the owner) checked against the build

- Matches what is built: both venues, whole market, no age cutoff, SOL/WSOL only, the rule, one position, 30 s from the actual fill, −12% stop, 0.05 SOL, 20 buys an hour, 0.25 SOL day-loss stop, no paper wait, Raydium/Meteora out of scope. Its "receiver and order sender still outstanding" is out of date: both are written and tested offline; neither has run live.
- Added for its point 3: `tools/burst_roundtrip.mjs` — one real 0.05 SOL buy-hold-sell of a named coin through the bot's own order code (to be run only on the owner's word; one PumpSwap coin, one bonding-curve coin).
- NOT built yet, from its list: (a) alerts to the owner when the feed is stale or a sale fails — today these are only written to the log and the status file; (b) the coverage audit against finalized blocks and a concurrent reference (99.5% within 500 ms / 99.9% eventual, per program, busiest 5% of minutes, missed signals counted separately); (c) other quote currencies are counted but not logged trade by trade; (d) a status page.

## 12 Dec 2026 18:10 UK — the page, the three age books (owner 17:59: "a website with all the new coins that we buy… 0 to 6 hours, 6 hours to 24 hours, and 24 hours onwards… start live trading a small amount first, and bring it bigger")

- `burst/page.mjs`, served by the bot on port 8794 with the same site key as the other pages. Format copied from the old bot's book page (colours, type, one card per book, rule line, four boxes today / 6 h / 24 h / total, held now, trades newest first).
- Books = the coin's age when we bought: **0–6 H**, **6–24 H**, **24 H+** (and "AGE NOT KNOWN" only if a creation time could not be read). Same rule and same single position across all three; the split is for reading results, not three separate wallets or rules.
- The coin's ticker and creation time are looked up after a signal (never in the buy path), cached, and saved on the trade. Also on the page: all books together, feed health, alerts (feed silent 3 s+, trading paused), and signals that were not bought with the reason.
- Not yet checked: that port 8794 is reachable from outside the server.
- Size: stays 0.05 SOL. Proposed bar before raising it (for the owner to set): both real round trips done, 50+ real trades, positive after fees across at least 3 days, and stop slippage measured. Liquidity note: at 0.05 SOL our own order does not move the price; at larger sizes on small coins it will.

## 12 Dec 2026 20:45 UK — GPT-6.3 Astra's pre-launch review (pasted by the owner), checked against the code

Verdict of the review: do not arm this version. **I agree.** Checked in the code and fixtures; confirmed real:
- C1 wallet signs BEFORE the simulation (trader.build: signTx then simulateTransaction) — the RPC receives a signed, sendable transaction we may then reject. Also in burst_check.mjs. Fix: simulate unsigned, sign last.
- C3 the buy is sent before its signature is saved (onBuy: send → persist); the 45 s give-up is a clock, not a blockhash-validity check.
- C4 the late-data detector absorbs lag: run.mjs moves its baseline toward the current delay (`S.base += 0.0005 × …` per message ≈ 3 s time constant at 573 msg/s), and a feed that starts late sets the baseline late. Slot updates and pongs keep the engine "fresh" while transactions are missing. Late swaps can still feed the stop. The replay's "5 s late" test never exercised this code.
- H1 the sell test's mock sold whatever the wallet held regardless of the amount encoded in the transaction, and tx.mjs does not check the encoded sell amount against our balance.
- H3 the 30 s timer starts when the confirm loop notices the fill (can be blocked up to 6 s in an RPC call), not at the fill.
- H4 a stale balance read can give a wrong P&L; a crash between writing the trade and clearing the position double-counts; damaged history resets the day tally.
- H5 the hourly cap counts signals, not buys (engine pushes to `buys` before the trader decides); a blocked late signal still burns the coin's 30-minute cooldown.
- H6 disarming during a build does not stop the send.
- Decoder rent: the saved real buy shows the new coin account funded with 767,350 lamports, not the 2,039,280 the decoder assumes; the sale returns it. The test asserted the wrong figure. (Side answer to an open question: on the bonding curve the account's rent DOES come back at the sale.)
- Replay bug: burst_replay.mjs only ticks the engine in gaps between prints, so the 30 s exit can be decided late or never on a busy tape (Punch showed the sale decided 31.4 s after the fill). The +135% stands as arithmetic on prints only.
- Deploy tool's syntax check on `.mjs.new` names; /health open before the key; page reads history on the trading loop.
- Business point: Shyft $199 ≈ 3.49 SOL a month ≈ 70 stakes of 0.05 SOL; at 1,000 trades a month that is about 7% of stake per trade just for the feed.

Where I differ (judgement): building orders locally from the official program definitions is the right end state but is a large change — not a precondition for a 0.05 SOL pilot once signing-last and exact-amount checks are in. Sending further sell attempts when status and balance are unreadable is deliberate (a sale reduces risk and cannot double-sell). The 95% last step of the slippage ladder stays for the stop exit; could be capped for the timed exit.

Fix order proposed: C1, C3, C4, H1, H3, H5, H6, H4, decoder rent, replay tick, deploy/page; then rerun tests and the Punch replay. Nothing deployed; waiting for the owner's go on the fixes.

## 12 Dec 2026 21:10 UK — fixes made after the Astra review (owner 20:49: "they're making some fair points… let's fix them"); busiest-coins board added

**Still not deployed, not armed. 116 tests pass (was 78). Punch replay re-run on the server with the corrected code and corrected replay.**

Fixed (file → what):
- `trader.mjs` build(): the transaction is simulated UNSIGNED; the wallet signs only after the checks, the spend check and a last gate (still armed, not paused, feed alive, entry not older than 1.5 s). `burst_check.mjs` can no longer sign anything.
- `trader.mjs` onBuy()/onSell(): signature and blockhash are saved to disk BEFORE sending; re-sends stop once the order is seen.
- `trader.mjs` finishBuy(): a missing buy is not dropped on a clock — the chain is asked whether its blockhash can still land, and the coin balance is read; unresolved for 3 minutes → pause with the position kept. Coins that turn up late are adopted and dated from when the order was sent.
- `fresh.mjs` (new) + `run.mjs`: a trade's age = blocks behind the chain head × 200 ms; the head comes from the feed AND an independent RPC asked every second; nothing adapts. 2 s+ behind = late: cannot trigger, cannot move the stop. No independent head for 5 s → buys blocked. Only transaction messages count as the feed being alive. Ten clean seconds required after start and after every reconnect. A watchdog alerts WHILE trades are missing (5 s), not only when they return.
- `engine.mjs`: windows cut by each trade's own time (old trades behind a fresh one are not counted); stop uses prints from after the fill only; hourly cap and the coin's 30-minute cooldown count SUBMITTED orders (bought()), not signals; a failed sale is retried every 20 s; restore() re-asks an exit that was already decided.
- `tx.mjs`: a PumpSwap sell must carry EXACTLY the raw coin amount we hold and must ask for some SOL back. The test mock now executes the amount written in the transaction.
- `trader.mjs` confirm()/observe(): the wait for a fill is woken the instant the feed shows it; the 30 s timer runs from the fill (feed observation, or the fill's block), not from a slow RPC answer.
- `trader.mjs` close()/init(): a trade is keyed by its buy signature and never counted twice; balance reads carry the block number and older reads are ignored; the day's tally, last hour's buys and cooldowns are rebuilt from saved history; unreadable history or position file → start paused.
- `decode.mjs`: the SOL put into / returned from our own coin account is read from the transaction (767,350 lamports on the saved real trade), not assumed.
- `burst_replay.mjs`: exit timer checked at every event; only verified Pump-venue swaps; fills from 0.05+ SOL prints of the right direction. `burst_deploy.mjs`: staged and tested in a release folder with normal file names, feed library pinned, every deploy DISARMS. `burst_roundtrip.mjs`: refuses while the main bot is armed or holding; exit code 1 if anything is left. Page: `/health` says only ok / not ok; no key file → page closed; history read is cached.

Punch replay with the corrected code (commit after 9f8ad9295f): signal $857K (10 buyers, 46.5 SOL, +19%), fill $859K, sale decided exactly 30.0 s after the fill, lands $2,069K = **+132%** after 3.5% fees (prints; was +135% when the buggy replay decided the sale 1.4 s late). Tape 5 s late → no signal. Duplicates → same result. A 3 s stall across the signal → the first signal is NOT traded; ten clean seconds later the same coin triggers again and is bought at $1,455K (the rule allows it: 80 buyers, +22% in 10 s). OPEN DESIGN QUESTION for the owner: should a coin whose first signal was missed be bought on a later signal at a much higher price?

New: `board.mjs` + page card "BUSIEST COINS — LAST 30 MINUTES" — top five by SOL traded in the last half hour, with the last five minutes, net buying, buyers, price move, market cap. Display only; it buys nothing. Buy buttons on the page are NOT built (see chat: a page whose link can spend from the wallet needs a real login first).

Not done from the review (stated limits): orders are still built by PumpPortal, not locally from the official program definitions; the bonding-curve route's amounts are not readable by our checks (simulation is the guard there); instruction/event-level decoding; integer-lamport accounting; phone alerts; coverage audit; shadow books for alternative triggers and exits. Helius credits this session on the burst work: about 9,500.

## 12 Dec 2026 21:35 UK — memory (owner 21:28: "the memory should be refreshed every 24 hours… we don't need it really, this is just trying to find fresh coins")

- Measured with a simulated 24 h at 58 trades a second through the engine and the board (`/tmp/memload.mjs`, same code): BEFORE the fix the duplicate check held 300–400k entries and the process reached **741 MB** — over the 600 MB pm2 limit in the deploy tool, so the bot would have been restarted by pm2 every few hours. AFTER keeping the duplicate check to 2 minutes: heap flat at **47–61 MB**, process ~330 MB (in the test, including 200k fake wallet names), 7k dedupe entries, ~400 coin windows, ~470 board coins — the same at hour 4 and hour 24. Nothing grows with time. 116 tests still pass.
- So no daily restart: a restart costs 10 s of no buying and, with a coin held, a restore; memory is bounded by time instead. pm2's 600 MB limit stays as a backstop.
- Server (21:31 UK, burst_mem.mjs): 3.9 GB RAM, 1.9 GB available, 2 GB swap (40 MB used), no out-of-memory kills in the kernel log. 2 CPU cores, load 0.6. Biggest user: the old bot `older` 1,268 MB and 80% of a core, with NO memory limit. Disk 16% used. The news-burst bot fits; CPU is the tighter of the two and is unmeasured live.
- What is on disk grows slowly (trades, orders, minute rows); not reset — it is the record.

## 13 Dec 2026 00:20 UK — owner's question: would the bot have caught CONCENTRIC (AejoXuZM4ATs1bv2wk8iKiBUKNoBnxnnS4bzUDPxpump)?

- DexScreener at 00:10 UK: launched on pump.fun 21:33 UK 12 Dec, on PumpSwap 21:43, $405K, +782% in an hour, $489K traded in the hour. Other pump coins are priced IN it (so its address is in many unrelated transactions: 12,000 transactions held only ~1,000 of its own swaps — replay reads were cut at 22:49).
- Replay through the bot's own code (burst_replay.mjs, f937b53): (1) fires at the LAUNCH, ~$4K (14 buyers, 15 SOL, +109% — the launch crowd), 30 s → +77% after fees (prints); (2) the second move: signal **22:40:07 at $37K** (10 buyers, 16.9 SOL, +43%), fill $36K, sold at 30 s at $35K = **−6%**; the coin then went to $152K by 22:48 and ~$405K by 00:10. The 30-minute cooldown would have blocked a new buy until about 23:10; whether it fired again after that is not known (read cut).
- Lesson for the exit (not changed; frozen): on this coin the signal was early and right, and the 30 s exit threw the run away. ChatGPT's "continue only if strongly profitable at 30 s" would not have held it either (−6% at 30 s). Also: the rule fires on fresh launches whenever 10+ wallets pile in — the 0–6 h book will be mostly launch snipes.
- Credits: about 3,600 for three replays.

## 13 Dec 2026 00:36 UK — the bot's own wallet made on the server (owner's yes 00:34)

- Address (public): **4C5Wc31G4YZiP4TrfhS4kWB6etpVaq3WeqvRiNgN5oy2**. Key only in /root/burst-wallet/wallet.json (root only, made on the server, never printed or sent). Owner to fund about 0.5 SOL from Phantom. Withdrawals only to his Phantom wallet ARNZSdpFx5PAZBNWK7UJ1pR8P9cK7jNmgX9YwY3rAZXz.
- Still needed: Shyft address + token on the server (owner, Termius line); deployment go; exit rule decision (owner 00:26: no 30 s sale — trailing stop to be tested); arming go.

## 13 Dec 2026 01:05 UK — ChatGPT on the feed choice (pasted 00:59), checked

- Its verdict: don't pay Shyft yet; test the free Supanode FOCUS 24-hour trial (no card) first; Shyft Build is a good candidate and if bought, buy Build, one month, turn off renewal at once.
- Checked and accepted: Supanode offers a 24-hour self-serve gRPC trial with no card (their docs; portal address in their docs is stg.portal.supanode.xyz). Shyft's own best-practices page warns that streaming Pump.fun-class programs in one subscribe request can overwhelm a single client and cause backlog and disconnects, and recommends splitting the load and keeping business logic off the receiving thread — our run.mjs does exactly what it warns against (one subscription, decoding and the rule in the receive callback). Shyft's refund policy: performance figures not guaranteed, outages not refundable, "fair use" with no published number.
- NEW FACT it did not have: **our server is in DigitalOcean nyc1 (New York)** (burst_where.mjs). Supanode and the RPC Fast trial are Frankfurt only (~80–90 ms across the Atlantic); Shyft has a New York endpoint. So a Frankfurt trial can test whether our server keeps up with the full feed (CPU, backlog, decoding) but not the speed we would get from a New York feed.
- Accepted small fix: the reconnect asks for a replay only if the last trade was under 25 s ago and starts 10 blocks back — must stay inside each provider's replay depth (Shyft ~150 slots ≈ 30 s by its docs; Supanode/Chainstack ~100 ≈ 20 s).
- Proposed order: Supanode free 24 h in watch-only mode (receiver load test) → if the server keeps up, Shyft Build on the New York endpoint, one month, renewal off → 24 h coverage check → round trips → arm.

## 13 Dec 2026 01:30 UK — feed decision after ChatGPT's second review (pasted 01:27)

- Owner's Helius (screenshots 01:10): Developer plan, 10M plan credits used, 35.7M of 50M autoscaling used, $178.72 autoscaling this cycle, resets in 4 days. Business would be $499 for 100M credits incl. LaserStream.
- ChatGPT reconstructed binary Yellowstone updates for our two programs from 48 recent blocks and the Punch window: average ~7.1 KB per message (curve 4.9 KB, PumpSwap 7.9 KB), not the ≤1.6 KB that Helius Business's spare 47M credits would allow → ~10.5 TB/month, ~$1,315/month on Helius. Plausible against our own sample (968 MB / 2 min of JSON ≈ 14 KB a message). Accepted: **do not upgrade Helius for this feed.**
- Seven-day Solana gRPC monitor (built by Helius; PumpSwap only; Shyft absent): Newark P99 behind the fastest — Alchemy 3 ms, Helius 67 ms; worst hour P99.9 Alchemy 60 ms, Helius 86 ms. Our server is in New York → stay in New York.
- Plan agreed (owner to confirm): (1) Supanode free 24 h, watch-only, on the NYC server — tests whether the server keeps up (Frankfurt feed, so not a speed test); (2) if it falls behind, separate the receiver from the trading logic or a separate NYC server (~$24/month); (3) Shyft Build, New York endpoint, one month, renewal off; (4) 24 h against Alchemy Newark as the reference (~$26 at ~7 KB a message; Alchemy's own caps do not cover gRPC, so the bot must stop itself at a byte limit); (5) pass marks 99.5% within 500 ms, 99.9% eventually, both programs, busiest minutes, zero missed tradable signals; then round trips; then arm.

## 13 Dec 2026 02:40 UK — LIVE ON ALCHEMY, WATCHING ONLY
- Feed: Alchemy Yellowstone gRPC, Global endpoint (routes to nearest healthy region; New York for us), key locked to IP 159.89.50.72. Alchemy CU limit set at 50M CUs/month (~$26) — that limit does NOT cover gRPC streaming ($75/TB, no Alchemy cap).
- Owner 02:29: "$50 a day" data limit → BURST_DATA_CAP_USD default 50: blocks buys and closes the feed until midnight UTC (kept open while a coin is held). Bytes = sampled re-encoded size, else 7,100 B per tx message. Check against Alchemy's dashboard after the first day.
- Owner 02:29: "35% stop loss. Just keep it like that" + 00:26 "remove the sell thing" → NO timed sale; TRAILING 35% stop on the five-print middle (=−35% from entry until it rises). Fixed version: trail:false. OPEN QUESTIONS put to him: one position at a time + no time exit = a held coin blocks every other signal; a dead coin with no prints is never sold.
- Wallet 4C5Wc…5oy2 funded 0.5 SOL from the Jack Duval wallet (sig 4vphtz…kY9, 02:27). Page: port 8791 (8794 is Montra's), same site key. Page: WALLET & PROFIT card, FOMO / Axiom / X links per coin (X = coin's own account from its metadata, else an X search of the address).
- Fix: while not armed a coin re-signalled on every trade → watch-only now gives the coin its 30-min quiet period (test added; 124 pass).
- PRELAUNCH CHECK 02:38 (commit 1be3a6e): 361 msgs/s, 161 swaps/s decoded; delay beyond the fastest message: middle 5 ms, 95% < 24 ms, 99% < 148 ms, worst 157 ms, 0 over 500 ms. Replay reaches back ~48 h. Both BUY routes simulate OK (PumpSwap 0.0557, curve 0.0528 SOL). SELL routes unverified until a real round trip. Armed: off.

## 13 Dec 2026 02:44 UK — ARMED (real 0.05 SOL)
- Owner 02:43: "start immediately… such a small amount". Skipped the separate round-trip test: the first real trade is the sell-route test. If a sale fails the bot retries with more slippage, then pauses itself and alerts.
- Re-buy rule NOT yet chosen (asked 02:41: 1 = 30 min from buy [current], 2 = 30 min from sale [recommended], 3 = once a day). Dead-coin / blocking issue with no timed sale still open.

## 13 Dec 2026 02:55 UK — DISARMED after 11 minutes live. Real result: 7 trades, 1 up, −0.182 SOL (wallet 0.5 → 0.318082654)
| UK | coin | venue | age at buy | result | held |
|---|---|---|---|---|---|
| 02:44 | GOAT | curve | 0 min | −22.9% | 49 s |
| 02:45 | Ł (6Ceg) | curve | 0 min | −92.3% | 48 s |
| 02:45 | Maui | curve | 0 min | −65.2% | 5 s |
| 02:45 | Floor | curve | 0 min | −72.4% | 72 s |
| 02:47 | Ł (GHrK) | curve | 0 min | −66.3% | 121 s |
| 02:49 | Quantpunch | curve | 0 min | −49.7% | 189 s |
| 02:52 | BITPENGU | PumpSwap | 2 min | +5.0% | 284 s |
- WHY: 6 of 7 were coins in their FIRST MINUTE on the bonding curve. Launch bundles/snipers make 10 buyers +15 SOL +10% in seconds, then dump; the "35%" stop sold at −50% to −92% because the price fell faster than prints arrived (sale landed far under the stop line). The rule was built on Punch (days old, PumpSwap). It must not run on launch-minute coins.
- Every sale landed on the first try (sell route works on both venues). Buy land time 143–277 ms after the decision.
- GPT-6.3 Astra review (02:54) — confirmed in code: (1) trader.mjs:70 treats an empty PROCESSED token read with no minimum slot as "already sold" → can record a sale without selling; (2) sell slippage ladder ends at 95% with a 1-lamport floor; (3) sell path sends even if the position file failed to save; (4) no RPC head for 5 s → all prints "late" → stop cannot fire; (5) final signing gate omits freshFrom; (6) run.mjs comment swallowed `let usd` → page 500 — FIXED and redeployed (commit after 1be3a6e), still disarmed.

## 13 Dec 2026 03:15 UK — owner's go ("make the changes… first 30 minutes… continue"). Deployed 4be2930, DISARMED, PAPER TRADING
Exact parameters now:
- Only coins 30+ minutes old (creation seen on the feed, or looked up; unknown age → no buy). Buy: ≥10 buyers, ≥+15 SOL net, ≥+10% price in 10 s.
- Sell: trailing 35% from the highest 5-print median (−35% from entry until it rises), OR no qualifying trade on the coin for 60 s. No timed sale.
- Re-buy: 30 min after the SALE; max 2 buys of one coin per UTC day. Day-loss 0.1 SOL (real only). 20 buys/hour. Stake 0.05 SOL. One coin at a time.
- Sells: slippage 15/25/40%, retry cycles 40/60% after 20 s, 60 s, then every 120 s. A zero coin balance counts as sold only with a sale sent AND a confirmed read at/after the buy's slot showing zero.
- Paper while disarmed: entry = first print ≥250 ms after the signal, sale = latest print 300 ms after the exit decision, result = 0.05 × change − 0.0016 SOL. paper.jsonl; never touches the real tally.
- Mistake made twice tonight: a `//` comment added mid-line swallowed code (page `usd`, delay stats, day tally). Use /* */ for inline notes in these one-line files.

## 13 Dec 2026 03:31 UK — LIVE AGAIN (real 0.05 SOL)
- Owner topped up: wallet 2.051830 SOL (was 0.318083 → +1.733747 deposited). Money put in now 2.233747 SOL in total (0.5 + 1.733747) — page PUT_IN still says 0.5: update BURST_PUT_IN.
- DAYFROM = 03:31:49 UTC: the day-loss count (0.1 SOL) starts from here. Armed by burst_golive.mjs. First seconds: age filter already skipping coins under 30 min.

## 13 Dec 2026 03:55 UK — second Astra review checked; deployed ae0cf23, re-armed
- CONFIRMED + FIXED: (1) after 30 min of feed uptime an unknown-age coin was treated as old (run.mjs ageOf) — the hole would have opened at 04:18 (30 min after the 03:48 restart); now unknown ALWAYS blocks, lookups at 3 buyers with retries 2/5/15 s, ages saved in data/ages.json. (2) the real day-loss limit is now checked by the trader at buy and at signing (paper-mode flag race). (3) paper no longer uses live hourly/per-coin counters. (4) restart with a zero read and no sale on record keeps managing the coin (pause new buys only). (5) after every sale a confirmed wallet-wide read must show zero, else it keeps selling. (6) path.jsonl: every qualifying print of an entered coin, in order, fill → 30 min after fill and after sale.
- NOT YET FIXED (lower risk, noted): pause reasons can overwrite each other; PumpSwap min-proceeds not independently checked (ladder caps at 40/60%); bonding-curve sell amount/direction unchecked (simulation is the guard); retry fees uncapped; UTC midnight rollover checked once a minute; burst_golive resets DAYFROM each run; with no RPC clock, replayed prints count as current; first sell waits for balance reads before building.

## 13 Dec 2026 04:01 UK — third Astra review: 2 reconciliation gaps fixed (unreadable balance on restart keeps the coin managed; unconfirmable sale not booked, buys paused until confirmed), paper sales no longer set the live cooldown, path.jsonl has owner/index/event time + dedupe + stays open while held. Deployed 96ce3bd, 140 tests, re-armed. BITPENGU held 25 min, ~+25%. Still open: sell price not independently checked against a quote (we only ask PumpPortal for the slippage); path tracking not persisted across restarts; BITPENGU path incomplete (bought before the recorder).

## 13 Dec 2026 06:27 UK check
- BUG FOUND + FIXED (c45e466): ZK256 could not be sold from 05:22 to 06:25 — PumpPortal rounded the sell amount down by 1 raw unit and checkAmm demanded an exact match (71 refused tries, never sent). Now ≤ one millionth (min 10 raw) under the held amount is accepted, never more; leftovers < 0.001 coins count as none. ZK256 then sold at +138.8% (+0.069 SOL) — LUCK: the 05:22 decision (stop at ~−25%) would have lost ~0.013.
- Current-rule trades (since 03:31): BEPE −45.8%, BITPENGU +59.9% (held 94 min), CATCLIPSE −20.0% (no trades 60 s), ZK256 +138.8% → +0.066 SOL. Wallet 2.118256. Data 40 GB ≈ $3.00 by 06:27.
- Age filter: 53 of 54 signals 05:2x–06:2x were coins under 30 min.

## 13 Dec 2026 07:30 UK check
- Since 06:27: LOOKSMAX (122 days old) +4.5% (no trades 60 s), ZK256 again (2nd buy today) +42.9% (trailing), ZKOIN (2 h) −40.9% (35% stop; sale ~2% under the line). Current rules total 7 trades, 4 up, +0.069 SOL. Wallet 2.120483. No sell failures since the fix. 313 signals since 06:25: 280 blocked as under 30 min.
- Buys REFUSED by our cost check ("simulation shows the wallet paying 0.0574–0.064 SOL") — 3 missed buys; check whether the cost limit is too tight for fast-moving coins (it is the guard against overpaying).

## 13 Dec 2026 08:36 UK check
- Since 07:30: zk256 (Da6B, 35 min old) −27.8% (35% stop). Holding 👍 (28Xc…, 6 days old, bought 08:25), high 2929 / last 2183. Current rules: 8 closed, 4 up, +0.055 SOL. Wallet 2.042761 + 👍. Buys refused: 1 more by the cost check (0.0603), and DRijWD 11× simulation error 6005 (coin mid-migration) within 5 s.
- Jack Duval wallet 0.545680 (+0.0448 since 06:27).

## 13 Dec 2026 09:40 UK check
- Since 08:36: 👍 (6.4 days) −12.1% (no trades 60 s), PULSE (32 min) −31.5%, WONDER (5 days) −38.6%. Holding Uni (36 min old, bought 09:33). Current rules: 11 closed, 4 up, +0.014 SOL. Wallet 2.007886 + Uni. 2 buys FAILED on-chain (6004/6002 slippage, ~0.0005 fee each), 1 more cost-check refusal (5 today). Pattern so far: losers −20 to −46%, winners +4.5/+43/+60/+139%.

## 13 Dec 2026 10:42 UK check
- Uni (33 min old) −109.7% (−0.0548 SOL): stop decided at 1098 but the sale landed at 51 (price −96%, 2 tries) — a RUG, liquidity gone between decision and sale. WONDER again (2nd buy today) −19.3% (no trades 60 s). Holding BOUNCER (12 days old, bought 10:30). Current rules: 13 closed, 4 up, **−0.050 SOL**; day count −0.050 of −0.1. Wallet 1.947023 + BOUNCER. 8 PumpPortal 400s on one buy (not sent, free). Data $6.24.

## 13 Dec 2026 11:45 UK check
- BOUNCER (12 days old, bonding curve) **+218.2% (+0.109 SOL)**, held 27 min, trailing stop. PRINTER (54 min) −30.7%. Holding BRUME (45 min old, bought 11:40). Current rules: 15 closed, 5 up, **+0.044 SOL**. Wallet 2.038516 + BRUME. No sale problems. Data $6.96.

## 13 Dec 2026 12:04 UK — SLOTS live (708f584)
- Owner 11:56: "let's not have one [coin] at a time… hold as many coins as possible". CONCENTRIC had signalled 7 times today, every time skipped as "position open" (56 signals skipped that way since 06:25).
- 10 engine+trader slots (BURST_SLOTS) share feed, wallet, cooldowns, per-coin counts, hourly buys (20), the real day tally (0.1 SOL) and the held-coin set. Results per trade from its own transactions (buy SOL, sale SOL, failed-sale fees). Late-cost check off with slots. 148 tests.
- Before the switch: BRUME (40 min) **+113.1%** (+0.057). Current rules 16 closed, 6 up, +0.100 SOL. Wallet 2.150290, flat. Armed 12:04.

## 13 Dec 2026 13:00 UK — EXIT STUDY (tools/burst_exits.mjs, GeckoTerminal 1-min candles, 3 h after each signal)
- 60 of 72 coins since 03:31 (13 bought, 47 skipped for no free slot; BOUNCER/QCAT/ZKCOIN had no candles; the last 12 not yet run). Model: entry = signal-minute close +2%; stops test a candle's low against EARLIER highs; sale 8% under the line; TP fills 3% under; 0.0016 SOL fees.
- Totals (SOL, 0.05 a coin): trail 35% (now) −0.394 · trail 25% −0.299 · trail 50% −0.667 · sell at 2x else trail 35% **−0.202** · sell at 3x else trail 35% −0.302 · half at 2x rest trail 35% −0.298 · hold 30 min no stop −0.502. 2x take-profit was the least bad in BOTH halves.
- The model is PESSIMISTIC: on the 13 coins actually bought it gives −0.125 for trail 35% where the real result was −0.050 (minute-candle wicks + the 8% haircut). Use it to rank rules, not as profit.
- Peaks within 3 h: 17/60 coins reached 2x at some point, 9/60 reached 3x — but many dipped through the stop first (老吴 peaked 7.5x and every rule lost on it).
- REAL trades argue the other way: BOUNCER +218% and BRUME +113% (not in the candle study) would have been capped near +94% by a 2x sale; on the real current-rule trades a 2x cap ≈ −0.05 SOL worse. Inconclusive; compromise to consider: sell half at 2x, trail the rest.
- Since 11:45 (live): BRUME (40 min) +113.1%, JEWDOLPH (33 h) −24.1%. Slots live 12:06; a coin retried a refused buy twice a second → 60-s cool-off added (150 tests), redeployed 12:44.

## 13 Dec 2026 13:46 UK check
- Since 12:41: PUMPCHAT (20.6 h, curve) −12.7%, LILBOO (5 days) −31.8%, ZAP (8.9 days) −5.7% (no trades 60 s). No two coins held at once yet. Current rules 21 closed, 7 up; day count since 03:31 +0.061 SOL. Wallet 2.113151 flat. No sale problems. Data $8.80.
- Jack Duval wallet 0.586261 (+0.027 since 12:41).

## 13 Dec 2026 14:45 UK — TIGHT-STOP STUDY (tools/burst_grid.mjs, 40 rules, same model, 58 coins; candles cached in data/candles/)
- Owner asked about a very tight stop right after buying. Every rule is negative in this (pessimistic) model. Best: hard 20% + trail 25% + sell at 3x −0.215; current trail 35% + sell at 2x −0.227; current rule (trail 35%, no TP) −0.402. Tight hard stops are among the WORST: hard 10% wins 5/58 (stopped out by normal wobble), hard 10% + trail 35% −0.424.
- Differences between the better rules are ~0.003 SOL a coin — inside the model error (model −0.125 vs real −0.050 on the 13 bought coins). The skipped coins lose under every rule: the edge has to come from WHICH coins are bought, not only how they are sold.

## 13 Dec 2026 14:52 UK check
- Since 13:46: CONCENTRIC (another coin, 8WbV…, 112 min old, curve) **+91.1%** (+0.046, held 36 min, trailing stop); ETHEL (1.9 days, curve) −66.6% (−0.033; stop line 51.9, sale landed 32.8 — fast dump). Still never 2 coins at once. Current rules 23 closed, 8 up; day count since 03:31 +0.074 SOL. Wallet 2.125383 flat. 38 eligible signals since 12:44 but only 2 buys — check how many were refused/not sent.

## 13 Dec 15:41 UK check (owner asked: age split, top-10/bundle/holder filters, DYxN4…)
- Since 14:52: AUGHHH −2.7%, PULSE (2nd buy) −28.1%, PARTNER −29.2%. BRUME bought again ~15:15 and DYxN4… bought 15:17:45 (AMM, entry 13,283 SOL mcap, filled 257 ms) — first time two coins held at once. Wallet 1.988 SOL with both open.
- Age split, current rules (03:31 on, 25 closed): coin age under 6 h → 12 trades, 5 up, +0.078 SOL; over 6 h → 13 trades, 2 up, −0.033 SOL (−0.142 without BOUNCER). Small sample, leaning toward the young side; not yet a rule.
- Owner's filter idea (top-10 holders %, bundle %, holder growth at 5/10/15 min): the bot records none of these at the signal today. LESSONS: holder concentration from trade logs is blind (needs a chain snapshot); on launch coins nothing at entry separated winners except the bundle-launch type and the holders-per-buyer rug tell. Proposal: record top-10 %, bundle %, holder count and holder change over the last 5/10/15 min at every eligible signal (bought or skipped), test thresholds after ~2 days. Awaiting go; asked which direction his 13% / 5% thresholds mean.

## 13 Dec 16:46 UK — recorder live; why-not-bought; steady-climb test
- Recorder deployed 16:17 (commit 33e32fe, 159 tests), re-armed 16:19. data/record.jsonl: per burst (bought/skipped/refused, not launch-age) stream stats for 5/10/15 min (buys, sells, different buyers/sellers, NEW buyers, SOL) + GMGN info/security/top-20-holder summary at 0/+5/+10/+15 min. Record-only.
- 12:44–15:59: 36 coins eligible, ~11 bought. Not bought: PumpPortal 400 on 9 coins (45 tries; DqZqad 22, 3kepgk 12), cost check > 0.057 SOL on 9 coins (0.057–0.063; limit stake×1.02+0.006, includes account rent), simulation errors 6005/6004/6002/6063 on 8 (correct refusals). Fixes proposed (retry with explicit pool; cost limit allowing rent), awaiting go.
- Since 14:52: AUGHHH −2.7, PULSE −28.1, PARTNER −29.2, Punch +3.3 (bought $765K 15:17, high $1.29M, trail sold ~$815K), ymgGfu −2.5, BRUME (2nd) closed before 16:17. Two coins held at once for the first time (BRUME + Punch). Wallet 2.093 at 16:17.
- Steady-climb study (tools/burst_climb.mjs; 94 coins that had a 30+ min burst today; GeckoTerminal 1-min candles; entry close+2%, trail 35% sold 8% under, fees; max 2/coin/day, 30-min cooldown). Same pessimistic model for all rows (BURST row −0.805 here vs the real current-rule result ≈ +0.07):
  BURST 97 trades 18% up −0.805 (no-best3 −0.952) · +30%/15m 98, 29% up, −0.251 (−0.527) · +50%/15m 89, 28%, −0.274 · +100%/15m 60, 22%, −0.212 · +30%/30m 108, 24%, −0.271 · +50%/30m 99, 25%, −0.315 · +100%/30m 81, 20%, −0.386.
  Reading: every climb rule beats the burst trigger in the same model (more winners, ~0.5 SOL less loss) but all are negative. Punch: the climb rules fired at 08:00 ($83K) and 09:17 ($178–196K) and both stopped out (−9 to −23%), using up the 2-a-day limit before the 14:45–15:45 run — the climb trigger would NOT have caught Punch's big move. Caveat: some candle sets come from a different pool than the one we trade (BOUNCER $511K vs our $18K), names collide (several ZK256 mints). Not a rule; candidate for a second book once recorder data shows which climbers to avoid.

## 13 Dec 17:26 UK — why buys are refused (tools/burst_refused.mjs, 35 coins refused 12:44–17:19 UTC)
- PumpPortal 400 (11 coins): EVERY one is a non-pump.fun token (mint not ending "pump"; e.g. …Uyr, …SETCH, …KbT) whose PumpSwap pool has ~$0 liquidity while the real market is on Meteora (DYN2/DLMM). PumpPortal answers 400 for every pool setting (auto, pump, pump-amm, raydium, raydium-cpmm, launchlab, meteora-dbc) — it cannot trade them at all, so retrying with a named pool will NOT help (proposed fix withdrawn). Our "price" for them comes from the near-empty PumpSwap pool (market caps like $423M), so the bursts are fake. Only ORDILINK had a real PumpSwap pool ($41K liq). Proposed: skip non-pump.fun tokens before trying to buy (saves the 2-a-minute retries). Model if bought: 11 coins, 3 up, −0.078 SOL.
- Cost check > 0.057 SOL (13 coins): the price moved up between PumpPortal's quote and our simulation, on thin pools — chasing. Model if bought: 13 coins, 1 up, −0.218 SOL; most are now near zero. The check is protecting us — keep it (earlier "loosen it" proposal withdrawn).
- Simulation errors 6005/6004/6002/6063 + 1 on-chain fail (11 coins): pool moved / slippage; model 2 up, −0.066 SOL (GPT6.3 +107% still open is the one miss). Correct refusals.
- All 35 refused coins together: model −0.36 SOL. The blocks are not costing money; the cost-check ones are saving it.

## 13 Dec 2026 · Classic, Momentum and Independent Growth

The owner chose Classic plus two new real entry rules, no new paper books, and the existing 35% trailing stop to let winners run. A rise of 50%, 2×, 3× or 4× is a measurement point. None forces a sale. The active release, UTC activation time and spot SOL/USD quote appear on the dashboard. A missing quote stays unavailable.

### How orders are selected

- In the burst settings file, `BURST_BOOKS` can be `all` (default), `classic`, `both` (new books only), `momentum`, `independent` or `off`. An unrecognised mode blocks entries. The LIVE flag is separate. When disarmed these books can log signals but create neither trades nor simulated positions. Exits remain active. Older positions, logs and the original 10-second replay rule remain available.
- **Classic** retains the original single ten-second window, with ten buyers, +15 SOL net and a rise of at least 10%. It can trade without the three-second check. If multiple rules qualify on the same trigger, assign one order to Independent Growth first, then Momentum, then Classic. Save every match, including the Classic check mark. Open positions and cooldowns can block later signals.
- **Momentum** looks at the latest 3, 10, 30, 60 and 300 seconds of trades. Any complete window may qualify. It needs 10 distinct buyers, at least 15 SOL more bought than sold and a price rise of at least 10%, with at least 3 buyers, positive net buying and a rise in the last 3 seconds. The same 0.05 SOL minimum print size applies. Age must be known and at least 30 minutes. These are starting thresholds, with no measured live edge yet.
- **Independent Growth** requires Momentum plus observed holder growth and buyer history in a qualifying window. Estimated groups must number at least 80% of buyers. The largest group can supply at most 25% of gross buying. At least 60% of buyers must have entered from zero and stayed. That count less observed full exits must reach half the buyer count. Three or more established groups must still have an established entrant holding. Missing or inconsistent balance evidence blocks this book. When both books qualify the order is assigned to Independent Growth once and both matches are saved. In combined mode the other signals may trade as Momentum, including coordinated bursts.
- Evidence comes from the existing feed. A wallet first seen within five minutes is newly observed. An established wallet was first seen at least 30 minutes ago and traded two other mints at least five minutes ago. Cold starts need at least 30 minutes of observations for Independent Growth. Recent shared direct funding and repeated same-slot purchases on different other coins can link buyers. A service can look like one funder. The feed omits most funding transfers, ordinary token transfers and accounts outside the observed transactions. Estimated wallet groups cannot establish who controls a wallet. Holder growth refers to observed signer balances only.
- The 5-minute ceiling applies to momentum decisions. Older wallet evidence, the 30-minute age filter, cooldown, post-sale path research and record-only GMGN snapshots have separate purposes. Wallet evidence is computed locally. All three rules require GMGN top ten holdings of at least 14% and bundlers of at least 5% for coins under 24 hours old. Total fees must reach 5 SOL under six hours or 3 SOL from six to under 24 hours. A missing answer blocks the purchase. Its wait is separate from the 1.5-second build budget, and the overall stale-signal check still applies. A break in clock or feed coverage clears the candidate windows. Ten clean seconds are required after recovery, with longer windows becoming eligible as they fill.

### Money and exits

- All three books share the same 0.05 SOL stake, wallet, slots, per-mint claim, 20 hourly submissions, two buys per coin per UTC day, 30-minute cooldown and 0.1 SOL realised daily loss stop. The wallet guard serialises pending purchases and checks the clock, funds, reserve, shared pauses and limits again before sending. A balance read overlaps order building, then another checks for a balance change during unsigned simulation. The added RPC latency needs measuring on the actual server.
- The highest median of up to five qualifying post-fill prints sets the trailing line, starting at entry and requiring at least three prints before triggering. The 60-second quiet exit requires an active feed. On a confirmed sale, new books use the wallet lamport changes of their own confirmed transactions, including failed attempts. Incomplete proof holds the journal and pauses entries while it is checked. The loss tally uses settlement time. The display and report group trades by exit, which can differ near midnight.
- A 35% trailing stop is a decision threshold. Thin liquidity, a falling price, transaction failure, missing data and slippage can cause larger losses. The daily stop cannot bound losses on already open positions. The existing decoder and the limited static inspection of the bonding-curve router still apply. A higher hit count cannot establish profitability.

### How to compare the exits

The dashboard separates the three books and historical trades. The comparison groups closed trades by eligibility at the actual trigger. The shared group counts toward both eligibility totals and must not be added a second time. It measures actual closed P&L on common fills. A separate bot with a different wallet, timing or limits could have different results.

An observed crash means the median of the last three to five qualifying prints fell at least 80% from a verified entry within five minutes of the fill. This observation continues after a sale. It cannot establish fraud. A clear observation requires at least three prints in every minute and continuous coverage. Missing evidence, gaps and restarts can leave an outcome unknown. This metric has no effect on orders.

Deployment history is stored in `data/releases.jsonl`. Each entry records the commit, UTC timestamp, SOL/USD quote when available and trading parameters. A rules change creates a new rule ID. Each order keeps the original entry rule and release through settlement. Original history stays separate. The dashboard shows token signal, entry and exit prices in SOL. The upgrade normally waits for all positions to close, preserves DAYFROM and leaves LIVE off until a separate authorised enable step. With the optional `carry-one` argument and expected previous commit, it can also restore one settled, unversioned Classic holding at least five minutes old with no sale attempted. The post-restart check matches its purchase, confirmed token balance, entry, fill time and trailing high, or verifies it closed during the upgrade. A restart clears the median sample and restarts the quiet timer. Three fresh prints are needed to trigger the stop again. No pending order qualifies for carryover.

From `reports/books`, run `node tools/burst_levels.mjs --dir /path/to/data --daily` against saved local logs. The staged version places `burst_levels.mjs` alongside the runner. Use `--rule` or `--release` to narrow the report. Optional `--since` and `--until` select UTC exits, excluding the end date. The report shows actual P&L, failed-buy costs where available, the largest win and results without that win. Historical rows without a book remain separate.

For each milestone, compare the actual sale with the first observed later-slot sell after an assumed delay of 300 ms, within another 2 s and before the actual exit. Trades that never hit the level keep their original sale. The comparison uses gross prices on matched observations. It excludes conflicting data and missing prices, reports coverage and cannot guarantee equivalent fills, fees or slippage. Check sample size, losses and performance across days before changing an exit. No outcome changes an order automatically.

Run `node burst/test.mjs` and `node --test burst/*.test.mjs tools/burst_levels.test.mjs` from `reports/books`. The staged release checks both suites before activation. These checks use fixtures, simulated RPC responses and disposable keys.

### 13 Dec 2026 · GMGN data blocks

Each live entry refused because GMGN could not supply the required data gets a separate record, linked to its mint, book, release and trigger. The dashboard distinguishes missing fields, missing tokens, timeouts, throttling, service failures and missing credentials. A genuine zero is a value. If a known figure already fails a threshold, its refusal stays in the threshold category, even when another field is missing. Recorder snapshots and unrelated order refusals cannot create a missing-data block.

The dashboard shows the latest 150 blocks and a protected JSON download for all entries under the current rules. The totals distinguish blocked attempts from distinct coins. A potential runner reached at least 1.5× the signal price during the following five minutes, before any later observed buy. The watch starts when the signal arrives and includes the GMGN wait. It uses the median of the latest three to five qualifying fresh swaps of at least 0.05 SOL from other wallets. It records the highest observed median and whether 1.5×, 2×, 3× or 4× was reached. Full coverage requires three observations in every minute and no feed gaps. Gaps and restarts invalidate full coverage. A subsequent buy ends a watch early. A runner flag cannot show that the transaction would have landed, that it would have passed all later checks or what profit could have been realised.

The journal is `data/blocked_gmgn.jsonl`. Earlier explicit data refusals are recovered from the order history with the same rule ID and linked to an armed signal only when the match is unique. Historical coverage stays unknown where the prices were never recorded. A later real purchase is labelled separately. The tracker creates no orders and contributes nothing to P&L.

## 13 Dec 21:18 UK — HANDOFF to the other session (owner: "pass to other session") — Claude is NOT editing burst code
Evidence: tools/burst_why.mjs + tools/burst_filterstats.mjs (job outputs kq0210w, kq0209s on older-data), events 12:44–21:13 UTC.
1. GMGN filter blocked by the RECORDER's rate-limit lock: 50 coins / 271 events "filter: GMGN busy (rate limit)" since 18:34. record.mjs: a 429 on any recorder call sets this.pausedUntil = now+60 s (line ~87) and check624 returns "GMGN busy" while paused (line ~111). Only 4 coins got a real reading (latency 128–145 ms, fine). Fix: separate pause for the recorder; the filter never obeys the recorder's lock; fewer recorder calls (snapshots 0/+10 instead of 0/5/10/15); on a filter failure retry once at once, then use the coin's cached GMGN info if < 10 min old; skip only with nothing.
2. trader.mjs buyBalance (line ~50): 28 coins / 118 events "refused: missing or stale wallet balance" while the wallet held ~2.19 SOL. Suspect: balSlot is advanced by observe() from the feed, so the RPC's processed slot is often < balSlot → refused. Accept an RPC answer at slot >= minSlot (not >= balSlot), or retry once after 200 ms.
3. Cosmetic: "needs 14.000000000000002%" — round lim.top10*100.
4. Only 1 buy (DERP −2%) since the 19:11 re-arm; items 1–2 are the cause.

### 14 Dec 2026 09:53 — top 10 on older coins (tools/burst_top10age.mjs, job kq0315v)
- Owner asked: are bigger/older coins' top 10 necessarily spread out? NO (owner was right). GMGN top 10 at the signal, 428 coins: 0–6 h middle 18.2% (60% over 14%); 6–24 h 25.5% (80%); 1–7 days 23.7% (84%); 7 days+ 26.1% (85%). 24 h+ coins under $1M: 85% over 14%. Only 4 coins 24 h+ above $1M (too few; UOF-type $10M coins: 1, at 11%).
- But on our 66 real trades on 24 h+ coins, a high top 10 did NOT pick winners: top 10 ≥ 14% → 36 trades, 3 won, −0.300 SOL; 12–14% → 4, 1 won, −0.086; < 12% → 7, 2 won, −0.069; no reading → 19, 5 won, −0.041 (BOUNCER 3.18x is here). 24 h+ overall: 66 trades, 11 won, ≈ −0.50 SOL.
- Conclusion: a 14% top-10 filter on 24 h+ coins would have kept mostly the losers; not adopted. The bigger issue is that 24 h+ entries lose overall.
- 14 Dec 10:05–10:16 rules (owner): coins 24 h+ old need GMGN top 10 over 9% (F24_LIM; was no filter); every book and age needs a Twitter link on GMGN (info.link.twitter_username; 75% of 441 recorded coins have one). Before: with Twitter 65 trades, 12 won, −0.144 SOL; no Twitter 18, 5 won, −0.102; no GMGN reading 31, 8 won, −0.154. 24 h+ coins under 9% top 10: 7 trades, 2 won, −0.069. Daily loss limit off (09:43, dayLoss 1000). Release 896aa6eb, armed 10:16. Fast-coins page box: top 10 over 7%.
- 14 Dec 12:17 after-sale study (tools/burst_aftersale.mjs close mode, GMGN 5-min candle CLOSES, 127 trades; high mode was spoiled by one-trade spikes, e.g. NBR 35,815x):
  - Trailing-stop sales (75): within 30 min 11 rose 1.5x+ above our sale price; 15 later went above 2x our BUY within 6 h (Win 6.3x, Thingy-Bob 5.3x, SERBS 4.8x, Starknet 4.2x). Net −0.184.
  - 60 s quiet-exit sales (43): only 2 rose 1.5x+ within 30 min; 6 later beat 2x our buy (WONDER, TA, MUTATE…), mostly hours later. Net +0.137 (popferret +0.352 is a quiet exit).
  - Momentum by exit: trailing 33 trades −0.220 (7 later beat 2x buy); quiet 25 trades +0.177.
  - Losers (99): 62 later touched break-even, 16 touched 1.5x, 10 touched 2x within 6 h.
  - Momentum by fastest window: 5-min-only 43 trades, 7 won, −0.322; ≤1 min 30 trades, 8 won, +0.198. Net ≥20 SOL at signal +0.072 (36) vs <20 SOL −0.197 (37).
- 14 Dec 12:30 release ccd3237f (owner go 12:24): Momentum — 3 s trigger 6+ buyers, windows 3/10/30/60 s, 10+ buyers +20 SOL +10%. Momentum 5 — 3 s trigger 3+, windows ≤1 min, 5+ buyers +20 SOL +10%, lowest priority. Slow climb — 3 s trigger 3+, 5-min window 10+ buyers +15 SOL +10%, coins under 24 h only, 50% trailing stop (older coins fall back to Momentum 5). Independent = Momentum + wallet checks. Priority: Independent → Momentum → Classic → Slow → Momentum 5. Figures restart under the new rules id.
- 14 Dec 12:37 stop-size replay (tools/burst_stopsim.mjs, 128 trades, GMGN 5-min closes, 12 h): net SOL by trailing stop — all: 25% −0.307 · 35% −0.112 · 50% −0.502 · 65% −0.787; under 24 h: −0.334 · −0.201 · −0.496 · −0.670; 24 h+: +0.027 · +0.089 · −0.006 · −0.117; Momentum: −0.013 · +0.014 · −0.099 · −0.262; Classic: −0.168 · +0.004 · −0.295 · −0.385. 35% is best in every group. Slow-climb book's 50% stop (12:30) proposed back to 35%.

- **14 Dec 20:39–21:00 UK — X hype recorder (Stage 1) + restart HOLD incident.**
  - Owner: cancel the KHIDR follow-tracker; record Twitter hype on every bought coin while held (record and show only, no effect on trading). Built burst/hype.mjs: GMGN X link (account / post / community), every 2 min while held and every 6 min for 60 min after the sale; score 0–100 from distinct accounts posting (30 min), 10K+ accounts, the coin's own posts, engagement per hour, account size and age, minus the bot-like share. Raw counts go to data/hype.jsonl. Daily cap 1M credits ($10). Deployed fc45568 at 20:50.
  - twitterapi.io key = /root/montra-data/x.key (same key as the Montra follow watch). **The account is out of credits (−106, every call HTTP 402)**, so nothing is recorded until the owner tops up. Nothing on this server is the KHIDR tracker; Zidane's dashboard (port 3010) doesn't answer. The only live follow-tracking here is the Montra recorder's X watch (also stalled, no credits).
  - **INCIDENT (my error):** the 20:50 deploy reloaded SANTAHAT (on HOLD by the owner) and HOMELESS without HOLD/trailHigh. The trader's normal reload path (balance > dust) didn't pass them, so the 35% trail was measured from the old high and both sold at once (SANTAHAT −0.0028, HOMELESS −0.0242). Fixed in e228135 (all 5 reload paths carry hold + trailHigh; a test checks every reload call). Deployed and armed 20:58. LESSON: any new position field must be added to EVERY restore call in trader.mjs and engine.restore.
  - Fast coins were empty for about 1–2 min after each restart (the hot list is rebuilt from the live feed); back by 20:52.

- **15 Dec 00:00–02:55 UK — graduation sell stall: root cause, 6 ChatGPT review rounds, Release 1.2.2 LIVE.**
  - Root cause of all 22 failed sales on 14 Dec (5 coins): pump.fun 6005 BondingCurveComplete. Feed check (burst_migcheck): PumpSwap traded within ~1 s of the last curve trade on every coin (406–2,266 trades by others while we were stuck). The 5½–9½ min delays were PumpPortal `auto` routing plus our 20/60/120/120 s back-off. All buying paused meanwhile (31 min total, 96 blocked signals; a 9x runner missed at ~$13K).
  - Release 1.2.2 (575aa5d), deployed 02:53, armed 02:54, viewer restarted 02:55. Switch to the official PumpSwap pool only on pump.fun's exact 0x1775 runtime line. Canonical pool (pda.mjs, verified on real Punch orders) enforced for every PumpSwap order on a pump.fun coin (origin read on-chain via the curve PDA). Routing waits retried at 2 s / 5 s with no slippage rise (40% cap; 40/60 only after a real program-verified price error). Sale minimum checked against the simulation (pre-balances, or a same-slot balance recheck; wallet movement → rebuild at the same slippage). PumpPortal fee pinned to 7FeFBYbe… at ≤0.55% (big sales over ~2 SOL no longer refused). "Sale landed but tokens remain" now pauses buying. trailHigh saved. HOLD refused during a committed exit. SELL 50% removed. Global buying pause unchanged (keep-buying exception rejected).
  - Website order (owner, said twice): Fast coins → open positions → all trades, then everything else. Trades list refreshed every 5 s; self-reload if a section is lost; no freeze after a tap.
  - Follow-ups (ChatGPT, not blockers): origin lookup over 1.5 s can miss an entry; 60% still possible via auto routing after genuine curve price failures without graduation (as live before); batched reconciliation; stale-figures warning; the dashboard key has been shared over http (owner's call to rotate).
  - LESSON: a new safety check is itself code that can block a sale. Every check on the SELL path must be tested in a crash (falling price), with concurrent wallet movements, and after a restart, before it ships.

- **15 Dec 05:08–11:44 UK — INCIDENT (my error): Release 1.2.2's minimum-price check blocked sales and paused all buying for 6.5 h.** Real PumpPortal PumpSwap minima are about 0.72–0.85 × (quote × (1 − slippage)) (Arm4NZeG/DEFIB: 0.0512 vs 0.0707 at 15%). The check's 0.95 margin refused every attempt. HAMX sold at 07:57 when a retry happened to pass (+0.022); DEFIB stayed stuck. About 1,250 signals blocked. The hotfix (margin 0.5) was ready at 05:12 but auto mode needs the owner's explicit go for live trading changes; go given 11:30. Deploy halted once (carry-all refuses a coin with a decided exit); added deploy mode `carry-exiting` (carries a coin whose sale was decided but never sent). Deployed 94ed43c 11:40, DEFIB sold 11:40:34 (−0.029), armed 11:44, first buy within a minute.
  - LESSON: test mocks must use REAL builder outputs (PumpPortal's actual minimum and fee), not textbook formulas. Any new refusal on the SELL path needs a live-data sanity run before arming. When a sale-path fix needs the owner's go, ask in ONE clear message with the cost of waiting (hours paused, signals blocked), and repeat it at the top of every update until answered.

## 15 Dec 12:40 — data behind the "permanent fix" proposal (jobs kq0492v, kq0493v; real trades 14–15 Dec)
- Buy speed is not where we lose: decision→fill p50 0.46 s, p90 0.68 s, max 1.35 s (184 real buys). Build p50 0.16 s, sim p50 0.02 s. entryDeadline 1.5 s and lateMs 2 s are not binding.
- Entry price vs signal price is NOT recorded — must be logged before tuning tolerance.
- Missed coins (skipped, never bought, highest later price within 3 h): wallet paused 97 coins (30 went 2x+, 3 5x+) — the sell-stall freeze; day-loss limit 83 (25 2x+, 6 5x+); wallet busy 28 (7 2x+).
- Buys refused at execution: "wallet paying" 138 times / 69 coins (asked 0.0571–0.0643 vs cap 0.057; 9 went 2x+, 26 bought later anyway); PumpPortal 400 126 / 25 coins (4 2x+); sim 6004 101 / 61 coins (7 2x+); sim 6063 50 / 21 coins (3 2x+, one 7.4x).
- Conclusion: the biggest loss of runners is the whole bot pausing (stuck sale) and the day-loss limit, not buy speed. Second: spend cap a little too tight.

## 15 Dec 13:03 — Release 1.3 live (c52917d): permanent sale fix, isolation built but OFF
- Owner 12:48 (agreed with ChatGPT): fast 2–5 s retries for our own price-check refusals and verified PumpSwap waits; "stuck since" = original sell decision, kept across restarts; NO time-based weakening (the 60 s floor of c2b5ad8 dropped); independent pool value (reserves, constant product, 0.30% fee assumed) RECORDED ONLY in poolval.jsonl; stuck-coin isolation behind /root/burst/ISOLATE (off).
- Real DEFIB refusals (kq0494v): minimum/expected 0.469 / 0.413 / 0.328 at 15/25/40% — the gap is a FIXED amount of SOL in the simulation (≈0.0087 SOL DEFIB, ≈0.0032 Qs37PW), not a %. The live 0.5 rule passes all three; a coin that has crashed to well under ~0.01 SOL of value could still be refused — then it retries every few seconds and (with isolation on) no longer stops buying. Next: use poolval.jsonl to replace the simulation figure with the pool's own quote.
- The missed 9k→100k coin oQZM44 (kq0499v, kq0500v): 6 signals 23:22:35–23:26:04 (726→2,197 SOL market cap, +449%→+1,454%) skipped "wallet paused". The pause was 7MvjjJ graduating (6005 at 23:20:56, sold 23:26:19 at 40%). Under 1.3 that is a verified coin-specific stuck sale → isolation would have let the 23:22:35 signal through (and 1.2.2's fast PumpSwap retry would likely have ended the pause within seconds anyway). We then bought oQZM44 at 23:27:54 and 23:31:05 near the top — both lost (−42%, −37%).

## 15 Dec 15:18–15:57 — universal exit live + per-coin stop buttons; time-exit replay
- 15:18 live (9a0a9b1): every book — fixed stop 65% below our buy; once 2x of buy, 35% trailing from the high; quiet exit 60 s (owner chose this after seeing the replay below). 15:22 (d312534): per-coin buttons on the page — "65% · 35% after 2x" / "35% trailing" next to SELL 100% and HOLD (stops off); choice survives restarts. Page verified 15:57 (kq0537v).
- Replay of 206–210 real trades since 14 Dec (burst_exitsim, own recorded paths; trades still open at path end valued at last price): old 35% trail −0.057 · LIVE rule −0.40 · −65% no trail +0.048 · LIVE rule + sell if never 2x within 5 min +0.061 (77 winners, only 4 sold at 2x+) · 10 min −0.054 · 15 min −0.079 · 20 min −0.161 · 30 min −0.338. Quiet 120 s worse in every version.

## 15 Dec 16:08 — exit grid on ALL recorded real trades (kq0540v, burst_exitgrid: 284 trades 13 Dec 03:35 → 15 Dec 15:59, split into two halves by time)
- Real result −0.299. Replays: old trail 35% −0.131 (halves +0.21 / −0.34) · LIVE rule (65% → 35% trail once 2x) −0.674 (−0.08 / −0.60).
- Time exit on the LIVE rule: 2 min −0.014 · 3 min +0.019 · 5 min −0.130 · 7 min −0.423 · 10 min −0.252 · 15 min −0.153 · 30 min −0.508.
- Most CONSISTENT (best worse-half): 65% below buy → trail 25% once 2x · sell at 3 min if never 2x: +0.238 (halves +0.110 / +0.127), 93 winners. 50% floor nearly identical (+0.219) — the floor barely matters once the 3-min exit is there.
- Highest totals (+0.40–0.44: trail 25% once 3x · 15 min) come from the first half's runners and LOSE in the second half — not trusted.
- Reading: coins that do not double within ~3 min of our buy rarely do; once doubled, a 25% trail beats 35%. Caveats: ~200 rules tested (overfitting risk, hence the half-split check), 2.5 days of data, trades open at path end valued at last price.

## 15 Dec 16:16 — "is the coin still alive at 3 min?" test (kq0545v, burst_alive, 285 trades; base: 65% below buy → 25% trail once 2x, quiet 60 s)
- Plain "sell at 3 min if never 2x": +0.217 (halves +0.110 / +0.106).
- Hold to 10 min if net buying in the last 60 s ≥ 1 SOL: +0.509 (+0.483 / +0.026) — best total, positive in both halves, 10 sold at 2x+; gain mostly from first-half runners. Buys ≥ sells → 10 min: +0.454 (+0.443 / +0.011).
- Hold to 5 min if buys ≥ 1.5× sells: +0.236 (+0.110 / +0.126) — the safest small improvement.
- New buyer wallets (holders) and trade counts did NOT help (≥3 new buyers → 10 min: +0.084, second half −0.161).

## 15 Dec 16:35 — runners check (kq0548v) + data pack for outside review
- 21 of 296 real trades went 3x+ of our buy inside the recorded path. Fast runners (peak within ~5 min: TOKEN, AI, WEIGHTS, PQC, PEARL, Steve, ORIGAMI) are caught about as well or better by the 3-min rules. Slow runners peaking 10–35 min after the buy (BOUNCER 5.3x, SERBS 6.3x, LIVING 5.2x, Win 5.5x, Thingy-Bob 6.0x, NANA 4.7x, DEFIB 5.4x, Rosa 3.5x, BRUME 3.1x) would be sold at ~0.8–1.4x at 3 min; the alive check saves popferret (7.8x) and part of Win. The 3-min rule still scores best in total because it cuts many more losers than the runners it gives up.
- Data pack on older-data: trades kq0551v; 30-s price/volume series kq0561v–kq0564v; analyses kq0534v (time exits), kq0540v (grid + halves), kq0545v (alive test), kq0548v (runners).

## 15 Dec 17:39 — quiet exit at a loss: hold instead? (kq0576v, burst_quiet, 299 trades)
- LIVE rule: quiet exit always −0.578 · only when in profit −0.509 (second half worse, 151 trades still open at path end = unmeasured) · never −0.679.
- PROPOSED 3-min rule: quiet always +0.543 · only in profit +0.497 · never +0.464 — keep the quiet exit.
- After 136 quiet exits at a loss: 5 and 15 min later the median price was 0.98x of our sale (owner right: they hang around); 42 lower vs 24–27 higher; 21/136 went 1.5x+ later at some point.

## 15 Dec 18:04 — REPLAY v2 (accurate) and the most profitable setup (burst_replay2: kq0581v, 0583v, 0584v calib · 0582v compare · 0585v re-buys · 0586v books)
- Fixes per ChatGPT's review: sale price = calibrated executable price (actual sale ≈ 0.986 × last raw trade 250 ms after the decision; error p50 1.3%, p90 4.4% on 218 real sales); real coins, real SOL spent, each trade's own fee factor; one merged path per coin; a hold still open at the next real buy of the coin removes that buy.
- Calibration: replaying the rule that was live reproduces 214/218 real sell decisions within 3 s. Totals differ only through stuck sales (PQC 12 tries sold 6.2x by luck, DEFIB 593 tries, HAMX 269, Tama 12) — execution failures fixed today, not exit-rule effects.
- 230 real trades 14 Dec → 15 Dec 18:00, realistic replay: OLD 35% trail −0.319 · LIVE (65% → 35% trail at 2x) −0.513 · BEST CONSISTENT: 65% (or 50%/35%, all similar) below buy → 25% trailing once 1.5x → sell at 10 min if never 2x: +0.133 (halves +0.079 / +0.054), beats OLD in 99–100% of 1000 paired resamples. 3-min versions less consistent (first half −0.15). 59 rules tested.
- By book under the best rule: momentum5 +0.200 · slow +0.097 · momentum +0.069 · independent −0.101 (both halves negative) · classic −0.222 (both halves negative; also worst under OLD and LIVE). Without classic + independent the best rule makes ≈ +0.45 on these trades.
- Third+ buys of the same coin per day (349 skipped signals, 102 simulated re-buys): −0.327 — the 2-per-coin-per-day limit is right. The 30-min cooldown can't be measured yet (those signals are not logged).

## 15 Dec 18:40 — REPLAY v3 (all ChatGPT v2-review fixes; kq0592v calib, kq0593v run) + Classic suspended (7bc3d23)
- Fixes: one portfolio replay per strategy; book decisions only after 14 Dec 12:30; quiet/time exits in correct time order (recorded windows per coin); mulberry32 + resampling by coin, reporting P(profit>0); calibration split normal / stuck / owner-HOLD; one median fee factor (no future P&L per trade); reject vs fall-through for suspended books; 10 slots + held-coin re-buy block.
- Calibration, NORMAL sales: 218 trades · real −0.521 vs replay −0.572 (replay slightly pessimistic) · per-trade error p50 0.0006 SOL · 215/218 exits within 3 s. Stuck sales (7) real +0.28 vs replay +0.16 (PQC luck).
- Since 14 Dec 12:30 (190 trades, real −0.493): OLD −0.548 · LIVE −0.698 · all books + 65%→trail 25% at 1.5x→5 min +0.126 · no Classic (reject) +0.241 (P>0 81%) · no Classic+Independent (reject) + same exit +0.305 (halves +0.383/−0.078, P>0 87%, w/o best 2 +0.004). 5 min now beats 10 min (the v2 10-min win came partly from the timing bug). Every rule is negative in the second half (≈ last day) — candidates lose far less there than OLD/LIVE (−0.08…−0.13 vs −0.44…−0.59).
- Rejecting beats falling through (fall-through ≈ +0.234). Independent: only 4 trades under current definitions (ChatGPT) — kept for now.
- 18:40 LIVE: Classic real buying suspended (signals logged as skipped, never re-assigned). Exit unchanged pending owner decision.

## 15 Dec 18:45–19:01 — what separates runners from duds (kq0597v quiet exits, kq0598v runners vs duds, kq0601v sustained flow by coin age)
- Quiet exits since 14 Dec 12:30: 99/190 trades, −0.334 SOL = 68% of the loss (≈0.146 of it trading costs; median price −4.7%). They come mostly from weak bursts on old coins: move <20% (75% end quiet), <10 buyers (79%), coins 7+ days old (78%), 3 s windows (85%).
- Runners (2x+ in 30 min, 50 of 316) vs duds (never >1.2x, 166): market cap at buy median $14K vs $108K; signal move +70% vs +26%; coin age ~5 h vs ~4 days; first-minute trades 63 vs 28, distinct buyers 25 vs 12, net buying +1.4 vs −2.0 SOL.
- By coin age: YOUNG <24 h (146 trades, 25% runners, −0.05): move ≥50% +0.144 vs <50% −0.197; holder growth ≥20 +0.113 vs <20 −0.421; 2+ qualifying windows +0.182 vs 1 window −0.490. MID 1–7 days (73 trades, 8% runners, −0.459): negative under EVERY split. OLD 7+ days (97 trades, 8% runners, +0.059): sustained flow matters — 2+ windows +0.190 vs 1 window −0.235; 300 s window +0.145 vs short spike −0.085; move ≥50% +0.259 vs <50% −0.200 (owner's Punch point confirmed). Punch itself is not among our trades (its run was before 13 Dec).

## 15 Dec 19:19–20:48 — new exit live (171e1a7), NEW EXIT counter, no-X rule removed, page order fixed (0b85e26)
- 19:19 live on all books: 65% below buy · 25% trailing once 1.5x · sold at 5 min if never 2x · quiet 60 s (HOLD switches all off; "35% trailing" button still 35%). Page: "NEW EXIT since 19:19" box (trades, winners, P&L by exit type and by book).
- 20:37 missed runner 63hc4n…pump (created 18:29): 42 signals 20:03–20:33, all refused ONLY by "no Twitter link on GMGN"; first signal ≈4,215 SOL mcap (~$236K), ran to ≈21,400 SOL (~$1.2M, ~5x) by 20:27. 20:40 owner: "ditch the no Twitter link" → twitter filter off in every book (F624/F06/F24) — coins without an X account are now bought; hype tracker shows them without an account.
- 20:48 page order SET IN STONE (owner): 1 Fast coins (top 5) → 2 coins we hold → 3 latest trades → profit boxes + NEW EXIT box below; verified on the served page (kq0626v).

## 15 Dec 22:33 — owner: "the 5-min / doubling rule doesn't work; hold while buys beat sells; re-buys are the problem" (kq0639v, kq0640v, kq0642v, kq0643v)
- Live 5-min exits since 19:19: 17 trades −0.102, 6 won.
- Replay v3, 181 trades since 14 Dec 12:30 (Classic excluded): RE-BUYS (2nd buy of a coin that day, 45) lose under EVERY exit rule (−0.08…−0.20). First buys carry all the profit. No time exit at all is bad (−0.152: quiet bleed). Flow exit = sell when, over the last 2 min, sell SOL > buy SOL by 30% (from 1 min after buy) works; a 60-s window is too twitchy (−0.191); 15% band slightly worse than 30%.
- BYLL7c (3.5-month-old coin, bought 22:21 at ~87 SOL mcap and 22:25 at ~127 SOL): both sold within 1 min on the 25% trail armed at 1.5x (+0.004, +0.006); the coin then went 13.3x (path high +6.7 min); 7 more signals refused by the 2-per-day limit. Replay: trail 40% from 2x → 7.8x / 5.4x.
- Trail grid with flow exit G, FIRST BUYS ONLY: trailing armed at 3x is positive in both halves for every width; best 40% from 3x: +0.553 (halves +0.152 / +0.401, P>0 87%, w/o best 2 −0.007). 25% from 1.5x +0.319 (second half −0.043).

## 15 Dec 23:21 — RUNNER EXIT live (7149536), owner's choice ("we cannot miss the big runners")
- All books: 65% below buy · NO 5-min exit · FLOW exit: from 2 min after the buy, sell when the last 2 minutes' sell SOL > buy SOL × 1.3 (trades ≥0.05 SOL, not ours) · trailing only once 3x, then 35% from the high · quiet 60 s · 1 buy per coin per UTC day. HOLD switches stops+flow off; "35% trailing" button = 35% from now. Paths now recorded 2 h after each sale (was 30 min) so the safer 25%-from-1.5x rule can be scored on the same fresh trades. Page box "RUNNER EXIT since 15 Dec 23:20".
- Why (kq0649v/kq0650v): 35% from 3x first buys +0.391 (halves +0.173 / +0.218, P>0 85%), without BYLL +0.227; 25% from 1.5x +0.307, without BYLL +0.303; any trail starting at 1.5x (25–50%) sells BYLL within 1 min; only a 3x start keeps it (≈7.8x). Known weak spot: coins reaching 2–2.9x then collapsing have only flow/quiet/65% protection — track them.

## 16 Dec 17:13–17:44 — who is buying: fresh vs first-time vs topping-up vs connected (owner theory)
- 1.7.8 live 17:18 UK: skip signals with 0–1 "newly seen" wallets. NOTE: "newly seen" = first seen by OUR FEED <5 min ago (any coin), not a freshly created wallet; resets on every restart. Established = first seen ≥30 min ago + ≥2 other coins. Feed memory 6 h.
- Owner theory (17:37): winners are bought by wallets that never held the token and aren't connected; topping-up or linked buying = pump and dump.
- 430 real trades (burst_clean): 100% clean buying (no top-ups, no connected) = only profitable group, 39 trades +0.248. Clean-wallet COUNT is monotonic: 0–2 avg −0.0094 (no 2x), 20+ avg −0.0007. Clean SHARE does not predict win rate (23–28% flat); demanding ≥50% clean skips 22 runners (PEARL 4.9x…).
- Connected ≥50%: 30 trades, won 3, −0.320, 1 runner (ZAZU 2.6x).
- Proposal (not live): skip if clean <3 OR connected ≥50% OR (≥$100K and clean <50%): skips 76, −0.555, 1 runner lost. Live 1.7.8 skips 111, −0.685, 7 runners lost.
- SAKURA 13:24 $52K: 5 buyers, 1 newly seen, 2 connected, one group 83% — skipped then for "wallet paused" (stuck MEMEVIRUS sale); 1.7.8 would skip it; top 3.49x.
- Data for outside review: research/newsburst_wallet_mix_2026-12-16.csv (no keys, no wallet addresses).

## 16 Dec 19:41–20:55 — Helius backfill: who bought our top 15 runners vs 15 coins that died (owner's 3 groups)
- Groups (on-chain, at the pump start): EXISTING = token account active before the pump; FRESH = first tx <1 day before; OLDER-NEW = 1 day+ old, never touched the coin; CONNECTED = shared non-hub first funder / funded each other.
- Medians, runners vs died: BURST (2 min before our buy) existing 22% vs 38% of SOL, older-new 64% vs 38%, fresh 0 vs 0, connected 0 vs 0 — burst capture is sampled/patchy (several coins 0–2 buyers found), and 5 runners vs 4 dead had ≥60% existing → NO clean separation at trigger time.
- AFTER our buy (buy → peak): runners median 188 buying wallets, 231 SOL, 84% older-new, 9% existing, 2% fresh, 5% connected; died median 6 wallets, 8 SOL (52% older-new). Runners: 15/15 got ≥50 SOL after our buy; died: 2/15.
- Runners: 11/15 bought under $40K; peak median 7 min after our buy (0–50); coin age 31 min–140 days.
- Conclusion so far: runners are made by older wallets NEW to the coin arriving AFTER the trigger; the burst's make-up does not predict it in this sample. Next test (recorded live since 19:31, sigpath bNew/sOld): does older-new money arriving in the first 30–60 s after the buy separate runners from deaths (hold vs quick exit)?
- Files: research/newsburst_backfill_top15_runners_2026-12-16.txt, research/newsburst_backfill_15_dead_2026-12-16.txt

## 16 Dec 21:58 — 1.8.0 LIVE: 2-minute check (owner go 21:51)
- 2 min after our buy: sell unless 10+ different wallets AND 10+ SOL have bought (trades ≥0.05 SOL, not ours) since our buy. Skipped after a restart or feed gap (count incomplete). HOLD skips it.
- Evidence (burst_aftermin, 507 trades with a trade log): runners median 66 wallets / 65 SOL by 2 min, price 1.19x, sell÷buy 0.85; died 15 / 15 SOL, 0.94x, 1.30. Rule keeps 62/66 runners (loses BRUCE 2.2x, YAPP 2.7x, Maxing 2.7x, Horse 2.5x), drops 100/224 dead early, 36/217 middle.
- Runners' dip before the peak: median 0.91x, 13/66 below 0.8, 2 below 0.35 (Tama 0.32, Popcat 0.25), none below 0.2 → keep the 80% stop. Popcat 16 Dec 03:53: 0.33x at 2 min but 118 wallets / 141 SOL → passes the check; today's rules would have held to 4.8x.
- NOT measured before going live (owner chose to apply): the SOL effect (many dead coins are already sold by the 60-s quiet exit). Judge on the 1.8.0 website box (from 22:05).

## 17 Dec 02:06 — FULL Helius backfill: 49 runners (≥2x) vs 66 middle (1.2–2x) vs 66 dead (<1.2x) — 16,442 lookups
- Medians RUNNER | MIDDLE | DEAD — coin age 7.2 h | 18.3 | 43.1 · mcap at buy $13K | $15K | $17K · GMGN holders 107 | 138 | 180
- BURST (2 min before our buy, 30 biggest): existing holders 9% | 24% | 27% of SOL · older-new 88% | 73% | 65% · fresh 0 · connected 0 · burst existing ≥50%: 16% | 26% | 29% of coins
- KEPT (5 min after our buy): all buy SOL 161 | 85 | 27 · all buyers 133 | 59 | 30 · existing 15% | 26% | 30% · older-new 82% | 69% | 61% · older-new ≥60%: 90% | 59% | 53% of coins · existing ≥50%: 4% | 21% | 30% · connected ≥25%: 2% | 8% | 14%
- Old holders sold MORE into runners (43 SOL | 30 | 19) — selling happens anyway; new money size decides.
- GMGN top 10 >14%: 96% | 89% | 74% of coins; bundlers >3%: 98% | 86% | 70% → NOT usable as blockers (would block nearly every runner). Asian tokens 0 | 2 | 2. Fresh wallets and connected wallets are small everywhere; same-slot share 11–42% everywhere (not discriminating).
- Files: research/newsburst_backfill_full_181coins_2026-12-17.csv + _summary.txt

- 17 Dec 09:55 UK — Popcat check (owner asked "PopCut"): one buy only, 04:48 UK at $33K, best 1.19x, sold 0.73x at 3 min by the selling rule, -0.018. 2-min demand: 48 established newcomers / 48.6 SOL / 73% share, coverage 100%, but 64.7 SOL sold vs 66.9 bought → 1.9.1 "in between" (estSol < sellSol). Under 1.9.2 (sell < 1.3x buy) it would have been STRONG → runner mode, selling rule off. But Popcat never ran: highest after our sale ~0.91x (5-min mark ~1.0x). So 1.9.2 would not have caught a run here; it would have held a coin that went nowhere. Strong demand ≠ runner on its own: high established share with heavy selling (sell ≈ buy) at $33K.

- 17 Dec 10:05 UK — "Buy from $10K?" check (181-coin study, runner = 2x+ while held; middle/dead are samples of 66 each). Runners by buy mcap: under $5K 9, $5–10K 9, $10K+ 31 (63% of runners already bought at $10K+). Under-$5K runners peaked at $8.5–17.5K → 4 never reached $10K, rest 1.0–1.75x from $10K. $5–10K runners kept 1.7–5.4x from $10K (PQC 5.35x). P&L by band in the sample: <$5K runners +0.150 vs middle+dead −0.202; $5–10K +0.508 vs −0.368; $10K+ +1.520 vs −0.599. Older-new share of 5-min after-buy money (top 30 buyers) at $10K+: runners median 78%, middle 57%, dead 52%; ≥70% → 23/31 runners, 15/43 middle, 14/46 dead. Biggest separator is still total buying in 5 min: runners 207 SOL, middle 114, dead 26. Conclusion: owner's idea holds for $10K+ (runners are mostly older newcomers), but it is an after-buy (hold/sell) signal, not a buy signal; the under-$5K band is the weak one, $5–10K is net positive.

- 17 Dec 10:10 UK — Popcat (3oVKsx…) 16 Dec, the owner's "missed because no re-buy" case: bought 03:53 UK at $14.1K (independent), dipped to 0.25x, sold by the old 65% stop (before 04:03). Then ~40 bought-book signals were skipped "already bought 1 times today" from 04:03 ($20.6K) to 07:24, incl. momentum5 05:16 $27.2K and momentum/momentum5 at $97–180K 05:29–06:52. Under today's rules: (a) first buy would likely have been held — 80% stop for first buys under $100K (low 0.25x > 0.2x), 2-min check passed (118 wallets / 141 SOL); (b) if still sold, a re-buy was allowed (10 min after sale, max 3/day) → at the latest the 05:16 $27.2K signal. A max-2-per-day cap still allows that re-buy. Same coin's 17 Dec 04:48 $31K buy did not run.

- 17 Dec 10:20 UK — What-if on actual trades 02:12–10:12 UK (53 trades, real −0.297; no buys after 08:47): max 2 buys/coin/day −0.244 (44 trades); skip under $10K −0.102 (38); both −0.041 (31 trades, 8 won). Hindsight on one quiet night: in the 181-coin study the $5–10K band was net +0.14 and under $5K −0.05.

## 17 Dec 10:50 UK — 1.9.2 LIVE (owner go 10:22 / 10:46), sha 78c17c6b
- Strong at 2 min = 10+ older (7+ day) first-time wallets, 10+ SOL, 60%+ share, coverage 90%+, selling under 1.3x buying; runner mode off only on 2+ bad signs, incomplete coverage, or selling ≥ 2x buying + 1.
- Buys only at ~$10K+ market cap (minEntrySol 185); max 2 buys per coin per day (was 3).
- Tiny-sale exception raised 0.01 → 0.03 SOL: 52QJ (0.0109 SOL) was refused 3,000+ times 08:52–10:47 (PumpPortal minimum 0.17x quote) and paused every buy for ~2 h. Sold on restart.
- Profit brake: proposed, owner rejected ("pointless").
- Page new-rules box reset to 10:50 UK. Recorders unchanged (sigwatch, afterbuy, wallet ages, hourtop) — older first-time vs existing-holder money before and after every buy.

- 17 Dec 11:25 UK — "Rising newcomer share" test (afterbuy 60→300 s, trades 03:00–08:50; first-time buyers of ANY age). Runners (high incl. after-sale ≥2x, 7) vs dead (<1.3x, 24): first-time SOL added between 1 and 5 min median +46 vs +12; ≥40 SOL added → 5/7 runners, 2/24 dead. The SHARE (%) barely moves (+4 pts vs −2) and is high on dead coins too (LILBOO 08:28 100% but flow stopped at 34→40 SOL). Conclusion: measure the continuing FLOW of first-time money, not the percentage. Small sample (7 runners). Owner wants it recorded through the whole hold.

## 17 Dec 12:29 UK — hold-flow recorder live (sha 5fed9c4f, record-only, owner go 12:25)
- data/holdflow.jsonl: one row per minute from 5 min before our buy, every minute held, 30 min after sale. First-time buyers split 7+ days / under 7 days / age unknown (wallets + SOL), existing holders buying, unmarked buyers, sellers, price ×our buy (close/high/low), first-time share, sell÷buy.
- 1.9.2 first 1.7 h (10:50–12:29): 6 trades, +0.0052 (Intismeran 3.4x, sold 1.96x by trail, +0.0555).
- Proposed 2.0 (not built, needs ~1–2 days of holdflow data): hold while first-time money keeps flowing each minute; sell when it stops for 2 minutes in a row.

- 17 Dec 13:11 UK — owner's 2.0 direction: judge a held coin on a ROLLING 3-MINUTE window of new buyers (first-time wallets + their SOL), irrespective of price dips (bundles/profit-taking are normal); drop the 3-min sells-over-buys rule; still "chart holds" as second test; be selective (3–4 runners per 100). Counter-case to test: SWARMFINANCE 04:24 took ~128 SOL of first-time money in min 1–5 yet never rose (best 1.00x, −0.041) — flow into heavy holder selling. Proposal: flow test over 3 min + price floor (no new low below ~0.6x) + take half at 2x.

## 17 Dec 13:23 UK — 2.0 LIVE (owner go 13:17), sha 5dde392e
- NEW BUYERS RULE: from 2 min, on every trade, count first-time buyers (wallets + SOL) over the last 3 min. Alive = 8+ wallets AND 15+ SOL → hold whatever the price does. Dried up → sold if price below our buy; if in profit, sold once 20% off its high.
- 3-min selling-over-buying rule OFF. Quiet exit 60 s → 3 min. Unchanged: 2-min check (10 wallets / 10 SOL), 1.9.2 weak/strong demand, 80%/65% stops, 35% trail from 3x, $10K–$1M buys, max 2 per coin, holdflow recorder.
- NOT built: sell half at 2x (needs part-sale support in trader + receipts; separate step).
- Starting thresholds from 7 runners (runners ~10 SOL/min of first-time money in min 1–5, dead ~3). Review against 1.9.2 on the same coins with holdflow data after ~1 day. Page box reset 13:23.

- 17 Dec 16:50 UK — 2.0 review (13:23–16:48): 25 trades −0.249 (equal period before on 1.9.2: 12 trades +0.032). 7 crash coins = −0.254 (whole loss): SIXDRAW 0.12x and walter 0.15x (80% stop), Raul 0.24x, George 0.28x, Saberspark 0.44x, Cheeks 0.63x, TAMA 0.69x. Cause: 2.0 removed the 3-min selling rule (which for small first buys fired once below our buy) and holds "whatever the price" until new buyers dry up — in a dump new buyers keep arriving (17–45 wallets, 12–15 SOL) so the sale came late. The "chart holds" price floor (~0.6x) proposed at 13:11 was NOT built — my omission. Also the 15 SOL bar is noisy: 12 of 14 below-buy sells had 12–45 wallets and 11–15 SOL; raul 14:38 sold 0.94x went 2.90x after. The 4 profit-side "dried up" sells all won (+0.066).

- 17 Dec 18:00 UK — full-day review 02:00–17:45 (101 trades, real −0.653). 12 coins reached 2x held-or-after (12%): TA, Pablo, MIMI, Mimi, Jmail ×3, SWARMFINANCE, TRUMPEDO, Intismeran, raul, HOS.
  EXITS are not the problem: replaying 1.8/1.9.2 exits on the same buys = −0.775 (sim ~0.1 pessimistic); every exit variant −0.76…−1.20. Since 13:23: 1.9.2 replay −0.41 vs real 2.0 −0.33. A price floor on 2.0 (holdflow minute sim, 31 buys): none −0.323, 0.6x −0.309, 0.7x −0.283, 0.8x −0.222 — helps, not a fix.
  BUYS are: by book — slow 34 trades −0.288, 1 runner; momentum 26 −0.289, 5; momentum5 38 −0.045, 6; independent 3 −0.030. By mcap: under $10K 16 −0.259. 2nd buys 21 −0.250.
  What-if (hindsight, one day): $10K+ & max 2 −0.351 · + slow off −0.138 · + no re-buys −0.059 · $10K+ momentum5 only +0.046 (36 trades, 6 runners).
  Older first-time money (holdflow, 37 buys since 12:29): pre-buy and 0–2 min older-wallet SOL does NOT separate the 4 runners from the 8 crashers (runners 11–44 SOL pre, crashers 20–101). Nearly all first-time buyers are 7+ days old, so age adds little on these coins.

## 17 Dec 19:41 UK — 2.1 deployed (package B: slow off, 1 buy/coin/day, 80% stop kept), sha 1a4ca137 — NOT ARMED: wallet 0.250 SOL < 0.269 reserve (0.2 + one buy). Needs owner top-up.
- 17 Dec 20:00 UK — top 15 vs worst 15 since 02:00 (afterbuy 5-min mark, 86 trades with ages, 10 runners ≥2x held-or-after). Medians top/worst: first-time wallets 78/80, first-time SOL 80/73, 7d+ wallets 64/54, 7d+ share 59%/61% — SAME. Differences: price at 5 min 1.18x/0.52x; sell÷buy 1.01/1.29; existing holders still buying 23/13 SOL (share 28%/17%).
  Necessary-not-sufficient: ALL 10 runners had 7d+ first-time share ≥40% of buying; the 21 coins under 40% had 0 runners, −0.177. First-time wallets ≥30 in 5 min: 9 of 10 runners; under 30: 31 coins, 1 runner, −0.343. Sell÷buy <1.1 at 5 min: 39 coins +0.228 (7 runners) vs 47 coins −0.795 (3) — partly circular (crashers are sold into).
  Worst 15 = two types: (a) thin/fresh pumps — ≤25 first-time wallets, low 7d+ share (skydive, SIXDRAW, UNCLEMILO, alex.store, PINA, UAV); (b) heavy older new money (95–204 SOL) dumped into by sellers (walter, Raul, Saberspark, SWARMFINANCE 04:24, George ×2, Binu).
  Correction to 18:00 note: older first-time share does matter as a FILTER (no runner below 40%), it just doesn't pick runners among coins above it.

## 17 Dec 22:20 UK — HOLDER-GROWTH RESEARCH (owner's #1 priority, ChatGPT brief) — Stage 1 audit
- Reproduced ChatGPT's wallet-mix table (433 usable vs its 432): none 43 2x/−1.365 · 5+ 42/−1.293 · 10+ 40/−0.727 · 15+ 31/−0.697; 10+ buyers & <10 new holders 57 trades, 0 doubled, −0.422, negative all 4 days; 10–15 buyers: <10 holders 0/46 doubled (−0.325) vs 10+ holders 7/57 (+0.259). 2x runners under 10 holders: PAYDAY, unmet, Apple (all momentum5, ≤9 buyers).
- Data held on server (13–17 Dec): trades 658; signals 10,981 (incl. refused); path 605k trade events (owner, side, SOL, price, slot, idx — NO token amounts → cannot prove a wallet exited to zero); engine 166k; record 48.7k (GMGN, m5/m10/m15 flow); buyers/sigpath/wallets since 16 Dec 18:49 (per-signal buyer lists, top-20 holders, wallet age/funder); afterbuy since 17 Dec 03:08; holdflow since 12:49; wallet_ages 5,866 real ages; backfill3 187 coins (±5 min parsed swaps).
- Missing for true holder growth: token balances per owner over time (entry from zero / full exit), pre-burst holder population, history before our window for older coins. Needs Helius getTransactionsForAddress on each mint (10 credits per 100 full tx; extra credits ~$5 per 1M).
- 17 Dec 22:58 UK — Stage 2 pilot (12 coins: Neo, popferret, TRUMPEDO, MIMI, Raissa, HOS, walter, Saberspark, skydive, alex.store, Jmail, George). Helius getTransactionsForAddress on the mint (full, v1 tx), research key, RPS 3. Window run 417,805 tx ≈ 42k credits; full-from-creation run 513,693 tx ≈ 51.5k credits (≈ $0.26).
  QA: (1) the mint query returned 100% of our own feed's swap signatures on all 12 coins; (2) per-owner balance continuity breaks 0.0–2.0% (missed tx or second token account — small); (3) owner did not sign 0–22% (popferret 22%) — routers/delegation, to be classified, NOT assumed transfers (ChatGPT). getBlock cross-check for non-swap transfers still to do.
  60-min window vs full history: new holders and old-holder selling around our buy IDENTICAL on all 12 (pre-window holders show up with a balance the first time they trade). Differs only for absolute holder population (Jmail 65 vs 435, skydive 4 vs 18, alex.store 0 vs 14) and "owned before" → use full history.
  Full run started 22:58 (full history, all 400 traded coins), hard budget 3M credits.
- 17 Dec 23:50 UK — ChatGPT added 6 investigations (conviction/token retention, original-holder inventory & cost, liquidity to move price, repeat successful early wallets, dormancy, how far into the pump we buy). All except market-wide early-wallet history come from the running collection (per-owner token balances + SOL per tx, full history): retention 5s–30min; holder cost basis from their buys; pool token reserve (absolute) × price → SOL reserve → SOL to move ±x% (constant product, bonding curve vs PumpSwap); dormancy from history before the burst; price rise from pre-burst baseline at 3rd/5th/10th/15th new holder, signal and fill. Early-wallet database: first within our ~400 coins (in-sample, prior-only), wider market later.

## 18 Dec 02:25 UK — holder-growth collection DONE: 400 coins (every coin we bought 13–17 Dec), 28.85M tx, ~2.89M credits (≈ $14.45), 2 transient errors. 5 very busy coins capped (first 150k tx from creation, then the window around our buy).
- Main table (first buy per coin; outcome = confirmed 6 h high; 115 of 400 reached 2x): research/newsburst_holdergrowth_400coins_tables_2026-12-18.txt, per-coin CSV (no addresses) newsburst_holdergrowth_400coins_2026-12-18.csv.
- AUC runner (≥2x) vs not: BEFORE our buy weak — new SOL 5→1 min before 0.61, new holders 0.60, net 0.55; fewer holders 5 min before 0.63 (dead median 334, 5x+ 44). AFTER our buy it grows with time — net 0–30 s 0.59, 30–60 s new 0.64, 1–2 min new SOL 0.72 / new holders 0.70. Old-holder selling ~no signal (0.43–0.58).
- Reading: dead coins = one burst of new holders in the last 10 s, then flat (net 0, then −1/min); runners keep adding holders after our buy and build further from 1 min. Holder growth is more an early HOLD/SELL signal than an entry signal on this sample (partly circular after the buy: rising price draws holders). Wallet ages for 40,311 new holders ±5 min fetching (burst_hages).
- 18 Dec 02:50 UK — wallet ages for 40,311 new holders ±5 min fetched (403k credits, 0 errors; 46,177 ages known). Research total ≈ 3.3M credits (≈ $16.5).
  AUC (runner ≥2x vs not, 400 coins): OLDER (7+ d) new holders 1–2 min after our buy 0.715, their SOL 0.731 — the strongest single measure so far; 0–60 s 0.63; before our buy 0.60. Smaller pool (SOL side) → runners (0.35, i.e. 0.65 reversed; dead median 141 SOL vs ~60–87). Younger coin → runners (0.42). Price rise at fill 0.58 (runners had risen MORE). NO signal: older SHARE (0.51–0.53 — counts matter, not %), token retention 30–120 s (0.47–0.52), dormancy/activity before (0.48–0.50).
  Threshold look (in-sample, after-buy): ≥10 older new holders in the first 2 min keeps 105/115 runners and 32/33 of the 5x+; the 101 coins below it (91 non-runners) lost −1.160 of the total −1.266 under the rules we ran. Cutting at 2 min would NOT save all of that (we'd still eat the 2-min drawdown) — needs a replay and fresh-coin validation before any rule.
- 18 Dec 03:58 UK — 2-min replay (first buys, 400 coins, real −1.289): sell at 2 min if older new holders since fill < 10 → −0.954 (+0.334), 2x runners kept 107/115, 5x+ kept 33/33; < 15 → +0.440 but cuts 3 of 33 5x+; older new-holder SOL < 8 → +0.613, cuts 23 2x and 2 5x+. Rule alone does not make the period profitable. Full pack + method published for ChatGPT second opinion.
- 18 Dec 04:25 UK — WHO? (burst_hwho, new holders by window; files research/newsburst_who_window_*.txt). 5→1 min BEFORE our buy, 5x+ vs dead: new holders per coin 27 (16 first-ever + 11 returning) vs 1; 90d+ wallets 57% vs 37%, <1 day 8% vs 26%; SOL per new holder 0.225 vs 0.031; first 5 of the window 0.97 SOL median vs 0.30, half of them out before our fill at ~0.86x (flippers, not insiders); new holders still holding at +30 min 42% vs 22% (first-ever on 5x+: 50%). Existing holders already exiting (5x+ 17 exits, 10 SOL).
  AFTER our buy on 5x+ (1–2 / 2–3 / 3–5 min): first-ever new holders per coin 17 → 20 → 29; only 5–11% were active in the pre-window and 14–23% ever before — DIFFERENT people, fresh waves; 82–85% of first-ever are 7+ d old, ~50% 90d+, <1 d only 4–7%; small retail size 0.10–0.15 SOL; old holders exit into them (3–5 min: 46 exits, 27 SOL). Dead coins after our buy: few new holders and the first-ever ones are mostly FRESH wallets (<1 d 48–55%, 0.02 SOL) — farm/bot pattern.
  Repeat early wallets across coins (in-sample): 699 wallets early in 3+ of our coins; their coins ran 2x at 33% vs base 28% — no strong "insider club". Connected-wallet / shared-funder check NOT done yet.

## 18 Dec 04:30 UK — ChatGPT independent review of the 400-coin research (verdict: interesting, do NOT activate yet)
- CONFIRMED by our own audit (burst_hcov): 94 coins capped (not 5). Bug: in full mode, past the cap, if the history had already reached the window the collector stopped (39 coins) — some before our fill (ZK256, ZKOIN), some before the 6 h outcome window; 10 more stopped at 300k after jumping. Analysis then scored missing outcomes as 1x (dead). Unique tx in state 26.56M (28.85M incl. re-fetches) — ChatGPT right. Fix running: recap mode re-fetches the 94 over the decision window (1.5M tx cap).
- Accepted: (3) new-holder counts were EVENTS not unique wallets (re-entries counted twice), no min purchase size, own wallet not excluded — fix to unique owners, purchase ≥0.05 SOL-equivalent, exclude our wallet, match the live engine's definition. (4) replay: 2-min price used 105–135 s (15 s look-ahead); replaced results for coins we had already sold; missing 2-min prices kept the real result (Maxing: 6 older arrivals, 15.3x — would have been cut); control "sell every priced coin at 2 min" = −0.143 beats every rule → pricing model optimistic; random-pick control matches the 10-holder gain 22.6% of the time. Rule stays record-only.
- ChatGPT also: older-age filter adds only +0.01–0.025 AUC over all new holders (CI includes 0); net holder growth across all ages 0.685 vs older 0.679. First-minute holders do NOT predict next-minute price (AUC ~0.50) → holder growth accompanies pumps more than it predicts them. 81% of the 10-holder rule's gain comes from 24 coins with 10+ new holders but <10 older ones (1 doubled, −0.434) — test as "low-quality buying" flag. $10K–30K and 6–24 h coin age looked best (small, outlier-driven). Of 33 coins that later reached 5x only 3 did so while we held — we find big coins but fail to monetise them.
- 18 Dec 04:45 UK — ChatGPT 2nd review of the "who" reports: (1) my pooled wallet-age shares were distorted by SATCAT (1,304 of 1,343 pre-buy entries <1 day old): dead coins <1 day falls 19.0% → 6.4% without it, same as 5x+ 6.3%. So the "fresh wallets on dead coins" claim is WRONG; per-coin counts of older newcomers (dead 2.5 vs 5x+ 26 in min 2) matter, not shares. (2) my "17 → 20 → 29 growing waves" was a maths error: 3–5 min is 2 minutes → 14.5/min; only 2 of 32 5x+ coins had strictly rising entry rates. (3) independence unproven: the live evidence detector found ZERO shared funders in 261 trades — funding visibility is the gap.
- Connected-wallet research started 04:45 (burst_hfund): first-ever and most-recent SOL funder of 43,983 new holders (±5 min), 2 calls each, ~0.9M credits, 12 req/s alongside the recap re-fetch. Analysis next: independent funder groups per coin, exchange funders excluded by fan-out, creator/dev links.
- 18 Dec 05:10 UK — corrected analysis v3 (burst_hgrowth3; 315–317 coins with complete coverage so far, recap of 85 capped coins still running):
  AUC with unique wallets ≥0.05 SOL: before our buy ~0.54–0.55 (no real signal); minute 1 after 0.58–0.62; minute 2 after 0.67–0.69 (older new-holder SOL 0.691).
  LEADING TEST: minute-1 activity vs price change 60→120 s = 0.49–0.51 → holder growth does NOT predict the next minute; same-minute 0.62–0.67 → it moves WITH price.
  REPLAY: sale model optimistic by ~0.0065 SOL/trade (21 real sales at 100–140 s: model −0.091 vs real −0.227). Uncorrected "sell all held at 120 s" +1.395 ≈ bias × 228 sales. Holder rules beaten by random picks 44–72% of the time. After calibration NO holder-based 2-min exit rule shows a gain.
  EXIT STRATEGIES on confirmed 6 h paths (calibrated): real −1.518 vs hold-to-10 min −2.98, 30 min −4.14, 60 min −4.73, 6 h −7.81; trail 35% from 2x −2.75; trail 50% from 2x −4.21 — our real exits beat every simple "hold longer" variant. 5x+ coins (26): peaks mostly 20–360 min after our buy, after deep dips; current trailing/selling exits took them at 1–2.6x highs. Holding longer would have lost far more on the other coins.
  ⇒ The losses come from WHAT we buy, not how we sell; holder growth after the buy is coincident, not predictive. Funders (connected-wallet) and recap still running.

### 18 Dec 2026 06:56 UK — connected wallets v2 (PRELIMINARY, funding lookups 21,500 / 43,983)
- burst_hconn.mjs v2: reads funders2.json (transfer-history lookup), ignores a first funder dated after the scored buy, adds effective buyer count (1/Σ group SOL share²), windows pre5 / last1 / post2, scores outcome itself with the confirmed-price rule; a coin with no confirmed peak is excluded, not scored 1×. Same treatment for losers and winners.
- Coverage: 385 coins scored; only 83 have ≥70% of window buyers traced so far (24 runners ≥2×, 11 at 5×+). Partial set is ordered by lookup queue, so it is not a random sample yet.
- Before our buy (pre5, last1): groups, effective buyers, group share — AUC 0.37–0.56, no signal; last-minute buyer count leans the wrong way (0.37).
- Grouping adds nothing over the raw count: effN ÷ n AUC 0.43 / 0.50 / 0.52.
- After our buy (post2): buyers with no private shared funder (exchange/hub-funded or solo) AUC 0.61 (≥2×) / 0.67 (5×+) — strongest so far but coincident window, and correlated with buyer count; recheck when lookups finish.
- Later buyers funded by an earlier buyer of the same coin: rare in every group (dead 2/24 … 5×+ 3/11) — no "insiders funding the crowd" pattern yet.
- Job kq1137v. Final run when funders2 completes.

### 18 Dec 2026 07:35 UK — v3.1 after ChatGPT review 3 (all six code problems reproduced and fixed)
Fixes (tools burst_hlib.mjs shared loader, embedded in hgrowth3/hconn by hlib_embed.py; burst_hverify.mjs new):
- Pools by owning program (getMultipleAccounts on 28,406 addresses: pump.fun, PumpSwap, Meteora, Raydium, Orca, fee programs…), never by frequency.
- Coverage needs start AND end proof (query to ≥ fill+6 h, pagination exhausted); no confirmed peak = unknown. 393 coins ok, 6 start-unproven, 1 no peak. Recap finished 94/94 (26.7M tx, ~2.68M credits).
- Creator = fee payer of the verified pump.fun Create tx (393/400 verified).
- Top-20 selling vs newcomer buying on the SAME window (0→120 s); pre-buy selling separate; lifetime-only features null for window-only (recap) coins.
- Funding: fan-out/hub counted as of each buy (retro separate); classes private / hub / program-only / unknown / failed; unknown never counted independent.
- Exit replay like-for-like: our ACTUAL exits run through the same price model as the alternatives; calibration from all 393 sales (mean gap 0.0041 SOL/trade, median 0.0024), not 21.
Results (jobs kq1145v, kq1146v; funders 32,500/43,983 at run time):
- Exits, same model: model-of-actual +0.351 raw; hold 10 min −0.575 worse, trail 35% from 2× −0.778, 30 min −1.71, 6 h −6.05. Every alternative tested is worse than our exits under identical assumptions. ChatGPT's sensitivity table compared raw-model alternatives with the REAL total — not like-for-like.
- 2-min holder rules, like-for-like: sell-all-at-120 s control −0.214 (no longer the artefact +1.4); best "older new-holder SOL 0–2 min < 8" +0.307 but random picks beat it 12.3% and it cuts 5 of 34 5×+; ten rules tried → not significant. Keep record-only.
- AUC before our buy now 0.57–0.58 (pre5 new holders), minute 2 after 0.68–0.71; leading test still 0.47–0.50 (not predictive).
- Same-window absorption: runners' top-20 sell MORE after our buy (5×+ 7.2% vs dead 0.5% by +2 min). Creator holding/selling: no signal (0.48–0.49).
- Earlier buyer funded a later buyer (0–2 min after fill): 5×+ 14/34 (41%) vs dead 14/119 (12%); controlling for buyer count (quintile strata) 5×+ OR 2.76, permutation p 0.013; ≥2× OR 1.49, p 0.12. Before our buy (−5→0 min): ≥2× OR 1.92, p 0.021.
- Before our buy, ≥3 hub-funded (high fan-out, mostly exchange-type) buyers: ≥2× OR 2.75, p 0.003, but top strata have only 6–8 coins without the flag.
- Pump types: A independent 287 coins (102 ≥2×, 30 5×+); B connected→independent 16 (3, 1); C connected only 14 (2, 0); D dev-linked 7 (2, 0; creator sold median 19 SOL within 10 min); low coverage 69. B is not especially profitable on this sample.
- ~40 measures examined → treat p 0.003–0.02 as leads for an untouched sample, not rules.
Open: funding as of EACH buy (still as of earliest observed buy); 20,699 funder addresses no longer exist (emptied wallets OR closed WSOL accounts = swap proceeds) — needs a transaction sample check; two hops; co-buy graph; whole-market sample; execution-realistic quotes. Final rerun when funders finish.

### 18 Dec 2026 08:15 UK — connected wallets v3 FINAL on complete funders2 (43,983 wallets, 0 errors, ~0.88M credits)
- Vanished funder accounts (20,620): sample of 300 → 296 ordinary signing wallets later emptied, 4 never signed, 0 temporary wrapped-SOL accounts. Funding links are real wallet transfers, not swap proceeds (job kq1149v).
- Usable funding now 96% of buyers (pre5 private 10,799 / hub 3,252 / program 44 / unknown 1 / failed 576). 362 coins ≥70% traced.
- Hub threshold 20/50/100 and as-of vs retrospective change AUCs by ≤0.01–0.02 (jobs kq1156v–kq1159v).
- Earlier buyer funded a later buyer, 0–2 min AFTER fill: 5×+ 16/34 (47%) vs dead 16/119 (13%). Buyer-count strata: 5×+ OR 3.37, permutation p 0.004; ≥2× OR 1.50, p 0.11. Coincident window.
- Same, BEFORE our buy (−5→0 min): ≥2× OR 2.05, p 0.009; 5×+ OR 1.43, p 0.28. Final minute alone: n.s. Flagged 62 coins real P&L −0.329 vs 330 others −0.922.
- ≥3 hub-funded buyers before our buy: ≥2× OR 3.16, p 0.0001 — but 261 of 392 coins carry the flag, upper strata have 7–8 coins without it, 5×+ OR 0.82 (no), and real P&L is the same (flagged −0.637 on 261, unflagged −0.615 on 131). Post-hoc: skipping the 131 would have saved ~0.6 SOL but lost 26 ≥2× and 8 5×+ runners. Lead only.
- Pump types on full data: A independent 344 (114 ≥2×, 33 5×+), B connected→independent 20 (4, 1), C connected only 15 (2, 0), D dev-linked 7 (2, 0), low coverage 7. B shows no special profitability.
- Next: funders3 (latest funder as of EACH wallet-coin buy, 36,207 pairs, started 07:58) → v4 rerun.

### 18 Dec 2026 08:45 UK — co-buying network (brief §7C definition B/C), tool burst_hcobuy.mjs, job kq1164v
- Link = two wallets bought in the same slot (≤5 buyers, not crowded) on ≥2 OTHER of our 400 coins before the moment scored. Universe is our 400 coins only (not whole market).
- Uncrowded same-slot pairs 74,604; on ≥2 coins 12,685. Chance control (buys exactly 3 slots apart) 6,257 on ≥2 coins → real links ≈ 2× chance; about half could be luck or shared bot timing.
- Co-buy pairs appear on 86% of coins before our buy (dead 98/119, 5×+ 30/34); ≥2× vs <2× Fisher p 0.155. Share of buyers co-buy-linked: AUC 0.55–0.56 (no signal); raw pair counts track buyer count (pre5_n 0.56/0.67).
- Pairs linked by BOTH funding and co-buy (definition C) before our buy: AUC 0.56/0.59 — no better than buyer count.
- Real P&L: coins with a co-buy pair before our buy −1.046 on 339 vs −0.229 on 54 without.
- Verdict: co-buying adds nothing beyond buyer count on this sample.

### 18 Dec 2026 09:00 UK — connected wallets v4: latest funder as of EACH wallet-coin buy (funders3, 36,207 pairs, 0 errors, ~0.36M credits; job kq1168v)
- Funding usable for 100% of window buyers (failed 0); program-only (swap proceeds as latest inflow) rises to 295 pre / 148 post — kept out of "funding".
- Buyer-count-stratified tests (5 quintiles, 10k permutations):
  - earlier buyer funded a later buyer, 0–2 min AFTER fill: 5×+ OR 2.79 p 0.013; ≥2× OR 1.42 p 0.15. Flagged 73 coins real P&L +0.396 vs rest −1.648.
  - same, −5→0 min BEFORE fill: ≥2× OR 1.99 p 0.013; 5×+ OR 1.40 p 0.31. Flagged 63 coins real P&L −0.351 vs rest −0.901.
  - ≥3 hub-funded buyers before fill: ≥2× OR 1.74 p 0.04 (was 3.16 / 0.0001 with stale funding); 5×+ OR 0.56. Real P&L flagged −0.751 vs rest −0.501. LEAD DROPPED — it was partly an artefact of funding dated at the wrong buy.
  - pump type B (connected start → independent follow-on), 22 coins: ≥2× OR 1.03, 5×+ OR 1.31, n.s.
- AUC before our buy, all funding measures: 0.45–0.55 for ≥2×; 5×+ measures 0.56–0.64 move with buyer count (pre5_n 0.62).
- Conclusion so far: the only connected-wallet pattern that survives every correction is "a buyer funded by an earlier buyer of the same coin". It is strongest AFTER our fill (5×+), weaker before (≥2× only), and ~45 tests have now been run → needs an untouched sample before any rule.

### 18 Dec 2026 09:40 UK — whole-market sample (brief §2) pilot + full run started; two-hop funding running
- Tool burst_market.mjs: random UTC 10-min blocks, all pump.fun + PumpSwap program transactions (getTransactionsForAddress on the program ids, from block −5 min), decoded like our holder data. Candidate start = 3rd distinct ≥0.05 SOL buyer within 3 s after 5 quiet min (slow variant 5 in 30 s); coin age from its first transaction.
- Pilot (job kq1171v): 14 Dec 19:00 UTC block 380k tx, 1,555 coins with buys, 232 starts (79 on coins >30 min old); 16 Dec 05:00 UTC block 400k tx, 991 coins, 144 starts (58 older); ~41k credits and ~3.7 min per block. Quiet block hit the 400-page pilot cap → cap raised to 1,500 pages per program.
- Full run (pm2 burst-market, 09:33): 60 blocks = 13–17 Dec × four 6-h UTC bands × 3 random 10-min starts; inclusion probability 3/36 per band-day; est. ~2.5M credits, ~4 h. Next stage: follow every older-coin start 6 h (confirmed price), mark which our bot bought, and run the earlier-entry test with false starts counted.
- Two-hop funding (pm2 burst-hop2, 35,466 private funders, latest inflow before each funder's first payment to our buyers); hconn option hop2 ready.

### 18 Dec 2026 10:00 UK — connected wallets v5: two hops (35,466 private funders' own funders, 0 errors, ~0.35M credits; job kq1177v)
- Earlier-buyer link within 2 hops (buyer's funder, or funder's funder, is an earlier buyer; or funders share a second-hop source):
  after fill 5×+ OR 3.01 p 0.004 (1 hop: 2.79 / 0.013); before fill ≥2× OR 2.00 p 0.010 (1 hop 1.99 / 0.012); final minute alone n.s.
- Second hop adds only 3–10 flagged coins; it does not change the picture.
- Pump types with two hops: A independent 343 (108 ≥2×, 29 5×+), B connected→independent 25 (10, 4), C 18 (3, 1), D dev-linked 7 (2, 0). B vs A Fisher p 0.38 (≥2×) / 0.26 (5×+) — not significant.
- Real P&L: coins flagged before our buy (2 hops) −0.303 on 73 vs −0.949 on 320.

### 18 Dec 2026 10:40 UK — whole-market sample INTERIM (blocks 16/60; 311 older-coin starts scored; job kq1183v)
- Market base rate for a start (3 buyers ≥0.05 SOL in 3 s after 5 quiet min, coin ≥30 min old): 56.9% never reach 1.2×, 11.6% reach 2×, 2.3% reach 5×+ within 6 h (confirmed price, entry = median of swaps in the first 10 s after the trigger).
- Our bot bought 4 of 311 such starts (median 38 min after the start, fill 1.09× the start price); it caught 2 of 36 ≥2× and 0 of 7 5×+. The bot trades a different, much narrower set than "every start".
- Buy every start, identical exits: trail 35% from 2× (stop 0.2×) +0.548 raw / −0.727 calibrated (−0.0041/trade from our sales); hold 10 min −0.035 / −1.310; hold 2 min −0.349 / −1.624. Result straddles zero → no edge shown; per brief, the unchanged baseline stands when conservative and optimistic disagree.
- By coin age: 0.5–6 h 16.9% reach 2×, 6–24 h 10.2%, 1–7 d 13.2%, 7 d+ 7.1%.
- Buyers in the 5 min before the start do not separate outcomes (11–16% reach 2× in every band).
- Interim only: ~1/5 of the planned sample.

### 18 Dec 2026 11:20 UK — whole-market sample INTERIM 2 (blocks 23/60; 609 primary starts, 502 slower; job kq1187v)
- Base rate (primary, all starts): 53% never 1.2×, 12.7% reach 2×, 2.6% reach 5×+ (6 h, confirmed price). 5×+ peaks median ~2 h after the start.
- Our bot bought 12 of 609 primary starts (caught 3 of 77 ≥2×, 1 of 16 5×+); 13 of 502 slower starts (5/77, 2/16).
- Buy every start, trail 35% from 2× (stop 0.2×), calibrated −0.0041/trade, entry delay 0/5/15/30/60/120 s: primary +0.147/+0.048/−0.065/+0.038/−1.246/+0.253 SOL on ~600 (≈0 per trade, one delay swings >1 SOL); first-per-coin-per-day +0.24…−1.05; slower trigger (5 in 30 s) +0.71…+1.30 on ~500 (+0.0014…+0.0026 per trade). Break-even range; needs bootstrap CI on the full sample before any claim.
- Price 2 min after the start (point-in-time): 1.1–1.5× → 29% reach 2× vs 11% flat; momentum, coincident.
- Coin age 0.5–6 h: 21% reach 2× vs 7% for 7 d+; buyers before the start 3–24 → 17–25% vs 11% for 0–2, 25+ → 3%.
- Later same-day repeat starts (blocked by one-buy-per-day): 138, of which 17 reached 2× and 2 reached 5×+.

### 18 Dec 2026 12:10 UK — whole-market interim 3 (blocks 35/60; follow-up has reached 13–14 Dec only; job kq1190v)
- Coin-cluster bootstrap 95% CI per trade, buy every start + trail 35% from 2× (stop 0.2×, entry +0 s, calibrated −0.0041): primary all starts mean −0.0005 [−0.0043, +0.0093] (966 starts, 699 coins), without top 3 trades −0.0033; first per coin per day −0.0000 [−0.0033, +0.0032]; slower trigger +0.0004 [−0.0043, +0.0054], first per coin per day +0.0011 [−0.0028, +0.0084]. Every interval spans zero and every variant turns negative without its 3 best trades → no shown edge; outcome depends on a handful of runners.
- Day-cluster interval not yet meaningful (2 days so far).

### 18 Dec 2026 14:30 UK — whole-market FINAL for 13–16 Dec (60/60 blocks, 23.6M tx, ~2.46M credits; follow-up ~4.6M credits; job kq1204v) + CONCLUSION
- Full write-up: NEWSBURST_research_conclusion_2026-12-18.md. Live rules unchanged; bot not armed.
- Primary starts scored 1,724 (13–16 Dec; 128 capped excluded): day-weighted 11.9% reach 2×, 2.4% 5×+. Buy every start + trail 35% from 2× calibrated −0.0022/trade day-weighted, CI by coin [−0.0048, +0.0044], by day [−0.0042, −0.0002]; negative at entry +0…+120 s. Our bot bought 30, caught 6/210 ≥2×.
- Momentum-confirmed entry at +2 min (price 1.1–1.5×): −0.0088/trade. 7 d+ coins: +0.0015/trade but −0.0033 without top 3.
- Only positive cell after removing top 3: slower trigger (5 in 30 s) on coins 0.5–6 h old: +0.0058/trade (406), first-per-coin-per-day +0.0067 (350), without top 3 +0.0025/+0.0029. Post-hoc (≈24 cells) → PRE-REGISTERED for 17 Dec (untouched): pass only if calibrated per-trade > 0, > 0 without top 3, and > 0 at +15 s entry.

### 18 Dec 2026 16:20 UK — 17 Dec pre-registered holdout, ORIGINAL simulator, verdict recorded unchanged (job kq1207v)
- 5in30s, age 0.5–6 h, first per coin per day: 668 slower starts that day; 36 in the rule followed so far, 30 scored (4 capped); ≥2× 6, 5×+ 2.
- Per trade calibrated +0.0022 (pass) · without top 3 −0.0094 (FAIL) · +15 s entry −0.0057 (FAIL) → VERDICT FAIL, provisional (<60 scored).
- ChatGPT review 4 (commit 51930775) found the simulator can mis-score entries/crashes; the verdict stays on record as-is and will be rerun with the corrected simulator. Review points accepted: hconn uses post-cutoff buyers to classify earlier ones; confirmed-price rule can lock out a genuine crash (c < 0.2×pc rejected forever); holdout/delay entry has no upper time bound; path thinning depends on total path length; follow-up coverage 52% and date-ordered; capped coins busier; follow key omits trigger kind; catch-rate can double count; 17 Dec trades inside the 0.0041 calibration; three different entry methods across tables; creator = fee payer, not decoded Create creator; published CSV truncated by the job output limit.

### 18 Dec 2026 18:05 UK — net-flow test (ChatGPT 17:46 idea; owner's "new money vs holders selling" thesis), v3.2 jobs kq1210v/kq1211v
- New-holder NET money (their buys − their own sells) minus existing-holder NET selling, 0→120 s after fill, 284 positions still held at 120 s:
  pressure ≤ 0: 147 trades, 20 profitable, 39 ≥2×, 10 5×+, real P&L −1.649 (negative all 5 days); pressure > 0: 137 trades, 57 profitable, real P&L +1.443. AUC for a profitable trade 0.756 — strongest measure in the study, but it is measured AFTER our buy.
- As an exit at 120 s (like-for-like model): +0.144 SOL vs actual, random picks beat it 12.8%; thresholds −5/+5/+10 SOL give +0.18/+0.20/+0.50 but cut 5/15/17 5×+. Small gain: the 2.0 exit already cuts most of these quickly. Model still has the crash-rejection bug (fix pending).
- Same measure BEFORE our buy (−2 min→fill): AUC 0.45–0.53, no signal (only 27 coins ≤ 0, P&L −0.026).
- Conclusion: net flow tells us very clearly after 2 minutes which trades will work, but it is not an early warning, and selling at 2 minutes on it saves little because the losses are already mostly priced in.

### 18 Dec 2026 20:20 UK — inside the "new money wins" group (net pressure > 0 at 2 min, 137 trades: 57 profitable +2.405, 80 losing −0.962)
- 155 features compared (holder ledger, funding, co-buy, bot's logged signal readings). GMGN top-10/sniper/bundler readings are NOT stored per trade → cannot be tested retrospectively.
- Separators (AUC winners vs losers): price at 2 min 0.72 (1.23× vs 1.08×); net pressure size 0.70 (11.9 vs 6.0 SOL); independent groups after 0.60; 7d+ newcomers 0–2 min 0.59 (24 vs 14.5); largest group SOL share 0.38 (0.18 vs 0.27 — winners less concentrated). Over all 393: price at 2 min 0.80 for a profitable trade, net pressure 0.77.
- No separation: top-20 selling % (0.51), top-20 sold before buy (0.46), creator selling/holding (0.50–0.52), dev-linked, connected share, funded-by-earlier-buyer (0.51–0.53), fresh wallets (0.54), returning holders (0.49), bot's buyers/fill delay (0.47–0.50). Pre-buy timing of the 5th–20th new holder looked strong in the subgroup (0.67) but is 0.45–0.53 over all trades → chance.
- Pressure > 0 AND price ≥ 1.1× at 2 min: 79 trades, 44 profitable, +1.796 SOL; the other 58 in the group: 13 profitable, −0.353.
- Losers are mostly an EXIT problem: of 80, only 15 coins never reached 1.2×; 48 reached 1.2–2×, 12 reached 2–5×, 5 reached 5×+ (SWARMFINANCE 17×, 0772 8.6×, Starknet 7.8×, Hotd0g 6.1×, DEFIB 5.6×). Several were ~2× while held then closed at a loss (MAGNUS high 2.15× → sell decision 0.74×; MEMEGHANISTAN 2.26× → 1.00×): spike then collapse faster than the trail could react.
- Execution: sale fill ÷ decision price median 0.98 (worst 10% 0.925); two stuck sells (DEFIB 6.5 h, 0.45× vs decision 1.50×; views 5 min, 1.03× vs 1.27×). Costs: P&L-implied return median 0.930 vs sale/entry 0.967.
- Next: fix simulator (crash rejection, entry window, full paths), then test a "2-minute fork" exit: weak flow → current fast exits; strong flow (pressure > 0, price ≥ 1.1×) → runner mode.

### 18 Dec 2026 20:45 UK — exit simulator v1 (jobs kq1215v 2 s delay, kq1216v 5 s delay) + confirmed-price v2
- Price fix: confirmPath v2 accepts genuine crashes (v1 rejected < 0.2× forever), keeps bad-print protection (isolated print, 3-print bad cluster), needs 6 prints for a >20× jump; regression tests test_hlib.mjs (5/5 pass). Embedded in hgrowth3, hconn, hcobuy, sim. mfollow still has its own v1 copy (market data must be re-fetched anyway).
- ChatGPT confirmed algebraically: newcomer net − existing net selling = total bought − total sold. Simulator uses plain net buying.
- Like-for-like from our REAL sale decision (exitT − sellMs), same model, 2 s execution delay, 392 first buys, real total −1.271:
  hold while 30/60/120 s net buying > 0 (trail 35%, stop 0.35×): −0.014 / +0.045 / −0.036; + price must stay above entry: +0.033 / +0.111 / +0.033; without top 3: −0.003 to −0.180. 5 s delay: same picture (best +0.118, +0.015 without top 3).
  Reason: at our real sale, net buying over the prior 60 s was ≤ 0 on 302 of 392 trades — the current exits already sell when buying stops.
- Re-entry once on a fresh second burst (5 buyers/30 s, 5 quiet min, ≥25% below first high, pressure > 0): −0.283 (2 s) / −0.405 (5 s); 253 re-entries, 74 winners, median 42 min after our sale, held 1.5 min; even on 5×+ coins only +0.061.
- Test 8: newcomer net buying adds nothing over price + total net buying (cross-validated AUC profitable 0.797 → 0.790; 2× 0.746 → 0.742; 5× 0.660 → 0.688, within noise).
- Conclusion: no tested hold-longer or re-entry rule improves on our real exits; the late peaks of big runners come after lulls the flow rules correctly sell into.

### 18 Dec 2026 20:55 UK — 2-minute fork tests (ChatGPT 20:31), exit simulator v1b (job kq1217v, 2 s delay; CSV kq1218v)
- Classification at 2 min (research model): price ≥1.1× + net buying > 0 → 84 strong (49 profitable, real +1.870) / 241 weak (35, −2.313). Price ≥1.1× alone → 99 strong (57, +2.016) / 226 weak (27, −2.458). Buying adds nothing over price.
- W sell weak positions at 2 min: price+buying +0.423 (without top 3 +0.310; 4 of 5 days positive); price alone +0.466 (+0.367; 5 of 5 days ≥ 0). Price alone: 205 trades changed, 135 helped +1.108, 70 hurt −0.642; 9 later-5× coins sold at 2 min (net −0.13 on those: Win −0.056, TITS −0.063, ZAZU −0.026…).
- D sell 25% at the first 2×, rest as sold: +0.167 (+0.091 without top 3; 4 of 5 days positive).
- C break-even stop for strong coins once high ≥1.3×: −0.334 / −0.321 (cuts a big winner on 14 Dec) — rejected.
- B runner mode for strong coins (hold while 60 s buying > 0): +0.111 (−0.003 without top 3) — no edge.
- Runners sold at ≥ 2× under real exits (model price): 2× 21/123, 3× 17/66, 5× 10/35, 10× 4/10.
- CAVEATS: most historical trades ran under pre-2.0 exits; 2.1's new-buyers exit (from 2 min: 8+ first-time wallets and 15+ SOL in 3 min, else sell if below buy or 20% off high) already does a version of W, so the gain over 2.1 is smaller than shown. Research price at 2 min ≠ engine price (popferret flips); engine prices at 2 min were not logged before 17 Dec (holdflow). Thresholds chosen retrospectively → fresh days needed.

### 18 Dec 2026 21:10 UK — re-buy and retracement (owner 20:41), exit simulator v1c (jobs kq1219v, kq1220v; 2 s delay)
- RETRACEMENT before the 6 h peak (model path from our fill): 5×+ coins median deepest pullback 60%, 86% pulled back ≥35%, 66% ≥50%, lowest median 0.83× entry, peak median 35 min; 2–5×: 46% / 70% / 36%; 1.2–2×: 21%; <1.2×: 8% (peak in the first minute). A 35% trail sells 86% of big runners before their peak.
- RE-BUY every fresh burst after our sale (≤3 per coin, normal exits: stop 0.65×, trail 35% from 1.3×, quiet 180 s): −2.066 SOL (888 re-buys on 349 coins; +0.244 on 5×+ coins, −2.153 on coins never reaching 2×). Only coins strong at 2 min: −0.347.
- WIDE trail for strong coins (price ≥1.1× at 2 min) from our real decision: 50%/0.5× −0.793, 60%/0.4× −1.339, 70%/0.3× −1.491 (5×+ coins +0.33…+0.65, others lose more).
- Conclusion: at the moment of a pullback, runners and failures look alike; every rule that sits through pullbacks or buys them back loses more on the many failures than it gains on the few runners. Current exits stay.

### 18 Dec 2026 21:45 UK — exit books A/B/C (owner + ChatGPT 20:59): simulator check + build (NOT deployed, NOT pushed)
- Fixed simulator, like-for-like from real sale decisions (392 first buys, real −1.271): A sell at 2 min if < 1.10× +0.466 (+0.367 without top 3; 5 s delay +0.510); B 35% trail armed at 2× +0.234 (+0.085; 5 s +0.282; 0.225 of it on 16 Dec); C 25% at first 2× +0.167 (+0.091). None turns the historical total positive.
- Live 2.1 confirmed from code (GitHub = deployed 1a4ca13 for burst/). Max debit per 0.05 SOL buy: 0.0665 (25% slip) → 0.079 (50% retry) → 0.0915 SOL (75% retry), incl. 0.004 fees/rent. PumpSwap order itself capped at stake × (1 + slip); bonding-curve router amounts unreadable — simulation spend check is the only guard there (known gap).
- Built locally (patch saved; push to a separate branch blocked by auto mode pending owner approval): xbook.mjs allocator (shuffled blocks of 3, saved before each buy, given back if never sent); engine A/B/C; trader one-time 25% sale (request saved before build, never repeated after restart, full exit priority, failure not retried); GMGN reading + price checkpoints 10 s–60 min saved per trade; website exit-book cards below the sealed four. Tests 330/330 + 42/42.
- Still to build: per-trade ESTIMATED shadow results (xb_shadow.jsonl) — record-only research job, page shows "pending" until then.

## 19 Dec 2026 22:15 UK — ChatGPT follow-up: "how far into the pump are we when we buy?"
- Idea (owner + ChatGPT): measure profit against where the CURRENT pump began, not only our buy; the age of the pump matters more than the age of the coin.
- ChatGPT's evidence is thin: 30-s paths from 13–15 Dec (old releases, only coins we bought, partly after our sale). 1-min doubles n=6 (median −14.3% five minutes later) vs 5-min doubles n=21 (median +13.5%). Samples too small to tell apart; one example (Steve: 2.67× → 2.35× → 6.90×) cuts both ways.
- Its Books A/B/C ("cut failures fast / ride demand / sell into strength") are our current A/B/C under new names.
- Not yet answered: whether any rule has a real edge, and its exact parameters. The full review is still to come.
- Our own evidence on timing: hourly reports show runners' first signals often came after most of the rise (avdQwM: first signal at $1.74M after a 171× run). Coins under 30 min are the biggest runners but are blocked by the age rule.
- Next cheap test (proposed, not run): for each buy since 16 Dec 18:00, the rise already made before our buy (from the lowest price of the previous 5/15/30/60 min, past data only), grouped against the real result. Run this before the costly per-wallet buy-price reconstruction.

## 19 Dec 2026 22:25 UK — burst_prompt (job kq1354w), all 685 real trades: what prompt bought the runners, how early, fast fail
- 68 trades reached 3x after our buy. Book that bought them: momentum 24, slow 21 (now suspended), momentum5 13, independent 7, classic 3.
- How early: old coins (24 h+, 31 runners) were mostly bought on their FIRST prompt (17 of 31 within 1.15x of it), so we are already early there. Young coins (<24 h, 37 runners): only 6 of 37 were bought that early. The earlier prompts were refused mainly by "coin under 30 min old" (225 refusals across all trades), then the suspended classic book (94), then "0/1 new wallets" (82). Examples: WEIGHTS bought 10.2x above its first prompt, Freefall 17x, HOS 7x, TRUMPEDO 6.5x, SC 5.5x, RATTLE 8.7x.
- Rise before buy vs result (all 685): first prompt / ≤1.25x 344 trades −1.02 SOL; 1.25–1.5x 44 −0.25; 1.5–2x 55 +0.39; 2–3x 52 +0.02; 3x+ 190 −1.00. "Later = worse" is NOT clean; 1.5–3x was the only positive band (likely noise; many comparisons).
- The "same exit, bought at first prompt" total (+152 SOL) is meaningless: DMR (358x) and earlier waves dominate, and our exit would not have been the same.
- Speed after buy (median best-so-far): ≥3x runners 1.10x at 15 s, 1.19x at 60 s, 1.38x at 120 s; never-2x coins 1.03x / 1.07x / 1.10x. They overlap heavily before 60 s.
- Fast-fail what-if (exit at print × 0.98 − 0.0005): best was "at 60 s, best so far < 1.05x": sells 249, kills 23 2x / 7 3x / 1 5x, whole set −1.85 → −1.05. Knife-edge: popferret (+0.35, our best trade) was 1.06x best at 60 s; Maxing 1.10x. Still a net loss overall. Mixed releases and old exit rules; needs the clean replay before any live use.
- tool bug: $ market caps in burst_prompt are wrong units (ignore them; the multiples are right).

## 20 Dec 2026 01:45 UK — EXACT-CLOCK REPLAY (tools/burst_xreplay.mjs; jobs kq1367w–kq1370w). Independent check of ChatGPT's A/B/C.
- Method: every real trade (677 with recorded prints) replayed second by second from its real fill, on path.jsonl prints only (0.05 SOL+ swaps, fill → sale + 30 min). Rules may sell earlier OR later than the real sale. Sale fills at the first print ≥1.5 s after the decision × 0.98. 160 isolated bad prints dropped (centred 9-print median; a past-only filter wrongly latched on fast pumps). Calibration vs real wallet results: median error 0.0012 SOL, p90 0.0015, p95 0.0032.
- Results, net SOL on the same 677 purchases (separate strategies, never add): model of real exits −1.78 · live A −1.67 · live B −1.84 · live C −1.06 · GPT A −0.65 · GPT A without +6 −0.80 · GPT B −0.88 · GPT B without +6 −1.17 · GPT C −0.67 · GPT C without +6 −0.98 · GPT B + 55% third-minute share −1.02 · SIMPLE sell everything at 120 s −0.70.
- Robust to execution: latency 0.3 s / haircut 2%: GPT A −0.67, B −1.04, C −0.71. Haircut 5%: A −0.78, B −1.00, C −0.80. Haircut 10%: A −0.94, B −1.15, C −0.96.
- ChatGPT's +0.3/+0.5 SOL does NOT reproduce on the full set. Its 191-trade sample and its "can only sell earlier" replay are the likely reasons (not yet run on its exact 191).
- +6 SOL at 5 min HELPS here: removing it changes B by −0.29 SOL (37 trades better, 83 worse). This is the opposite of ChatGPT's "removing +6 is better".
- The holder/SOL/price machinery barely beats "always sell at 120 s" (−0.70 vs GPT A −0.65): the indicators add little.
- By age, every strategy loses on old coins (≥24 h, 354 trades: −0.58 to −1.58). Young 30 min–24 h (323 trades) is around break-even to positive: GPT B +0.23, sell-at-120 s +0.32, live B −0.27.
- Delayed sales (ChatGPT's finding): confirmed. 13 sales took >1.5 s (12 took >60 s); normal sales median 213 ms, p95 583 ms. Their real result was +0.50 SOL against about +0.22 SOL at a working seller's price, so about +0.28 SOL of past profit came from stuck sales (TOKEN +0.29 real vs +0.17, PQC +0.26 vs +0.13). The new replay does NOT inherit those delays.

## 20 Dec 2026 02:15 UK — replay v2 after ChatGPT's code review (jobs kq1374w set191, kq1375w all, kq1376w 10% haircut)
- Fixed (ChatGPT was right on each): (1) the haircut re-fitted the cost each time, which cancelled losses at 5%/10%; the cost is now calibrated once at 2% and frozen. (2) The centred bad-print filter used 4 future prints; replaced by the live median-of-5 price (no look-ahead). (3) Book A's 180 s grace exit now applies only to positions actually given grace. (4) Book C's partial sale is skipped when a full exit happens in the same second. (5) Execution now uses the pool as it stood (last print at or before decision + 1.5 s), not a later print; print age is reported. (6) Calibration is now at the real decision (exit − sellMs), fitted on the first half and validated on the second: |error| median 0.0012 SOL, p95 0.008. (7) <30 min coins are now a separate age band. (8) ChatGPT's exact 191 are reproduced: 191/191 matched, −0.018364645 SOL.
- Reconciliation on the 191, Book B: ChatGPT's method (real exit as the latest possible exit, stuck sales kept) +0.234 → with a working seller −0.035 → allowing later exits too −0.195. A: +0.268 → −0.001 → −0.010. C: +0.286 → −0.019 → −0.109. Biggest moves: PQC −0.136 and TOKEN −0.129 (stuck sales), ZK256 −0.098, WEIGHTS +0.087.
- All 677 at 2%: real −1.65 · working seller at the real decisions −2.03 · live A −1.89 / B −1.58 / C −1.10 · GPT A −0.95 / B −0.90 / C −0.69 · sell at 120 s −0.82 · sell at 120 s but keep ≥1.10x −1.36. At 10% haircut: A −3.72, B −3.66.
- Paired: removing +6 SOL hurts (B −0.20: 39 better, 86 worse; A −0.16). Removing the 10-wallet 2-min gate hurts (A −0.08, B −0.11). The 3-signal vote (proxy holders) changes almost nothing (A +0.002, B −0.000).
- By age (30m–24h, 323 trades): sell at 120 s +0.25, GPT C +0.11, GPT B +0.01. But sell at 120 s is +0.27 in the first half and −0.02 in the second, so it is not stable. Coins ≥24 h lose under every strategy (−0.71 to −1.41).
- Verdict so far: no exit variant is profitable on 677 trades with a working seller. Exits cut losses, by up to about 1 SOL against the real result; they do not create an edge. The +6 SOL check and the 10-wallet gate are worth keeping; the 3-signal vote is not, until real holder data (Helius) says otherwise.

## 20 Dec 2026 02:20 UK — PART 2: five-minute net SOL grid (job kq1380w, replay v2, 677 trades, 2% haircut)
- Book A: none −1.111 · +2 −0.967 · +4 −0.987 · +6 −0.951 · +8 −0.935 · +10 −0.945 · +12 −1.050 · +15 −1.062 · +20 −1.510.
- Book B: none −1.093 · +2 −0.886 · +4 −0.874 · +6 −0.895 · +8 −0.894 · +10 −0.913 · +12 −0.985 · +15 −1.033 · +20 −1.376.
- Book C: none −0.928 · +2 −0.671 · +4 −0.672 · +6 −0.688 · +8 −0.665 · +10 −0.690 · +12 −0.840 · +15 −0.884 · +20 −1.242.
- +6 vs +8: A +0.016, B +0.001, C +0.024; +6 vs +10: A +0.006, B −0.018, C −0.002. The 90% intervals (bootstrap by mint) all cross zero, so +2…+10 cannot be told apart. "None" is worse (−0.16 to −0.24; its interval just crosses zero). +12 and above get worse; +20 is clearly worse (C −0.554, interval −1.07 to −0.04).
- Verdict: keep a small positive minimum; +6 is fine. Do not raise it above +10.

## 20 Dec 2026 02:45 UK — FOUR MEASUREMENTS ON GENUINE OWNER BALANCES (tools/burst_four.mjs, job kq1383w) + replay fixes (kq1381w)
- Replay fixes after ChatGPT's 02:35 review: Book C partial now needs 3 prints and PumpSwap (live rule) → GPT C −0.69 → −0.88 (30m–2h cell +0.31 → +0.20); bootstrap now a true 90% interval with a proper generator; "sold early" needs a later high. Still open: sale price is the last print, not a reserve quote (B: 132 sales on prints >15 s old).
- Age focus (each cell rests on a few coins): 30m–2h C +0.196, without best 3 mints −0.144 (WEIGHTS, PQC, Clavicular); 6–24h sell@120 +0.170, without best 1 −0.039 (TOKEN +0.209); 90d+ A +0.108, without best 1 −0.224 (popferret +0.333, Meeko +0.251). 90d+ sell@120 is −0.27: old-coin runners are slow, a 2-min sale kills them.
- burst_four data: Helius owner-balance cache already on the server (no new credits): 394 of 420 first purchases usable (to 17 Dec). H = owners from zero to holding by buying ≥0.05 SOL and still holding, minus prior holders fully out.
- At 120 s, scored only on what happens next (389 coins): NO combination predicts the next 5 minutes. All three positive (94): median −7.1% over the next 5 min, 35% higher. All three negative (125): −3.2%, 30% higher. AUC for "higher 5 min later": holder growth 0.52, net SOL 0.56, price 0.53, buying share 0.55. Same in both chronological halves.
- What the signals DO carry is tail odds: later 5x from the 120 s price — 3 positive 10%, 0 positive 3%; H+ 10% vs H− 4%; P+ 9% vs P− 4%; S+ 7% vs S− 6% (net SOL adds nothing here). But 7 of 35 eventual 5x coins had H ≤ 0 at 120 s (Popcat, NANA were all-negative).
- Minimum buy size for a "holder": no gain from any threshold (AUC 0.50–0.52). A 0.5 SOL minimum would show H ≤ 0 on 14 of 35 5x coins → reject 0.5 SOL.
- Pullbacks (first per coin, frozen high, only coins not yet recovered at the checkpoint): after a 20% pullback, +60 s: 205 coins, 35% get back to 90% of the high within 5 min. H+ and S+ (19): 63% recover, median +10% next 5 min. H− and S− (127): 26% recover, −2%. 30% pullback +60 s: H+S+ (30) 53% recover vs 21%. 40% pullback: no separation (19% vs 14%). After 120–180 s the separation fades.
- Buying share predicts "touches 90% of the high" (AUC 0.64–0.69) but NOT "price higher 5 min later" (0.50–0.55): the bounces mostly do not hold. 55% threshold: no gain (44% vs 33% recover, same forward return). Share under 40% at +60 s is the clearer negative marker (19% recover vs 45%).
- ChatGPT's "5x coins recover faster" confirmed in direction (back to ≥90% by +3 min: 47% of 34 vs 20% of 228) but uses the future label.
- Verdict: the four measurements describe the move so far; they do not predict the typical next move. Two leads worth freezing for fresh validation, not trading: (1) H+ at 120 s raises tail odds; (2) H+ and S+ 60 s after a 20–30% pullback (n 19 and 30 only).

## 20 Dec 2026 03:25 UK — burst_four v2 after ChatGPT's 03:12 review (jobs kq1387w/kq1389w) + holder-growth replay (kq1390w)
- Fixed: (1) price anchored to our actual fill (trade record) for all 394 coins; the old anchor was >1.5x off on 4 coins (MeiMei 0.02, Meeko 0.53, LOOKSMAX 1.58, LLMASM 2.17). Cross-check vs the bot's own recorded highs: median 1.01, 343 of 346 within ±50%. Peaks now ≥3x 64, ≥5x 30, ≥10x 9. (2) Holders three ways (raw / swap / economic with the minimum on entries AND exits); transfers counted apart (median 3 in, 1 out per coin in 120 s). (3) Recovery windows start strictly after the trigger transaction (slot+index); the selling shock is measured separately.
- 120 s, forward only (389 coins): still no signal for the next 5 minutes (AUC: H 0.55, net SOL 0.56, price 0.53). For the tail, corrected H is stronger: later 5x from the 120 s price — H+ 9% (242 coins) vs H≤0 2% (147); AUC for later 5x 0.66 (0.61 first half, 0.73 second); net SOL 0.56, price 0.56. Only 2 of 30 5x coins and 8 of 64 3x coins had H ≤ 0. Any minimum above 0.05 SOL makes it worse.
- BUT it is not tradable as an exit, executable replay on the 381 first purchases: H>0 at 120 s (238): sell at 120 s +1.03 SOL; H≤0 (143): −1.73. That gap is already in the price by 120 s. Acting on it: GPT B −0.579 → with "sell at 120 s if H ≤ 0" −0.536. Earlier checks: 15 s −0.508 (kills 3 5x coins), 30 s −0.436, 45 s −0.523, 60 s −0.461, 90 s −0.477. A plain "price below our buy at 60 s" check does the same without holder data: −0.439. "Keep only H>0 with a wide 50% trail" −1.285. Nothing turns positive.
- Pullbacks with corrected windows (weaker than v1): 20% pullback, +60 s, not recovered (198): H+ and S+ (56): 52% recover, median −0.9%, collapse (<−30%) 7%; all others (142): 30%, −2.8%, collapse 19%. H+S+ flags 29 of the 72 recoveries (40%). Selling shock ≥50% absorbed within 60 s (16 coins): 63% recover, median +14.9%, collapse 6%; under 50% (160): 33%, −3.7%. 30% pullback: H+S+ 35% vs 21% recover but median −5.9%; shock ≥50% absorbed (25): 52% recover but median −10%. 40%: nothing.
- Verdict: genuine holder growth is a real marker of where the runners are (lead 1 confirmed and stronger), but by the time it can be measured the money is already made or lost, so as an EXIT rule it adds about what a simple price check adds (+0.05 to +0.14 SOL on 381 trades). The recovery lead shrank after the correction; "shock absorbed ≥50% at a 20% pullback" is the best remaining cell (n 16) — a reason to hold longer, never a reason to sell the rest. The place holder growth could pay is ENTRY (measure H before buying) — not tested yet.

## 20 Dec 2026 04:00 UK — SERIOUS HOLDERS, WASH-CLEAN SOL, TOP-20 SELLING (tools/burst_flow.mjs, job kq1392w; owner's 03:50 questions)
- Data: Helius owner balances, 394 coins (306 with history from creation, so the top 20 at our fill is known). Scored only after the 2- and 3-minute checkpoints.
- Holder size: bigger minimum does NOT sharpen the signal. AUC for "later 5x" at 2 min: ≥0.05 SOL 0.66 · ≥0.1 0.66 · ≥0.25 0.63 · ≥0.5 0.61 · ≥1 0.57. 5x coins wrongly showing H ≤ 0: 3 / 4 / 6 / 8 / 8 of 31. Every tier: H>0 → 9% later 5x vs 3–5%; next 5 min typical move still negative.
- Wash: round-trip wallets (bought AND sold inside the window) are 33% of buy SOL by 2 min and 42% by 3 min (median; 90th percentile 78–84%). Removing them barely changes net SOL's value (AUC 0.56 raw vs 0.54–0.56 clean): wash cancels itself in net SOL. Only 8–13 coins had positive raw net SOL that turned ≤0 once cleaned.
- Top 20 holders: they sell in 82–85% of coins (median 11% of their bag by 2 min, 15% by 3 min) — runners included (85% of the 20 biggest runners vs 71% of the rest). Top-20 selling does not predict failure for runners (AUC for later 5x 0.51–0.58), but coins where they sold ≥5% had a worse next 5 min (median −11% vs −4% at 2 min).
- "New buyers in > prior holders out" (absorption ≥1, serious ≥0.25 SOL): only 21–25% of coins, runners 25%. At 2 min: 9% later 5x vs 5%; at 3 min it reverses (2% vs 7%). Not reliable.
- Strict three-way (serious holders ≥0.25 growing · wash-clean net SOL > 0 · price above our buy): 2 min — 3 of 3 (106 coins): median −7.1% next 5 min, 34% higher, 9% later 5x; 0 of 3 (124): −3.2%, 29%, 2%. 3 min — 3 of 3 (99): −4.0%, 39%, 10% 5x; 0 of 3 (137): −3.8%, 28%, 6%. Stable across halves.
- Top 20 runners vs the rest in the first 3 minutes: serious new holders 29 vs 10 (median), their SOL in 34.9 vs 11.8, H>0 85% vs 48%, clean SOL>0 70% vs 44%, price above buy 65% vs 39%, all three 60% vs 23%.
- Verdict: the owner's three factors do describe runners (60% of the top 20 had all three vs 23% of the rest), and strictness (size, wash removal) does not change that. But 3-of-3 coins still fall over the next 5 min on the typical coin and only ~10% go 5x from there; it raises the odds of a runner about 3–5x over 0-of-3, it does not time the exit. Not yet done: merging linked wallets (same funder / same block) into one "person".

## 20 Dec 2026 04:20 UK — THE TURN FROM SELLING TO BUYING; FBI; RE-ENTRY (tools/burst_turn.mjs, job kq1396w; ChatGPT brief 04:10)
- FBI is NOT a recovery that we missed. 30-s periods after our buy: 0.72x, 0.56x (top 20 sold 65% of their bag), 0.79x, 0.90x, 0.90x, 0.93x with 32–34 serious new holders per 30 s — then at 180–210 s prior holders (not the frozen top 20) took out 149 SOL in one period (net −130 SOL): 0.21x, then 0.02x, and it stayed at 0.02x for the full hour. The "7x peak" is 11 scattered prints at 202 s during the collapse, 0 seconds sustained above 2x: not a real price. The new holders were exit liquidity. The bot's sale after 11.5 s at −39% beat holding (−98%) and beat any re-entry on the "recovery".
- Feed vs Helius net SOL for FBI's first 2 min: Helius +41.2 (all swaps) / +40.0 (swaps ≥0.05 SOL); the feed's +20.91 counted fewer prints (it measures from a different instant and only the prints it kept). Not fees.
- Four situations (latest period vs the one before; scored only on what follows): "A: below our buy, price turning up, serious buying growing, prior-holder selling shrinking" is rare (5–19 coins per checkpoint) and not better: next-5-min median −1% to −23%, higher 16–47%. Its later-5x rate swings 0% / 8% / 29% / 5% / 0% / 17% across checkpoints: noise. "C: above and strengthening": median −2% to −14% next 5 min, 9–14% later 5x — about the same as "D: above and deteriorating" (0–21%). No situation predicts the next move.
- "Below our buy but up ≥30% from the low": median −8% to −25% next 5 min; 12–21% later 5x vs 2–4% for coins sitting at their low — bounces carry more runners AND more collapses (FBI is one).
- Early collapse and re-entry (first 3 min; re-entry = first 30-s checkpoint within 10 min with price +15%, serious buying up, prior selling not up; new stake sold after 15 min or at −40%): −30%: 104 coins, hold −39.7 stakes, sell & stay out −36.0, sell + re-entry −36.6; re-entry fired 43 times, median 0.60 (58% stopped out), 21% profitable. −40%: 69 coins, hold −31.3, out −30.7, out + re-entry −29.8; fired 25, median 0.69, mean 1.04 (Popcat 5.54x carries it). −50%: 39 coins, hold −17.1, out −21.9, re-entry −17.1. −60%: 24 coins, hold −11.9, out −15.9, re-entry −12.0. Costs not deducted. Re-entry caught 3 of 4–5 of the eventual 5x coins but paid for it with stop-outs: no net gain.
- Verdict: the "transition" does not separate recoveries from traps on this data; FBI shows the trap exactly (top 20 stop, new holders pour in, a different set of prior holders dumps). Emergency stops must not be weakened. Selling at a 30–40% collapse costs nothing on average vs holding; below −50% the damage is done and holding is slightly better than selling.

## 20 Dec 2026 05:10 UK — THE THREE SIGNALS BEFORE THE BUY (tools/burst_pre.mjs, job kq1400w; ChatGPT brief 05:03)
- 394 first purchases with Helius owner balances; everything measured in the 15/30/60/120 s BEFORE the signal time; outcome = the real trade (−1.278 SOL in total) and the coin's 6-h peak. Bought coins only: rejected signals have no wallet history yet.
- The 8-way table barely splits: our entry rules already force price up and net SOL up, so 223 of 295 classifiable coins are H+ S+ P+ (−0.213 SOL, 24% won, 10% later 5x).
- Pre-buy AUCs are weak: for later 5x — holder growth 0.65 (≥0.05) / 0.64 (≥0.25), price move 0.65, rise from the 5-min low 0.66, net SOL 0.52, acceleration of buying 0.42, broadening 0.55. For "our trade won": all 0.45–0.57.
- Thirds by holder growth ≥0.25 SOL in the last 60 s: lowest (≤4) −1.000 SOL, 17% won, 3% 5x · middle −0.212 · highest (≥10) −0.066, 28% won, 11% 5x. The weakest third carries 78% of the loss.
- Prior holders' selling in the last 60 s: lowest third +0.165 SOL · highest third (≥4 SOL) −0.919.
- One buyer making over 50% of the last 60 s of buying: 61 trades, −0.463 SOL, 2% later 5x (vs 10% when no buyer is over 30%).
- "Buy early" is NOT supported: under 1.5x above the 5-min low → 136 trades, −0.740, 4% later 5x; 2x+ above it → 141 trades, −0.629, 11% 5x. Runners had usually already moved.
- Acceleration (buying last 30 s ÷ previous 30 s) does not help (highest third −0.762). Wash share before the buy: no clear effect.
- "Broad AND broadening" (≥10 new holders in 60 s and more in the last 30 s than before): 192 trades −0.258 vs the other 202 −1.020; first half +0.290, second half −0.548 — better, not stable, not profitable.
- Age: 6–24 h +0.325 (44 trades); 30 min–2 h −0.272, but +0.147 with broad AND broadening (51 trades); 1–7 days −0.600.
- Verdict: before the buy, the three signals are weak predictors; no entry screen is profitable in both halves. Three screens consistently remove losers and are worth freezing for a fresh test: (1) skip when fewer than ~5 serious (≥0.25 SOL) net new holders in the last 60 s; (2) skip when one wallet is over half the buying; (3) skip when prior holders sold ≥4 SOL in the last 60 s. Next: replay these with the exit books, and collect wallet history for REJECTED signals (needs new Helius collection).

## 20 Dec 2026 05:20 UK — YOUNG COINS: population count (burst_youngpop, job kq1401w) and Helius collection started (burst_younghist)
- engine.jsonl, 13–20 Dec: 32,452 coins with a signal and a known age. A coin's FIRST signal by age band (coins · share later seen ≥2x / ≥5x above that signal's price, unknowns counted as no): 10–15 min 3,659 · 32% / 7% — 15–20 min 2,416 · 31% / 6% — 20–30 min 2,334 · 29% / 6% — 30–45 min 1,795 · 27% / 6% — 45–60 min 1,053 · 20% / 4% — 60–120 min 971 · 19% / 4%. Upside fades with age, mostly after 45 min. Median market cap at the signal ≈ $44–52K from 10 min on (0–5 min: $4.6K, only 28% inside our range).
- These are "highest later price seen", not sale results: the sub-30-min watcher records no price path (sigwatch skips "under 30 min"), and 13–17% of coins never signal again (outcome unknown). So P&L for young entries cannot be computed from existing logs.
- The feed's "2+ new wallets" gate would pass only 34–35% of first signals at 10–30 min.
- Started the research collector (pm2 burst-young, server-only output /root/burst-young): fixed-seed random sample of 1,001 coins, spread evenly over the days, whose first ACTIVE-book (momentum / momentum5 / independent) signal inside $10K–$1M came at 10–60 min old; every transaction from creation to 6 h after the last candidate entry (first signal at ≥10, ≥15, ≥30 min). After 1 min: 24 coins, ~18.7K tx per coin → expect ~1.9M credits (≈ $9), ~40 min. Budget cap 4M credits.
- Next: replay Young-10 / Young-15 / Existing-30 portfolios on these histories with A/B/C and the 2-minute sale; then ChatGPT's "first recovery after the launch sell-off" entry.

## 20 Dec 2026 06:00 UK — YOUNG-COIN PORTFOLIOS, PREVIEW on 338 of 1,001 sampled coins (tools/burst_youngsim.mjs, job kq1405w) — NOT final
- Prior work check (owner asked 05:35): snapshot checklists on new coins were tested before and failed — NEW-5M (5 min old, ≥$10K, ≥100 holders, ≥$30K volume, ≥2 SOL fees, top 10 16–30%; 103 coins, about −8% a coin in its best mode; winners and losers had identical medians: top 10 22.6% v 22.6%, bundlers 0.39 v 0.41, holders 225 v 234, fees 7.4 v 7.1), TOP-5 (10 Dec), ~26 October tracker books. New this time: holder growth from balances, entry on our burst signal, fast exits.
- Preview (days 13, 16, 19 Dec only so far). Minimum age 10 min: 332 buys, 34% / 18% / 8% later 2x / 3x / 5x; sell at 2 min −0.541 SOL; A −0.087; B +0.485 (first half +0.969, second −0.484; without best 3 coins −0.010); C +0.400; hold with 40% stop + 35% trail +0.413. Minimum age 15: 248 buys, B −0.078, C +0.020. Minimum age 30: 107 buys, B −0.111, C +0.065, sell at 2 min −0.097.
- By day (min age 10, B): 13 Dec +0.531 (52 buys), 16 Dec +0.308 (139), 19 Dec −0.355 (141). Not stable.
- Age at the buy (B): 10–15 min +0.237 (192) · 15–20 −0.063 (62) · 20–30 +0.274 (39) · 30–45 −0.026 (26).
- Feed "new wallets" gate (min age 10): passes 132 buys, 17% later 5x, B +0.418; refuses 200 buys, 2% later 5x, B +0.067. On young coins the gate does select runners.
- Frozen screens on fresh coins: "one wallet over half the last 60 s of buying" holds (23 buys, B −0.200 vs +0.685 for the rest); "5+ serious net new holders" raises the runner rate (17% vs 5% later 5x) but not P&L per se (B +0.230 on 89 vs +0.255 on 243); "prior holders sold 4+ SOL" does not carry over (305 of 332 young coins fail it).
- Owner's checklist recorded at the buy (rebuilt from balances): top 10 under 5% B −0.019 (104) · 5–14% +0.500 (74) · 14–30% +0.038 (106) · over 30% −0.034 (48). Launch bundle still holding 0% +0.540 (126, 17% later 5x) · 0–3% +0.136 (154) · 3%+ −0.191 (52). Snipers ≤5% +0.425 (287) · over 5% +0.060 (45). Owner's set (top 10 ≥14%, bundle ≥3%, snipers ≤5%): 27 buys, B −0.132.
- Caveats: 75 B positions ended at "end of data" (+0.840) — valued at the last print; buys assumed to land; sale = last trade × 0.98.

## 20 Dec 2026 06:45 UK — YOUNG-COIN REPLAY v2 after ChatGPT's 06:28 review (burst_youngsim.mjs, job kq1413w; 813 of 1,001 coins, still collecting)
- ChatGPT's defects, checked: (1) quiet exit could not fire after the last trade — TRUE, fixed; the 75 "unsold" were dead coins, now sold by the quiet rule at the same last price, so the money is the same and the doubt moves to the quiet-exit price. (2) same-second look-ahead in at-buy readings — TRUE, fixed (only seconds before the signal). (3) transfer-only holders invisible — TRUE, fixed (non-signers count unless 10+ non-signed moves = pool); this moved the rebuilt top-10 median from 11% to 48%, so the rebuilt top 10 is NOT a robust measure and is not GMGN's. (4) entry on a far-later swap — TRUE, fixed (trade within 5 s else last trade before; 11 of 719 affected). (5) Book C partial on any venue — true, not fixed (no venue in this data); C not reported. (6) live filters omitted — TRUE: live code already needs, under 6 h old, GMGN top 10 ≥14%, bundlers ≥5%, fees ≥5 SOL, plus 2+ new wallets; like-for-like shown below, GMGN figures not available for these coins.
- Tried pricing sales on trades of any size: wrong (small trades carry tips in the SOL change and inflate price) — reverted to 0.05 SOL+ with a bad-print guard. One bad print (BEhiHP, 150–196x) had produced a false +7 to +9.5 SOL in an intermediate run; excluded by the guard.
- Book B, min age 10: 801 buys, +2.275 SOL, won 41%; halves +2.679 / −0.405; without best 3 coins +1.436. By day: 13 Dec +1.38, 14 +1.52, 15 −0.35, 16 +0.32, 17 −0.27, 19 −0.33. Min age 15: 590, +1.468 (halves +2.07 / −0.60). Min age 30: 267, +0.854 (halves +0.75 / +0.11). Hold (40% stop + 35% trail from 2x): +3.785 / +1.894 / +2.031. Sell at 2 min: −0.292 / −0.416 / +0.366. Fast cut at 60 s: +0.697 (halves +1.47 / −0.77). ChatGPT's weak-x3 exit at 3 min: +2.184 v B +2.275 — no help.
- Where B's money comes from (min age 10): stop 219 exits −5.587 · 3 selling minutes 161, +2.004 · quiet 146, +2.823 (118 won) · net SOL 144, −0.376 · trail 99, +3.418 · 2-min wallets 28, −0.065. The quiet-exit +2.82 is larger than the whole profit and is priced at the last 0.05 SOL+ trade before silence — UNVERIFIED without a pool quote.
- Live gate like-for-like: passes 320 buys, B +0.574 (halves +0.69 / −0.11; without best 3 −0.203), 16% later 5x; refusals 479 buys, +1.703, 3% later 5x. Gate + no wallet over half of last 60 s: 304 buys, +0.850, halves +0.75 / +0.10.
- Owner's set (rebuilt top 10 ≥14%, bundle ≥3%, snipers ≤5%): 114 buys, +0.109, halves +0.18 / −0.08, 8% later 5x. Top 10 5–14%: 105 buys, +1.229, both halves positive, 19% later 5x; 14–30%: 236, −0.027; over 30%: 456, +1.111. Bundle 0%: 325, +2.064; 3%+: 128, −0.049.
- Holder rate: 50+ new real holders in the last 60 s → 70 buys, 24% later 5x (all coins 8%), but B about −0.6 SOL; 5+ serious net holders: 212 buys, 14% later 5x, B −0.089 (uncut histories only: 172 buys, −0.809). Strong holder inflow marks runners but we buy them too high: more 5x, worse result.
- One wallet over half of last-60 s buying: 38 buys, −0.239 (holds).

## 20 Dec 2026 07:10 UK — YOUNG-COIN REPLAY, FULL SAMPLE (1,001 coins, 13–19 Dec; burst_youngsim.mjs v2, job kq1419w; collection cost ~2.06M Helius credits)
- Book B: min age 10 → 985 buys, +2.205 SOL, won 40%, halves +2.567 / −0.362, without best 3 coins +1.366. Min age 15 → 718, +1.506 (halves +2.256 / −0.750). Min age 30 → 320, +0.699 (halves +1.411 / −0.712; without best 3 −0.264). Hold (40% stop, 35% trail from 2x): +3.500 / +1.748 / +1.723. Sell at 2 min: −0.214 / −0.312 / +0.126. Fast cut at 60 s: +0.603 (halves +1.33 / −0.72). Weak-x3 exit: +2.107 (no help).
- By day (min age 10, B): 13 Dec +1.38 · 14 +1.52 · 15 −0.43 · 16 +0.32 · 17 −0.27 · 18 +0.01 · 19 −0.33 (139–143 buys a day). Two days carry the result; the last five days sum to −0.70.
- By age at the buy (B): 10–15 min 611 buys +1.079 · 15–20 153, +0.323 · 20–30 122, +0.521 · 30–45 71, +0.356 · 45–60 28, −0.075.
- B exits (min age 10): stop 260, −6.606 · 3 selling minutes 207, +2.231 · net SOL 185, −0.533 · quiet 173, +3.104 (136 won) · trail 118, +4.030 · 2-min wallets 33, −0.051 · end of data 9, +0.029.
- WARNING: the profit sits where activity is LOWEST. Gate refusals (0–1 new wallets): 601 buys, +1.643, only 3% later 5x. Gate passes: 384 buys, +0.562 (without best 3 −0.215; halves +0.84 / −0.28), 14% later 5x. Quiet exits (+3.10) exceed the total profit and are priced at the last 0.05 SOL+ trade before silence. Likely partly an artefact of stale last prices on thin coins — must be checked against pool-reserve quotes before believing any of it.
- Holder inflow before the buy is NEGATIVE at every threshold: 10+ new real holders in 60 s → 271 buys, −0.493; 50+ in 60 s → 86 buys, −0.609 (23% later 5x); 50+ in 120 s → 122, −0.875; 50+ in 300 s → 205, −0.551. More runners, worse result: late, high entries that hit the stop.
- Owner's set (rebuilt top 10 ≥14%, bundle ≥3%, snipers ≤5%): 141 buys, +0.247, halves +0.11 / +0.14, without best 3 +0.03, 7% later 5x. Top 10 5–14%: 123, +1.217 (halves +1.32 / −0.10). 14–30%: 296, −0.138. Over 30%: 562, +1.164. Bundle 0%: 380, +1.933; 3%+: 161, +0.015. Rebuilt top 10 is not GMGN's (median 49%).
- One wallet over half of last-60 s buying: 48 buys, −0.128. Three frozen screens all passed: 142 buys, +0.599, halves +0.58 / +0.02.
- Verdict: development data only. No rule set is positive in both halves with size; the headline profit depends on two days and on unverified quiet-exit prices. Next: pool-reserve quotes for quiet/stale exits; recovery-after-launch-sell-off entry; then a frozen forward paper test.

## 20 Dec 2026 07:20 UK — CAUTIOUS SALE PRICE check on the young-coin replay (job kq1420w)
- Every sale re-priced at the LOWER of the last trade and the last SELL anyone actually received (then the same 2% haircut and 0.0014 SOL cost). Normal pricing uses the last trade, which is often a buy print (includes the buyer's fee and tip, so it sits above what a seller gets).
- Book B, min age 10: normal +2.205 → cautious −0.088 SOL (985 buys; halves +1.389 / −1.477; without best 3 −0.791). Min age 15: +1.506 → +0.167. Min age 30: +0.699 → +0.117. Hold: +3.500 → +1.086 (halves +3.18 / −2.09).
- By day, cautious B: 13 Dec +1.17 · 14 +0.94 · 15 −0.76 · 16 +0.12 · 17 −0.60 · 18 −0.31 · 19 −0.64.
- By exit: quiet +3.104 → +2.837 (so the quiet-exit price was NOT the main problem) · trail +4.030 → +3.493 · 3 selling minutes +2.231 → +1.844 · stop −6.606 → −7.170 · net SOL −0.533 → −0.941. The gap is spread across all exits: it is the buy/sell price gap on thin young coins.
- Gate passes: cautious −0.163 (384 buys). Gate refuses: +0.075 (601).
- Verdict: the true result lies between −0.09 and +2.2 SOL on 985 buys — break-even within the pricing error, with 13–14 Dec carrying it. Not a proven edge. Only real pool quotes or small live fills can narrow it.

## 20 Dec 2026 08:15 UK — RECOVERY-AFTER-SELL-OFF ENTRY on the young sample (tools/burst_youngrec.mjs, jobs kq1424w, kq1425w)
- Rule tested: 20%+ pullback from the confirmed high, back to 90% of that high within 120 s, coin 5–60 min old, $10K–$1M; one 0.05 SOL buy per coin at its first such recovery; with and without "holders up AND net SOL up during the recovery".
- TRAP: counted on all recoveries it looks excellent (647 buys, B +4.26, cautious +2.66; holders+SOL version 403 buys, B +3.45, cautious +2.54, 6 of 7 days up). That is HINDSIGHT: the sample holds only coins that LATER gave a burst signal at 10–60 min, and most of those buys (228 at 5–10 min old) come before that signal. Not a result.
- Honest version — recoveries only AFTER the coin's first signal: no condition 372 buys, B −1.275 (cautious −1.947), 9% later 5x. Holders up AND net SOL up: 201 buys, B −0.121 (cautious −0.492; halves −0.08 / −0.04), hold −1.169, sell at 2 min −0.502, fast cut −0.070; 13% later 5x. With 3+/5+/10+ net new holders: B +0.110 / −0.042 / +0.063, cautious −0.220 / −0.313 / −0.143. By day (B): +0.01, +0.32, −0.31, −0.08, +0.06, −0.10, −0.01.
- Verdict: the recovery entry is not profitable on this sample once hindsight is removed; the holders+SOL condition improves it from clearly negative to about break-even, no more. A fair test of recoveries at 5–10 min needs an unselected sample (every coin reaching $10K, not only later signallers).

## 20 Dec 2026 13:10 UK — OWNER'S FOUR-WAY TEST: real new holders in, net SOL in, price up, buy pressure 60–65%+ (burst_youngsim.mjs §14, job kq1443w)
- Measured in the 60 s before each buy on the 1,001-coin young sample (980 buys with readings; min age 10; Book B; "cautious" = lower of last trade and last sell). Medians at our signals: buy pressure 57%, net SOL +18, price +23%, new real holders 0.
- Buy pressure bands (B / cautious): 0–50% 88 buys +0.711 / +0.347 (1% later 5x) · 50–60% 571, +1.473 / +0.292 · 60–65% 127, −0.258 / −0.568 (11% 5x) · 65–80% 119, −0.293 / −0.494 · 80–100% 75, +0.485 / +0.265 (13% 5x).
- ALL FOUR together: 1+ holders & pressure 60%+ → 220 buys, 15% later 5x, won 32%, B −0.121, cautious −0.559. 5+ & 60%+ → 167, −0.058 / −0.365. 10+ & 60%+ → 137, −0.357 / −0.642. 20+ & 65%+ → 50 buys, 20% 5x, +0.234 / +0.089 (both halves slightly positive; small). Pressure 60–80% with 10+ holders → 117, −0.638 / −0.869.
- The OPPOSITE group — no new real holders and pressure under 60% — 446 buys: only 2% later 5x, but won 46%, B +2.260 (halves +2.030 / +0.230), cautious +1.097, hold +3.876. The replay's money comes from quiet signals with small steady gains, not from the hot ones.
- Verdict: the owner's four conditions raise the runner rate about 2x (15% v 7%) and still lose or break even — bought high, 68% end losing. Not a buy rule on this data. The quiet-signal result is a lead, not a rule (found after the fact; needs a forward test).
- 13:00 health: one PumpSwap buy simulation failed with custom error 6004 on one sample coin; re-test on another coin passed (coin-specific, no action).

## 20 Dec 2026 15:33 UK — RELEASE 2.2-paper LIVE (956f39d; owner go 15:25 + 15:29) — 5-minute age rule + paper trading; real buying OFF
- Owner: "after 5 minutes we should be able to buy any coin… change the parameters for A, B and C… start paper trade… a little bit of delay in the buying and selling so we get a rough accuracy in terms of pricing."
- Changed: minimum coin age 30 min → 5 min (all books). While not armed every book signal that passes the gates AND the same GMGN filter as a real buy (under 6 h: top 10 ≥14%, bundlers ≥5%, fees ≥5 SOL) opens a PAPER position; refusals go to paper-skips.jsonl. Exit books A and B alternate (C's 25% sale is not modelled on paper yet). Paper buy = first trade 0.5 s or more after the filter passes; paper sale = latest trade 1.5 s after the exit decision, priced 2% under it, minus 0.0016 SOL fees. Results in paper.jsonl only; real tallies untouched. After a paper trade the coin waits the normal 30-min cooldown.
- Also carried in this release: the review-6 real-sale settlement fixes (256dc84), previously undeployed; paper never uses them.
- Deploy: tests main 338/338, xbook 115/115, modules pass; burst_deploy from 01b77c4, healthy, stable, armed false, wallet 1.8957 SOL. First 3 minutes: 3 signals refused "coin under 5 min old"; 8 paper refusals by the filter (7 top 10 under 14%, 1 bundlers under 5%); no paper trade yet.
- Report tool: tools/burst_paper.mjs (paper trades by book and by coin age, filter refusals). The website does not show paper trades yet.
- Earlier today (owner 14:56–15:08): KIN3TIQ (Launchlab/Raydium, not on our feed) and INSTAR (pump.fun) rebuilt minute by minute with tools/burst_onecoin.mjs. KIN3TIQ 13:40–13:52: holders 140 → 293 while price chopped (dip −25% at 13:43 with holders still rising), net +23.6 SOL, buy pressure 58%, 92% of buying from wallets new to the coin, top 10 28.7 → 25.5%, first-block wallets hold 0.41%. INSTAR 18:44–20:05 (19 Dec): three bursts (18:44–18:50 98 → 864 SOL; 19:25 one minute +76 SOL net; 19:41–19:42 → 4,400 SOL) separated by 33 and 15 minutes of chop; first hour 2,690 SOL bought v 2,615 sold (net +74, pressure 51%), holders 109 → 1,308, top 10 22–25%, almost no bundle, 5 of the 10 biggest buyers round-tripped. With the 5-min rule INSTAR was buyable from 18:49 at ~800 SOL; Book B's 5-minute net-SOL check would have sold it; a 40% stop + 35% trail from 2x would have held (low 644).

## 20 Dec 2026 16:19 UK — 2.2-paper b live (ec2b3d7; owner 16:16): GMGN bundler minimum 5% → 3% (under 24 h), no upper cap; top 10 ≥14% and fees (5 SOL under 6 h, 3 SOL 6–24 h) unchanged
- Owner: "I want bundlers over 3 or 4%. There's no cap on the bundler higher level." The rule was already a minimum only. First 27 min of paper (15:33–16:00): 5 trades −0.0239 SOL (GFANG A −0.0081, STABLES B −0.0048, SC A +0.0025, NISEAI B −0.0124, Maomi A −0.0011); 55 filter refusals — 47 top 10 under 14%, 5 fees, 3 bundlers. So the bundler change frees few coins; top 10 is the main filter block, and after age the "0 new wallets" gate blocked NoThanks (8.9x, 26 refusals from $122K).

## 20 Dec 2026 19:19 UK — RELEASE 2.3-paper LIVE (95b677a; owner go 18:55 "just do it all") — real buying OFF
- (1) Open paper positions saved (on fill, and as the high moves 5%) to paper-position*.json and restored after a restart. (2) Slow book trades ON PAPER for coins under 2 h old while not armed (track "slow-young"); real slow buying stays suspended. (3) Second paper track without the new-wallets gate while not armed (track "nogate"). A signal carrying a track is never bought for real. Paper buy with no trade within 3 s fills at the last known price (marked stale). burst_paper.mjs reports by track.
- Deploy: first attempt (79c48eb) halted on the hype test (every reload must pass hold) — fixed; two later deploy jobs were overwritten in the shared job queue by the BNB session (kq1482w, kq1483w lost); kq1484w deployed 19:19, healthy, armed false. Tests main 346/346, modules+levels 155/155.
- Paper to 19:23 (all on the main track): 43 trades, 8 won, −0.2304 SOL. Book A 22 trades −0.079, Book B 21 trades −0.152. By age: 5–10 min 2 trades −0.085 · 10–30 min 5 trades −0.066 · 30 min–2 h 7 trades +0.047 · over 2 h 29 trades −0.126. 18:00–19:23: 15 trades −0.207, incl. three −84% stop-outs on very young coins: AFTF (12 min, bundle 53%), Flywheel copy (7 min, bundle 28%), AUTONOMOUS (5 min, bundle 38%). Filter refusals 266: top 10 ×207, fees ×52, bundlers ×7.
- 18:00–19:00 runners: Flywheel (born 18:24) 19.9x $28.5K → $569K, refused 7× by age then 42× by the new-wallets gate from $90.6K; КОНЕЦ 117x and bullAIsh 104x finished inside ~15 min of launch.

## 20 Dec 2026 19:59 UK — PAUSED by the owner ("pause all our expenses… call it quits for now until I decide to come back")
- pm2 "burst" STOPPED at 19:59 (tools/burst_pause.mjs stop; LIVE off, no real position, wallet 1.8957 SOL untouched). The paid Alchemy stream is closed. Website (burst-view) left running; it shows the last saved state. Hourly updates stopped.
- Installed release when stopped: 2.3-paper 95b677a (min age 5 min; paper trading with restore; slow-young and no-gate paper tracks). Paper result 15:33–19:23: 43 trades, 8 won, −0.2304 SOL (all main track); the new tracks ran for only ~40 minutes and were not reported.
- To resume: "burst_pause.mjs DB start" (starts the process, still not armed), then burst_check. Arming stays a separate owner decision.
- Other processes still online on the server at 19:57 (not this project's to stop without the owner): older (1.3 GB), older-auto, older-pub, wallets, montra, montra-trader (Elysium live trader), jd-creates, burst-wallets, burst-view.

## 22 Dec 2026 — wallet study, stage 1 (free, stored data only; bot still PAUSED)

Owner's idea: collect the wallets that keep winning, with low activity, then go one step back to who funded them. ChatGPT review (22:39): approve only a no-cost retrospective test; the gate is whether FOLLOWING the wallets pays, not whether the wallets themselves keep winning.

Tool: `tools/burst_wstage1.mjs` (jobs kq1492w, kq1493w). 1,368 stored coins. Selection 13–16 Dec, test 17–20 Dec. Eligible = 3+ coins, 0.3+ SOL bought, under 50 swaps on busiest day in our coins, no same-block buy-and-sell, buys of 20+ SOL per coin left out. 37,158 eligible wallets. Follower = 0.05 SOL on first print 5 s after the wallet's first buy, Book-B-style exit, cautious sale. Compared with 300 random lists of eligible wallets.

First run (kq1492w) was polluted: selection included pre-13 Dec history and accounts with thousands of SOL "profit" (pools / market makers). Fixed in kq1493w — use only that run.

Results (kq1493w):
- Winners' OWN results persist: top 100 by profit, 74 came back, +885 SOL on 375 coins, 63% won; top 100 by win rate, 67 came back, +245 SOL on 221 coins, 68% won. Both beat 100% of random lists. Worst 100/300 losers kept losing (beat 0%).
- FOLLOWING, by win rate: top 50 +5.16 SOL on 92 buys (beats 96% of random); top 100 +7.36 on 140 (99%; days +4.24, +1.95, +1.17); top 300 +12.28 on 261 (97%). At 30 s delay top 100 still +5.87.
- FOLLOWING, by profit: top 20/50/100/300 beat 58% / 88% / 76% / 39% — not distinguishable from random.
- Following the losers: 81% / 79% / 58% / 22% — also not distinguishable.
- One step back (top 100 by profit vs 100 random): funder known 78 vs 59; median wallet age 131 vs 102 days; under 1 day old 4 vs 1; sharing a first funder 22 vs 10. Biggest group appears equally in the random list, so it is probably an exchange. No fresh-wallet pattern: these are old wallets.

Limits — do not treat the SOL figures as real:
- Hindsight sample: every coin is one our bot signalled on, i.e. one that went on to move. Following ANY eligible wallet shows +34.7 SOL on 900 buys, which is impossible in live trading. Only the comparison with random lists means anything.
- 3 test days, one selection period. Far below ChatGPT's bar (30 days, 50 returning wallets, 200 entries on 100 coins).
- Several top wallets show e.g. +565 SOL on 4.7 SOL bought: likely insiders / launch snipers, not copyable skill.
- Swap counts are only what we saw in our coins, not chain-wide.

Verdict: a lead, not a strategy. Win-rate ranking carries follower lift here; profit ranking does not. Next free step: profile the top-100 win-rate wallets (how old the coin is when they buy, size, hold time, funder clusters). Anything on Birdeye / live needs the owner's go.

## 23 Dec 2026 — wallet study, stage 1b: profile, wallet-changing, fresh wallets (free; bot still PAUSED)

Tool: `tools/burst_wprofile.mjs` (job kq1494w). Same data and selection as stage 1. Owner asked for the profile, for continuous tracking, for spotting wallet changes, and whether exchange (Binance) funding of fresh wallets can be tracked.

Profile, top 100 by win rate vs 300 random eligible vs worst 100 losers:
- Buy in the coin's first 5 min: 46% / 33% / 22%. Among the first 20 buyers: 11% / 3% / 2%. Price at their buy vs coin's first price: 4.0x / 8.5x / 13.5x.
- Total bought per coin (median): 0.50 / 0.38 / 3.6 SOL. First sale after (median): 1.7 / 1.6 / 16.2 min. Never sold: 22% / 10% / 17%.
- So the winners' difference is ENTRY (earlier, cheaper), not holding time. Losers buy late, big, and hold.
- Funding: no private funder shared inside the top 100; about a third funded by exchange-like hubs, same as random. Median age 75 days.

Wallet-changing (funder file covers only 43,983 of 752,399 wallets):
- Wallets funded BY a top-300 wallet: 42, of which 29 traded 17–20 Dec — 250 coins, +75.7 SOL, won 61%, median wallet +0.94. All wallets: won 31%, median −0.03. Small sample, and these were not checked for already being on the list. Strongest lead so far.
- Wallets sharing a private funder with a top-300 wallet: 167 traded, won 47%, median +0.007, total −71.9. No edge.

Fresh wallets (first buy under 24 h after first funding), follower 0.05 SOL at 5 s, hindsight-inflated so compare groups only:
- Fresh from a hub: +0.041 per follower buy, won 42%. Old wallets: +0.025, won 39%. Unfiltered first buys: +0.015 vs +0.014 — no real difference.
- Funded under 1 h before: +0.048 per buy but won 32%.
- Fresh from a PRIVATE wallet, unfiltered: −0.003 per buy, won 25% — the worst group (likely dev / bundle wallets). Possible avoid-signal.
- The hub I believe is Binance (unverified) funded 1,185 wallets; none bought within 24 h of funding. One unlabelled hub (iGdF) stood out: 221 fresh buys, +0.084 per buy, won 46%.

Verdict: winners are early buyers; "wallets funded by winners" is worth tracking; "fresh wallet from an exchange" shows no edge in this data. None of it is proven — 8 days, hindsight sample.

## 23 Dec 2026 — collector-only pilot, PAPER QUOTE (nothing switched on; bot PAUSED; collector OFF pending owner approval)

Workload measured on stored data (`tools/burst_wcost.mjs`, job kq1495w; our 1,368 coins only, 13–19 Dec):
- Top 100 by win rate: 433 swaps/day (busiest 839); 70 follower buys/day (busiest 140); coin transactions to read to price them over 6 h: 498k/day (busiest 1.07M); 30-min window 280k/day.
- Control, per 100 wallets: 459 swaps/day; 46 follower buys/day; 230k transactions/day (busiest 360k).
- One coin, 6 h after a followed buy: median 4,953 transactions, 90th pct 14,071, 99th pct 75,800.
- Discovery universe: 1.71M token transactions/day in all stored coins (busiest 2.35M); ~170–190 new coins/day.

Helius prices checked 23 Dec 2026: Developer $49/month with 10M credits, extra $5 per 1M; getTransactionsForAddress 10 credits per 100 full transactions; webhook/stream event 1 credit.

Quote (chain-wide wallet activity is NOT measured; "expected" assumes 3x the in-sample activity — a guess to be replaced by a one-off count):
1. Frozen shortlist (100 winners + 100 matched controls), follower pricing at 5 s / 30 s with exits and missed fills: in-sample 73k credits/day; expected ~0.23M/day (~7M/month); busy day ~0.45M. Cap 10M/month = $49, no overage.
2. Funded recipients (cohort capped at 100 from winners + 100 from controls, eligible only after the transfer is seen): expected +0.1M/day (~3M/month); busy day +0.45M. Cumulative cap 15M = $74.
3. Daily rebuild on a defined universe (pump.fun + PumpSwap coins the list source supplies; ~190 new coins/day): one-off four-day history 0.7M; then ~0.18M/day (~5.5M/month); busy day 0.25M. Ranking and validation are server CPU, no credits. Off-list comparison wallets = random matched draws from all eligible wallets in the same universe. Cumulative cap 25M = $124.

Owner's conditions (23 Dec): exchange-wide monitoring left out; private-fresh 25% is a cohort result, not proof of dev control; before treating the funded-recipient 61% as actionable, compare with recipients of matched non-winners' transfers and compare winners with similarly early buyers; judge on a predeclared forward period.
Not yet done: the two matched-control checks on stored data (free); the one-off chain-wide activity count (a few thousand credits).

## 23 Dec 2026 — wallet back-study: what happens BEFORE a winner buys (free, stored data; ChatGPT second-opinion brief)

Tool: `tools/burst_wback.mjs` (job kq1498w; field audit `burst_peek.mjs`, kq1496w). Frozen on 13–16 Dec, scored 17–20 Dec. All EXPLORATORY — December was already inspected.
Fields: time (whole seconds), slot and position in slot (exact order), bot first-signal time for all 1,368 coins. No liquidity / migration data.

1. Anchors (training only): 14,581 shortlist → 8+ coins 6,661 → 3+ days 5,207 → 0.2+ SOL avg 3,659 → won 70%+ 373 → profit without best coin 336 → top 10 taken (all 100% on 8–20 coins). Pairs share almost no coins (median 0%). 7 of 10 returned 17–20 Dec, 30 first buys.
2. Predecessors (5 buyers before each of 89 anchor entries; 162 same-coin control windows): 1,095 wallets seen once, 28 twice, 4 three times, NONE recurring (3+ leads, 3+ coins, 2+ days, 3x background). Hypothesis B: no evidence.
3. Funding links: funder on file for 7 of 10 anchors; no link between anchors or to any predecessor. Rule 2 not testable. Hypothesis A: no evidence (coverage 5.8%, so unknown rather than disproved).
4. Coin state 60 s before the buy: anchors 7 new buyers, +3.0 SOL net, price 1.0x; comparable non-anchor buyers in the same coins 14 new buyers, +7.7 SOL, 1.1x. Anchors buy in QUIETER conditions — no visible event precedes them. Hypothesis C: no evidence.
5. Predicting an anchor buy within 60 s: base rate 0.39%; trigger (7+ new buyers and 3.0+ SOL net in 60 s) 1.20% — 749 fires, 9 followed.
6. Four rules, 0.05 SOL, 5 s: benchmark (any eligible wallet) 957 buys +0.037/buy, won 40%; rule 1 anchors 26 buys +0.019/buy, won 58% (beats 83% of random sets of 10 — not distinguishable); rule 2 not testable; rule 3 no signals; rule 4 wallet-blind trigger 735 buys +0.058/buy, won 61% (30 s: +0.038/buy). After the bot's own signal only: benchmark +0.029, rule 1 +0.016 on 25, rule 4 +0.055 on 495 (won 47%). Totals are hindsight-inflated; rule 4 is the same kind of momentum screen that lost on the 1,001-coin replay (20 Dec) — not trusted.
7. Wallet or timing (top 100 by win rate, 221 first buys): +0.047/buy, won 53%; other eligible wallets raw +0.005, won 40%; others re-weighted to the winners' coin age and buyer number +0.020, won 46%. Timing explains roughly a third of the gap; the rest sits mainly in two cells (first 20 buyers under 1 min; buyers 101–500 at 1–5 min).
8. Funded recipients: 42 funded by a top-300 wallet, 11 were already on the shortlist (removed), none funded after the scored buy. 21 traded: 211 coins, won 58%, median wallet +1.28. Control (funded by an eligible non-winner): 271 traded, won 50%, median +0.04. Timing-matched: early buys 66% vs 61%, later buys 48% vs 43%. The earlier "61% vs 31%" overstated it; real gap about 5 points on 21 wallets.

Decision: STOP the backward study (no connected group, no recurring predecessor, no preceding market event). Do not extend the funding graph. The only thing with support is wallet identity itself on the frozen win-rate list (stage 1: top 100 beat 99% of random lists; here it survives a timing match, thinly). If anything goes forward it is the frozen-shortlist-vs-matched-controls collector (quote configuration 1), on a fresh period, with the owner's approval and cap.

## 23 Dec 2026 15:40 — audit of the back-study + forward protocol drafted (owner's instruction; backward study STOPPED)

Audit run: job kq1499w (same tool, counting fixed).
- Predecessor count, corrected: 425 observations before the 89 anchor buys (max 445), 379 distinct wallets — once 351, twice 24, three times 1, four or more 3. The earlier "1,095 seen at least once" was MY ERROR: it counted wallets seen only in the 162 control windows too. "28 with 2+" and "4 with 3+" were right.
- The four wallets with 3+ leads (11, 6, 6 and 3 leads) bought in the anchor's OWN slot nearly every time (10 of 11, 6 of 6, 6 of 6, 3 of 3) and never appeared in a control window. One of them is the on-file funder of the anchor it leads. So there IS a connected pair, but it buys in the same block — zero reaction time, not followable. My earlier line "no funding link found" only checked links among anchors and wallets that passed the recurrence rule; corrected. Conclusion unchanged: stop extending the graph.
- 221 vs 140: 221 = every top-100 first buy with a 5-s fill; 219 after the stage-1 over-size rule; thinned to one buy per coin per 30 min = 140 buys, +7.356 SOL — identical to stage 1. After the bot's own signal only: 131 buys, +6.767.
- Wallet vs timing, same eligible cohort: unmatched difference +0.042 SOL per buy and 13 points of win rate; remaining matched difference +0.027 and 7 points. Not attributed further — liquidity, venue and launch access were not matched.
- Shortlist fingerprint and control fingerprint are in WALLET_FORWARD_PROTOCOL.md. All 100 shortlist wallets won every training coin (5–20 coins, median 6); 67 returned 17–20 Dec; 135 of 200 controls returned.

Owner's decision 15:24: only the original top 100 by training win rate goes forward, against equally early controls; 10-anchor result too thin; funded-recipient gap too small. Protocol drafted in `WALLET_FORWARD_PROTOCOL.md` — NOT approved, collector OFF, bot PAUSED.

## 25 Dec 2026 — owner's design run on saved data: top runners per 4 h → their top-20 profit wallets → ages, funders, 5 buyers before (free)

Owner 20:11: every 4 hours take the top running coins, record the 15–20 wallets that profited most, look at the 5 buyers before each, split fresh / 7–14 d / 30 d+ wallets and what funded them; he expects developers / insiders. Said Helius is active and may be used. Collector still OFF, bot PAUSED.

Tool: `tools/burst_wrun.mjs` (job kq1501w; shape check `burst_peek2.mjs`, kq1500w). Source: hourtop.jsonl (88 hours, 17 Dec 03:00 → 20 Dec 18:00 UTC, ~39 top coins an hour, 2,515 coins) + stored coin histories.
- NONE of the true top 3 risers of each 4-hour block (0 of 69) has a stored history. Used instead the 3 biggest risers per block that we do hold: 61 picks, 58 coins (many 50x–8,000x). The true top 3 need Helius reads.
- Winners' list: 1,077 entries, 1,013 wallets. On 1 coin only 960, 2 coins 45, 3–4 coins 8, 5+ none. First-half winners seen again in the second half: 31 of 591 (5%). Top-20 take 55% of a coin's profit; 42% of traders profit.
- Age (funder on file for only 218 of 1,077 entries): fresh under 1 day 2, 1–7 d 13, 7–30 d 34, 30 d+ 169. Funded by hub 75, private 143.
- Insider signs: 105 entries (10%) bought in the coin's first block; 291 (27%) bought in the same block as another top-20 winner. Among the 859 unknown-funder entries 57% bought in the first minute and 12% in the first block — the insiders sit where we have no funder data.
- 5 buyers before: 5,054 observations, 3,299 wallets; before winners on 3+ coins: 120 (top ones on 6 of 58 coins, mostly not same-block, several are winners themselves). NO background control in this run, so these are candidates only. Funding link between a winner and the buyer before it: 4 of 1,618 checkable pairs.
- Repeat winners (3+ coins): 8; two large (+329 and +202 SOL).

Reading: profit-ranked winners of top runners are almost all one-off — a list built this way does not repeat. Over a quarter of winning entries are same-block (bundle / launch) buys that cannot be followed. Known-age winners are old wallets, not fresh ones. Open: funders for the 80% unknown, the true top-3 coins, and a background control for the 120 frequent predecessors — the first two need Helius credits (rough one-off estimate 0.5M of the plan's 10M; not verified).
