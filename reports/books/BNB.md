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
