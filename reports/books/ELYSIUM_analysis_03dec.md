# ELYSIUM — full analysis of the paper cards, 2 Dec 19:15 → 3 Dec 16:37 UK (21.4 h)

Data: jobs elp031630 / elc031630a,b (export), els031637 (simulation over the saved trade tracks). 48 coins crossed $20K in the window
(47 with complete records; 2.2 an hour), 212 paper positions, 63,399 trades in the tracks. All results are PAPER, 1 HYPE a buy, fills
1 s after the signal at the pool price of that moment, coin's own fee each way. EXPLORATORY: 47 coins, one day.

## 1. What the live cards did
| card | exit | buys | in profit | net HYPE | avg | median | net without best |
|---|---|---|---|---|---|---|---|
| HOLD20-10 | runner (40% trail) | 16 (1 open) | 5 | +4.59 | +31% | −24% | −0.54 |
| HOLD20-10 | quick (+50/−25/30 min) | 16 | 8 | +1.21 | +8% | +3% | +0.65 |
| HOLD20-20 | runner | 12 (1 open) | 2 | −0.95 | −9% | −36% | −2.29 |
| HOLD20-20 | quick | 12 | 4 | −1.15 | −10% | −25% | −1.70 |
| HOLD50-5 | runner | 8 | 1 | −2.78 | −35% | −35% | −2.95 |
| HOLD50-5 | quick | 8 | 1 | −1.82 | −23% | −30% | −2.33 |
| HOLD20-5 | runner | 23 (1 open) | 3 | −7.20 | −33% | −32% | −7.50 |
| HOLD20-5 | quick | 23 | 4 | −4.26 | −19% | −26% | −4.84 |
| BUY20 (comparison) | runner | 47 (1 open) | 11 | −7.62 | −17% | −31% | −11.13 |
| BUY20 (comparison) | quick | 47 | 14 | −3.72 | −8% | −26% | −4.31 |

Only HOLD20-10 is positive. Its runner result is one coin (QUANTLANA +5.13); its quick result is positive without its best trade.

## 2. The market in this window
- 47 coins: 38 rugged (81%), 13 reached $50K (28%), 3 reached $100K (ATLAS#1 $102K, ATLAS#2 $127K, QUANTLANA $685K).
- From the $20K buy price the later high was ≥1.5x on 26 (55%), ≥2x on 19 (40%), ≥3x on 9 (19%), ≥5x on 2.
- Rugs came later than on 2 Dec afternoon: of 38, 4 within 5 min of $20K, 14 within 10, 18 within 15, 20 within 30, 13 after 2 h+; median 24 min.
- Nothing lasts: "hold to the end" after a 10-min hold = −57% average; 3-hour hold −54%. Even ATLAS#2 ($127K) and GHILLIE ($79K) are at $3K.

## 3. Why the 40% trailing stop loses
- BUY20 runner: 45 sold, median hold 5.3 min. After the sale 16 of the 45 went 1.5x+ above the sale price, 12 went 2x+, 10 went 3x+.
- These coins swing more than 40% in normal trading, so a 40% trail from the entry sells into the dip before the run (KURVO later 3.9x: −46%; CBRY 4.6x: −19%; QUBIT 4.6x: −46%).

## 4. Simulation over the trade tracks (same pricing as live; sim reproduces the live HOLD20-10 runner figure: 5.21 vs 4.59 + 0.63 open)
Entry = minutes after first $20K with no trade below $16K. Exit columns: net HYPE · wins/buys · net without best · without best 2.
| entry | buys | sell all at +50% (no stop) | +50% with −50% stop | 40% trail (live) |
|---|---|---|---|---|
| buy at $20K | 48 | −4.27 · 25/48 · −5.21 · −6.01 | −3.25 · 22/48 · −4.06 · −4.68 | (live −7.62) |
| 3 min | 28 | negative | −4.19 · 11/28 | negative |
| 5 min | 22 | −3.42 · 10/22 · −4.51 | −2.77 · 9/22 · −3.85 | (live −7.20) |
| 8 min | 17 | best line +1.20, without best −0.12 | | |
| **10 min** | 16 | **+2.55 · 11/16 · +1.87 · +1.26** | **+2.82 · 10/16 · +2.14 · +1.53** | +5.21 · 6/16 · +0.08 |
| **12 min** | 14 | **+2.05 · 9/14 · +1.30 · +0.61** | **+2.33 · 9/14 · +1.57 · +0.89** | |
| 15 min | 12 | +0.67 · 8/12 · +0.09 · −0.49 | +0.66 · 7/12 · +0.08 | +2.74 · 4/12 · −0.88 |
| 20 min | 12 | −1.11 · 6/12 · −1.71 | −1.12 · 5/12 | (live −0.95) |
| 30 min | 9 | best line +2.32, without best +0.88 (+100% target, −25% stop) | | |
| 10 min, floor $18K | 10 | +1.90 · 7/10 · +1.29 · +0.72 | +1.56 · 6/10 | |
| 10 min, floor $12K | 25 | +0.54 · 15/25 · −0.28 | +0.63 · 13/25 · −0.05 | |
| 10 min, only end price ≥ $20K | 18 | (+50%/−50%: +1.23 · 10/18 · +0.63) | | |
| 10 min held AND ≥ $26K at the end | 6 | +1.30 · 5/6 · +0.70 | | |
| 10 min held, then first new high | 13 | (+100%/−50%: +2.29 · 6/13 · +1.18) | | |
| $50K: at once / held 3 / 5 / 10 min | 13 / 9 / 9 / 6 | all negative without best | | |
Other exits on the 10-min entry: sell after 10 min +2.69 (8/16, without best +1.13); half at +50% rest 50% trail +2.90 (without best +0.06);
40% trail armed only after +50% +5.83 (without best +0.70); +100% target no stop +1.79 (without best +0.41); +30% target +1.16; wide trails
(60–70%) and long holds negative.
READ: the one consistent positive is "wait 10–12 min, take +50%". It does not depend on QUANTLANA. It is 16 trades: 11 wins is 69%
(95% range 44–86%); break-even with +50% wins and about −60% losses is about 55%. NOT proven. 8 min and 15 min are weaker, which is a
warning that the 10–12 window may be partly luck.

## 5. Snapshot features at the $20K moment vs outcome (47 coins, all v2-comparable except where noted)
No single feature separates winners from rugs. Leads worth watching (small groups):
- $20K reached in 2–8 min: 15 coins, 53% later 2x, 40% later 3x — 6 of the 9 three-x coins. Under 2 min: 10 coins, 100% rugged, 1 three-x (MAX, rugged in 5 min). 8–30 min: 17 coins, 6% three-x.
- Fresh wallets 30–90%: 8 coins, 75% 2x, 50% 3x, no rug inside 10 min. Fresh ≥90%: 10 coins, 60% rugged inside 10 min. Fresh <30%: 29 coins, 28% 2x.
- Top-10 holding under 20%: 11 coins, 55% rugged inside 10 min, 91% rugged (the many-fresh-holders farm look). Top-10 ≥30%: 9 coins, 11% fast rug.
- Sells ≥40% of trades at $20K: 5 coins, 0 three-x, all rugged, none passed the 10-min hold.
- Volume under $8K at $20K: 16 coins, 56% 2x, 31% 3x; ≥$16K: 15 coins, 27% 2x.
- Bundle groups 0–2: 20 coins, 30% 2x, 10% 3x; 3–9: 21 coins, 43% / 29%.
- Creator launch buy, creator wallet age, fee tier, holders, snipers, linked wallets, hour of day: no usable difference at this size.
- Repeat-ticker operators (creator buys 14.8–41.6 HYPE from wallets minutes old: SEALWORK x2, ATLAS x2, QI x3, PQC x2, BLACKOUT, SPHYNX, CLU, quantcum, QLC, q/acc …): 17 coins, 82% rugged, 41% 2x, 12% 3x — the same as the rest, but they produced both $100K ATLAS coins.

## 6. The 10-minute-hold buys, coin by coin (target +50% sim result · live runner · live quick)
Wins: GHILLIE +51% (−10%, +51%) · ETHEL +51% (+22%, +51%) · CASHCOWS +68% (+22%, −27%) · WOJAK +57% (−42%, −39%) · CBRY +55% (+147%, +55%) · ATLAS#1 +60% (−24%, −25%) · ATLAS#2 +56% (+59%, +56%) · QI#3 +51% (−5%, +28%) · QUANTLANA +50% (+513%, +50%) · PQC#2 +44% (open, +20%) · QNTM +15% unsold.
Losses: SOTTO −84% · QUANT −81% · DRIFT −90% · ELIZE −45% unsold · QLC −4% unsold.
What the winners share: nothing clean in the snapshot. 3 of the 5 losers reached $20K in under 30 s or after 45+ min (SOTTO 0 s, DRIFT 6 s, QUANT 46 min, ELIZE 7.3 h); the winners mostly took 2–27 min.

## 7. QUANTLANA (13:57 UK 3 Dec) — the one big runner
$20K in 2.4 min; 79 holders; top-10 27%; 12 same-block groups; 0 snipers; fresh 3%; 10 insider wallets (funded by the creator's funder); creator
buy 4.0 HYPE from a brand-new wallet; fee 1%; 90 buys / 25 sells; $4.7K volume. ATH $685K (32x); $47K at 16:30. Paper: BUY20 runner +351%,
HOLD20-10 runner +513%, quick +50%.

## 8. Proposed next step (waiting for the owner's go) — forward paper test, rules frozen now
- T50: buy 10 min after $20K if never below $16K; sell all at +50%; stop −50%; 6 h limit.
- HALF: same buy; sell half at +50%, the rest on a 40% trail that only switches on after +50%.
- Keep today's cards running unchanged as the comparison. Judge after 100+ buys, with and without the best trade.

## Appendix A — every eligible coin (features at the $20K moment; card results in %, "." = card did not buy)
```
coin       crossed    t20m  inH  maxX  ATH$K now$K rug   | h  top bg sn3 fr24 link ins b/s    vol$K fee cHold cBuy cAge | BUY  q  | H5   q  | H10  q  | H20  q  | H50  q
CATE       02 19:28  41.7  301  1.35    27     3 R12m   | 120  27  0   1    7    6   0 362/195  29.1   5    0   0.4   0.7 |  -30  -26 |   .    .  |   .    .  |   .    .  |   .    . 
HYM        02 19:30   1.4  305  1.68    39     3 R6m    | 119   8  1   6   98    0   0 133/14    6.4   3    1   0.3   4.6 |  -20  +55 |  -36  -26 |   .    .  |   .    .  |   .    . 
KURVO      02 20:12   3.6  301  3.91    75    48 alive  |  53  21  5   5   31    0   0 69/28     7.8   2    1  17.3   0.1 |  -46  -29 |   .    .  |   .    .  |   .    .  |  -35  -35
CINNAMON   02 20:18   0.7  293  1.90    37     3 R552m  |  90  25  7   7    7    6   0 126/74   18.9   1    0   3.0 572.7 |   +0  +51 |  -37  -24 |   .    .  |   .    .  |   .    . 
N0NE       02 20:27  10.0  298  2.44    48     4 R665m  |  53  27  2   3   15   12   0 123/83   15.6   2    2   1.0   0.2 |  -43  -33 |   .    .  |   .    .  |   .    .  |   .    . 
GHILLIE    02 20:49   4.8  301  3.96    79     3 R35m   |  54  24  5   5   32    0   0 98/30    11.3   1    0   0.2   3.2 | +123  +56 |   -6  +58 |  -10  +51 |  -45  -32 |  -19  -41
ETHEL      02 20:55  77.1  321  3.13    66     3 R137m  |  67  31  3   2   17   25   0 420/276  39.8   3    0   6.1   1.3 |  +45  -26 |   +7  -25 |  +22  +51 |  -18  -28 |   .    . 
CASHCOWS   02 21:02   0.3  370  2.46    60     3 R903m  |  56  33  3   8   34    2   0 61/6      4.7   2    0  12.0   0.9 |  +28  +56 |  -30  -30 |  +22  -27 |   .    .  |   .    . 
SOTTO      02 21:18   0.0  343  1.85    42     3 R51m   |  20  59  2  17   20    0   0 20/3      3.1   3   20  42.6  48.6 |  -19  +52 |  -45  -28 |  -45  -25 |   .    .  |   .    . 
BLACKOUT   02 21:19  21.0  306  1.43    29     3 R10m   | 224  10 12   2   94    0   0 577/55   20.3   1    0  24.8   1.7 |  -21  -30 |   .    .  |   .    .  |   .    .  |   .    . 
QUANT      02 21:27  46.2  310  1.19    24     4 R903m  |  38  32  1   0   26    2   0 98/40    10.7   3    1   0.5   0.8 |  -41  -15 |  -32   -4 |  -34   -0 |  -46  -16 |   .    . 
WOJAK      02 21:38  26.9  311  1.64    33     3 R134m  |  62  25  8  16    8    9   5 265/147  27.1   1    0  10.2   2.6 |  -39  -39 |  -42  -38 |  -42  -39 |  -43  -38 |   .    . 
TIPPED     02 21:43   0.3  319  1.30    27     3 R1000m |  50  25  0   7   62    2   0 31/18     8.1   1    0  63.6   0.1 |  -25  -18 |   .    .  |   .    .  |   .    .  |   .    . 
PANORA     02 21:45   2.0  308  1.19    24     3 R850m  |  64  19  7   3   30    2   0 111/44   20.8   1    0  28.3   0.2 |  -35  -28 |  -45  -32 |   .    .  |   .    .  |   .    . 
CBRY       02 21:56   4.9  317  4.58    96    11 alive  |  48  32  4   0   38    0   0 59/10     6.8   3    0   0.2   0.4 |  -19  -25 |  -48  -32 | +147  +55 |  +94  +55 |  -49  -25
MAX        02 23:16   0.0  385  3.38    85     3 R5m    |  93  24  1  93  100    0   0 93/0      4.7   1    0   0.0  26.2 |  -89  +55 |  -97  -97 |   .    .  |   .    .  |   .    . 
ELISIA     02 23:26   2.7  312  1.19    24     3 R24m   |  51  26  5   0   11    0   0 91/16     6.3   3    2   1.0     - |  -36  -31 |   .    .  |   .    .  |   .    .  |   .    . 
ASS        02 23:34   0.5  360  1.18    27     3 R131m  |  44  40  5   6   50    2   0 58/16     8.8   1    7   3.3   0.6 |  -30  -26 |   .    .  |   .    .  |   .    .  |   .    . 
SEALWORK   03 00:41   6.8  328  1.22    26     3 R3m    | 126  24 15   0    0    0   0 168/74    8.5   1    0  18.1   0.1 |  -85  -85 |   .    .  |   .    .  |   .    .  |   .    . 
SPHYNX     03 00:59  11.9  324  2.63    55     3 R125m  | 134  23  0   2   94    0   0 231/155  15.9   1    0  14.8   0.2 |  -41  -30 |   .    .  |   .    .  |   .    .  |   .    . 
SEALWORK   03 01:07   3.3  319  2.06    42     3 R13m   | 100  30 10   0    2    0   0 109/20    4.6   1    0  18.1   0.1 |  +11  -28 |   .    .  |   .    .  |   .    .  |   .    . 
ATLAS      03 01:31  21.8  325  4.95   102     3 R88m   | 194  17  0   1   94    0   0 355/133  20.3   1    0  24.8   4.0 |  +10  +59 |  -19  +23 |  -24  -25 |  -39  -39 |  +17  +50
DRIFT      03 01:55   0.1  315  2.33    47     3 R75m   |  55  25  3  27   36    2   0 43/2      4.3   1    0  15.4   2.1 |  +34  +54 |  -44  -29 |  -42  -26 |   .    .  |   .    . 
ATLAS      03 02:18   7.6  315  6.29   127     3 R77m   | 128  24  7   2    2    0   0 158/66    8.4   1    0  17.9   0.1 |  +61  +50 |  +30  -28 |  +59  +56 |  -36  -25 |  -43  -30
ELIZE      03 03:24 439.6  329  1.44    29    15 alive  |  99  28  2   0   12    2   0 462/278  40.6   3    0   0.2   7.6 |  -21  +10 |  -32   -5 |  -26   +3 |  -27   +3 |   .    . 
quantcum   03 05:16  11.2  323  1.00    20     3 R9m    | 141  22  9   2    0    0   0 178/97    9.1   1    0  19.3   0.2 |  -83  -28 |   .    .  |   .    .  |   .    .  |   .    . 
JACKET     03 05:18  56.0  326  1.00    20     3 R5m    |  56  29  0   0    4    7   0 85/8      7.0  11    0   0.0   1.0 |  -53  -26 |   .    .  |   .    .  |   .    .  |   .    . 
INFERON    03 07:08   3.0  331  1.12    23     3 R0m    | 123   9  1  11   96    0   0 184/62    8.9   3    0   0.1  16.2 |  -46  -33 |   .    .  |   .    .  |   .    .  |   .    . 
QUBIT      03 07:08   2.8  324  4.59    92     8 alive  | 101  26  3  50   76    0   0 128/32    7.5   5    0   0.0   1.4 |  -46  -25 |   .    .  |   .    .  |   .    .  |  -44  -31
LETHE      03 07:19   5.5  327  1.00    20     3 R3m    |  53  25  3   0    3    2   0 97/15     6.7   3    2   1.0   0.2 |  -51  -25 |   .    .  |   .    .  |   .    .  |   .    . 
QPEPE      03 07:20   4.3  331  1.21    25     4 R174m  | 111  26  4   0    6    2   1 169/142  17.4   2    0   2.0 160.3 |  -32  -27 |   .    .  |   .    .  |   .    .  |   .    . 
SAFEMOON   03 07:31  10.4  323  1.24    24     3 R22m   |  69  30  1   0    4    0   0 152/92   18.7   3    0   0.0   0.3 |  -32  -32 |  -47  -26 |   .    .  |   .    .  |   .    . 
SAFEMOON   03 07:31   3.6  334  2.38    49     3 R5m    | 128   8  6  15  100    0   0 233/106  10.5   3    1   0.3  16.6 |  -33  -27 |   .    .  |   .    .  |   .    .  |   .    . 
CLU        03 07:32   7.8  374  1.19    27     3 R13m   |  97  43  0   1    0    0   0 128/51    7.5   1    0  19.8   0.1 |  -31  -27 |  -42  -42 |   .    .  |   .    .  |   .    . 
QI         03 08:04  18.4  325  1.50    30     3 R10m   | 183  22  5   1    2    0   0 285/191  20.4   1    0  29.7   0.3 |  -75  -75 |   .    .  |   .    .  |   .    .  |   .    . 
LETSGAME   03 08:37   0.8  333  2.38    49     3 R5m    | 115   9 11  13   98    0   0 124/10    5.0   3    1   0.2  17.7 |  +19  +56 |   .    .  |   .    .  |   .    .  |   .    . 
QI         03 08:50  21.6  335  1.34    28     3 R10m   | 207  17  0   2    0    0   0 290/169  20.0   1    0  29.7   0.4 |  -54  -25 |   .    .  |   .    .  |   .    .  |   .    . 
QI         03 08:59  19.3  339  1.84    38     3 R123m  | 347  20  0   1   96    0   0 724/123  14.0   1    0  14.8   0.3 |   +5  +32 |  -11   -3 |   -5  +28 |  -23  +12 |   .    . 
q/acc      03 09:30  16.2  330  2.85    54     3 R215m  | 169  21  2   3    0    0   0 220/117  13.7   1    0  29.7   0.3 |  -31  -31 |   .    .  |   .    .  |   .    .  |  -87  -25
SENTINEL   03 09:48  17.9  333  1.28    26    17 alive  |  70  27  3   1   11    3   0 124/71   12.2   3    0   0.0   1.4 |  -46  -29 |   .    .  |   .    .  |   .    .  |   .    . 
QNTM       03 12:34  11.8  345  2.06    46    38 alive  |  81  27 26   0   18    5   1 247/100  17.8   3    0   2.9   0.2 |  -15  -25 |  -31  -25 |  -43  -25 |   .    .  |   .    . 
QUANTLANA  03 13:57   2.4  344 32.27   685    47 alive  |  79  27 12   0    3    0  10 90/25     4.7   1    0   4.0   0.0 | +351  +57 |   +2  +52 | +513  +50 | +134  +50 |  -19  -47
PQC        03 14:16  19.7  334  1.16    24     3 R5m    |  58  35  1   1    4    0   0 229/229  21.9   1    0  24.8   0.3 |  -86  -86 |  -86  -86 |   .    .  |   .    .  |   .    . 
PQC        03 14:45  18.4  317  2.34    52    48 alive  | 165  23  0   0    2    0   0 250/146  20.7   1    0  41.6   0.3 | open  +51 | open  +52 | open  +20 | open  -27 |   .    . 
QLC        03 15:04  22.7  330  1.54    33    26 alive  | 220  14  2   3   94    2   0 873/49   11.5   1    0  24.8   0.4 |  -16  -26 |  -29  -29 |  -32  -27 |  -47  -30 |   .    . 
NOESIS     03 15:17  16.9  324  1.11    23     3 R15m   |  89  13  6   5    5    2   0 114/57   12.4   3    0  18.6  28.7 |  -41  -26 |   .    .  |   .    .  |   .    .  |   .    . 
HYVRA      03 16:12   3.2  335  1.16    26     3 R5m    |  48  29  3   0    2    0   0 104/19    7.7   3    0   0.1   0.2 |  -38  -26 |   .    .  |   .    .  |   .    .  |   .    . 
eligible 47 rugged 38 x50 13 x100 3 maxX>=1.5 26 >=2 19 >=3 9 >=5 2
```

## Appendix B — feature splits
```
ALL 47 | reached 1.5x 55% 2x 40% 3x 19% | rug<=10min 30% rug ever 81% | $50K 28%
rug minutes after $20K: n 38 <=5: 4 <=10: 14 <=15: 18 <=30: 20 <=120: 25 >120: 13 median 24

feature (split at median)          low half: n 2x 3x fastRug | high half: n 2x 3x fastRug | median
t20min         low 23  48%  26%  35%  | high 24  33%  13%  25%  | med 7.6
holders        low 23  39%  22%  17%  | high 24  42%  17%  42%  | med 90.0
top10          low 23  48%  22%  48%  | high 24  33%  17%  13%  | med 25.1
bundleGroups   low 20  30%  10%  30%  | high 27  48%  26%  30%  | med 3.0
bundleHold     low 23  30%   9%  22%  | high 24  50%  29%  38%  | med 8.3
snip3s         low 21  29%  14%  29%  | high 26  50%  23%  31%  | med 2.0
snip10s        low 23  35%  13%  26%  | high 24  46%  25%  33%  | med 6.0
sniperHold     low 23  30%  17%  26%  | high 24  50%  21%  33%  | med 1.3
fresh24        low 23  22%   9%  35%  | high 24  58%  29%  25%  | med 15.4
fresh1h        low  0    -    -    -  | high 47  40%  19%  30%  | med 0.0
freshHold      low 23  26%   9%  35%  | high 24  54%  29%  25%  | med 6.2
linked         low  0    -    -    -  | high 47  40%  19%  30%  | med 0.0
linkHold       low  0    -    -    -  | high 47  40%  19%  30%  | med 0.0
insiders       low  0    -    -    -  | high 47  40%  19%  30%  | med 0.0
buys           low 22  45%  23%  23%  | high 25  36%  16%  36%  | med 128.0
sells          low 23  43%  26%  30%  | high 24  38%  13%  29%  | med 57.0
sellShare      low 23  43%  26%  35%  | high 24  38%  13%  25%  | med 28.8
buyers         low 23  39%  26%  17%  | high 24  42%  13%  42%  | med 98.0
vol$K          low 23  48%  26%  43%  | high 24  33%  13%  17%  | med 10.7
volPerBuy$     low 23  48%  22%  48%  | high 24  33%  17%  13%  | med 52.4
fee            low 23  39%  17%  26%  | high 24  42%  21%  33%  | med 1.0
creatorHold    low  0    -    -    -  | high 47  40%  19%  30%  | med 0.0
creatorBuyH    low 23  39%  22%  35%  | high 24  42%  17%  25%  | med 6.1
creatorAgeH    low 23  43%  17%  30%  | high 23  39%  22%  30%  | med 0.6
creatorTx      low 23  48%  26%  26%  | high 23  35%  13%  35%  | med 8.0
hourUK         low 23  43%  13%  39%  | high 24  38%  25%  21%  | med 13.0

GROUPS
creator launch buy >= 10 HYPE                  n 23 | 2x  39% 3x  13% | fastRug  26% rug  87% | H10 pass 9 | avg maxX 2.14 | KURVO,ATLAS,ATLAS
creator launch buy 1-10 HYPE                   n  6 | 2x  50% 3x  33% | fastRug   0% rug  67% | H10 pass 3 | avg maxX 3.25 | ETHEL,QUANTLANA
creator launch buy < 1 HYPE                    n 18 | 2x  39% 3x  22% | fastRug  44% rug  78% | H10 pass 4 | avg maxX 2.08 | GHILLIE,CBRY,MAX,QUBIT
creator wallet < 1 h old                       n 27 | 2x  41% 3x  15% | fastRug  26% rug  78% | H10 pass 9 | avg maxX 2.30 | KURVO,CBRY,ATLAS,QUANTLANA
creator wallet 1-24 h                          n 14 | 2x  50% 3x  29% | fastRug  43% rug  79% | H10 pass 6 | avg maxX 2.38 | GHILLIE,ETHEL,ATLAS,QUBIT
creator wallet > 24 h                          n  5 | 2x  20% 3x  20% | fastRug  20% rug 100% | H10 pass 1 | avg maxX 1.89 | MAX
fresh24 >= 90%                                 n 10 | 2x  50% 3x  20% | fastRug  60% rug  90% | H10 pass 3 | avg maxX 2.33 | MAX,ATLAS
fresh24 30-90%                                 n  8 | 2x  75% 3x  50% | fastRug   0% rug  63% | H10 pass 4 | avg maxX 3.04 | KURVO,GHILLIE,CBRY,QUBIT
fresh24 < 30%                                  n 29 | 2x  28% 3x  10% | fastRug  28% rug  83% | H10 pass 9 | avg maxX 2.01 | ETHEL,ATLAS,QUANTLANA
snipers<=3s >= 10                              n  8 | 2x  63% 3x  25% | fastRug  50% rug  88% | H10 pass 3 | avg maxX 2.46 | MAX,QUBIT
snipers<=3s 1-9                                n 25 | 2x  36% 3x  20% | fastRug  24% rug  88% | H10 pass 7 | avg maxX 2.18 | KURVO,GHILLIE,ETHEL,ATLAS,ATLAS
snipers<=3s = 0                                n 14 | 2x  36% 3x  14% | fastRug  29% rug  64% | H10 pass 6 | avg maxX 2.26 | CBRY,QUANTLANA
bundle groups >= 10                            n  6 | 2x  67% 3x  17% | fastRug  50% rug  67% | H10 pass 2 | avg maxX 3.19 | QUANTLANA
bundle groups 3-9                              n 21 | 2x  43% 3x  29% | fastRug  24% rug  81% | H10 pass 7 | avg maxX 2.33 | KURVO,GHILLIE,ETHEL,CBRY,ATLAS,QUBIT
bundle groups 0-2                              n 20 | 2x  30% 3x  10% | fastRug  30% rug  85% | H10 pass 7 | avg maxX 1.89 | MAX,ATLAS
$20K in < 2 min                                n 10 | 2x  40% 3x  10% | fastRug  30% rug 100% | H10 pass 3 | avg maxX 1.96 | MAX
$20K in 2-8 min                                n 15 | 2x  53% 3x  40% | fastRug  33% rug  73% | H10 pass 4 | avg maxX 3.06 | KURVO,GHILLIE,CBRY,ATLAS,QUBIT,QUANTLANA
$20K in 8-30 min                               n 17 | 2x  35% 3x   6% | fastRug  29% rug  76% | H10 pass 6 | avg maxX 1.90 | ATLAS
$20K after 30+ min                             n  5 | 2x  20% 3x  20% | fastRug  20% rug  80% | H10 pass 3 | avg maxX 1.62 | ETHEL
holders < 60                                   n 15 | 2x  40% 3x  20% | fastRug  27% rug  87% | H10 pass 6 | avg maxX 2.05 | KURVO,GHILLIE,CBRY
holders 60-120                                 n 17 | 2x  41% 3x  24% | fastRug  18% rug  71% | H10 pass 5 | avg maxX 2.44 | ETHEL,MAX,QUBIT,QUANTLANA
holders >= 120                                 n 15 | 2x  40% 3x  13% | fastRug  47% rug  87% | H10 pass 5 | avg maxX 2.25 | ATLAS,ATLAS
top10 < 20%                                    n 11 | 2x  27% 3x   9% | fastRug  55% rug  91% | H10 pass 3 | avg maxX 1.91 | ATLAS
top10 20-30%                                   n 27 | 2x  48% 3x  22% | fastRug  26% rug  74% | H10 pass 8 | avg maxX 2.48 | KURVO,GHILLIE,MAX,ATLAS,QUBIT,QUANTLANA
top10 >= 30%                                   n  9 | 2x  33% 3x  22% | fastRug  11% rug  89% | H10 pass 5 | avg maxX 2.00 | ETHEL,CBRY
fee 1%                                         n 24 | 2x  42% 3x  21% | fastRug  29% rug  88% | H10 pass 9 | avg maxX 2.51 | GHILLIE,MAX,ATLAS,ATLAS,QUANTLANA
fee 2%                                         n  4 | 2x  75% 3x  25% | fastRug   0% rug  75% | H10 pass 1 | avg maxX 2.51 | KURVO
fee 3%                                         n 16 | 2x  31% 3x  13% | fastRug  38% rug  75% | H10 pass 6 | avg maxX 1.80 | ETHEL,CBRY
fee 5%+                                        n  3 | 2x  33% 3x  33% | fastRug  33% rug  67% | H10 pass 0 | avg maxX 2.31 | QUBIT
sells < 25% of trades                          n 19 | 2x  47% 3x  26% | fastRug  37% rug  79% | H10 pass 8 | avg maxX 2.61 | GHILLIE,CBRY,MAX,QUBIT,QUANTLANA
sells 25-40%                                   n 23 | 2x  35% 3x  17% | fastRug  22% rug  78% | H10 pass 8 | avg maxX 2.06 | KURVO,ETHEL,ATLAS,ATLAS
sells >= 40%                                   n  5 | 2x  40% 3x   0% | fastRug  40% rug 100% | H10 pass 0 | avg maxX 1.79 | 
linked wallets >= 5                            n  7 | 2x  43% 3x  14% | fastRug  14% rug  86% | H10 pass 3 | avg maxX 1.93 | ETHEL
linked wallets 0                               n 28 | 2x  50% 3x  29% | fastRug  43% rug  82% | H10 pass 8 | avg maxX 2.69 | KURVO,GHILLIE,CBRY,MAX,ATLAS,ATLAS,QUBIT,QUANTLANA
volume at $20K < $8K                           n 16 | 2x  56% 3x  31% | fastRug  38% rug  75% | H10 pass 5 | avg maxX 2.80 | KURVO,CBRY,MAX,QUBIT,QUANTLANA
volume $8-16K                                  n 16 | 2x  38% 3x  13% | fastRug  25% rug  88% | H10 pass 5 | avg maxX 2.08 | GHILLIE,ATLAS
volume >= $16K                                 n 15 | 2x  27% 3x  13% | fastRug  27% rug  80% | H10 pass 6 | avg maxX 1.86 | ETHEL,ATLAS
UK 19:00-00:00                                 n 18 | 2x  39% 3x  28% | fastRug  17% rug  89% | H10 pass 7 | avg maxX 2.21 | KURVO,GHILLIE,ETHEL,CBRY,MAX
UK 00:00-07:00                                 n  9 | 2x  56% 3x  22% | fastRug  33% rug  89% | H10 pass 4 | avg maxX 2.55 | ATLAS,ATLAS
UK 07:00-12:00                                 n 13 | 2x  31% 3x   8% | fastRug  46% rug  85% | H10 pass 1 | avg maxX 1.84 | QUBIT
UK 12:00-17:00                                 n  7 | 2x  43% 3x  14% | fastRug  29% rug  43% | H10 pass 4 | avg maxX 2.77 | QUANTLANA
repeat ticker (2nd/3rd launch)                 n  6 | 2x  67% 3x  17% | fastRug  33% rug  83% | H10 pass 3 | avg maxX 2.71 | ATLAS
ticker launched more than once (any)           n 11 | 2x  45% 3x  18% | fastRug  45% rug  91% | H10 pass 4 | avg maxX 2.39 | ATLAS,ATLAS

FARM profile = creator buy >=10 HYPE AND creator wallet <1 h
 farm                                          n 17 | 2x  41% 3x  12% | fastRug  29% rug  82% | H10 pass 5 | avg maxX 2.11 | KURVO,ATLAS
 not farm                                      n 30 | 2x  40% 3x  23% | fastRug  30% rug  80% | H10 pass 11 | avg maxX 2.34 | GHILLIE,ETHEL,CBRY,MAX,ATLAS,QUBIT,QUANTLANA

HOLD20-10 passes 16
GHILLIE    t20   4.8 h  54 top 24 bg 5 sn3 5 fresh 32 link 0 sellShare 23 vol 11.3 fee 1 cBuy 0.2 cAge 3.2 maxX 3.96 rug@35m | trail -10 quick 51
ETHEL      t20  77.1 h  67 top 31 bg 3 sn3 2 fresh 17 link 25 sellShare 40 vol 39.8 fee 3 cBuy 6.1 cAge 1.3 maxX 3.13 rug@137m | trail 22 quick 51
CASHCOWS   t20   0.3 h  56 top 33 bg 3 sn3 8 fresh 34 link 2 sellShare 9 vol 4.7 fee 2 cBuy 12.0 cAge 0.9 maxX 2.46 rug@903m | trail 22 quick -27
SOTTO      t20   0.0 h  20 top 59 bg 2 sn3 17 fresh 20 link 0 sellShare 13 vol 3.1 fee 3 cBuy 42.6 cAge 48.6 maxX 1.85 rug@51m | trail -45 quick -25
QUANT      t20  46.2 h  38 top 32 bg 1 sn3 0 fresh 26 link 2 sellShare 29 vol 10.7 fee 3 cBuy 0.5 cAge 0.8 maxX 1.19 rug@903m | trail -34 quick -0
WOJAK      t20  26.9 h  62 top 25 bg 8 sn3 16 fresh 8 link 9 sellShare 36 vol 27.1 fee 1 cBuy 10.2 cAge 2.6 maxX 1.64 rug@134m | trail -42 quick -39
CBRY       t20   4.9 h  48 top 32 bg 4 sn3 0 fresh 38 link 0 sellShare 14 vol 6.8 fee 3 cBuy 0.2 cAge 0.4 maxX 4.58 alive | trail 147 quick 55
ATLAS      t20  21.8 h 194 top 17 bg 0 sn3 1 fresh 94 link 0 sellShare 27 vol 20.3 fee 1 cBuy 24.8 cAge 4.0 maxX 4.95 rug@88m | trail -24 quick -25
DRIFT      t20   0.1 h  55 top 25 bg 3 sn3 27 fresh 36 link 2 sellShare 4 vol 4.3 fee 1 cBuy 15.4 cAge 2.1 maxX 2.33 rug@75m | trail -42 quick -26
ATLAS      t20   7.6 h 128 top 24 bg 7 sn3 2 fresh 2 link 0 sellShare 29 vol 8.4 fee 1 cBuy 17.9 cAge 0.1 maxX 6.29 rug@77m | trail 59 quick 56
ELIZE      t20 439.6 h  99 top 28 bg 2 sn3 0 fresh 12 link 2 sellShare 38 vol 40.6 fee 3 cBuy 0.2 cAge 7.6 maxX 1.44 alive | trail -26 quick 3
QI         t20  19.3 h 347 top 20 bg 0 sn3 1 fresh 96 link 0 sellShare 15 vol 14.0 fee 1 cBuy 14.8 cAge 0.3 maxX 1.84 rug@123m | trail -5 quick 28
QNTM       t20  11.8 h  81 top 27 bg 26 sn3 0 fresh 18 link 5 sellShare 29 vol 17.8 fee 3 cBuy 2.9 cAge 0.2 maxX 2.06 alive | trail -43 quick -25
QUANTLANA  t20   2.4 h  79 top 27 bg 12 sn3 0 fresh 3 link 0 sellShare 22 vol 4.7 fee 1 cBuy 4.0 cAge 0.0 maxX 32.27 alive | trail 513 quick 50
PQC        t20  18.4 h 165 top 23 bg 0 sn3 0 fresh 2 link 0 sellShare 37 vol 20.7 fee 1 cBuy 41.6 cAge 0.3 maxX 2.34 alive | trail open quick 20
QLC        t20  22.7 h 220 top 14 bg 2 sn3 3 fresh 94 link 2 sellShare 5 vol 11.5 fee 1 cBuy 24.8 cAge 0.4 maxX 1.54 alive | trail -32 quick -27
BUY20 TRAIL40 sold 45 | later high >=1.5x sale: 16 >=2x: 12 >=3x: 10 | held under a minute..: median hold min 5.3
HOLD20-5 TRAIL40 sold 21 | later high >=1.5x sale: 9 >=2x: 7 >=3x: 4 | held under a minute..: median hold min 6.4
HOLD20-10 TRAIL40 sold 15 | later high >=1.5x sale: 7 >=2x: 4 >=3x: 2 | held under a minute..: median hold min 17.1
HOLD20-20 TRAIL40 sold 11 | later high >=1.5x sale: 5 >=2x: 3 >=3x: 2 | held under a minute..: median hold min 9.4
HOLD50-5 TRAIL40 sold 8 | later high >=1.5x sale: 3 >=2x: 2 >=3x: 2 | held under a minute..: median hold min 13.9
```
