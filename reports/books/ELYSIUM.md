# Elysium research (owner's go 2 Dec 2026 15:13 UK) — read-only, separate from the Solana bot
Tool: reports/books/tools/elys_probe.mjs (jobs ely1515, ely1528, ely1533 on older-data jobs/).

## Sources (measured from the droplet, 2 Dec 15:15–15:28 UTC)
- Public RPC https://rpc.elysium.kinetiq.xyz: works, ~1,550 requests in 5.7 min, no errors; chain 99901; block time 0.101 s.
- Explorer API: https://elysium.kinetiq.xyz/api (Etherscan-style JSON) works; /api/v2 gave 429; no other host found.
- GMGN OpenAPI /v1/token/info answers with chain="elysium" (free key). Fields: launchpad, launchpad_status, launchpad_progress,
  holder_count, liquidity, price, stat{top_10_holder_rate, fresh_wallet_rate, top_bundler_trader_percentage, …},
  wallet_tags_stat{sniper_wallets, fresh_wallets, bundler_wallets, rat_trader_wallets, smart_wallets, …}, dev{creator, ath_token_info…}.

## Launches (last 50,000 blocks ≈ 84 min to 15:22 UTC): 1,269 tokens = 905/hour
| launcher | GMGN name | tokens | per hour |
|---|---|---|---|
| 0x38d3ef3a06d18fa3286fb5deafe611be725fcd15 | montra | 1,064 | 758.5 |
| 0x9c73d179b2911e89a4edc47cfd78765990bc6761 | eleos | 73 | 52.0 |
| 0xccf663efbe8a58e60a4855f0b44d5a48d1ed29af | (none; vanity addresses …777, many "FAIL") | 29 | 20.7 |
| 0x63f6a8a8d0257c0363251a50cde8a8b1046e4d19 | ascend | 22 | 15.7 |
| 0xb3ff8ab07f055530aebbae8d73e03d12e6e49d94 | montra (second Montra contract; addresses …0001) | 5 | 3.6 |
Elysian NOT yet identified (not among the named ones). Many copycat tickers (10 tokens called BOZO in 100 min).

## BOZO 0xdabf8c4fc070124e5694a94b41cac85831c1c435 (Montra; created ~14:27 UTC; GMGN ATH mc $162.5K)
| reading | GMGN website (owner screenshot 15:10) | GMGN API (15:28) | ours from the chain (15:22) |
|---|---|---|---|
| holders | 831 | 23 | 512 |
| top 10 | 20.49% | 0.13% | 7.26% wallets only (pool/PoolManager 76.55% excluded) |
| snipers | 4/70 | sniper_wallets 2 | 1 wallet ≤ 1 s, 2 ≤ 3 s |
| bundler | 0% | 0 | 11 blocks with 3+ wallets first-buying together (one of 10 wallets at +94 s) |
| fresh | — | fresh_wallets 8, rate 0 | 0 of first 30 (nonce ≤ 3 — weak proxy) |
| price / liquidity | $86.8K mc, $26.3K liq | price 2.8e-6 USD (≈ $2.8K mc), liquidity 7.7 | — |
FINDING: the GMGN API answer for this coin looks STALE (holders 23, mc ≈ $2.8K, launchpad progress 1 while the website showed 831
holders and $86.8K). GMGN's bundler figure is 0 while the chain shows coordinated same-block buying. Not safe to gate on GMGN's
Elysium API readings until re-checked; our own on-chain readings (holders, top 10, early buyers, same-block groups) work.

## Montra on-chain layout (job elt1534, BOZO) — 2 Dec 15:35 UK
- Montra coin = Uniswap V4 pool on PoolManager 0xe2e1…23f1, currency0 = native HYPE, currency1 = token, hook 0x6b12…f8ec (dynamic-fee flag, tick spacing 200). Supply 1e9.
- V4 Swap amount0 < 0 = buy (trader pays HYPE), > 0 = sell. Market cap (HYPE) = 1e9 / (sqrtPriceX96/2^96)^2. Start ≈ 42.3 HYPE (≈ $2.8K at HYPE $66).
- Hook event 0x15730ea8… data = [isBuy, amount, fee, share]; share = 40% of fee. Fee is DYNAMIC: EGG 1.0% of volume, EQUATOR 2.0%, small coins up to ~3% (Axiom shows "Tax 1%" on EGG).
- Creator can buy in the launch transaction (BOZO 32% for 19.8 HYPE; EGG 75.1% for 127.8 HYPE).

## First Montra scan (job mts1545: launches 14:18–15:19 UK, followed to 15:39) — HYPE $66
- 728 Montra launches in the hour. 80% got NO buy after the creator in 20 min. Peak ≥$20K: 3 (0.4%); ≥$100K: 2 (0.3%).
- All Montra volume $494K/h; launchpad fees $7.8K/h (1.6% of volume — dynamic fee).
- v1 counted the creator's own launch buy in the peak (it alone lifts many coins to $5–20K at minute 0); v2 ignores it.
- EGG 0xcb0b…b6b5 (15:19:02): creator bought 75.1% for $8.5K in the launch tx and held 3.7% at 1 min. Looks: 1m $53K/45 holders/top10 37%; 5m $80K/105/31.5%/vol $74K/fees $744; 10m $177K/267/12.8%; 15m $196K/326/12.5%; peak $216K at 13.0 min; 20m $169K/316/12.7%, vol $213K, fees $2.1K. Snipers ≤1s 1, ≤3s 3, ≤10s 6.
  - REFEREE: Axiom at 20 min: 323 holders, top10 12.68%, ATH $216K → ours 316 / 12.7% / $216.1K. GMGN API now 354 holders, top10 12.6% (fresh this time). GMGN total_fee 2.15, trade_fee 1.88 — HYPE? Our trader gas in the first 300 tx = 0.358 HYPE, so GMGN "fees" is probably trader gas (unproven).
- EQUATOR 0x3fa2…4cc3 (14:44): 55 wallets bought within 1 s (2 same-block groups, 58 wallets), $117K at 1.3 min, $2.8K by 5 min, 6 holders left — bundled pump-and-dump. GMGN API: 8 holders, snipers 0 (misses it).
- PONZI 0x7bb6…f12f (15:00): $13.5K at 1.3 min, slow, $22K at 35 min; 10 same-block groups.

## Second Montra scan (job mts1550, v2: launches 12:24–14:26 UK, followed to 15:46) — HYPE $66
- 1,410 launches (705/h); 77% no buy after the creator. Peak (creator's launch buy excluded): ≥$20K 18 (1.3%), ≥$50K 4 (0.3%), ≥$100K 1 (BOZO). Volume $1.59M, launchpad fees $30.4K (1.9%).
- Fee tiers per coin are exactly 1%, 2% or 3% of volume (e.g. SLVR/PERRIX/GEM/AETHER/KICK 3%; PROOF/CHRB/ZNODES/GATE 2%; BOZO/ZOMO/RAT/USA 1%) — probably chosen at launch (unproven).
- BOZO 0xdabf…c435 (14:13): creator 31.9% for $1.3K, sold all by 5 min. 1m $10.7K/18 holders/top10 47%; 5m $28.2K/96/31.5%; 10m $42.3K/153/27.4%; 15m $47.3K/194/26.7%; 20m $75.7K/251/26.7%, vol $36K, fees $366; $100K at 20.8 min, peak $161.6K at 33.5 min (GMGN ath_mc $162.5K). 10 same-block groups (34 wallets).
- PATTERN A "bundle farm" (8 of the 18 $20K+ coins: USA, BOZO#2 0x736b, PERRIX, GEM, CHRB, PlayDUG, AETHER, RAT 0xbd69 variant): 20–131 same-block groups (38–599 wallets) in the first 5 min, 75–100 holders already at 1 min, top10 only ~10%, peak $23–48K at 1.5–5.5 min, then holders 0–6 and $2.8K by 10 min. Buyers ≈150–190, sells ≈ buys. => many same-block groups + instant 75+ holders = dump within 10 min.
- PATTERN B real growth (BOZO, ZOMO, CASHCAT, PROOF): holders rise steadily every look (BOZO 18→96→153→194→251), buys > sells, few same-block groups, creator sold out early, top10 25–40% falling slowly.
- Same creator 0xc3e8…fa64 launched both RAT coins (13:00 and 13:08).
- GMGN API freshness is inconsistent: EGG fresh (354 holders) but BOZO stale again (22 holders vs ~500). GMGN total_fee BOZO 0.40 / EGG 2.15 — unit still unproven.

## Wallet check (job mw1610, 16:22 UK): first 30 buyers + top 15 holders of 5 runners and 8 rugs
- Explorer answered for all 400 wallets, no rate limits (800 calls in 13 min) — the explorer API works for wallet history.
- FRESH: EQUATOR (bundled pump-and-dump) 30/30 first buyers under 1 h old — clear. EGG 13/30 under 1 h. All other coins 0–4 of 30 (CASHCAT 28/30 under 24 h). The 6 bundle-farm coins (USA, PERRIX, GEM, CHRB, AETHER, BOZO#2): 0–1 fresh, 0 insiders, 0 linked — their ~150 buyers are OLD wallets, not linked by any direct funding we can see.
- CREATORS of the farm coins: 5 of 6 were 32.5–33.8 h old with 55–74 transactions (= serial launchers, likely one operator). Runner creators: EGG 0 min/4 tx, BOZO 6 min/6 tx, ZOMO 14 min/20 tx, CASHCAT 0 min/5 tx; PROOF 25 days/37 tx. => creator's history (how many launches before) is a strong candidate filter.
- BRIDGE: many wallets are funded from an address = their OWN address + 0x1111…1111 (Arbitrum-style L1→L2 alias): self-deposits from the parent chain, not a link to anyone. Verified on 6 creators (incl. PROOF). Wallets funded by the same parent-chain wallet would share one alias — that IS a real link.
- Many top holders show nonce 1 yet trade many times (trades sent by a platform/relayer for them) — "few transactions" is NOT a usable fresh test on Elysium; wallet age is.
- vs Axiom on EGG: dev holding 1.0% = Axiom "Dev H. 1%" (creator 0xaaaaf8…9693 = Axiom's DA). Our linked 0% vs Axiom "phishing" 24.6% and fresh 2% of supply vs 56.6% — Axiom's definitions differ (unpublished); not comparable yet.

## Recorder, first readings (new chat took over 2 Dec 16:32 UK)
- Dump md1625 (16:23 UK, 3 min after start, ~33 min of chain): 529 launches, 39 reached $5K, 5 reached $20K (0.9%), 1 $50K, 0 $100K, 2 rugged. Coins: ROVE#1 0x1f62 (15:48, $20K at 8.5 min, peak $30.1K, rugged), SPH800 (16:00, 90 s, peak $31.7K), ROVE#2 0xbfa9 (16:04, 5.1 min, $50K at 12.6 min, peak $80.9K at dump), OFR (16:07, 12 s, peak $40.8K, fee 3%), TSRA 0xd798 (16:11, 2.3 min, peak $41.7K, rugged 16:22).
- ROVE#1 at $20K: 84 holders, top10 25.1%, 0 snipers, 0 same-block bundles, 51/51 checked wallets under 1 h old holding 48% — rugged. => zero bundles does NOT mean safe; fresh-wallet share flagged it. ROVE#1 and ROVE#2: identical creator buy 13.86 HYPE from different creator wallets (same operator? unproven).
- BUG (code read, not yet fixed — waiting for owner's go): minute looks (1/5/10/15/20) are written by wall clock, not by how far the chain has been read, so during catch-up after a start they come from a half-loaded event list. SPH800 looks 5–20 identical (169/288) vs total 459/605; ROVE#1 looks 10–20 frozen. Treat those looks as invalid. $20K snapshots are not affected (taken at the crossing block).
- THIN COINS (owner's page 16:37 UK): BOP 0xbcdd…0001 "RUNNER" and LAST20 0x3cb5 "RUGGED" crossed $20K in 0–1 s on ONE buy of $33 / $20 (fee column >200%). Not real $20K coins; they pollute the counts and medians (page said 9 coins / 2 runners / 4 rugs; real 7 / 1 / 3). Proposed: exclude coins with under $1,000 volume at the $20K moment — waiting for owner's decision.
- AUTO-UPDATE not confirmed working: at 16:37 the page still lacked the Axiom link pushed 16:28 and its "Saved Ns ago" counted from the 16:20 start (old code showed time since start when no restart had happened). To check by job after the next montra/ push.
- Page change (owner's go 16:41 UK): ATH and now (with % off ATH) moved beside status, colours, "highest ATH" card, median ATH column; "Saved" now shows the real last save.
- AUTO-UPDATE cause found (job ely1650, 16:48 UK): root's crontab had NO montra line and update.log did not exist — install.sh's cron step never ran its echo (empty crontab → grep exits 1 → set -e ended the bracket). The recorder was restarted by hand at 16:47:47 (owner's paste) and now runs the page change. Fix (owner 16:47 UK "self-automate, no cut and paste"): install.sh corrected; update.sh now keeps the live commit in /root/montra-data/live.txt and retries a failed restart; one-off job ely1652 (montra_cron_fix.mjs — the only job tool that is not read-only) adds the cron line.
- 16:45 UK dump (ely1648): 11 coins at $20K. ROVE#2 0xbfa9 reached $100K at 16:28:42, peak $106.8K at 16:31, $36.8K at 16:42. At $20K: ROVE#2 47/48 wallets under 1 h holding 47.1% (runner) vs ROVE#1 51/51 holding 48.0% (rugged) => fresh-wallet share alone does not separate them (n=2). TSRA 0xd798 rugged 16:22, TSRA 0xee6e rugged 16:34. BOP: peak $122K 28 s after launch on thin volume, back under $4K 16:40.
- AUTO-UPDATE CONFIRMED 16:50:02 UK (job ely1651b): cron fired by itself, update.log "updated to cbe970e, restarted", pm2 montra up since 16:50:02. From now a push to montra/ on older-coins is live within 5 minutes with no paste. (One extra restart expected at 16:55 while live.txt is first written.)
- 16:58 UK owner: Axiom link opens Axiom but no chart (blank) => the guessed format axiom.trade/meme/<token>?chain=elysium is WRONG; correct format still unknown (web search found nothing) — asked the owner to paste one working Axiom address from his open tabs. Contract on the page now copies on tap (hidden-textbox copy, since the page is plain http); explorer moved to a small arrow beside it.

## Outside code review of the recorder (owner pasted it 17:41 UK 2 Dec) — checked against the code and the 17:38 dump (job ely1738)
- CONFIRMED, most serious — restarts freeze outcomes: the recorder restarts 30 min back and keeps no coin list, so any coin launched >30 min before a restart stops updating (now, peak, rug, $50K/$100K). Dump 17:38: 9 of 22 coins FROZEN (last updated 16:47:36 / 16:54:43 / 16:59:32 = the restarts of today's deploys): ROVE#1, SPH800#1, ROVE#2, OFR, TSRA x2, OMBR, LAST20, BOP. Their "now"/peak/rug are not to be trusted after those times. => NO more montra/ deploys until the recorder is restart-safe.
- CONFIRMED: (1) $20K/$50K snapshot replays the WHOLE crossing block, so it can include buys/sells after the crossing transaction (worst on same-block-bundle coins). (15) times come from an average block speed, not the block's own timestamp — launch time and "time to $20K" drift (SPH800#1: 90 s vs 100 s vs 1.7 m in three readings). (16) event list dropped after 2 h, so a coin first reaching $20K/$50K later gets no snapshot; tracking ends at 24 h (hot) / 6 h (never reached $5K). (17) RUNNER label hides a later collapse (BOP, HV); "$50K–100K" and "Rugged" groups overlap. (14) "fee" = fees incl. the launch transaction ÷ volume excl. it — explains 213%/246% on BOP/LAST20 and 1.1%/3.1% elsewhere. (2) USD uses the latest HYPE price (moved 0.3% today — small now, grows over days). (9) failed explorer lookups count as "not fresh" (explorerOk was 100% on every snapshot so far).
- NOT correct / overstated for this code: (4) no poll/work race — a range's swaps and transfers are applied in one synchronous pass before any wait; (5) no double-apply on retry — lastBlock is set in the same synchronous pass; (6) market-cap formula WAS checked against Axiom/GMGN on EGG and BOZO (above); memory measured 106–115 MB; (13) Number precision is irrelevant at 0.1% display; (18) RPC range shrink irrelevant on this RPC (0 errors in 3,652 calls). Reorg handling, raw-log storage: not worth it for this research stage.
- New in the 17:38 dump (22 coins at $20K): HELIOS (16:41) peak $260.8K, $230.7K at 17:38 — biggest so far; HV (16:46) peak $183.6K then back under $4K; Stepwell 0x0ddb (17:20) $20K at 9.3 min, 19 linked wallets holding 31.5% (15 from one funder), peak $36.2K.
- Proposed fix order (waiting for owner's go): A restart-safe (save coin list + resume from last block); B snapshot cut at the crossing transaction + real block timestamps + re-read events for late crossings + minute-looks fix; C outcome fields/labels, fee label, unknown≠zero, HYPE price stored at the crossing; thin-coin exclusion.

## Recorder v2 deployed (owner 17:43 UK 2 Dec: "improve this code as you see fit, deploy the improvements")
- A restart-safe: every followed coin + its running totals + the last block are saved in /root/montra-data/pools.json every 30 s and on shutdown; a restart resumes at that block. First start of v2 reads back to the oldest recorded coin (max 4 h) and rebuilds the 9 frozen coins. Followed for: never $5K 6 h · $5K 24 h · recorded ($20K) coins 7 days.
- B snapshot accuracy: snapshot stops after the crossing TRANSACTION (field cutAtTx true; snapshots without it are the old whole-block kind); times from real block timestamps (launch block read once; time-to-$20K from the two blocks' own timestamps, block count when under 20 s); a coin whose event list was dropped is re-read when it crosses later; minute looks written by chain time (looksOk true = valid; old looks without it are not to be used).
- C labels: RUGGED shown even after $100K ("after $100K"); four groups that do not overlap; thin coins (< $1K volume at the $20K moment) left out of counts and medians, own tab; cards counted from the coins themselves; fee = fees ÷ volume with the launch transaction left out ("fee rate"); failed explorer lookups = unknown (wallets.checked = wallets actually read, wallets.sampled = wallets looked at); ATH dollars at the HYPE price of that moment (peakH kept); each snapshot stores hype, mcH, lateS (seconds between the moment and the wallet checks).
- Tested before deploy on a simulated chain (3 scripted coins, one restart): crossing-block later buys/sells excluded (5 holders, $21,120, 4 buys — not 6 / $13,200), counts not doubled across the restart (8/1), late crossing after restart snapshotted, rebuild of a pre-seeded frozen record, one always-failing wallet counted as unknown (checked 3 of 4). NOT testable there: real Montra data shapes — to verify by dump after deploy.
- NOT done (judged not worth it now): reorg handling, raw-log storage, BigInt balances, ABI checks at start. Still open: the HYPE price used for crossings during a rebuild is the current one; creator = sender of the launch transaction; "buyers" = wallets receiving tokens from the pool; wallet age reads only the first 25 transactions (enough for first activity, not for counts).
- v2 live 17:55:02 UK (jobs ely1756 / ely1806 / ely1808d): first start read back 131 min and rebuilt everything — by 18:07 lag 0, 0 RPC errors, 155–162 MB, 2,056 coins followed (135 hot), all 27 recorded coins updating again (9 had been frozen), minute looks rebuilt for all (looksOk). Launch times corrected by real block timestamps: ROVE#1 15:51:39 (v1 estimate 15:48:35 — 3 min out), SPH800#1 16:00:30. Block speed is NOT a steady 0.1 s, so block-count windows (snipers 1/3/10 s, 5-min bundle window, minute looks) are approximate (~10%).
- EXPLORER FINDING (job ely1809x): the explorer often answers HTTP 502 "server too busy, try again later" or "Too many calls at once". v1 counted a wallet as read when only ONE of its two lookups worked, so v1 snapshots can UNDERSTATE fresh / linked wallets (a failed lookup looked like "old wallet, no funder"). v2 at first counted these as unknown (ORDISIUM#1 30 of 54 read, ZELOS 34 of 51) — changed 18:10 to retry busy answers. Compare fresh/linked figures only between snapshots with a similar checked ÷ sampled.
- MISTAKE 18:10 UK: pushed a recorder line with a syntax error (a comment swallowed the catch; the commit ran although the syntax check had failed). Corrected 11 s later, before the 18:15 deploy; nothing broken went live. From now the push command stops if the syntax check fails.

## First pattern look (job ely1821a, 18:21 UK 2 Dec) — 25 real coins at $20K in ~2.6 h (2 thin left out). PRELIMINARY, small sample; 21 of 25 snapshots are v1.
- Outcome: 15 of 25 rugged (60%); 4 reached $50K (ROVE#2, HELIOS, HV, BRANCH#1), 3 reached $100K (ROVE#2, HELIOS, HV). Bought at $20K and held to 18:21: average 0.68x before fees. After $20K the later ATH was ≥1.5x on 17 of 25, ≥2x on 11, ≥3x on 4 (HELIOS 13.0x, HV 9.2x then rug, ROVE#2 5.4x, BRANCH#1 3.1x then rug). Bought at $50K (n=4): later ATH 2.1x, 5.2x, 3.7x (rug), 1.2x (rug).
- SPEED splits the group: $20K reached in under 7 min = 19 coins, 15 rugged (79%), and ALL four ≥3x coins are here. $20K reached after 9+ min = 6 coins (PLATOMUS, OMBR, KIMCHI, Stepwell, LABS, ORDISIUM#1), 0 rugged, but best later gain only 1.8x. => slow coins survive but have not run; the runners and the rugs both come from the fast group.
- Rugs are abrupt: median 7.4 min after the $20K moment (0.7–31 min); looks go from 100–200 holders to 1–5 between two looks (TSRA#1 144h→4h, HV 398h→4h).
- Bundle farms: 10+ same-block groups = 6 coins, 4 rugged, 2 alive but −65% or worse, best later gain 2.5x, none ≥3x. With 17+ groups and 93%+ fresh (SPH800#2, LIEN, ORDISIUM#2, ZELOS): 4 of 4 rugged in 3–10 min; creators 2–3 h old with 16–24 tx.
- Fresh ≥89% (8 coins): 7 rugged, 1 runner (ROVE#2). Creator launch buy ≥20 HYPE (8 coins): 7 rugged (TSRA x3, BRANCH x2, ZENITH x2), 1 = HELIOS, the best coin. Repeat tickers (7 second/third launches): 6 rugged, 1 runner (ROVE#2). => no single $20K filter keeps both runners and drops the rugs.
- HELIOS (16:41): $20K at 2.9 min with 21 holders, top10 58%, creator buy 35 HYPE, creator 25 h old/3 tx, fresh 5%, 3 bundles; looks 5m $21K · 10m $26K · 15m $49K · 20m $57K; $50K at 13.7 min, $100K at 25.4 min, ATH $261K at 59.7 min, $141K at 18:21. Its $20K snapshot looks like the TSRA-type rugs (concentrated, big creator buy).
- GAP: the recorder keeps no price path after the looks, so "holds above / dips and recovers / stop-loss" rules cannot be tested. Proposed (waiting for go): store a price track per recorded coin (high/low/last every 10 s, 2 h) and simulate paper cards from the tracks — C20 baseline, C50, SLOW20, DIP50 (pullback ≥25% then new ATH), C20 without 10+ bundle groups.
