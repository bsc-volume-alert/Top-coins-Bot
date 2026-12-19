Follow-up to your SLOP review (thank you — your finding is confirmed: canonicalPool(SLOP, Pre2ce4UVGe12icCHmg8Q1DLg2pYoQ6688ewYB1dnFZ) = GqC6zJsiivoLzpQEmebz9D1w3Fadvokpvc3NTuLfGSTb with our own decoder; our feed drops every non-WSOL pool in poolClass()/resolved()). Your answer is saved here: https://github.com/bsc-volume-alert/Top-coins-Bot/blob/older-coins/reports/books/exports/CHATGPT_missed_SLOP_answer_3011.md

Now I want the BEST design to stop missing new pump.fun coins, before anything is built. Please critique my proposal, improve it, and give a final design with exact numbers. Be sceptical and practical.

GOAL
Never miss a brand-new pump.fun coin (any quote token, any launch speed) that our NEW books (5 / 10 / 15 / 20-minute looks) would judge. Then, separately, decide whether the HIT books ($50K / $100K "first touch after migration") should follow non-SOL pools at all.

CONSTRAINTS
- Paper trading only for now; buys and sells are priced by Jupiter routed quotes (/swap/v1 order/quote) for the NEW books already.
- Do NOT increase Helius usage (one logsSubscribe on the PumpSwap program is all we have; no extra RPC subscriptions or per-coin RPC calls).
- Jupiter: we have a paid key and plenty of capacity. Live figures from the bot (3 h 20 min since restart): calls order 63,562, price 5,853, recent 555, search 1,136; ~26,000 credits an hour; our pacing JUP_RPS = 8; response headers show x-ratelimit limit about 100 (current 55, remaining 45). Requests are queued with priority lanes (jupiter.mjs). We can raise JUP_RPS if useful.
- GMGN: free plan (5 weight/s), used for one reading at each buy — keep its use flat.
- Memory on the droplet matters (Node process ~0.7–1 GB; the feed already keeps bounded caches for non-SOL pools — see feed.mjs comments).

THE CODE (commit 6733285, branch older-11-review)
- New-coin poll: https://github.com/bsc-volume-alert/Top-coins-Bot/blob/older-11-review/older/src/newcoin.mjs (look() reads /tokens/v2/recent every NEW_LOOK_S = 20 s, start() runs look → check → save in one loop; check() measures due coins with /tokens/v2/search in batches of 100; NEW_CHECK_LATE_S = 90 s)
- Jupiter client: https://github.com/bsc-volume-alert/Top-coins-Bot/blob/older-11-review/older/src/jupiter.mjs (recent(), category(), tokens(), normToken)
- Pool feed: https://github.com/bsc-volume-alert/Top-coins-Bot/blob/older-11-review/older/src/feed.mjs (poolClass, resolved, junk cache) and https://github.com/bsc-volume-alert/Top-coins-Bot/blob/older-11-review/older/src/decoder.mjs (CreatePoolEvent, isCanonical, canonicalPool(mint, quote))
- Engine / HIT books: https://github.com/bsc-volume-alert/Top-coins-Bot/blob/older-11-review/older/src/engine.mjs, signals.mjs (hitTrack), spec.mjs (HIT, NEW rules, NEW_LOOK_S)
- Runners watcher (coins that reach $100K): https://github.com/bsc-volume-alert/Top-coins-Bot/blob/older-11-review/older/src/runwatch.mjs
- Notes: https://github.com/bsc-volume-alert/Top-coins-Bot/blob/older-coins/reports/books/OLDER.md (section "MISSED: SLOP")

MY PROPOSAL (please critique each point)
1. Feed discovery for any quote: in feed.mjs, before the non-SOL rejection, if a CreatePoolEvent is a canonical pump.fun pool (creator = pump pool-authority PDA of the base mint, any quote mint), record {mint, pool, quote, time} in a small persistent table and hand the mint to the NEW-coin queue. Its age is taken from Jupiter's firstPool.createdAt at the first search, never from the pool time. HIT books stay SOL-only (their reserve maths is in SOL).
2. /recent on its own 10-second clock, independent of the measuring loop, with the response time and list length recorded; flag when a list's oldest coin is newer than the previous list's newest (a certain gap).
3. Reconciliation every 5 minutes: /tokens/v2/toptraded/5m?limit=100 (and maybe toporganicscore, recent-graduated if it exists) — any young pump.fun coin we have not seen is logged as a MISS (with launchpad, quote, graduatedAt, firstPool) and, if still inside its look windows, added to the queue.
4. Keep graduatedPool, graduatedAt, discovery source and first-seen time on every coin (normToken).
5. A page counter: coins found by each source, coins found ONLY by the feed or ONLY by reconciliation, and every miss that later reached $100K.

QUESTIONS
A. Is there a better or cheaper Jupiter endpoint (or parameter) for complete new-coin discovery than /tokens/v2/recent (30 items)? E.g. pagination, a since/cursor, category lists, websocket, or the Jupiter "Ultra"/"Trigger"/token-list APIs. Say what is documented vs guessed.
B. With a paid key and ~100 requests per window, what poll interval for /recent is safe and sufficient at bursts of 60–100 launches a minute? Should we run /recent and the measurements on separate lanes?
C. For the feed hook: which events reliably mark a new canonical pump.fun pool for ANY quote — PumpSwap CreatePoolEvent only, or also the pump program's migrate/complete events? Are pump.fun coins with custom quote tokens created directly on PumpSwap (no bonding curve), and how do we read their creation time?
D. Should NEW books buy coins quoted in other tokens at all? Risks: exit liquidity through the quote token, double slippage, the quote token itself collapsing. What checks should a buy need (route exists, impact under X%, quote token liquidity)?
E. HIT books on non-SOL pools: worth it? If yes, the simplest correct pricing (Jupiter price API per event? reserves × quote-token USD price?) without extra Helius.
F. Anything we are still blind to: other launchpads (letsbonk.fun, met-dbc, raydium-launchlab, bags.fun, stonkfun) — our counters show them on /recent but our pool feed is PumpSwap only. Which matter for $100K runners?
G. Final design: numbered steps, exact intervals, credit cost per hour, memory bound, what to measure in the first 24 hours to prove it works (e.g. % of $100K runners seen before 5 minutes, before and after).
Plain English, every claim marked documented / tested / guess.
