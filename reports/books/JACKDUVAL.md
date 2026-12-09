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
