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
