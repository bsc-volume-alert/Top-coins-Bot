# BNB — the BNB Chain CONFIRM bot (paper first)

Owner's brief: 4 Dec 2026 19:42 UK (same CONFIRM cards/page/books as Solana, paper record of every book, no wallet until reviewed).

## 5 Dec 2026 16:19–16:29 UK — first probes (jobs bnb1205a = tools/bnb_probe.mjs, bnb1205b = tools/bnb_pads.mjs; printouts on older-data jobs/)
- **GMGN answers for chain=bsc on our existing key**: 18 calls, 0 errors, 0 refusals, token info in ~110 ms. Same blocks as Solana: stat (top_10_holder_rate, top_bundler_trader_percentage, top_rat_trader_percentage, fresh_wallet_rate, top70_sniper_hold_rate, dev_team_hold_rate), wallet_tags_stat (sniper/bundler/fresh/rat wallets), total_fee + trade_fee, holder_count, launchpad, launchpad_status, launchpad_progress. Security adds is_honeypot, buy_tax, sell_tax (2–3% seen on Four.meme coins), blacklist.
- **Fees are in BNB and small**: an 18-min coin 0.0007, a 56-min coin with 3,657 holders 0.0103, a 12-hour coin with 23,275 holders 0.0191. Solana's "fees ≥ 2" style bars cannot be copied — set BNB fee bars from recorded data.
- **Empty-looking readings exist here too**: the 18-min coin (37 holders) read top 10 0.67%, bundlers 0, snipers 0 — treat as "not read yet" as on Solana.
- **Launchpad share (GMGN labels)**: newest 60 coins: flap 42 (70%), fourmeme 18 (30%), ≈7,800 new coins a day at that pace. Graduated list: flap 58 of 60. Coins under 24 h old in the top 100 by 24h volume: flap 15, fourmeme 1, stoxes_tax 1. Top 100 by 1h volume, all ages: flap 43 + flap_pool_launch 6, fourmeme 12, geniusfun 1, brew 1, openfour 1, gang 1, pangea 1, stoxes_tax 1 (rest are ordinary PancakeSwap/Uniswap pools). **Flap is the main launchpad now; Four.meme second; the others are 1 coin each.**
- **Four.meme contract load** (0x5c95…762b, 15-min window Sat 16:18 UTC): 270 logs → ~26,000 a day, 853 bytes each → ~27M NodeReal units a month by websocket. Far below the 0.5–2M events/day guessed on 4 Dec. One window only; other Four.meme contracts (OpenFour, tax tokens) not counted.
- **Free RPCs from the droplet**: bsc-rpc.publicnode.com and bsc.drpc.org answer eth_getLogs for a named contract (not chain-wide); bsc-dataseed refuses logs; 1rpc, llamarpc, ankr no.
- **GMGN /v1/trenches chain=bsc** (2 units) lists the newest coins of every launchpad with holders, bundler rate, fresh rate, taxes, launchpad — a discovery route that needs no node.
- Old BNB droplet 165.227.169.96: not checked (no DigitalOcean access from the session).

## Open
- Owner to confirm scope: Flap + Four.meme (recommended 5 Dec) and same droplet.
- Flap contract address and events to be read from chain before the recorder is written.

## 5 Dec 2026 17:22–17:25 UK — same check on Robinhood Chain and Ethereum (tools/chain_pads.mjs; jobs pads1205rh, pads1205eth)
- **Robinhood Chain (GMGN chain name `robinhood`)**: GMGN answers with the same fields (top 10, bundlers, snipers, insiders, fresh, total_fee, launchpad, progress, honeypot, taxes); 10 calls, 0 errors. Launchpad labels seen: longxyz, pons / pons_v2 / pons_v3, flap, clanker, bankr, o1, noxa, lift, pangea. GMGN's new-coin list held only 60 coins over 16 h (longxyz 41, flap 12, clanker 4, bankr 2, o1 1) and **no Pons coin at all**, while pons_v2 is the biggest launchpad label in the top 100 by 1h volume (20, + pons_v3 3, pons 2; longxyz 7). So GMGN's new-coin list cannot be the discovery route for Pons — Pons needs its own contract events. Some clanker rows carry nonsense market caps (up to $6e15): market cap must come from our own maths.
- **Ethereum (`eth`)**: fields answer, but there is no launchpad market: 14 new coins in 14 h on GMGN's list (8 Uniswap v2 pools, 5 clanker, 1 v3); one of the two coins read was a honeypot with a 5.3% sell tax. 3 of 8 list calls were refused ("rate limited") while the Solana bot was using the shared key — the shared free allowance is not enough for a second chain.

## 6 Dec 2026 13:24–13:32 UK — owner's idea: "dev invests big → better chance; enter in the first 1–2 minutes; out at a loss, sell at 2x"
Tools: bnb_devstudy.mjs (Four.meme, job bnbdev1206a), flap_find.mjs (job flapfind1206), flap_devstudy.mjs (Flap, job flapdev1206a). Chain events only, free RPC.
- **Flap portal confirmed**: 0xe2ce6ab80874fa9fa2aae65d277dd6b8e65c9de0. Events matched by name: TokenCreated(uint256,address,uint256,address,string,string,string), TokenBought / TokenSold(uint256 ts,address token,address who,uint256 amount,uint256 eth,uint256 fee,uint256 postPrice), LaunchedToDEX(address,address,uint256,uint256), FlapTokenTaxSet(address,uint256). Load ≈ 905,000 logs a day (685 MB a day as websocket messages ≈ 820M NodeReal units a month → poll logs instead). ≈ 7,100–11,600 coins a day.
- **Four.meme events matched by name**: TokenCreate(address,address,uint256,string,string,uint256,uint256,uint256), TokenPurchase / TokenSale(address token,address account,uint256 price,uint256 amount,uint256 cost,uint256 fee,uint256 offers,uint256 funds). 24 h: 1,377 coins, only 15 had 5+ buyers at 60 s, 15 had a dev buy of 3%+ — too few to test anything. Four.meme (this contract) is nearly dead for first-minute trading.
- **Flap, 1,788 coins created 05:30–11:30 UTC Sun 6 Dec, each followed 2 h. Entry at 60 s if 5+ buyers; sell at 2x; stop −30% filled at the crossing trade; price only, before costs:**
  - dev 3%+: 313 coins, 116 entered, 11 hit 2x (9%), 30 stopped (26%), 75 neither; average −5.9% (−10.6% after an assumed 5% round trip).
  - dev under 3%: 1,475 coins, 53 entered, 4 hit 2x (8%), 11 stopped (21%); average −7.5%.
  - By size (entered / 2x): 1–3% 40 / 3; 3–6% 57 / 5; 6–10% 32 / 3; 10–20% 16 / 2; 20%+ 11 / 1. No bucket is positive at 60 s with the −30% stop. Entry at 120 s is worse (dev 3%+: 134 entered, 5 hit 2x = 4%, average −8.5%).
  - **Where dev size does matter**: getting any action (5+ buyers at 60 s: 37% of dev-3%+ coins vs 3.6% of the rest) and launching to DEX (11 of 313 = 3.5% vs 3 of 1,475 = 0.2%; dev 20%+: 6 of 21).
  - Dev sold before the 60 s entry: 6 entered, 0 hit 2x. Buyers at 60 s: 5–9 → 4% hit 2x (89 coins); 10–24 → 12% (78 coins).
  - Stop fills median 0.69x; median 179 s from entry to the stop, 214 s to the 2x. Median best multiple of an entered coin: 1.01x — most coins simply die flat.
- Verdict so far (one 8-hour Sunday window, 116 entries): dev size alone does not make a 2x-or-stop trade pay on Flap; it does mark the coins that reach the DEX. Not yet tested: holding dev-10%+ coins to the DEX launch, earlier entry (10–30 s), buyers-at-60-s bars of 10+, weekday hours.

## 6 Dec 2026 14:55 UK — JOB CHANNEL STUCK (caused by this work)
- Job flap2_1206a (tools/flap_study2.mjs, 576000 blocks = 72 h of Flap logs, ~3.3M logs) started 14:55:09 UTC and never returned: older-data still shows jobs/flap2_1206a.txt.tmp with only the start line 40 minutes later, past the 15-minute limit. The follow-up job flap2_1206b (192000 blocks) queued at 15:28 UTC was not picked up. The bot itself kept running and publishing (state 15:12:53 UTC, log lines 15:13 UTC, publishes 15:17 and 15:25 UTC).
- Cause not established (no shell on the droplet from the session). Lesson: keep chain-scan jobs to about 64000 blocks (the 8-hour Flap run finished in 42 s) and split longer windows into several jobs.
- No results from flap_study2 yet. Nothing in it has been verified beyond the syntax check.

## 6 Dec 2026 15:51 UK — CORRECTION + first grid results (job flap2_1206c, tools/flap_study2.mjs, 24 h)
- **The job channel was never jammed.** The 72 h job died without a result (cause unknown; only its start line was published) and the re-run line was replaced 15 s later by another chat's job (box1527), so it never ran. Lesson: after pushing a job line, confirm it was picked up; several chats share next.txt. The 24 h run took 94 s and 158 MB.
- Window Sat 5 Dec 15:48 → Sun 6 Dec 15:49 UTC; 3,631 Flap coins with 6 h to follow; 23 launched to DEX. Tax values (hundredths of a percent, unit not confirmed against Flap's docs): 10% × 1,211 coins, 9% × 818, 1% × 721, 4% × 372, 2% × 299; every big runner had 1–4%. "Net" = own tax both ways + an ASSUMED 1% fee both ways; price impact of our own buy NOT included.
- **Exit A (2x or −30% stop, 2 h)**: negative in almost every cell (−3% to −9% net on the large cells). Best: 60 s · 10+ buyers · dev 3–10% not sold: 46 trades, 28% hit 2x, 37% stopped, +7% net.
- **Exit C (hold; −50% stop; else last curve price in 6 h)** — the only place a clear positive average shows, and only for big dev buys: 5+ buyers · dev 10%+ not sold: entry 20 s 31 trades +53% net (median −18%); 30 s 34 trades +46% (median −25%); 60 s 39 trades +38% (median −12%); 120 s 44 trades +35% (median −6%). 15–19% of them launched to DEX, 9–13% reached 5x+. Dev 3–10%: −2% to −9%. These cells are largely the SAME ~40 coins; the average rests on about 4–6 winners in 18 hours.
- **Exit D (half at 2x, rest 50% trail, 6 h)**: dev 10%+ not sold · 5+ buyers: +9% to +14% net.
- **Does a big dev buy mark runners?** Of the 18 coins that reached 5x+ after a 30 s entry: 44% had dev 3%+ (13% of all coins), 17% had dev 10%+ (3% of all coins), none had the dev sell inside 30 s. But 56% had a dev buy under 3%, including the four biggest ($FINE, QXM, 小鼠航天员, GrokBot: 1–4 buyers at 30 s).
- **Twitter link**: launch details readable for only 115 of 262 coins (public IPFS gateways); 100 of the 115 had a Twitter link, so the link alone does not separate anything (the 15 without are too few to judge). Details are often copied from Solana coins (first file read said createdOn pump.fun). Follower count of the linked account is the untested part.
- By day: Sat pm 16 trades, Sun am 142 — no weekday data yet.
- Verdict: nothing proven profitable. Candidate to test on more days: dev 10%+ not sold · 5+ buyers · entry 20–60 s · hold with a 50% stop (or half at 2x + trail).

## 6 Dec 2026 16:11–16:40 UK — owner: "find a profitable strategy within the first 60 seconds, with a 20% stop loss"
Tool tools/flap_rows.mjs (one row per coin and entry time, 30 s and 60 s, with first-minute features and six exits). Rows saved in reports/books/bnb-data/ with the analysis scripts (an.js, search.js, final.js — they read ./out/fr0.txt and fr1.txt).
- **Free history is about 2 days.** Jobs for windows older than ~Fri 4 Dec 03:00 UTC returned 0 logs (the free public nodes do not keep older logs). Data used: Fri 4 Dec 03:00–10:00 UTC (403 rows, partial day) and Sat 5 Dec 10:12 → Sun 6 Dec 10:13 UTC (1,156 rows). More days need either a daily collection going forward (free) or an archive-node key.
- Net = own tax both ways + ASSUMED 1% fee both ways; price impact of our own buy NOT included. A 20% stop fills at a median 0.79x.
- **20% stop + a fixed target (1.5x / 2x / 3x): nothing works.** Every coin with 5+ buyers at 60 s: −8% to −10% (519 trades). About 7% of entered coins double inside 2 h, 32% hit the stop, the rest fade. ~25,000 rule × exit combinations searched (up to three conditions from 36): the best 40 found on Saturday averaged −3% on Friday (11 of 33 positive); the best 40 found on Friday averaged −6% on Saturday (0 of 40 positive).
- **Dev size with a 20% stop does not hold over the two days.** Dev 10%+ not sold · 5+ buyers · 30 s (94 trades): 2x target −12%; hold +0% (−7% without its best trade). 60 s (106 trades): hold −1%; 50% stop hold +4% (−4% without the best). Saturday's +38–53% (50% stop) was one day; Friday was negative.
- **One candidate is positive on both days** (found with both days in view, so NOT an independent test): entry 30 s · no other buys in the creation block · price already ≥ 1.2x the first trade · at least 2 sells so far · exit: 20% stop, otherwise hold to the DEX launch / 6 h. 79 trades: +41% net average, +30% without the best trade, +12% without the best three; Fri 22 trades +54%, Sat 57 trades +35%. The stop is hit in 85% of trades (typical loss −24% after costs); 10 winners of 79, 11 reached the DEX. Same rule at 60 s: 84 trades, +26%, −0% without the best three. With dev 3%+ added: 56 trades +40% (0% without the best three); with dev under 3%: 23 trades +41% (−24% without the best three).
- Next: forward test on days the rule has never seen (collect one day of rows per day), then decide on a paper book.

## 6 Dec 2026 22:21–22:30 UK — Twitter link on the candidate rule + first look at unseen hours (job fr_tw1; rows in bnb-data/flap_rows_2026-12-06_sun_tw.txt)
- Window: coins created Sat 5 Dec 16:21 → Sun 6 Dec 16:22 UTC. Candidate rule (30 s · no same-block buys · price ≥ 1.2x first · sells ≥ 2 · 20% stop, else hold): 68 trades, +16% net, 4 winners (ALM 8.6x, QUANTUM 8.3x, Mousetronauts 7.8x, 金铲子 6.1x).
- **UNSEEN hours (Sun 11:00–16:00 UTC, not used to build the rule): 26 trades, 0 winners, −26% average** (50% stop: −38%). Hours already used: 40 trades, +45%. With a true 13% win rate, 26 straight losers has about a 3% chance — first out-of-sample evidence is against the rule. Five hours only.
- **Twitter link**: launch details could be read for only 24 of the 68 coins (public IPFS gateways fail about two times in three). Of the 24: 19 link to a single tweet, 3 to an account, 2 have no link. Too few to judge (1 winner among the 22 with a link). The link is usually a tweet, so a follower rule would apply to the tweet's author. Reliable reading needs GMGN's token info (link block) or reading the details at launch time in a live recorder.

## 14 Dec 2026 17:20 UK — BNB NEWS-BURST COPY: plan + ChatGPT review checked (owner's brief 16:52 UK; nothing built, nothing pushed to the bot)
- Plan sent 16:5x UK: copy the Solana news-burst bot (release 891a153, books/exits/limits/website c812973) to BNB at the same USD values (0.05 SOL = $2.85; +15 SOL = $855; +20 SOL = $1,140), own wallet/folder /root/bnb-burst/pm2 apps/ports 8795–8796, Alchemy feed cost test first. Owner added: hourly health update (Alchemy, GMGN, rates/limits, release, top 3 / bottom 3, website link).
- ChatGPT review (pasted 17:15 UK) checked against the data:
  - Solana ledger kq0369v (16:08 UTC): recounted 156 trades, 38 won, −0.098 SOL — matches. Data that day 169.8 GB ≈ $12.74. No proven edge yet.
  - Flap rows 5 Dec (flap_rows_2026-12-05_sat.txt), coins with 5+ buyers at 60 s: 390 rows, quote flag non-BNB 251 (64%), BNB 139. Matches. Same fault as the Oct BSC tracker ($395T market cap). Decoder must carry quote token + decimals + USD per trade; unknown quote → no entry.
  - CORRECTION: tax on those 390 active coins: 1% 326, 2% 26, 3% 16, 1.5% 3, 4% 8, 5% 10, 0% 1, 10% 0. The "10% × 1,211 coins" line of 6 Dec (flap_study2, all launches) is not supported by these rows and is probably a unit misread — do not quote it again until re-measured.
  - Accepted as correct: PancakeSwap V3/Infinity standard routers do not support fee-on-transfer tokens (route check per coin + migration-while-held test); V3 Swap event has two extra protocol-fee fields; buyer ≠ tx sender in general (four.meme buys for a recipient); one wallet = sequential nonces (persistent nonce/tx manager; start with few slots); honeypot/adjustable-tax checks and a stateful buy→approve→sell simulation; per-bot GMGN budget; fully-loaded P&L (data + gas + failed orders) on the page; 35% trail loses money on a 1.5x peak (0.975x gross).
  - Cost (Alchemy PAYG $0.50/M CU first 300M): getLogs once a second ≈ $78/month, websocket logs ≈ $385–504/month; getLogs adds ~0.5 s average wait. To be measured, not assumed.
- Open for the owner: tax limit, slots at start, loss limit for the first days, BNB withdrawal address, same server vs separate.

## 15 Dec 2026 00:02–00:35 UK — PHASE 1 (feed testing) — owner's brief 00:02 UK; status: tools ready, WAITING FOR CREDENTIALS
Rules kept: Solana bot untouched (no code/config/restart); BNB only in /root/bnb-burst; probes run as their own niced pm2 app "bnb-probe"
(memory-capped, no auto-restart) so the shared job queue is used only for short start/report jobs; job ids "bnb…", queue checked free first.
**MEASURED — server baseline (job bnb0001, 00:04–00:05 UTC, 64 s sample)**
- DigitalOcean NYC1, 2 cores, 3.9 GB RAM (1.44 GB available), disk 17% used. CPU busy 52% of both cores: `older` 47% avg (peaks >100%), 1.2 GB;
  Solana `burst` 31% avg (peak 54%), 533 MB; `burst-view` 13%. Network in 2.9 MB/s (Solana gRPC feed).
- Solana bot: armed, feed delay p50/p95/p99 0 ms, 0 reconnects. Its RPC is Helius; Alchemy is used only for its gRPC feed.
- Ports 8795–8797 free; /root/bnb-burst did not exist; no BNB credentials on the server. Node 22.23.3 (built-in WebSocket), pm2 7.0.4.
- Headroom ≈ 1 core and 1.4 GB. A full-receipt feed or chain-wide websocket could compete with `older` + `burst` → probe guard stops heavy
  feeds at >75% host CPU, >380 MB own memory, >2 s event-loop delay, or Solana feed p95 above max(2×baseline, baseline+150 ms) for 30 s.
**BUILT (not yet run on BSC — no credentials)**
- tools/bnb_feedprobe.mjs — six feeds side by side over the same blocks: A Alchemy websocket logs (own cap 2.5M CU), B Alchemy 1-s getLogs
  polling, C1 Alchemy newHeads→getLogs(blockHash), C2 Alchemy newHeads→getBlockReceipts (5-min window), D1 Chainstack newHeads→getLogs,
  D2 Chainstack newHeads→getBlockReceipts (5-min window). Per feed: logs, missing, duplicates, late, back-filled, delay vs the first feed and vs
  block time (BEP-520 ms from header), launchpad-trade delay and count >1.5 s, busiest-5-minute p95, call latency, bytes. Forced BNB-only websocket
  interruption at 30 min with automatic gap back-fill (back-filled logs are marked and can never be treated as live). Rolling REFERENCE ~60
  blocks behind the head (inside Chainstack's 127-block non-archive window): Alchemy + Chainstack topic getLogs + publicnode address getLogs for
  Flap/Four.meme — union = reference; logs seen by only one reference source are counted, so two providers agreeing is not taken as proof.
  Spend caps: Alchemy 8M CU total (~$4), Chainstack 150K RU. Tested end-to-end on a local mock chain (3 mock providers, one lossy): caught the
  28 deliberately dropped logs (14 launchpad trades), measured the forced drop (~1 s down, 96 logs back-filled), 0 false misses.
- Topics: Flap TokenCreated/Bought/Sold/LaunchedToDEX/QuoteSet/TaxSet, Four.meme TokenCreate/Purchase/Sale/LiquidityAdded, Pancake V2 Swap +
  PairCreated, Pancake V3 Swap (with the 2 protocol-fee fields, 0x19b47279…) + PoolCreated — all match the prefixes of our earlier working tools.
  Infinity CL Swap 0x04206ad2… / Initialize 0x426cc62f… / Bin Swap 0xeb86ab4f… computed from the published interfaces, NOT yet seen live.
- tools/bnb_keydrop.mjs + bnb-keys/: server-side RSA-3072 key pair (job bnb0002, fingerprint 3eb8f5a7a9bf6625; private half only in
  /root/bnb-burst/.keydrop). Keys are encrypted with bnb-keys/server_public.pem and only ciphertext is committed; "apply" writes /root/bnb-burst/.env.
**VERIFIED TERMS (vendor pages, 15 Dec 2026 — vendor claims, not measurements)**
- Chainstack: Developer free 3M RU/month, 25 RPS, no archive, WebSockets included, getLogs range 100 blocks; Growth $49/month, 20M RU, 250 RPS,
  archive included, getLogs range 10,000 blocks, extra $15 per 1M RU (extra usage can be switched off). 1 RU per full call regardless of
  response size; 2 RU if the block is ≥127 behind the tip (archive); every websocket notification = 1 RU. eth_getBlockReceipts listed;
  eth_simulateV1 NOT listed for BSC.
- Alchemy: pay-as-you-go $0.50 per 1M CU first 300M, $0.45 after (pricing page from 1 Dec 2026; docs still say flat $0.525). eth_getLogs 60 CU,
  eth_blockNumber 10, eth_getBlockReceipts 20, eth_subscribe 10 + 0.04 CU per delivered byte. BSC lists eth_simulateV1 and eth_getBlockReceipts.
**ESTIMATES (to be replaced by the probe's measurements; assume 450 ms blocks = 192,000/day, 5.76M per 30 days)**
- Chainstack Growth, newHeads + 1 getLogs per block: 5.76M + 5.76M = 11.5M RU; + recovery/reference ~0.3M; + one-off history of all
  graduated pools (archive getLogs, 10,000-block ranges, ~6,000 calls ×2) ~0.012M; + buyer lookups only for coins near a trigger (unknown —
  50,000/day would be 1.5M). ≈ 13–14M of 20M → fits IF one filtered getLogs per block covers everything (to be measured: chain-wide Pancake
  swaps make each response larger — free on Chainstack's meter, but CPU/network on our server).
- Alchemy: 1-s polling ≈ (10+60) CU × 2.59M = 181M CU ≈ $91/month (+~0.5 s average wait); newHeads + getLogs per block ≈ 346M CU for logs +
  header bytes (~1 KB × 0.04 × 5.76M ≈ 230M) ≈ $260–300/month; websocket logs = bytes-driven, measured in the probe.
**NEEDED FROM THE OWNER** (no purchase): (1) an Alchemy app with BNB Smart Chain mainnet enabled → its API key; (2) a Chainstack free Developer
account with one BSC mainnet Global Node → its HTTPS and WSS endpoints. Pasted in chat → Claude encrypts → job "apply" → job "check" →
1-hour probe.

## 15 Dec 2026 01:02–01:25 UK — ChatGPT code review of the Phase 1 probe (7308a7c) checked; probe rewritten (v2); nothing run on BSC yet
Checked against the code / by recomputing: ALL of these were true and are fixed in v2:
- Infinity Bin Swap hash was WRONG (now 0x3e8aae37… = Swap(bytes32,address,int128,int128,uint24,uint24,uint16)); Bin Initialize 0xddfde590… added.
  Added Flap FlapTokenCLPoolCreated 0xb1acc4d0… and TokenDexSupplyThreshSet 0x6f10bbe1… (both recompute AND match hashes our Oct tracker saw live),
  TokenCurveSetV2 0x71a10912… (matches Oct), TokenDexPreferenceSet 0xfaffa086… / TokenMigratorSet 0xcf2372b9… / TokenVersionSet 0x37502bf2… (taken
  from Oct live hashes — the obvious signatures do NOT reproduce them, exact types unknown), FlapTokenAsymmetricTaxSet and Four.meme TradeStop
  (computed from docs, unverified live). The reference now keeps RAW Flap/Four.meme logs and reports any topic not in our list.
- Back-filled logs were credited as live → v2 keeps LIVE vs RECOVERED per feed; recovered never counts as on time.
- ">1.5 s" was relative to the fastest feed → v2 measures ABSOLUTE age (arrival − block ms time) and on-time % at 250/500/750/1000/1500 ms over ALL
  reference logs (missing stay in the denominator); launchpad trades reported separately.
- Feeds were never all on together → v2 schedule: 0–5 min all six; 5–60 min B, C1, D1; stats grouped by the exact set of feeds active on each block
  (identical blocks only); outage periods reported as their own group.
- Cursor advanced before success / unbounded recovery → per-feed worker: live queue first, recovery queue, max 3 concurrent, 5 tries with back-off,
  null answers retried, unresolved blocks counted; polling is an awaited loop (no overlap). Subscriptions must be acknowledged; 4-s silence watchdog.
  Outage tests: 10 s close (20 min), 45 s close (30 min), 15 s connected-but-silent (40 min).
- Reference could skip blocks on errors → per-block coverage status, retried up to 5 times; any unresolved block makes its group INCONCLUSIVE.
- Reorgs: record key is blockHash+txHash+logIndex; Alchemy vs Chainstack hash disagreements counted.
- Budgets checked BEFORE every request incl. reference; websocket bytes metered as they arrive; a capped provider's feeds leave the comparison.
- Output redacted (no keys, no URLs; error CODES only). Key drop: names allow-listed + format-checked, all-or-nothing atomic write, 48-h expiry.
- BEP-520 ms timing confirmed correct by the review; v2 keeps the best header per height and counts negative ages instead of hiding them.
Mock-chain test of v2 (3 min, three mock providers, one lossy, three outages): lossy provider caught (30 missing, 15 launchpad trades), 1,371
back-filled logs marked recovered (on-time 39% in the outage group, as it should be), silent socket detected, 1-s polling shows 50% on time at
500 ms, budget cap stopped Chainstack at 201/200 RU.
**Accepted: run the probe on a TEMPORARY separate NYC1 droplet (2 cores/4 GB, ~$0.04/hour, destroyed afterwards), not on the live server.**
Verified by the review from Alchemy's billing docs: Solana gRPC usage does not count toward Alchemy usage limits, so BNB use reaching the 50M CU cap
cannot stop the Solana feed (other metered Alchemy services could stop).
New tool tools/bnb_remote.mjs: the main server drives the droplet over SSH with its own dedicated key (/root/bnb-burst/.ssh/orch_ed25519); refuses the
live server's IP; keys go main server → droplet over SSH, never through GitHub.
Not yet done (should-fix, next): graduated-pool identification for Pancake swaps (factory/manager + token checks), real buyer-lookup timing, replaying
the BNB book rules per feed (signals missed per provider), 24-hour run of the winner, historical pool registry.

## 15 Dec 2026 03:45 UK — PHASE 1 RESULT: 1-hour feed comparison (probe v2 on temporary droplet bnb-test, NYC1, 02:36–03:36 UK)
Setup: droplet 159.223.121.179 (2 vCPU/4 GB, no Solana files) driven from the main server over SSH (jobs bnb0004–0021); keys via encrypted drop.
Capability check (bnb0012): 21/21 PASS on Alchemy + Chainstack + publicnode — chain 56, ms block time (header milliTimestamp), getLogs by
blockHash topic-only, getBlockReceipts, eth_simulateV1 on BOTH Alchemy and Chainstack (Chainstack docs did not confirm it), identical block hashes.
MEASURED (8,031 blocks, avg 450 ms; reference = Alchemy + Chainstack + publicnode, every block resolved, 0 single-source logs, 0 hash disagreements):
- Main window (B, C1, D1 on the SAME 7,141 blocks; 217,953 logs; 15,660 Flap/Four.meme trades):
  | feed | on time ≤250 / 500 / 1000 ms (launchpad trades) | age p50/p95/p99 | missing |
  | Chainstack newHeads → getLogs per block (D1) | 89.6% / 99.67% / 99.97% | 200 / 300 / 450 ms | 0 |
  | Alchemy newHeads → getLogs per block (C1) | 83.3% / 99.99% / 99.99% | 250 / 300 / 350 ms | 17 (0 launchpad) |
  | Alchemy 1-s polling (B) | 4.5% / 26.7% / 74.9% | 750 / 1200 / 1250 ms | 0 |
- All-six window (653 blocks, 954 launchpad trades): Alchemy websocket logs p50 350 ms; Alchemy receipts p50 250; Chainstack receipts p50 200;
  every feed 0 missing.
- Chainstack per-block: 209 "block not yet available" answers right after the head + 55 other errors + 40 rate refusals (free plan 25 rps,
  incl. our reference load) — all retried within ~100–400 ms; this is its tail (99.67% vs 99.99% at 500 ms).
- Outages: 10-s close → full recovery. 45-s close → both feeds reconnected at 45.0 s and back-filled ~100 blocks, but 1,510 logs (111 launchpad
  trades) arrived after the probe had already scored those blocks ("late" 1,510/1,527 ≈ "missing" 1,510) and 13 blocks stayed unresolved in the
  probe — a PROBE scoring flaw (blocks scored ~20 s behind the head, before recovery finished) plus 13 blocks to investigate. 15-s silent socket →
  watchdog reconnected after 4 s on both. Recovered trades are never counted as on time.
- Droplet load for SIX feeds: CPU 3.7% avg (10% max), 236 MB max, event loop ≤40 ms; 1.8 GB downloaded in the hour (receipts alone 293 MB per 5 min).
- Volumes per hour: Flap trades 15,473; Four.meme TokenManager2 trades 187 (very low — check other Four.meme contracts); Pancake swaps ≈198,000
  chain-wide (V2 94,790 · V3 73,168 · Infinity CL 30,632 · Bin 295). Unknown topics on the Flap portal: 0x115c78ad (CirculatingSupplyChanged, per
  trade), 0xb4aa5d6b… and 0x4c35e20d… (per trade), 0xb8cee91d…/0x445abee5…/0x6b3125ac… (365 each ≈ per launch); 2 unknown on Four.meme.
COST — measured for the hour, extrapolated ×720 for 30 days (production = one feed only):
- Chainstack D1 = heads 7,846 + getLogs 8,300 RU/h → **11.6M RU/month → fits Growth's 20M ($49)**; the free 3M lasts ~7.7 days.
- Alchemy C1 = heads 748K CU/h (headers ~2.3 KB each, not 1 KB) + getLogs 480K → 884M CU/month ≈ **$413/month**.
- Alchemy 1-s polling 252K CU/h → 181M → ≈ $91/month (but 750 ms median).  Alchemy websocket logs 750,848 CU in 5 min → ≈ **$2,900/month**.
- Test spend: Alchemy ≈ $1.36 (our meter), Chainstack 24,882 of 3M free RU, droplet ≈ $0.05.
RANKING (measured): 1 Chainstack newHeads+getLogs per block — fastest median, 0 missing, $49; 2 Alchemy per-block — best tail, $413;
3 Chainstack receipts (fast, heavy download); 4 Alchemy receipts; 5 Alchemy polling (slow); 6 Alchemy websocket logs (too expensive).
NOT YET ESTABLISHED: 24-hour reliability; graduated-pool identification (the 2.3M/day "buyer lookup" figure is chain-wide, meaningless until
restricted to Flap/Four.meme pools); Four.meme coverage; the 13 unresolved outage blocks; trading-signal replay.

## 15 Dec 2026 12:35 UK — Which BNB launchpads matter now? (owner 12:17 UK) — tools/bnb_padscan.mjs on the test droplet (jobs bnb0022/0024)
On-chain, 30 min (blocks 139486148–139490148, 12:03–12:33 UTC): 513 new tokens (mint ≥100M units from zero):
- Flap-style …7777: 383 (75%) — 131 created straight through the Flap Portal, the rest through helper/bot contracts calling it (0x9049…4c06 50,
  many …6666 bot contracts); four.meme TokenManager2: 94 (18%; tokens now end …ffff, one …4444); plain deployments 25; nothing else >1.
  (An earlier 30-min window at 12:19 also showed 11 tokens ending …cccc from an unknown creator; absent in this window — negligible.)
- Activity: Flap Portal 13,128 tx/hour (51,014 logs per 30 min); four.meme TokenManager2 1,590 tx/hour; four.meme V1 0; next contract 100 tx/hour.
- four.meme is ~8× busier at UK midday than at 3 am (187 trades/hour in the night test) — far behind Flap, not dead.
DefiLlama BSC launchpads (fees 24 h, 15 Dec 06:04 UTC copy): Flap $731,296 · Binance Alpha $12,007 (Binance listing service, not a meme launchpad) ·
four.meme $4,527 · o1 Launchpad $223 · PinkSale $422 · Genius.fun $122 · everything else ≈ $0.
CONCLUSION: Flap and four.meme are still the top two (Flap ≈ 75% of launches and ~8× four.meme's trades); no third launchpad worth covering now.

## 15 Dec 16:30 UK — step 2 status (handover point)
- Bot `bnb-burst` (pm2) live on droplet bnb-test, WATCH-ONLY, no wallet. Code 226f085, redeployed 16:21 UTC. Feed: median 0.20 s, p95 0.45 s, 0 behind, 0 reorgs over 3,767 blocks; Chainstack primary, Alchemy fallback worked (14 blocks, 3 s).
- 7-day history scan done (4.8 min, ~54K Alchemy CU): 68,605 Flap coins, 333 graduated (all with a recorded pool, DEX not yet verified).
- Quote mix: BNB (address 0) 78%; 0x9b8e987e… 10%; BTCB and others ~12%. Non-BNB/non-stable quotes need a ≥20 BNB V2 WBNB pool to be priced, else untrusted → never bought.
- Tax mix (tax_bps): 1000:49% · 100:23% · 200:12% · 900:8% · 250:5% · 300:2% · ≥400:<1%. Rule tax ≤3% each way excludes ~58% of coins.
- sellCheck (eth_simulateV1, throwaway address, $3): 6/6 Flap curve coins sellable; round-trip loss 7.83% (5 coins) and 5.9% (1) ≈ 4%/3% each way — split between Flap fee and coin tax still to confirm (simtest now prints tax_bps). V2 graduated route NOT yet tested (no recent graduation had a V2 WBNB pair).
- Fixed: live bot cached token rows, so coins filled by the history scan stayed unpriced → re-read rows with unknown quote every 30 s.
- Open: graduation-destination verification (owner's condition), V3/Infinity routes, books+exits (Solana 14 Dec rules), order/nonce manager, website (BNB colours — owner to send), hourly health, fixtures/failover tests, evidence report before funding.
- 16:33 UK simtest by tax (8/8 sellable): tax 1% → 3.95% round trip · 2% → 5.9% · 3% → 7.83% · 10% → 20.78% · non-BNB quote (0x26e32d…, 1%) → 3.48%. Fits exactly (1 − 1% Flap fee − tax)² → Flap curve fee = 1% each way, on top of the coin tax. Gas 0.61–1.32M units per buy+approve+sell simulation (pennies at BSC gas prices). Open question for owner: keep tax ≤3% (round trip up to 7.8%) or tighten to ≤1% (3.95%, 23% of coins).

## 15 Dec 2026 18:15 UK — BNB droplet checks, disarmed

- GitHub job bnb1215check1810 on older-data read 42 priced coins from the recorder. Three curve simulations passed but all three V2 checks failed. The configured WBNB address was incorrect. Earlier negative pair lookups and prices relying on that address need rechecking.
- bnb1215dest1813 found 337 recorded graduations, 336 distinct pools. The eight most recent pools all matched PancakeSwap V2 factory getPair using the actual quote, WBNB. All eight recorded migrator 1. This does not prove that future destinations are fixed.
- bnb1215fix1815 ran review code 8a2e8c9 on Node 22.24.0 in an isolated checkout. Router WETH() and factory() matched. Three V2 pairs verified. Both same-block and next-block simulations passed for all six tokens. Estimated round-trip losses including estimated gas for ~$3 stakes were 美股不打羊 6.6775%, WAWA 2.8001%, 币安金羊 6.6791% on V2 and 蝴蝶永不打羊 8.3174%, 蝴蝶金羊 8.3447%, 币安永不打羊 8.3174% on Flap. No real orders. Recorder healthy with zero blocks behind, 41 priced coins at block 139535693. The data reader was tested, no public site deployed.
- PR #2 contains the fix and regression test. The active recorder checkout remains unchanged. Still require pre-graduation destination proof, migration with a held balance, safe execution and recovery tests before real trading. No wallet creation, funding or arming.

## 15 Dec 20:15 UK — Claude takes the build back from ChatGPT (owner: "please correct it and work on this")
- ChatGPT branch `bnb-platform-review-ba55a0d` (PR #2) reviewed. KEPT: WBNB address fix (my config had …bd8cbaebf… — wrong; correct …bd1cbaebf…; this is why no graduated coin showed a V2 pair), stricter sim.mjs (same-block + next-block sale, block-hash pinned), grad.mjs + tests (49 pass on Node 22), ethers 6.17.0. NOT USED: books.mjs/ledger.mjs/market.mjs/web.mjs/app.js (offline re-implementations / demo), wallet.mjs (needs an interactive root TTY — owner does not use Termius).
- ENGINE = the Solana files copied unchanged (engine.mjs, strategy.mjs, pool.mjs, evidence.mjs; only evidence's Solana funding parser stubbed). Amounts fed in SOL-equivalent = USD ÷ 57, so every threshold is the agreed USD figure ($2.85 min trade, $855 / $1,140 net buying). Exit = Solana LIVE_EXIT of 15 Dec 19:15 (−65% from buy; after 1.5x, 25% trailing from high; not 2x in 5 min → sell; 60 s no trades → sell). Classic suspended (as Solana). BNB-only settings: staleMs 2.5 s (BSC blocks arrive in bursts), 1 slot, 3 buys/hour, day-loss $6.
- FEED → ENGINE: Flap TokenBought/Sold on BNB-quoted coins + PancakeSwap V2 swaps on graduated Flap coins whose pool = factory getPair(token, WBNB) (verified once, stored in pools.verified). Owner of a V2 router sale is weak (router) — affects only Independent Growth evidence. Holder-change (pre/post balance) not available on BNB → Independent Growth effectively never qualifies (falls to Momentum), stated on the page.
- TRADER (trader.mjs): routes Flap curve (Portal swapExactInput) / V2 (fee-on-transfer router fns). Pre-buy: route checks (curve: BNB quote, migrator ∈ {1} = verified V2 graduation, tax ≤3%; graduated: V2 WBNB pair from the factory), GMGN (bsc; Solana limits, fees not used), sale test FROM OUR WALLET (sim.mjs, loss ≤ 9%), 3 s entry deadline. Buy slip 20%; sells 15/25/40/60% off a fresh simulated quote. One sender per wallet: same-nonce replacement ×1.3 gas (max 3 gwei), buy cancelled (0-value to self) on the last replacement. Graduation while held: next sale try routes to V2 (approval first). Positions in data/position.json; restart restores into the engine. NOT ARMED = full dry run of all checks ("would have bought" in orders.jsonl).
- WALLET: keys.mjs create on the droplet → /root/bnb-burst/vault/wallet.json (700/600), address only ever printed.
- WEBSITE: page.mjs + view.mjs, pm2 "bnb-view" port 8795, separate from the bot (bot writes data/live.json every 1 s; buttons → data/cmd/*.json). Site key BNB_SITE_KEY via the encrypted key-drop (keys3.json), never printed.
- OPEN: GMGN key (owner: reuse Solana's or a separate one), funding (~$30), arming (LIVE=on), hourly update, HTTPS (needs a domain), four.meme / V3 later.

## 16 Dec 00:27 UK — owner: "any coin linked to anything BNB/CZ is going to be a runner" — 7-day check (namestat.mjs, 71,034 Flap coins)
| Name theme | Coins | Graduated | Rate |
|---|---|---|---|
| Binance (币安/binance/bnb…) | 2,061 | 16 | 0.78% |
| CZ (cz/赵长鹏…) | 318 | 3 | 0.94% |
| He Yi | 48 | 0 | 0% |
| "不打羊"/羊 (the current Binance meme) | 7,944 | 68 | 0.86% |
| Any theme | 10,080 | 82 | **0.81%** |
| No theme | 60,954 | 237 | **0.39%** |
- $100K+ market cap seen since 15 Dec 15:00: 21 coins, 6 themed (29%) vs 14% of launches themed.
- Verdict: themed coins do about 2x better than the rest, but 99.2% of them still never graduate — "linked to BNB" is a tilt, not a runner signal on its own. Built the CZ/Binance post watcher (xwatch.mjs, record only) to measure the sharper version: coins launched within 60 min of a post whose name is a word from that post.

## 16 Dec 01:31 UK — ARMED by the owner ("arm it, please") · funded 0.1734 BNB (~$75) at ~00:50
- GMGN: the Solana bot's key (owner's explicit go-ahead 00:23). twitterapi.io key: not on the main server — waiting for the owner to paste it (CZ watcher built, record only, idle).
- 01:33 limits raised by the owner ("more than one coin… just run this and collect data"): 5 coins at once, 20 buys/hour, day-loss $20, $3 a buy.
- FIRST REAL TRADE: 圣诞帽 (Slow Climb, PancakeSwap V2) bought 01:33:09 (mc ≈ $23K; sale test 1.8%), held through a bot restart (01:36), sold 01:38:09 "5 min without reaching 2x" → **+$0.32 (+11%) after all fees**. Whole real-money path proven once: signal → GMGN → sale test → buy → restart restore → exit → record.

## 16 Dec 15:40 UK — first day of real trades, where the money went
- 35 real trades, −$18.66. CZ book −$13.48 (12 buys, 0 won, all "no trades 60 s"); EARLY book (live 15:00) −$0.81 (CC +$0.65, 三羊开泰 −$1.46); normal books on 30-min+ coins −$4.37 (21 trades, 7 won).
- momentum5: 8 trades −$4.20, 1 won. slow: 12 trades −$0.25, 5 won.
- 10 of 21 never rose above 1.1x after our buy — bought at the top of the burst. Fill averages 1.3% above the signal price; tax + slippage (sale test) averages 4.8% a round trip.
- Coins 30–120 min old: 11 trades −$4.76; over 2 h old: 10 trades +$0.39.
- Selling-pressure rule closed 18 of 21; 8 coins rose higher after the sale (金符 4.83x after a sale at break-even).
- EARLY Strict (5% / $100 / 10 buyers, owner go 14:22, live 15:00). 喜羊羊 (57x, $495K) would NOT have passed: creator bought $6,915, sells 22–32% after the first minute.

## 16 Dec 17:55 UK — existing holders vs new wallets in the burst (owner 17:48; tool returning.mjs, job bnb0530)
- 60 signals on 30-min+ coins (last 24 h, one per coin per 10 min), outcome = highest price in the next hour and price at +1 h.
- Mostly NEW money (<34% of the burst's buying from wallets that traded the coin before): 19 — 21% reached 1.5x, 47% were down 20%+ after 1 h.
- Mixed: 17 — 29% / 35%. Mostly RETURNING (≥66%): 24 — 29% / 46%. Returning ≥90%: 10 — 40% / 50%.
- With 1 h+ of history before the signal: mostly NEW 13 — 15% reached 1.5x; mostly RETURNING 18 — 28%.
- Verdict: no sign that bursts driven by existing holders do worse — if anything slightly better (金符 4.95x was 100% returning wallets). Solana said the same: "new buyer wallets did NOT help" and Independent Growth (new holders who stay) lost in both halves. Not used as a filter. Caveats: 60 signals, the bot's history starts 15 Dec, so "returning" can only see trades since then.

## 16 Dec 18:50 UK — what the top runners had in common (toprun.mjs 6 6 detail, job bnb0570; owner 18:43 "the factors that push them to rise")
- 6 biggest runners of 12:50–18:50: 骑士小猫 (to ~$915K, still 149x its start; WE BOUGHT it at $300K at 13:41, −$0.55), 喜羊羊 ×2 (57x/12x, now 0.16x), ONE "ONE PIECE" (to $117K, still 7.5x; we bought at $59K, −$0.52 after it hit 1.96x of our buy), NIUNIU (18x, now 1.8x), ONE #2 (9x, now 0.57x).
- The three that HELD UP (骑士小猫, ONE, NIUNIU) all had an X account/post on GMGN (KnightCat_BSC + site + Telegram; an X post; getniuniu + site), small creator buys ($0 / $384 / $143), and for ONE and NIUNIU 75–85% of the run's money came from FRESH wallets (≤5 transactions ever).
- The ones that CRASHED: 喜羊羊 ×2 — no X link, creator bought $6.9K and had 3 earlier launches, 26 sniper wallets put ~$8K in during the first 3 blocks, fresh-wallet money under 10%. ONE #2 — creator with 2,552 earlier launches (a serial launcher), 9x then 0.57x.
- Returning wallets: 0 on all six (they were all under 6 h old, so everyone was new to them).
- Early snipers alone don't decide it: 骑士小猫 also had 28 sniper wallets ($9.5K) and still ran to $900K.
- Lead for the rules (6 coins, not yet tested): X account/post + creator buy under ~$500 + most of the money from fresh wallets = held; no X + big creator buy + snipers dominating = dumped.

## 20 Dec 2026 19:02 UK — PAPER TRADING ON ALL COINS (owner 18:56 go) — real buying OFF
- Owner 18:56: "let's just go paper trading and go for all coins now… find the top 3 to 5 runners every hour and tell me what it is about them that ran… keep the top 10 over 14%, the bundles over 4% upwards. Everything else recorded, paper traded… take a book out of my Solana book about new wallets buying… volume, BNB remaining positive, price going up, buy pressure."
- Done: LIVE flag → off (18:58). Code ae947ec (deployed 19:02): while NOT armed, every signal that passes the SAME checks as a real buy (tax ≤3%, route, sale test from our wallet, price ≤30% above signal, GMGN) opens a PAPER position. Entry = first print ≥250 ms after the signal; sale = latest print 300 ms after the exit decision × (1 − the coin's own simulated round-trip loss) − $0.06 fees. $3 a trade. Files: paper-open.jsonl, paper.jsonl; refusals stay in orders.jsonl. Paper never touches the day-loss limit or the hourly cap.
- All coins: minimum age 5 min (as Solana 2.2-paper); EARLY Strict no longer gates (its pass/fail recorded as early.strict); suspended books (classic, momentum5) run on paper. GMGN under 24 h: top 10 ≥14%, bundlers ≥4% (was 5%) — now applied to young coins too; 24 h+: top 10 ≥9% (unchanged).
- Wallets four-way (Solana NEWSBURST 20 Dec 13:10), recorded on every paper buy over the 60 s before it: new wallets (never traded this coin before), net USD in, price change, buy pressure, volume; all4 = 5+ new AND net > 0 AND +10% AND pressure ≥60%. RECORD ONLY. Solana's replay: the four together doubled the 5x rate (15% vs 7%) but still lost (bought high) — so this is measured, not trusted.
- Report: bnb/paperrep.mjs [hours] — by book, age, four-way, exits, refusals.
- Context before the switch: wallet 0.0096 BNB since ~12:00 19 Dec; 19 Dec −$8.27 (7 trades, 0 won); the low wallet refused real signals incl. 法华经 67x, QRL 41x, 活出个羊 39x, 赚一个太羊 24x (held) and 祥绵绵 90x, 星星人 48x, 喜羊羊 48x/16x, STARX 18x, ZC 23x (crashed after).

## 21 Dec 2026 01:22 UK — paper finding: the "MOON" wave and the exit
- 00:59–01:00 four coins of one theme launched/ran in the same minute, all FRESH-wallet money: MOONCAT (v2) 15.5x ($30K of $31K from 27 fresh wallets), MOON 9.8x, 月亮猫 7.6x, MOONCAT (flap copy) 5.7x. Only the v2 MOONCAT held (5x an hour later); the other three are back at 0.5–0.96x.
- Paper caught MOONCAT (momentum5+early): high 2.25x after our buy, sold by the 3-min flow rule (selling +33% over buying) at +$0.01 — the coin then went on to 15x. Paper caught 月亮猫 too: −$0.91.
- This is the exit case the owner's Solana new-wallets hold rule targets (hold while new-wallet money keeps flowing). Evidence for the pending NEW WALLETS paper book (asked 20:17, waiting for go).
- Paper since 19:02: 8 trades, 1 won (+$0.01), −$4.03.

## 21 Dec 2026 05:25 UK — paper: we CATCH the runners, the 3-minute flow exit throws them away
- 4-h top 5 (01:23–05:23): C2 46.7x, 温暖小羊 18.3x, 表弟 11x, CZ 9.9x — ALL four were paper-bought; results −$0.39 (high 1.87x), −$0.57 (1.09x), −$0.64 (1.2x), −$0.33 (1.1x). Every one sold by "selling over buying for 3 min".
- Paper 19:02 20 Dec → 05:25: 21 trades, 4 won, −$10.07. Exits: flow rule 18 trades −$6.73; stop 1 −$2.11 (表弟 flap copy bought at its top); quiet 2 −$1.23.
- Four-way (5+ new wallets, net >0, +10%, pressure 60%+): 5 trades, 0 won, −$2.07 — no better (Solana said the same).
- What ran: first legs = FRESH-wallet money (C2 $32.8K from 16 fresh wallets; 表弟 $12.9K; CZ; MOONCAT); second legs = existing holders adding (MOONCAT 03:20 $21.7K; 温暖小羊 $5.7K).
- Conclusion for the owner: the entry is not the main problem on these — the exit is. Supports the pending NEW WALLETS hold rule (hold while new-wallet money keeps flowing) instead of the 3-min flow exit, at least on paper.

## 21 Dec 2026 09:23 UK — paper after 14 h (32 trades, 8 won, −$7.17)
- BUY PRESSURE in the 60 s before the buy splits the result: ≥60% → 21 trades, 6 won, +$2.35; <60% → 11 trades, 2 won, −$9.51 (every big loser: BSC, BINANCIAN, 表弟, ZC, TRIDENT were <60% or bought into selling).
- New wallets in the 60 s before: 0–4 → 16 trades, 6 won, −$0.26; 5–9 → 7, 0 won, −$2.79; 10+ → 9, 2 won, −$4.12. A swarm before our buy = late. (Four-way: 9 trades, 1 won, −$0.63.)
- Exits: trail after 3x ("fell 35% from its high") 2 trades +$5.28 (C2 +$2.55, VOYAGE +$2.73); 3-min flow rule 26 trades −$7.05 — it sold NB at 1.78x (coin 45x), VOYAGE#2 at 1.56x (coin 68x), C2#1 at 1.87x (47x), 温暖小羊 (18x).
- By book: momentum5+early 5 trades +$4.35; slow+early 8 trades −$6.48 (worst).
- 4-h top five 05:22–09:22: VOYAGE 68x, C2 66x, BSC 47x, NB 45x, 羊绵绵 25x — paper bought ALL FIVE: −$0.04, +$2.55, −$2.06, +$0.71, +$2.11.
- Candidate paper rules (need owner go): (a) skip buys with buy pressure <60% in the prior 60 s; (b) replace the 3-min flow exit with the owner's new-wallet hold rule (pending NEW WALLETS book).

## 21 Dec 2026 15:33 UK — 建: first big paper win (+$12.17)
- 建 (0x937f51b3…, v2, ~4 days old) sat dormant at ~1.3e-5 for an hour (≤$600 a 5 min). 15:20–15:25: 2,935 trades, 681 wallets, $168K bought / $152K sold, price to 3.3e-4 (~25x). Paper momentum5 signal 15:22:55 (pressure 100%, 6 new wallets, net +$1.6K, 4-WAY), entry 2.46e-5, high 8.5x, sold 16 s later at 5.28x by the 35%-off-high trail → +$12.17. Coin still ~11x our entry at 15:32. Caveat: 16-second hold in a frenzy — a real fill/sale could differ a lot.
- Paper 24 h now 56 trades, 16 won, +$5.81. Pressure ≥60% +$18.00 (39) vs <60% −$12.18 (17). momentum5 +$15.17 (16); slow+early −$9.50 (19). Trail exit +$17.45 (3); 3-min flow −$8.36 (44).
- New read-only tool pxcheck.mjs <0xprefix> [min]: 5-min buckets of trades/wallets/buy/sell/price + the coin's paper records. paperrep now prints mint, route and sold-x.

## 21 Dec 2026 15:49 UK — owner "go" (15:45): new PAPER rules live
- Buy only if buy pressure ≥60% in the 60 s before the signal (trader cfg minPressure 60; env BNB_PAPER_MIN_PRESSURE).
- NEW WALLETS exit replaces the 3-min selling rule on paper (run.mjs NW): at 2 min 10+ new wallets since our buy, else sell; from 2 min, rolling 3 min: 8+ new wallets AND $800+ from them = hold, otherwise sell if under our buy or 20% off the high; at 5 min net buying since buy +$350, else sell. Kept: 65% stop, 35% off the high once 3x, 60 s quiet. New wallet = never traded the coin before the window. Off switch env BNB_PAPER_NW=off.
- slow+early dropped (a young coin's slow signal buys only if another book also matched).
- $50 / $100 what-if: at each paper buy the same buy→sell simulation runs at $50 and $100 (own round-trip loss incl. price impact); paper.jsonl rec.stakes. Website: PAPER box ($3/$50/$100 × 1/4/8/12/24 h/ALL) after the real profit box, NEW WALLETS exit box, Paper trades table after Completed trades (sealed order kept).
- Before the switch (24 h to 15:53): 60 paper trades, 17 won, +$3.03. Two open paper positions (0x46d55f…, FAIR) were dropped by the restart without a sale record.

## 21 Dec 2026 20:23 UK — the BNB meme day has a clear quiet window (volhours.mjs)
- USD traded per UK hour (Flap + V2 WBNB, priced trades): busy 01:00–16:00 UK ($0.5–2.0M/h, 500–960 new coins/h); quiet 17:00–23:00 UK ($0.03–0.34M/h, 100–340 new coins/h). Same on 20 Dec (18:00–23:00 $138–338K/h) and 21 Dec (18:00 $164K, 19:00 $131K, 20:00 partial $33K). = China night (01:00–07:00 Beijing).
- So signals and paper trades are expected to dry up in the UK evening; zero paper buys 16:30–20:23 on 21 Dec was the market, not a fault.

## 21 Dec 2026 22:25 UK — first trades/refusals under the new paper rules
- KILO (0xe9b4128e…, v2, 30 min old, slow book, pressure 81.8%): first paper trade under the new rules. NEW WALLETS exit at 2 min: only 3 new wallets (needs 10) → sold 0.84x: $3 −$0.63 · $50 −$9.43 · $100 −$18.78 (simulated loss at $50/$100 ≈3.0%, same as $3). The coin kept falling (0.6x of our entry by 22:29) — the 2-min check cut the loss.
- DANIEL (0x688804b5…, 22:00 launch, 35.6x high at 22:07, 7.4x at 22:23, ~1.5e-5 at 22:30): three signals 22:05:53, 22:06:55 (slow+momentum5 → relabelled momentum5) and 22:07:56 (momentum) were REFUSED by the new pressure filter at 52.2%, 55.5%, 55.9%; later slow-only signals refused as slow+early. Its 22:05–22:10 buckets were roughly balanced ($38.8K bought / $35.4K sold) — a two-way frenzy. Whether a buy then would have made money is unknown (peak 22:07, then −84% from the high by 22:10–22:15). Watch: a pressure threshold of ~50% would have let it in.

## 21 Dec 2026 23:23 UK — new rules, first 4 paper trades: −$1.88 ($50 −$26.43, $100 −$52.54)
- KILO −$0.63 (2-min check, 3 new wallets) · DANIEL (later, slow book, 1.4 h old) +$0.36 (faded, 20% off high, sold 1.18x) · QFLAP −$1.09 (2-min check, 1 new wallet; sold 0.69x — the check sells at whatever the price is) · BNBC −$0.52.
- BNBC = the rule's first clear cost: signal 23:14:11 at 2.88e-5, held ~6 min, passed the 5-min net check, then sold 23:20 at 0.89x because "21 new wallets but only $773 in 3 min" (needs $800) AND price under our buy. Straight after, 23:20–23:25: 164 wallets, $15.2K bought, price to 6.38e-5 = 2.2x our entry (coin 14.6x from launch). Missed by $27 on the $800 bar.
- Watch: with 21 new wallets the COUNT was strong; the $ bar decided. Possible tweak to propose (owner decides): hold if EITHER 8+ new wallets and $800+, OR 15+ new wallets.

## 22 Dec 2026 00:23 UK — new rules: 7 trades, 2 won · $3 −$1.87 · $50 −$22.86 (4 won) · $100 −$45.10 (4 won)
- At $50/$100 four of seven are winners (the $0.06 fee is 2% of a $3 stake, 0.1% of $50) — small gains that $3 turns into losses.
- BNBC #2 (0xf03e60ed…, 18.1x from launch): paper entry 2.31e-5 (~23:37), high 4.49e-5 (1.94x), sold 23:47 at 2.44e-5 (1.05x, −$0.01). The HOLD (8+ new wallets AND $800+ in 3 min) stayed on while the price fell from 1.94x to ~1.1x, so the 20%-off-high exit could not fire until new-wallet buying faded. After our sale: best 3.76e-5 (1.6x) at 00:15, 1.12x at 00:22. Lesson: new wallets can keep buying while existing holders dump into them — the hold needs a price guard too.
- Candidate tweaks for the owner (not built): (a) also hold if 15+ new wallets (BNBC #1 case); (b) even while holding, sell if 35% off the high (BNBC #2 case — would have sold ~1.26x instead of 1.05x).

## 22 Dec 2026 01:24 UK — new-wallet exit vs OLDER coins
- 理财羊你 (11 h old): paper (slow) sold at the 2-min check, 1.07x (8 new wallets, needs 10). It then ran 2.77x in the hour — driven by EXISTING HOLDERS ($8.0K) and experienced wallets new to it ($3.8K), zero fresh wallets. Same shape as 建, BNBC #1's second leg ($31.9K holders), DANIEL's second leg ($13.6K holders).
- Pattern: young coins' first legs = fresh/new wallets; older coins' runs = existing holders adding. The 2-min "10 new wallets" check fits young coins, but cuts older-coin runs early. Candidate (owner go needed): for coins over ~6 h old, count holders-adding buying too (or skip the 2-min new-wallet check and use the net-buying check instead).
- New rules still 7 trades, 2 won, $3 −$1.87 / $50 −$22.86 / $100 −$45.10 (no new trades closed 00:12–01:24).

## 22 Dec 2026 02:23 UK — slow+early drop: running tally of top-5 runners it refused
- BNBBALL 5.3x → 0.80x · Useless 3.1x → 0.73x · ZERO 4.2x → 0.93x · DANIEL (also pressure) 35.6x → 3.8x · 币安理财 4.9x → 4.28x (still up) · 蝴蝶理财 3.0x → 1.64x. 3 of 6 faded below 1x; 3 held gains. Price at OUR would-be signal not yet measured, so no verdict on the drop yet.
- 02:22 hour: 17 coins with real volume; all top 5 were 15–59 min old, fresh-wallet-led ($6–19K). No new paper trade since 00:12 (signals were young-slow or GMGN-refused: bundlers 15, top10 5 in 11 h).

## 22 Dec 2026 03:23 UK — new rules 9 trades, 2 won: $3 −$3.24 · $50 −$43.45 · $100 −$86.13
- New: 圣诞帽 (classic, 4-WAY) −$0.83 sold 0.76x when new-wallet buying faded under our buy — coin then flat ~0.70x of entry (good cut). BURN (momentum5) −$0.53 sold 0.88x at the 2-min check (3 new wallets) — coin 0.66x of entry by 03:25 (good cut).
- The bigger problem is ENTRY, not exit: 6 of 9 new-rule buys never got above 1.06x of our entry (KILO 1.0, QFLAP 1.0, 理财羊你 1.06, BNBC#1-v2 1.05, 圣诞帽 1.0, BURN 1.01). We buy after the move. Exits cut 4 of those well; the 2 costs were BNBC#1 ($773 rule) and 理财羊你 (holders-driven).
- slow+early tally now 8 top runners refused: faded <1x 4 (BNBBALL, Useless, ZERO, 羊老保险); kept gains 4 (DANIEL, 币安理财, 蝴蝶理财, 蜂后 6.3x→4.6x).

## 22 Dec 2026 04:22 UK — new rules turn positive: 11 trades, 3 won · $3 +$0.52 · $50 +$21.68 (5 won) · $100 +$44.38
- 鳄小将 (16 h old, classic, 4-WAY, pressure 73.5%): +$4.22, high 3.92x, sold 2.50x by the 35% trail after 3x. Run = existing holders adding ($4.9K) + experienced new-to-coin ($2.1K), no fresh wallets.
- 小雪球: −$0.47, sold 0.94x at the 2-min check (2 new wallets). After: brief 1.65x of our entry inside the next 5 min, then 0.58x. Neutral.
- 雪球 (36.9x, 14 min old, now 23x): refused 04:11:49 and 04:12:53 as slow+early, 04:13:54 by PRESSURE 53.8%. That minute's prices spanned 2.7e-5–9.7e-5 (peak); 6.0e-5 at 04:25. Second big pressure-filter refusal of a top runner (after DANIEL 52–56%). Both were two-way frenzies in the 50–56% band. Watch: a 50% bar would have admitted both.
- slow+early tally: 9 refused top runners (雪球 also pressure): faded 4, kept gains 5 (黑社会 3.65x → 2.0x added).

## 22 Dec 2026 05:23 UK — new rules 15 trades, 4 won · $3 −$1.01 · $50 +$0.90 · $100 +$3.10
- UP (43.2x from launch, 05:08): paper bought 04:43:50 at 2.20e-5, sold 04:45:5x at 0.89x by the 2-min check (9 new wallets, needs 10). It then DIPPED to 1.3e-5 (0.6x of our entry) at 04:55, and a SECOND wave from 05:00 (350 wallets, $39.8K bought in 5 min) took it to 1.16e-4 = 5.3x our entry. No exit would sensibly hold through 0.6x; the miss is that once-per-coin-per-day blocked a re-buy on the second wave. Same as MOONCAT, BNBC#1, DANIEL second legs.
- Candidate (e) (owner go needed): allow ONE more paper buy of a coin later the same day if a new signal fires ≥10 min after our sale.
- 雪球 was bought later (slow, 1.3 h old) −$0.37; 币安理财 +$0.20; Jerking −$0.75. 羊帆起航 paper position open (13x from launch).

## 22 Dec 2026 06:22 UK — new rules 17 trades, 5 won · $3 +$0.70 · $50 +$31.72 · $100 +$64.92
- 羊帆起航 (momentum5, 4-WAY, pressure 98.7%): +$2.56, high 3.09x, trail sold 1.94x.
- 雪球宝贝 (0xab2b6f…, 78x from launch): −$0.85, sold 0.79x — "19 new wallets but $683 in 3 min" (< $800) and under our buy. Second case for tweak (a) (15+ new wallets → hold).
- GPT-Ada (151x from launch, thin: $34K volume): paper bought 06:15:07 at signal 3.66e-4 — right at the top (peak 3.89e-4). Still OPEN at 06:34 at ~0.72x: the NEW WALLETS hold is on (06:20 bucket 92 wallets buying $7.3K), so the under-buy exit can't fire — the same gap as BNBC#2 → tweak (b). Checked: not a fault (no errors in logs; rules behaving as written).
- Pressure refusals so far 10; slow+early 54; GMGN 22; tax 3 (HODL 14x, 10% tax).
- Added read-only logscan.mjs <word> (pm2 logs search).

## 22 Dec 2026 07:23 UK — bad hour: new rules 23 trades, 6 won · $3 −$5.19 · $50 −$60.08 · $100 −$118.22
- GPT-Ada closed −$2.28 by the 65% stop (sold 0.27x). It was bought after the price had risen +2,974% in the 60 s before the signal (thin coin, $34K volume) — bought the top.
- 07:00–07:13 the bot paper-bought four of YESTERDAY's runners as the once-per-coin-per-day count reset at 00:00 UTC: VOYAGE −$1.55 (sold 0.51x at the 2-min check), NB −$1.88 (0.40x), ZC +$0.72 (high 2.18x, sold 1.30x), 韧 −$0.21. All 4-WAY. Two dumped more than 50% inside 2–3 minutes — the new-wallet checks only act at 2 min, so fast dumps are caught only by the 65% stop.
- Price move in the 60 s before the buy vs result (23 trades): no pattern from 7% to 83%; the one extreme (GPT-Ada +2,974%) was the biggest loss → candidate (f): skip if the price already rose 300%+ in the minute before (one trade of evidence).
- slow+early refused 未来 16.1x (now 10.8x) — tally 12: faded 5, kept 7.

## 22 Dec 2026 08:22 UK — new rules 27 trades, 8 won · $3 −$6.12 · $50 −$71.17 · $100 −$140.07
- PRESSURE FILTER: third 35x+ runner refused in the 50–56% band — 空气币 36.1x (52.4%, now 14x), after DANIEL 35.6x (52–56%) and 雪球 36.9x (53.8%). The biggest frenzies are two-way (heavy selling into heavy buying), so buy pressure sits near 50%. Evidence for tweak (d) (50% bar).
- 2-MIN CHECK cost again: C2 (0x8334c98c…, 20.8x) paper entry 1.68e-5, sold 1.21x at 2 min (2 new wallets); within 13 min it reached 5.48e-5 = 3.26x of entry (143–165 wallets per 5 min), now 1.13x. Tally of the 2-min check: cut real losers KILO, QFLAP, BURN, BURN2.0, Jerking; cost runners UP (5.3x later), C2 (3.3x), 理财羊你 (2.6x).
- 未来 −$0.48 (5-min net check: −$472). 雪球宝贝 +$0.11, C2(0xe03e…) −$0.98.

## 22 Dec 2026 09:25 UK — new rules 29 trades, 9 won · $3 −$5.35 · $50 −$55.94 · $100 −$109.44 (17.5 h)
- 空气币 (refused 08:1x on pressure) was paper-bought later by another signal: +$0.84 (high 1.8x, sold 1.32x).
- 雪球宝贝 #2 (0xe62275…, 94.5x from launch): our paper entry 2.89e-4 came late; best after our 1.13x sale = 1.54x, now 1.43x — small miss. 同行者: sold 1.04x at 2 min, high 1.61x, now 0.60x — fine.
- slow+early tally 15 refused top runners: faded 7 (币安未来 15.4x → 0.50x, 前行 5.2x → 0.89x added), kept 8 (COVER 13.2x → 11.2x added).
- Plain summary for the owner: the new rules are −$5.35 on $3 over 29 trades (17.5 h); the old rules' last 24 h were +$3.03 on 60 trades, but most of that was one trade (建 +$12.17). Exits cut most losers early; entries are the weak point (we buy after the move; GPT-Ada +2,974% before the buy). Most-supported tweak: (d) pressure bar 50% (three 35x+ runners refused at 52–56%).
- 10:21: new rules 30 trades, 9 won · $3 −$5.98 · $50 −$65.36 · $100 −$128.20. New: 同行者 #2 (slow, 0 new wallets at 2 min) −$0.63. slow+early refused 币安未来 #2 16.2x (now 12.3x) → tally 16: faded 7, kept 9.
- 11:22: new rules 32 trades, 9 won · $3 −$6.69 · $50 −$75.02 · $100 −$147.36. New: AUT −$0.32 (5-min net check −$83, high 1.42x), BIBI −$0.39 (0 new wallets at 2 min). slow+early refused 史诗 17.0x (→3.6x) and 史诗#2 9.9x (→3.0x) → tally 18: faded 7, kept 11 — the drop now looks like a net cost (price at our would-be buy still not measured).
- 13:24: new rules 33 trades, 9 won · $3 −$7.21 · $50 −$82.55 · $100 −$162.34 (21.5 h). 美绵绵 −$0.52: sold 0.90x on "24 new wallets but $774" (< $800) — third case for (a) after BNBC#1 ($773) and 雪球宝贝 ($683). slow+early refused Alpaca 15.3x (→10.2x) and OI 10.5x (→1.19x) → tally 20: faded 7, kept 13. 4-h: 币安未来 #2 21x refused at GMGN (top 10 11.6% < 14%); 山海经 15x refused bundlers 0.0%.

## 22 Dec 2026 14:27 UK — CORRECTION: refusals measured at the refusal moment (refstudy.mjs), not from launch
- My earlier "kept gains" tallies and the 35x+ pressure examples measured each coin from its LAUNCH price. Measured from the price at the moment we refused it (what we would actually have paid):
- PRESSURE filter (10 coins, 23 h): best within 30 min ≥2x only 1 (DANIEL 4.12x at best, 0.93x by +30 min). 雪球 best 1.05x → 0.53x; 空气币 best 1.85x → 0.82x; 史诗 1.02x → 0.29x. Average at +30 min 0.80x, median 0.88x. → the filter mostly SAVED money. Tweak (d) (50% bar) is NOT supported. Withdrawn.
- SLOW+EARLY drop (50 coins): best within 30 min ≥2x 12/50, ≥3x 5; above 1x at +10 min 28/50, at +30 min 20/50; average +30 min 1.00x, median 0.80x. Before the drop the book itself made 19 trades, −$9.50. → bringing it back (g) is NOT clearly supported; it would only pay with an exit that catches the 2x+ quarter. Downgraded to "unproven".
- 14:21 hour: 屎壳郎银行 23.6x from launch — from our refusal point best 1.96x, 1.26x at +30 min.

## 22 Dec 2026 15:57 UK — 24-HOUR VERDICT on the new paper rules (21 Dec 15:49 → 22 Dec 15:56)
- New rules: 37 trades, 9 won · $3 −$8.30 · $50 −$96.27 (13 won) · $100 −$189.56 (13 won).
- Old rules, the 24 h before: 60 trades, 17 won, +$3.03 — but −$9.14 without the single 建 trade (+$12.17). Like for like, neither set makes money at $3; the old rules caught one big runner, the new rules none.
- WHERE the new rules lose, by coin age at the buy: 5–30 min 12 trades, 1 won, −$6.78 · 24 h+ 7 trades, 0 won, −$3.70 · 30 min–6 h 13 trades, 6 won, +$0.72 · 6–24 h 5 trades, 2 won, +$1.46. → coins 30 min–24 h old: 18 trades, 8 won, +$2.18; everything else: 19 trades, 1 won, −$10.48.
- Exits: trail after 3x 2 trades +$6.78 (鳄小将, 羊帆起航); 2-min new-wallet check 19 trades −$8.05 (4 won); "new-wallet buying faded" 13 trades −$3.96; 65% stop 1 (GPT-Ada −$2.28). 5 sells came with 21–24 new wallets but $656–$781 (just under $800): BNBC#1, 雪球宝贝, 美绵绵, 屎壳郎银行, 币安不打羊矿机.
- Pressure filter: refused coins averaged 0.80x 30 min after refusal → it helped. Slow+early drop: refused coins averaged 1.00x (median 0.80x) at +30 min → neutral.
- Ranked next tweaks (owner go needed): (h) paper-buy only coins 30 min–24 h old (data above, strongest); (a) hold if 15+ new wallets (5 cases); (f) skip if price rose 300%+ in the 60 s before (GPT-Ada); (e) one more buy per coin per day ≥10 min after our sale (UP); (b) 35%-off-high even while holding; (c) older coins count holders-adding.
- 17:23: no paper trade 15:20–17:23 (quiet window starting). 4-h: Grinch 42x (GMGN refused, now 0.72x — good); 屎壳郎银行 29x from launch, but our paper entry 6.15e-5 (14:40) → best after our 0.97x sale ≈7.2e-5 = 1.17x — the "$656 < $800" exit cost little here.

## 23 Dec 2026 12:55 UK — FEED OUTAGE 03:22–12:50 UK (9.5 h), fixed
- Cause: Chainstack started answering every request with HTTP 403 (free plan cut off — drops had been rising 35 → 240 → 1,457). The fallback poller kept bumping the chain head but tried to replay from the 03:22 cursor block by block, and each block failed because the "empty logs" double-check went to dead Chainstack and threw. Result: no blocks, no trades recorded, no signals for 9.5 h (the bot process itself stayed up; botstatus/logs showed "behind" climbing 133/min).
- Fix (self-fix rule): feed.mjs — fallback poller applies the same "too far behind → start fresh" rule; a dead second provider no longer fails a block; while Chainstack is down, publicnode (free) is tried first and Alchemy (pay-as-you-go) only on retries. Live again 12:50: blocks live, p95 700 ms, behind 0–1. Usage first 5.6 min: publicnode 2,761 calls (240 rate-limited 403s), Alchemy 8,250 CU.
- Owner decision needed: Chainstack (Growth $49/month, or a new key) — until then the feed runs on publicnode + Alchemy retries.
- Paper since the 24-h verdict: 8 more trades, all losers; new rules total 45 trades, 9 won · $3 −$14.40 · $50 −$189.19 · $100 −$374.79.
- New diagnostics: provcheck.mjs (each provider: blockNumber/getLogs ok or fail), dbcheck.mjs (who holds the DB). The "[apply] database is locked" lines were from the restart overlap, not the cause.
- 13:25: feed healthy since the fix (4,274 blocks live, p95 750 ms, behind 1; publicnode 15,940 calls / 1,405 rate-limited, Alchemy 48,922 CU in 32 min). 无为 (0x60175e49…, flap, 5 min old at signal, momentum5+early): paper bought 13:07:56 at signal 1.56e-5 — still OPEN at 13:25 with the price 1.83e-4 = ~11.7x our signal price (high 1.99e-4). The NEW WALLETS hold is doing its job: 300–456 wallets per 5 min, $50–74K bought per 5 min. Biggest paper position yet.

## 23 Dec 2026 14:25 UK — 无为 +$19.87 turns the new rules positive: 50 trades, 10 won · $3 +$1.05 · $50 +$75.25 · $100 +$154.56
- 无为 (5 min old at the signal, momentum5+early, flap): bought 13:07:56 at 1.56e-5; the NEW WALLETS hold kept us in through the run (300–456 wallets / 5 min); sold 13:27:15 by the 35%-off-high trail at +662% (≈7.6x) → $3 +$19.87. Biggest paper win yet; first time the hold rule paid off as designed.
- RE-RANK: (h) "only 30 min–24 h coins" would have MISSED 无为 (5 min old) — withdrawn. Lesson again (owner, 3 Dec): judge on the full result including the big runner.
- Since: 圣诞帽 −$1.35, 空气币 −$0.07, 0x356bb6 −$1.60 (5-min net −$978), 责任 −$1.39 (5-min net −$1,658; coin 11.4x from launch, our high 1.17x). Bringer 38.9x refused on pressure 57.1% (2.41x from launch at 14:23).
- Feed healthy on publicnode + Alchemy retries (91 min: publicnode 44,555 calls / 3,535 rate-limited; Alchemy 135,970 CU ≈ 2.1M CU/day).
- 15:24: no paper trade 14:22–15:24; totals unchanged (50 trades, $3 +$1.05 · $50 +$75.25 · $100 +$154.56). 无为 detail: high 12.21x of entry, sold 7.91x. Top: SIM 12.6x (no signal, now 0.31x), 羊大福 10.1x (slow+early dropped, still 9.7x), 中国人赢了 7.0x (fresh $28.6K, no signal). Feed healthy (20,168 blocks live in 151 min).
- 16:24: new rules 51 trades, 10 won · $3 +$0.51 · $50 +$67.34 · $100 +$138.81. New: 币安链能飞 (2.4 h old, slow, run driven by 10 existing holders adding $8.8K) −$0.54 at the 2-min check (4 new wallets) — another (c) case. Feed healthy (28,209 blocks live in 212 min).
- 17:24: new rules 52 trades, 11 won · $3 +$0.91 · $50 +$75.29 · $100 +$154.79. New: 你 +$0.40 (sold 1.20x at the 2-min check, 4 new wallets; coin later 5.7x from launch). LONG 34x (under 30 min, not bought). Feed healthy (36,167 blocks, 113 counted as history). Quiet window starting.
- 18:23: new rules 54 trades, 11 won · $3 −$0.59 · $50 +$52.45 · $100 +$109.25. New: 咯咯优学 (v2, 23x from launch) −$1.27 (bought late, high 1.09x, sold 0.62x), 咯咯优学 copy (flap) −$0.23. Feed healthy.
- 23:24: new rules 56 trades, 11 won · $3 −$1.73 · $50 +$35.50 · $100 +$75.48. New: 量子羊 −$0.36 ('24 new wallets but $599' — 6th (a) case), 七 −$0.78 (2-min check, 3 new wallets). Feed healthy (84,152 blocks live in 632 min).
- 24 Dec 00:24: new rules 57 trades, 11 won · $3 −$1.96 · $50 +$32.82 · $100 +$70.20. SpaceXCoin (1.7 h old, slow) −$0.23 at the 2-min check (4 new wallets); its run was driven by 14 existing holders adding $6.0K — another (c) case. Feed healthy.
- 01:24: new rules 59 trades, 11 won · $3 −$3.30 · $50 +$12.69 · $100 +$30.09. New: MIND −$0.92, 无为 (re-bought next day, slow) −$0.42 — both at the 2-min check. Top runners this hour all young fresh-wallet coins refused as under 5 min at signal (平安果 5.7x, 我命由我不由天 3.3x).
- 03:25: new rules 62 trades, 13 won · $3 −$5.89 · $50 −$26.85 · $100 −$48.76. APPLE −$2.83: a rug — price fell straight through the 65% stop to 0.08x (2 holders had added $5.9K; price +212% in the 60 s before our buy). EMBER +$0.21: entry 6.36e-5, high 1.5x, sold 1.13x; 36x is from launch — from our buy the best was 1.5x, now 1.35x (not a miss). Fccreward +$0.03.
- 04:24: new rules 63 trades, 13 won · $3 −$7.00 · $50 −$44.42 · $100 −$83.83. 责任 (re-bought, slow) −$1.12. 羊村首富 4.6x: 11 existing holders added $14.9K; refused at GMGN bundlers 0.6%. BURNBALL 10x refused for 5% tax.
- 05:24: new rules 64 trades, 13 won · $3 −$7.36 · $50 −$49.22 · $100 −$93.36. EMBER second wave: 93x from launch at 05:15 (≈2.45e-4) = ≈3.9x our 02:45 entry (6.36e-5; we sold 1.13x at 02:51) — once-per-day blocked a re-buy → (e) case. BURNBALL 21.7x (5% tax refusal). 小股东 (124 h old) 4.9x: 3 existing holders added $12K, no signal. 理财人生 −$0.36.
- 06:23: no new paper trades this hour (totals unchanged: 64 · 13 won · $3 −$7.36 · $50 −$49.22 · $100 −$93.36). 花兒 36x (13 min old, 2185 buyers, 36/40 experienced wallets) refused slow+early at 06:15 near its high: from refusal best 1.75x in 30 min, +30 min 1.47x — a small miss, not a big one. Goat 7.2x / 牛人 7.2x & 5.3x: no signal (fresh wallets $17–44K). Refusals 322 (206 slow+early).
- 07:22: no paper trades since 04:38 (totals unchanged). Real miss: 羊羊🉐亿 (15.6 h old) refused 06:39 for GMGN bundlers 0% (needs 3%) → from refusal best 7.2x, +30 min 4.0x (top 10 61.9%). slow+early refusals last hour (5 coins) avg +30 min 0.81x — 花兒 collapsed to 0.02x of its 06:25 refusal price; 踏羊起飞 1.91x is the only one up. Refusals 346 (219 slow+early).
- 08:24: 3 paper trades 07:27–07:37, all small losses: ECHOROM −$0.26, 踏羊起飞 −$0.29, space −$0.33. NEW RULES 67 · 13 won · $3 −$8.23 · $50 −$60.27 · $100 −$115.20. space (dev holds ~80%, bundlers ~81%) sold 0.96x by 60 s quiet exit at 07:37; then climbed to 2.4x our entry by 08:10 (now 1.9x) — on dev-held coin, a 2nd wave. No signals/refusals 07:37–08:24 (refusals still 346). Top hour 美丽 5.7x / 奶油 4.9x: fresh wallets $15–21K, no book rule met.
- 09:24: NEW RULES 71 · 15 won · $3 −$8.24 · $50 −$55.67 · $100 −$105.72. Hour: GOAT +$0.54 (high 2.3x, cut at 2-min check with 9 new wallets — needed 10), 羊村首富 +$0.66 (6 h old; run was 12 existing holders adding $21.6K → (c) case), ETA −$1.12, 0x939a29 −$0.08. Merry Christmas 191x (09:09→09:15, 13 min old, GMGN trap 82.8%): slow+early refused first, then PAPER BUY 09:22:46 at 2.215e-4 (≈45% of the peak 4.97e-4), open, 1.17x at 09:25. 树懒 12.8x refused price 50% above signal. 4 h: 花兒 41.6x now 0.67x (rug); space 27.7x; 踏羊起飞 25.4x (paper −$0.29 sold 0.99x; ran after). Refusals 359.
- 10:22: NEW RULES 74 · 16 won · $3 −$10.47 · $50 −$89.44 · $100 −$173.03. Merry Christmas closed 09:47 −$2.08: bought 09:22 at ≈45% of peak, high 1.43x, then fell through the 65% stop to 0.33x (GMGN trap 82.8% at buy time; 20 new wallets but only $951 net). SnowBNB −$0.40, 雪花 +$0.24 (7.1x runner of the hour; we sold 1.14x at 2-min check with 3 new wallets; we bought after its 10:08 peak, best 1.18x from our buy). Refusals 370.
- 11:21: NEW RULES 77 · 16 won · $3 −$13.70 · $50 −$140.17 · $100 −$274.28. Hour: 币安搭子 −$1.41 (bought after +133% in 60 s, sold 0.57x at 2-min check; coin later 3x), CST −$0.25, 羊羊得亿 −$1.58 (9 new wallets, needed 10; sold 0.54x). 巴拿马计划 20x runner: PAPER bought 10:36 at 3.55e-5, held by NEW-WALLETS hold (≈200 wallets/5 min), high 7.49e-5 = 2.1x at ~11:05, back to ≈1.06x at 11:21 and still open — (b) case (35% off high would have sold ≈1.37x). Refusals 375.
- 12:22: NEW RULES 80 · 17 won · $3 −$14.08 · $50 −$142.60 · $100 −$278.88. 巴拿马计划 closed 11:36 −$0.24 at 0.97x after a 2.08x high (39 new wallets but $771 < $800 hold bar) — (b) 35%-off-high would have sold ≈1.35x. BIBI +$0.72 (high 1.83x), 羊头 −$0.85. Three 三“羊”开泰 copies 30.8x/10.1x/9.6x all under 5 min at signal; two of them now 0.22–0.32x. Bundler refusals HODL (0.32x at +30 min) and 蝴蝶首富2027 (1.03x) were right. Refusals 392.
- 13:23: NEW RULES 81 · 17 won · $3 −$14.24 · $50 −$144.25 · $100 −$282.09. 三“羊”开泰 (30.8x, trap 80%) paper bought 12:24 after its 12:15 peak, −$0.16 at 2-min check. 巴拿马计划 second wave: high 9.41e-5 at 12:25 = 2.65x our 10:36 entry, now 0.91x — whole day it swung 1x↔2.6x of our entry, ended below it. 蝴蝶首富2027 refused again 13:02 (top 10 13%): +30 min 0.86x — right. Hour's top (北信源 10.7x, 恶绵绵 5.6x, 恶棉棉 4.1x) all fresh-wallet runs $21–26K with no book signal. Refusals 398.
- 14:22: NEW RULES 86 · 18 won · $3 −$18.27 · $50 −$205.32 · $100 −$403.86 (worst hour: 5 closes −$4.03). BCF −$2.19 (bought after +389% in 60 s, fell through 65% stop to 0.32x) and 羊羊得亿 −$0.34 (+321%) — both would have been skipped by (f), saving $2.53. ALM −$1.20 (high 1.86x, 2-min check 4 new wallets, sold 0.65x). DONOR 125x from launch refused 14:10 for buy pressure 51.7%: from refusal best 1.59x, +30 min 1.07x — not a 125x miss. 小红花 open: bought 14:18 at 1.85e-5, high 1.59x, 0.89x at 14:25. Refusals 432.
- 15:22: NEW RULES 95 · 21 won · $3 −$22.29 · $50 −$262.08 · $100 −$516.72. 9 closes this hour, net −$4.02. Winners all sold by the 20%-off-high fade rule: 小红花 +$1.38 (2.01x high, sold 1.55x), TREE +$0.98 (1.91x, 1.41x), DONOR +$0.41 (re-signal after pressure refusal; 1.75x, 1.19x). Losers: CZC −$2.13 (65% stop, 3rd stop-through today after Merry Christmas/BCF), POR −$1.78 (bought after +132%, 2-min check 7 new wallets, sold 0.45x), 羊羔/Soyjak/Raivo ≈ −$0.45 each at 2-min check. 2-min check is selling at 0.45–0.94x — the losses are entry + slippage, the check isn't saving much. Refusals 448.
- 16:22: NEW RULES 96 · 21 won · $3 −$23.12 · $50 −$274.74 · $100 −$541.97. One close: MAI −$0.82 (high 1.27x). Three of the hour's top 5 were 1–2 h old coins run by EXISTING HOLDERS adding (SPACEXCOIN 3.9x: 15 holders $16.7K; 南西人生 3.85x: 8 holders $13.2K, slow+early refused; 压抑鼠鼠 5.2x: 9 holders $9.7K) with no book signal — (c) cases. Refusals 457.
- 17:22: NEW RULES 97 · 21 won · $3 −$23.49 · $50 −$279.83 · $100 −$552.07. PQA (0x0dc7) 41x, 14 min old, fresh $35K: slow+early refused 17:13 → from refusal best 2.31x, ≈1.5–1.6x at +10 min (window still running) — a real miss for the slow+early drop. Other PQA (0xc960, 1.6 h, existing holders $8.5K) paper −$0.38. 4 h: DONOR 187x (our 2nd-signal paper +$0.41, high 1.75x); BCF/CZC stop-throughs. Refusals 469.
- 18:22: NEW RULES 98 · 22 won · $3 −$23.28 · $50 −$275.21 · $100 −$542.74. PQA (41x) slow+early refusal: from refusal best 2.31x, +30 min 1.49x; a later signal was paper-bought → +$0.21 (high 1.49x, sold 1.14x). Hour's top: GALAXYCOIN 11.3x (fresh $25.6K, no book signal). Refusals 475.
- 19:22: market near-dead (≈50–250 trades/min, $1–13K/min; 03:00 China time, Christmas Eve). Only 2 coins met the $5K/20-buyer bar, best 1.19x. No paper trades; totals unchanged (98 · 22 won · $3 −$23.28). Feed healthy, checked logs.
- 20:22: still quiet (4 coins qualified). No paper trades; totals unchanged. PQA 2nd wave 1.99x (19:23→20:20, 20 existing holders $9.1K) and DONOR 1.41x (24 holders $4.3K) both re-signalled but refused 'already bought today' — (e)+(c) cases, small.
- 21:22: 咯咯优学 (27 h old, classic book) paper +$2.33 — high 2.37x, sold 1.87x by the 20%-off-high fade. NEW RULES 99 · 23 won · $3 −$20.95 · $50 −$234.97 · $100 −$462.18. Still quiet market (4 qualifying coins this hour).
- 22:22: dead hour (3 qualifying coins, best 1.14x). No paper trades; totals unchanged (99 · 23 won · $3 −$20.95).
- 23:22: dead hour (4 coins; best 一路叮叮当 3.5x, signal under 5 min old). No trades; totals unchanged. 24 Dec day: 35 paper trades (64→99), $3 −$7.36 → −$20.95 (−$13.59).
- 25 Dec 00:22: NEW RULES 101 · 24 won · $3 −$21.51 · $50 −$242.04 · $100 −$476.19. GOAT (0xaa9c, 10x, 16 min old) paper +$0.51: bought 1.81e-5, sold 1.25x at the 2-min check (2 new wallets) while it spiked to ≈1.67x our entry (3.01e-5) — 2-min check cut a runner. JA −$1.08 (sold 0.69x). Market waking (11 qualifying coins).
- 01:23: quiet Christmas morning (8 qualifying coins, best 3x). No new paper trades (101 · 24 won · $3 −$21.51). 全球我最富 (16 h old) refused 00:14 for GMGN bundlers 2.2–2.6%: from refusal +30 min 1.62x, then 2x by 01:17 — small miss; run was existing holders + experienced wallets.
- 02:22: no paper trades (101 · 24 won · $3 −$21.51). 羊首 6.9x (45 min old, fresh $26.6K) no book signal; 3 copies of 羊首 in the top 5. Refusals 492.
- 03:22: no paper trades since 00:21. Top 3 (爷们 7.8x, MarsCoin 7.5x, 蛋小粉 3.9x) all 30–60 min old, fresh wallets $18–25K, NO book signal. Pattern over 24–25 Dec: ~12 such fresh-wallet runs (美丽, 奶油, 十月, 北信源, 恶绵绵, GALAXYCOIN, 羊首, 爷们, MarsCoin…) never met a book rule — worth a study of which book threshold they miss.
- 04:22: no paper trades since 00:21 (101 · 24 won · $3 −$21.51). STUDY (read-only) — why fresh-wallet climbers get no signal, 爷们 (7.8x 02:24→03:21) in 5-min buckets: only 10–18 wallets per 5 min (both sides), buys $900–2,900 vs sells $750–4,400 → net per 5 min mostly −$500…+$1,500, price +5–50% per bucket; many bot trades (e.g. 241 trades from 17 wallets). Books need in ONE window: momentum5 5+ buyers & +20 SOL-eq (≈$1,140) & +10% within 3–60 s; slow 10+ buyers & ≈$855 net & +10% in 300 s (and slow+early is dropped). A steady 1-h climb by ~12 wallets never concentrates enough buyers+net in one window. toprun's 'fresh $25K' is gross buys over the whole run, not net. Idea (not built): a 15-min 'steady climber' window (e.g. price +50%, net > 0 in ≥2 of 3 five-min buckets) — needs a backtest first. LEMB 9.2x (same pattern), Vault 6.6x slow+early refused.
- 05:23: NEW RULES 103 · 25 won · $3 −$20.69 · $50 −$226.12 · $100 −$444.18. 讨徐檄文 (21.6x, 666 buyers, fresh $34K) paper +$1.08: bought 2.41e-5, sold 1.40x at 05:01 by 20%-off-high fade; it then climbed to 6.37e-5 = 2.64x our entry at 05:2x (now ≈2.2x) — (e) re-buy case. DONOR −$0.26. 4 h top: 讨徐檄文, LEMB 9.2x, 爷们 8.7x, MarsCoin 8.2x (all steady climbers, no signal), Vault 7.2x (slow+early refused, now 1.5x). Refusals 515.
- 06:22: NEW RULES 105 · 25 won · $3 −$21.25 · $50 −$233.05 · $100 −$457.89. 我们 −$0.51: high 2.18x then sold 0.89x (NEW WALLETS fade under buy) — strongest (b) case yet (35% off high ≈1.42x). ETA −$0.05 (22 h old; then 10 holders added $16K → 3.5x, (c) case). 宫百万 (13x, 15 min old, fresh $31K) OPEN: bought 06:18 at 2.11e-5, high 4.79e-5 = 2.26x, 1.59x at 06:25.
- 07:22: NEW RULES 108 · 25 won · $3 −$23.48 · $50 −$267.02 · $100 −$525.26. 宫百万 closed −$0.04 (high 2.33x → sold 1.05x; held by new-wallet hold while it fell). Merry Christmas (0x0eca, 40x) −$2.07: high 2.21x → fell through 65% stop to 0.34x. 头顶一块布 −$0.12 (5-min net $345 vs $350 bar). (b) EVIDENCE (24–25 Dec, rose 2x+ then sold ≤1.05x): 巴拿马计划 2.08→0.97, 我们 2.18→0.89, 宫百万 2.33→1.05, Merry Christmas 2.21→0.34. Selling at 35% off high ≈1.35–1.51x instead → ≈+$7.4 at $3 stake on these 4 (before slippage), ≈+$120 at $50.
- 08:22: NEW RULES 109 · 26 won · $3 −$22.61 · $50 −$251.28 · $100 −$493.70. 美祥善 +$0.87. GMGN-bundler refusals this hour: 典当铺 (8.2x) +30 min 1.20x, GIGGLE 1.64x (best 2.51x), safe 0.63x — avg 1.16x. Bundler-filter tally 24–25 Dec (from refusal, +30 min): 羊羊🉐亿 4.0x, GIGGLE 1.64x, 全球我最富 1.62x, 典当铺 1.20x, 蝴蝶首富2027 1.03x, safe 0.63x, HODL 0.32x → median ≈1.2x: filter is costing a little on these, not clearly saving.
- 09:23: NEW RULES 111 · 28 won · $3 −$20.88 · $50 −$219.87 · $100 −$430.71. HELP +$1.59 (high 1.87x, sold 1.62x) and another HELP +$0.14, 美祥善 +$0.87. CZbunny 11x, 好运常在兔 5.7x, 赵长兔 5.5x ran in their first 0–3 minutes (launch pumps, $23–35K fresh) — before our 5-min minimum age, so 'no signal' is expected there. 4 h: Merry Christmas 163x from launch now 0.66x; 宫百万 17.5x; 典当铺 12x (bundler refusal).
- 10:22: quiet hour, best 5.6x (蝴蝶领头羊, slow+early refused, now 1.7x). One paper trade PQA −$0.08. NEW RULES 112 · 28 won · $3 −$20.96 · $50 −$220.45 · $100 −$431.80. Refusals 555.
- 11:22: NEW RULES 114 · 28 won · $3 −$21.71 · $50 −$230.67 · $100 −$452.10. Shadow (8.4x from launch) paper −$0.13: bought 1.72e-5, sold 1.02x at 2-min check; after sale best 1.34x then fell to 0.49x — 2-min check right here. 大吉羊 −$0.62. Refusals 562.
- 12:22: NEW RULES 117 · 28 won · $3 −$22.89 · $50 −$246.85 · $100 −$484.23. 爷们 (0xe876, 167x from launch) paper OPEN: bought 11:59 at 2.34e-4 (after the 11:5x spike), high 4.42e-4 = 1.89x at 12:10, ≈0.98x at 12:25 (held by new-wallet hold). GMGN BUNDLER FILTER — this hour: 大吉羊 refused 11:41 → +30 min 6.17x (best 7.72x), GIGGLE 2.66x (best 3.49x; we later paper-bought GIGGLE at its 12:0x top, −$0.89), 喜羊羊浪一浪 1.44x, 爷们 0.48x. Tally 24–25 Dec, 11 refusals, +30 min from refusal: 6.17, 4.0, 2.66, 1.64, 1.62, 1.44, 1.20, 1.03, 0.63, 0.48, 0.32 → median 1.44x, 7 of 11 up. Proposed tweak (g): drop the GMGN 3%-bundler rule (or lower it to 1%) — needs owner go.
- 13:23: NEW RULES 121 · 28 won · $3 −$26.32 · $50 −$299.75 · $100 −$589.73. 爷们 (0xe876, 167x) closed 12:42 −$2.03: high 1.89x then fell through the 65% stop to 0.35x (5th rise-then-crash: (b) would have sold ≈1.23x). Other losses 咯咯优学 ×2 (−$0.54, −$0.66), 吉羊羊 −$0.20. 喜羊羊浪一浪 27x: refused 11:59 (slow+early/bundlers) at ≈6.8e-5 and 12:40 (GMGN top 10 6.3%) — now 1.86e-4 ≈2.7x the first refusal; a slow climber on few wallets. Hour top 5 all refused by slow+early or under-5-min. Refusals 592.
- 14:22: NEW RULES 123 · 28 won · $3 −$27.00 · $50 −$308.70 · $100 −$607.47. 鳄小将 −$0.32, ORDI PAD −$0.36 (8 new wallets, needed 10). 币安雪花球 8.1x slow+early refused 13:38 at its top → +30 min 1.01x (right). Refusals 600.
- 15:22: no paper trades (123 · 28 won · $3 −$27.00). Fuku 8.4x (35 min old, fresh $42K) — another steady climber, no book signal. 羊抬头 6.8x signal while under 5 min old. Refusals 604.
- 16:22: MUA +$0.23. NEW RULES 124 · 29 won · $3 −$26.77 · $50 −$303.61 · $100 −$597.21. 我要一杯 6x steady climber (fresh $18.7K), no signal. 大吉羊 bundler-refused again (mc now $82K vs ≈$6–7K at its 11:41 refusal). Refusals 607.
- 17:23: NEW RULES 126 · 29 won · $3 −$29.78 · $50 −$351.77 · $100 −$693.40. FOL −$2.43 (bought at its 17:1x top, 0 new wallets in the 60 s before, fell through 65% stop to 0.23x); Binancians −$0.59 (also 0 new wallets before buy). 4 h top: 我要一杯 11.5x and Fuku 8.4x — steady climbers, no signal; 币安雪花球 11.3x refused (top 10 8%).
- 18:22: NEW RULES 128 · 29 won · $3 −$30.90 · $50 −$367.93 · $100 −$725.53. 币安领头羊 −$0.47, Fuku (0x423d) −$0.65. READ-ONLY CHECK — new wallets in the 60 s before our buy (paperrep, all 139 paper trades): 0–4 → 76 trades, 20 won, −$11.04; 5–9 → 33 trades, 10 won, +$7.54 (best 406%); 10+ → 30 trades, 3 won, −$19.66 (best 78%). 10+ new wallets before buy = we are late (worst band). Candidate tweak (h): buy only with 5–9 new wallets in the 60 s before — in-sample, needs owner go + more data.
- 19:22: dead hour (4 qualifying coins, best 2.6x). No paper trades; totals unchanged (128 · 29 won · $3 −$30.90).
- 20:22: no paper trades (128 · 29 won · $3 −$30.90). 天通苑 10.5x (17.4 h old, returning wallets $12.4K, still at high) and 币安领头羊 3.4x (246 h old, 17 holders adding $4.5K) — older coins run by returning/existing holders, no book signal: (c) cases.
- 21:23: no paper trades since 18:04 (128 · 29 won · $3 −$30.90). EVENING PATTERN (quiet hours): the whole 4-h top 5 were OLDER coins (5–247 h) run slowly by returning/existing holders — 币安领头羊 22x over 3 h (we paper-bought 17:40, sold 0.93x at the fade), 天通苑 10.3x, 星星老师 7.5x, 币圈领头羊 5x (bundler 0% refusal), FUKU 4.5x. Strong (c) evidence; also (g) again (币圈领头羊).
- 22:22: dead hour (2 qualifying coins, best 2.1x). No paper trades; totals unchanged.
- 23:22: dead hour, no trades. 25 Dec DAY: 29 paper trades (99→128), $3 −$20.95 → −$30.90 (−$9.95). Winners: HELP +$1.59, 讨徐檄文 +$1.08, 美祥善 +$0.87. Losers: FOL −$2.43, Merry Christmas −$2.07, 爷们 −$2.03 (all stop-throughs; Merry Christmas & 爷们 first rose ≈1.9–2.2x). Key findings: (b) rise-then-crash ×5, (g) GMGN bundler filter costing, (h) 5–9 new-wallet band, (c) evening older-coin holder runs, steady climbers unsignalled.
- 26 Dec 00:23: no paper trades (128 · 29 won · $3 −$30.90). ALF 11.2x slow+early refused 00:01 near top → +30 min 0.18x (good refusal). PEPE++ 7.8x (19 min old, fresh $21K) no signal. Refusals 623.
- 01:23: 一块富 −$0.16 (32 h old; bought near its 01:08 top with 15 new wallets before buy (10+ band), sold 1.00x). NEW RULES 129 · 29 won · $3 −$31.06 · $50 −$369.44 · $100 −$728.47. 4 h: ALF 11.2x (slow+early refusal right, now 1.0x), PEPE++ 8.6x steady climber fresh $56K no signal, 九羊启泰 5.9x under 5 min.
- 02:22: no paper trades (129 · 29 won · $3 −$31.06). MITNC 6.5x steady climber (fresh $25K) no signal; 九羊启泰 (2nd copy) slow+early refused; 羊村的希望 bundler refusal → +30 min 1.04x (neutral; tally now 12, median ≈1.4x). Refusals 629.
- 03:23: 羊村我最富 −$0.79. NEW RULES 130 · 29 won · $3 −$31.85 · $50 −$381.45 · $100 −$752.43. 许昭 11.5x (1 h old, fresh $18.7K, steady climber) no signal. slow+early refusals ALM 0.28x, 撸子 0.58x at +30 min — both saved money. Refusals 633.
- 04:23: quiet; no paper trades, no refusals this hour (130 · 29 won · $3 −$31.85). Top 4.65x (羊羊得意, fresh $10.9K, no signal).
- 05:24: no paper trades since 02:25 (130 · 29 won · $3 −$31.85). 蝴蝶羊王 8.4x (1.8 h old; 11 existing holders added $11.8K) bundler-refused 04:32 → +30 min 1.10x, kept climbing to 05:12 (bundler tally 13). 4 h: 许昭 11x & MITNC 6.5x steady climbers no signal; 撸子 6.6x slow+early refusal right (0.58x).
- 06:22: 空气币 +$0.57 (94 h old, high 1.68x, sold 1.23x), BNBTAP −$1.12 (bought 06:2x, 0 new wallets in first 2 min, sold 0.69x). NEW RULES 132 · 30 won · $3 −$32.40 · $50 −$388.43 · $100 −$766.23. slow+early refusals VOID 0.45x, 羊0🟰咩0 0.39x at +30 min — both right (window may still be open). Refusals 652.
- 07:22: no paper trades (132 · 30 won · $3 −$32.40). Coin '5' 5.9x slow+early refused, now 1.0x (right). 币安链不打羊 3.3x (181 h old, 19 holders adding $4.1K) no signal — (c). Refusals 658.
- 08:22: BAD HOUR — 6 closes −$5.93, all momentum5/classic copies of a 'Kuzuzangpo' (Bhutan greeting) theme wave: ཀུ་ཟུ་ཟང་པོ −$1.09, Kuzuzangpo (0xc4ad) −$0.90, Kuzuzangpo (0x4e35) −$0.12, ཀུཌུ་ཛང་པོ་ལགས −$1.51, 0x2fddce −$1.76, 0xccdf61 −$0.55. Kuzuzangpo 0x4e35: bought 1.34e-5, 2-min check sold 1.03x at 08:15 (3 new wallets), then ran to 3.94e-5 = 2.94x our entry by 08:2x (11.5x from launch). NEW RULES 138 · 30 won · $3 −$38.33 · $50 −$480.70 · $100 −$950.36. Lesson: theme waves → many copies; we bought 4 copies, the wrong ones mostly.
- 09:24: 咯咯优学 −$0.07, Giggle Learning −$0.77, GMC −$0.42. NEW RULES 141 · 30 won · $3 −$39.59 · $50 −$498.30 · $100 −$985.31. 26 Dec so far (00:00–09:24): 13 trades, 1 won, $3 −$8.69. 福来 7.8x (9 min old, fresh $21K) no signal. 4 h top: Kuzuzangpo 14.3x (our copy sold 1.03x).
- 10:23: 格勒普正念之城 −$1.04, 福来 (0x22c6) −$0.32: bought 5.98e-6, 2-min check sold 0.98x at 09:54 with 9 new wallets (needs 10); it then ran to 2.26e-5 = 3.78x our entry at 10:0x (now ≈1.7x). 9-wallet 2-min cuts so far: GOAT 25 Dec, HELP 25 Dec (+$1.59 anyway), 羊羊得亿 24 Dec, 福来 — candidate: lower the 2-min bar to 8 (needs owner go). NEW RULES 143 · 30 won · $3 −$40.95 · $50 −$518.68 · $100 −$1,025.92. 中国FANS 10x (13 min old, fresh $32K) no signal; BUTT 14.8x under 5 min, now 0.65x.
- 11:22: 蝴蝶领头羊 −$0.39, FREENET −$0.70 (0 new wallets). NEW RULES 145 · 30 won · $3 −$42.03 · $50 −$534.47 · $100 −$1,057.37. AIUNI 128.7x in 5 min (mc $1.24M) — launch pump; slow+early refusal came at 11:22 near its top (+ so far 1.13x). 贾卡羊 9.9x: slow+early refused 11:05 → +30 min 3.38x (best 5.2x) — a real slow+early miss; JAKAR SHEEP (same theme) refused → 0.25x, 羊肉汤 0.67x (saves).
- 12:22: AIUNI +$0.28, 首富人生 +$0.87, 头顶一块布 +$0.08, TAP −$0.83 (high 1.87x then 0.79x — (b) case), 贾卡羊 −$1.01 (9 new wallets, needed 10 — (i)). NEW RULES 150 · 33 won · $3 −$42.65 · $50 −$538.72 · $100 −$1,065.46. BIGGEST (e) CASE YET: GMC — paper-bought 09:15 at 6.06e-6, sold 0.92x (2-min check); 12:00 second wave to 1.246e-4 = 20.6x our entry; re-signal refused 'already bought today'. A re-buy at the 12:0x signal (≈4–5e-5) would have reached ≈2.5–3x.
- 13:24: 5 closes −$2.98 (美祥善 −0.36, 羊年大吉 −1.30, 币安SAFU −0.70, 踏羊起飞 +0.42, MEMOZ −1.04 — bought ~13:00 after its 12:46 48.8x spike, 15 new wallets before buy). NEW RULES 155 · 34 won · $3 −$45.63 · $50 −$583.02 · $100 −$1,153.67. 炫舞银 10.3x steady climber (fresh $28K) no signal. 4 h: AIUNI 149x, MEMOZ 48.8x, 美绵绵 21.8x (under 5 min, then top-10 refusal), GMC 15x ((e) case), BUTT 14.8x (now 0.65x).
- 14:21: PQA −$0.24. NEW RULES 156 · 34 won · $3 −$45.88 · $50 −$586.00 · $100 −$1,159.55. Top: 燃烧王 7.6x (signal under 5 min), 头顶一块布 全球我最富 6x (slow+early refused). Refusals 741.
- 15:22: no closes. Ave人生 (2.8 h old, 14 existing holders added $5.3K) paper OPEN: bought 15:15 at 2.77e-5, high 5.06e-5 = 1.83x, ≈1.70x at 15:25. slow+early refusals this hour avg 0.87x at +30 min (克拉拉 22.5x refused 15:13 → 1.17x so far; OSORDER 13.5x → 0.84x) — the drop is roughly break-even. Totals unchanged (156 · 34 won · $3 −$45.88). Refusals 760.
- 16:22: GOOD HOUR +$3.23 on 5 closes, 4 won: Ave人生 +$1.98 (high 2.26x, sold 1.76x by the 20%-off-high fade), 七 +$0.83 (75 h old), 燃烧王 +$0.40, SHOOK +$0.30, 量子 −$0.28. NEW RULES 161 · 38 won · $3 −$42.64 · $50 −$526.04 · $100 −$1,039.19. Refusals 773.
- 17:24: 量子猫 (0x765c) −$0.51 (0 new wallets before/after buy; coin then ran 10.8x by 17:02 — sold 0.88x at 16:46). NEW RULES 162 · 38 won · $3 −$43.15 · $50 −$533.40 · $100 −$1,053.84. 4 h: SHOOK 16.9x (we sold 1.17x at 16:02; it then ran to its 16:33 top — (e)), 七 12.8x (sold 1.36x, ran on), 克拉拉 22.5x now 0.55x (refusals right).
- 18:21: 'Q' theme wave (QFLAP 21.7x, QLAUNCH 19x, QC, QSHEEP). QLAUNCH +$0.20: bought 1.34e-5, 2-min check sold 1.16x at 17:34 (4 new wallets), then 5.47e-5 = 4.08x our entry at 17:35–39 (then crashed to 0.45x by 17:55). 2-min cuts that then ran today: QLAUNCH 4.1x, 福来 3.8x, Kuzuzangpo 2.9x — 3 cases in one day. QC −$1.16, 理财羊你 −$0.26, QSHEEP +$0.43. NEW RULES 166 · 40 won · $3 −$43.94 · $50 −$541.83 · $100 −$1,070.33. Refusals 805.
- 19:22: Ave首富人生 +$0.08, Ave不打羊 −$0.93. NEW RULES 168 · 41 won · $3 −$44.79 · $50 −$553.74 · $100 −$1,094.02. GMC third wave: mc $299K at 19:16 (≈2.8e-4 by the mc ratio to its 12:15 high) ≈ 47x our 09:15 entry; 25 existing holders adding $12.5K; refused 'already bought today' again — (e)+(c). SCIHUB 6.9x slow+early refused.
- 20:22: no paper trades (168 · 41 won · $3 −$44.79). ⚠ GMC (0xdbef02ee) — paper-bought 09:15 at 6.06e-6, sold 0.92x by the 2-min check (3 new wallets). Price since: 12:15 1.25e-4 (20.6x), 20:15 high 1.083e-3 = ≈179x our entry, 20:25 8.39e-4 (≈138x). Market cap ≈$1.08M. Run driven by existing holders (28 holders added $29K this hour). Re-signals refused 'already bought 1 times today' all day. (Ignore one bad 1.556e+2 print at 19:25.) Strongest case for (e) and (c); a held $3 would be ≈$400+ on paper.
- 21:24: AVE不打烊 −$0.39, GOAT −$0.09, BIBI −$0.39 (9 new wallets). NEW RULES 171 · 41 won · $3 −$45.67 · $50 −$564.91 · $100 −$1,116.14. GMC 21:25 7.14e-4 ≈118x our entry (high 1.083e-3 ≈179x at 20:15). 空气币 5.6x (109 h old; we won +$0.57 on it 05:52) refused 'already bought today' — another (e)+(c) case. 4 h: QFLAP 21.7x, QLAUNCH 19x, GMC 17.9x, 七 15x, RIPYARD 13x.
- 22:22: 'HELP' wave: HELP (0xa250, 38 h old) −$0.10 (sold 1.03x 21:57, coin later 3.4x), HELP (0x02a4, 18.9x from launch) −$1.17 — bought late (~22:17), sold 0.65x on 5-min net check. NEW RULES 173 · 41 won · $3 −$46.94 · $50 −$583.91 · $100 −$1,153.99. GMC mc $875K (≈1.0x hour; still ≈100x+ our entry).
- 23:22: quiet, no trades. 26 Dec DAY: 45 paper trades (128→173), 12 won, $3 −$30.90 → −$46.94 (−$16.04). Best: Ave人生 +$1.98, 首富人生 +$0.87, 七 +$0.83. Worst: Kuzuzangpo theme wave 08:xx −$5.93 (6 trades), 0x2fddce −$1.76, ཀུཌུ −$1.51. Biggest missed: GMC ≈179x our entry (re-buy blocked by once-per-day), QLAUNCH 4.1x / 福来 3.8x / Kuzuzangpo 2.9x after 2-min-check sales. Running total since 21 Dec: 173 trades, 41 won, $3 −$46.94.
- 27 Dec 00:22: quiet, no trades (173 · 41 won · $3 −$46.94). 飞花令 3.5x (3.5 h old, 13 existing holders $8.5K) no signal — (c). GMC not in top 5; no re-buy.
- 01:23: 4 closes −$1.89: 羚牛 −0.41, MAI −0.15, GMC −0.09 (re-bought after 00:00 day reset, sold 1.02x), Takin (0xa86f, 13x from launch) −$1.24 (bought late, high 1.3x, sold 0.63x at fade). NEW RULES 177 · 41 won · $3 −$48.84 · $50 −$611.01 · $100 −$1,207.89. 4 h: HELP 18.9x, Takin 13x, FSD 5.5x, GOAT 4.8x (under 5 min), AVE时代 3.9x.
- 02:22: 3 small losses (0xccdf61 −0.21, HELP −0.22, 美祥善 −0.41). NEW RULES 180 · 41 won · $3 −$49.68 · $50 −$621.76 · $100 −$1,229.14. TPC 50x (1.1 h old) refused for 5% tax — now 2.0x. mao 7x (15 min old, fresh $16.9K) no signal. 27 Dec so far: 7 trades, 0 won, $3 −$2.73.
- 03:22: 蝴蝶首富2027 −$0.28, RIPYARD +$0.57 (high 1.61x), 头顶一块布 +$0.08. NEW RULES 183 · 43 won · $3 −$49.31 · $50 −$611.26 · $100 −$1,207.88. TPC (a 2nd copy, 0x4186) 11.3x refused for 5% tax again. 27 Dec so far: 10 trades, 2 won, $3 −$2.36.
- 27 Dec 04:22 UK: top 仙气(26m) 17.9x caught late momentum5+early (entry 3.36e-5, coin already ~12x from launch low; high 1.45x, sold 0.59x −$1.31); old 仙气(19.8h, holders adding $11.6K) slow sold 1.99x +$2.65, then reached 5.65e-5 = 6.0x our entry at 04:15 → (b)/(c); FSD 11.4x refused top10 10.7%; GMC(new) 11x refused bundlers 2.4% (trap 74%); Bhutanese 10.2x under-age. Totals 190 trades 45 won $3 −48.94 $50 −596.96 $100 −1178.68; 27 Dec 17 trades 4 won $3 −1.99. Refusals 873. Feed ok behind 1.
- 27 Dec 05:22 UK: top Bhutanese 24.8x — paper bought 04:45 at 22.6 min old (6.95e-5, already ~23x from launch), high after only 1.02x, sold 0.88x −$0.51 (net-buying exit right; now 0.92x of entry); TakinCoin 7.2x refused slow+early dropped (fresh wallets $25.7K); TPC(new) 5.8x under-age, dev/snipers hold 58–60%; AVE能飞 4.8x, BI 4.6x under-age (BI back to 0.97x). 4h: TPC(old) 50x 01:31 refused tax 5% (now 1.31x); FSD 21.5x refused top10 7.4%, now 0.52x. Totals 193 trades 45 won $3 −49.78 $50 −607.67 $100 −1199.89; 27 Dec 20 trades 4 won $3 −2.83. Refusals 912. Feed ok behind 0.
- 27 Dec 06:22 UK: top QEYPAD (12.6h old) 43.7x in 2 min 05:56–05:58; slow paper buy came 06:09 at 8.08e-5 (≈0.6x of the peak, after the run), high 1.00x, sold 0.92x −$0.37; coin now 0.48x of our entry (exit saved money). BabyGrok 4.95x no signal (24 fresh wallets $29K in ~1 min, only 32 buyers). QLAUNCH 3.5x again refused GMGN bundlers 0.1% — 12 existing holders adding → (g)/(c). 克拉拉 2.8x refused bundlers 0% then 0.30x; KASH 2.8x no signal, now 0.92x. Totals 196 trades 45 won $3 −51.00 $50 −624.73 $100 −1233.79; 27 Dec 23 trades 4 won $3 −4.05. Refusals 930. Feed ok behind 0.
- 27 Dec 07:22 UK: top 量子狗 (38 min) 151x from launch, $405K mc, 23 fresh wallets $42K — refused 06:48 GMGN top10 12.0% (needs 14%); from the refusal price best 8.05x in 30 min, +30 min 6.60x (refstudy) → top-10 rule cost a big one (FSD earlier: same rule, crashed). 量子 theme wave: 量子猫 10.9x bought, sold 1.02x at 2-min check (5 new wallets) −$0.14; 量子羊 7.3x bought, sold 1.09x (6 new) +$0.07 → (i). 瑞羊开泰 78x single print then 0.18x: paper buy hit 0.00x, stop −$3.05 (whole stake). 七 7x refused slow+early dropped, now 1.44x. Totals 204 trades 47 won $3 −55.31 $50 −687.40 $100 −1358.53; 27 Dec 31 trades 6 won $3 −8.36. Refusals 996. Feed ok behind 1.
- 27 Dec 08:22 UK: Gho (4h old, 6 existing holders added $14.4K) momentum5 bought, high 4.61x, sold 2.88x +$5.19 (fell 35%). POPCZ 31x refused top10 13.5% at 08:19 — after its 08:15 peak, best 1.12x, +30m 0.59x (no miss). 量子蝴蝶 15x refused bundlers 1.4% with 5 existing holders adding $13.8K → (g)/(c); 蝴蝶首富共建 6.2x refused bundlers 1.1%. TAOTAO 8.5x still open. 量子狗 follow-up: from refusal price (≈5.1e-5) high ≈6.85e-4 at 07:35 = ≈13.5x, now ≈9.0x. Top-10 rule check (refstudy top 48h): 17 refused coins, best30 ≥2x 4/17, +30m median 0.86x, average 1.26x — rule mostly refuses losers; 量子狗 is the exception → no case to drop it yet. Totals 207 trades 48 won $3 −50.87 $50 −609.31 $100 −1202.08; 27 Dec 34 trades 7 won $3 −3.92. Refusals 1069. Feed ok behind 0.
- 27 Dec 09:22 UK: 喜羊羊 648x (4 min old, single minute, bundlers 92.6%, snipers 93.6%) — launch bundle, refused under-age, not tradeable. 羊泰民安 83x and OI 55x single-print spikes, now 0.16x / 0.61x. Kuzuzangpo (39 min) momentum5+early bought 08:49 at 1.285e-5, sold 1.44x at the 2-min check (only 3 new wallets) +$1.07; coin peaked 9.21e-5 at ~09:05 = 7.2x our entry, now 5.9x — lowering the bar to 8 (i) would NOT have saved it (3 new). ZCQ 14x refused slow+early dropped, now 0.91x. TAOTAO (classic+early) still open ~82 min: signal 4.97e-5, high 1.37e-4 ≈2.75x, now ≈1.5x — new-wallet hold kept it; below the 3x trail → (b). 4h: 量子狗 300x from launch, $803K mc, fresh wallets $101K, ≈9x from our refusal price. Totals 211 trades 50 won $3 −50.75 $50 −602.48 $100 −1188.11; 27 Dec 38 trades 9 won $3 −3.80. Refusals 1100. Feed ok behind 0.
- 27 Dec 10:22 UK: 龙头 (32 min) 12.8x, 26 fresh wallets $24K — refused 09:55 slow+early dropped; from refusal best 3.65x, +30m 3.13x (miss). GCity 8.5x (3 min, bundlers 36%) under-age then slow+early refusal 10:24 at 1.31x. rachu 4.75x slow bought, sold 0.99x −$0.04 (coin since 1.70x of start). GhostZ 4.7x, PQLaunch 3.5x under-age. TAOTAO closed 09:31 +$1.35 (sold ≈1.45x, high 2.75x) — (b) selling at 35% off the high would have been ≈1.79x ≈ +$2.4. Totals 213 trades 51 won $3 −49.44 $50 −578.31 $100 −1139.60; 27 Dec 40 trades 10 won $3 −2.49. Refusals 1117. Feed ok behind 0.
- 27 Dec 11:22 UK: 牧羊人 29x refused bundlers 1.9% — dev holds 74%, snipers 76%, fresh 76% (concentrated, likely trap; not measured). 龙头 slow bought at 3.13e-5, high 2.39x, sold 1.61x at 10:48 +$1.63; then 13 existing holders added $11K and it reached 1.60e-4 at 11:10 = 5.1x our entry, now 3.5x → (c)+(e) once-per-day stops a re-buy. 龙的传人 3.8x refused slow+early dropped; slerf 3.5x (now 1.01x), 支付宝人生 3x under-age. Totals 214 trades 52 won $3 −47.81 $50 −549.95 $100 −1082.78; 27 Dec 41 trades 11 won $3 −0.86. Refusals 1138. Feed ok behind 1.
- 27 Dec 12:22 UK: 羊 (sheep) theme wave. 币安不打羊 10.8x: bought 8.31e-6, sold 1.04x at 2-min check (5 new wallets) −$0.07; then 161 wallets / $15.7K came in at 12:15 → 3.6x our entry, now 2.8x (bar 8 would not have saved it). 羊羊得亿 (×2 coins, 10.6x and 10.0x) and 你放羊过来吧 10x: NO signal — only 35–39 buyers each, 24–26 fresh wallets putting in $16–23K, all still at their highs → steady-climber gap again (no book window met). 不丹传奇 7x refused slow+early (trap 51%). Losses: 领头羊 stop −$2.27, ave领头羊 −$0.83, 0x7f4f57 −$0.68. Totals 219 trades 52 won $3 −51.93 $50 −612.92 $100 −1208.38; 27 Dec 46 trades 11 won $3 −4.98. Refusals 1143. Feed ok behind 0.
