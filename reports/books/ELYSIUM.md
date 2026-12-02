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
