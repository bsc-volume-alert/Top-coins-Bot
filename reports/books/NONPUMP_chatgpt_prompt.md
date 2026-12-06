# Prompt for ChatGPT — what to do about coins from other launchpads (28 Nov 2026, 22:56 UK)

You have reviewed this PAPER-ONLY Solana memecoin research bot twice tonight (the runners fix, now live as bfa6a57). This is a strategy question, not a code review. Be blunt; do not just agree with either of us.

FACTS (from tonight's data)
- The new-coin "looks" measure every new coin Jupiter lists (any launchpad) at 5/10/15/20 minutes: market cap, holders, volume since launch, buy/sell split, top holders, liquidity, launchpad. Only coins that pass market cap + holders + volume + a Jupiter top-holders pre-check (15–35%) get a GMGN reading (fees, top 10, bundlers, snipers, insiders, phishing, fresh wallets, bot/degen, dev holding, creator). A buy also needs GMGN fees ≥ 2 / 3.5 / 5 / 5 SOL (5/10/15/20-min look) and GMGN top 10 between 16% and 30%.
- About two thirds of measured coins are NOT pump.fun (Meteora "met-dbc", Raydium LaunchLab, bags.fun, jup-studio, unknown).
- Since 21:50 UK a watcher prices every measured coin over $10K once a minute for 6 h (Jupiter price v3) and records "runners" (≥ $100K) with source, liquidity and a "liquid" flag (≥ $10K liquidity at the crossing).
- In its first hour: 9 non-pump runners. 6 were not real: 1–2 holders, ~99–100% phishing wallets, volume under $3K, or $1.5–5K liquidity (a market cap nobody could sell into). 3 were real:
  | coin | liquidity at crossing | volume at its looks | GMGN fees | top 10 |
  | NINE | $91K | $247K → $1.0M | 0.005–0.017 SOL | 4–5% |
  | KarenBench (BcbpLt) | $17K | $65K → $259K | 0.01–0.02 SOL | 4–5% |
  | MoonGirl | $39K | $40K → $168K | ~0.01 SOL | 10–13% |
- So: GMGN's fee figure appears to count pump.fun fees only → the fee rule refuses every non-pump coin whatever it trades. And the real ones had top 10 under the 16% floor. (Separately, 6 pump.fun runners today were refused mainly on top 10 under 16%.)
- Context: GMGN is a free tier, shared with live buy decisions (a new-coin buy needs its GMGN answer within 30 s); GMGN rate-limited us 8 times today. The server's memory is climbing (856 MB, restart near 900). The owner says the bot is catching runners well and does not want anything to disturb it. Most profit today came from his hand sales (one coin: his sales +4.8 SOL vs the rules' -0.13); the automatic rules are mostly flat or negative.

THE OWNER'S IDEA
A separate card/group for every non-pump coin that reaches $100K, recording everything (top 10, snipers, bundlers, phishing, fresh/"dead" wallets, dev holding…) to analyse them separately — maybe a different strategy.

CLAUDE'S VIEW
1. Agree they need their own treatment (fees meaningless, thin holdings, many fake caps).
2. Do not record runners only — compare runners against non-runners measured at the same ages, or every pattern looks like a winner (survivorship bias). Mark each coin "real" vs "paper cap" from the start.
3. Do NOT add GMGN readings now (would be up to ~150 extra an hour, shared with buy decisions; risk of losing real buys). Instead, a first analysis from data already recorded at no cost (Jupiter figures at every look + the watcher's runner records with liquidity), in a few days, offline — nothing changed on the bot. Only if a pattern shows: GMGN for real runners only (~3 an hour) in the lowest lane, then a separate paper book with its own rules (no fee rule, a liquidity floor, probably no top-10 floor).
4. GMGN has no "dead wallets"; nearest are fresh wallets and bot/degen.

QUESTIONS
1. Is the plan right: offline analysis of existing data first, no new GMGN load? Or is something essential missing without GMGN that makes the first analysis worthless?
2. Which Jupiter-only figures at the 5/10-minute looks would you test first to separate real non-pump runners from non-runners and from fake caps? What definition of "real runner" would you freeze (liquidity, holders, volume, sell-side)?
3. How many real non-pump runners are needed before a rule is worth a paper test, given tonight's rate (~3 real an hour)?
4. Is the GMGN fee field really pump.fun-only? What would you use instead as a "real trading" signal for other launchpads?
5. Any risk we are missing to the current bot from anything in this plan?
Reply with: verdict, the first analysis you would run (exact splits), and anything you would NOT do.
