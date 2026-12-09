# FLIP live — 2-hourly checkup
Last check 9 Dec 00:21 UK: last order id 858, wallet 1.1646 SOL, armed DEMAND-60 0 left (DISARMED by hand 8 Dec 23:09 UK — job fa230903off, owner ~23:00 "pause everything")
Reference counts at this check: ledger breaks 3, enrich fail 18, census gaps 188, sampleFails 14. flip.json published 00:13 UK. Open: none. DEMAND-60 since armed 01:52: 5 trades, +0.00125 SOL ex-deposit / −0.0064 incl deposits (2 up, 3 down).

| time UK | buys | sells | net SOL (ex-deposit) | wallet | buys left | problems |
|---|---|---|---|---|---|---|
| 9 Dec 00:21 | 0 | 1 | +0.0029 (CAPY +28.8% emergency, 7m16s; +0.0014 incl deposit) | 1.1646 | 0 (disarmed) | FLIP DISARMED by hand 23:09 UK on owner's "pause everything" — no more buys until re-armed (intended, not a fault); 429 Too Many Requests getting worse: enrich fails 10→18, census sampleFails 7→14, ledger lastErr "getTransaction: rate limited" (up, breaks still 3); census gaps 173→188; wallet +0.0126 matches CAPY sale; bot ready, not paused, data fresh; page trades+status refreshed |
| 8 Dec 22:18 | 2 | 1 | −0.0032 (Quant Kid −32.2% stop70; CAPY open) | 1.152 | 25 | Buys resumed (20:58, 22:03) — 6h no-buy alert cleared; LEDGER NEW BREAK 2→3 (up, lastErr "getTransaction: rate limited"); 429 Too Many Requests continuing: enrich fails 9→10, sampleFails 4→7; census gaps 148→173; wallet −0.0163 matches trades; bot ready, not paused, data fresh; page trades+status refreshed |
| 8 Dec 20:18 | 0 | 0 | 0 | 1.168 | 27 | NO BUYS FOR 9h52m while armed (last buy 10:26); REPEATED 429 Too Many Requests: enrich fails 4→9, census sampleFails 1→4, ledger lastErr "getTransaction: rate limited" (ledger up, breaks still 2); census gaps 132→148; bot ready, not paused, data fresh; page status refreshed |
| 8 Dec 18:18 | 0 | 0 | 0 | 1.168 | 27 | NO BUYS FOR 7h52m while armed (last buy 10:26); bot ready, not paused, data fresh; enrich fails 4 and sampleFails 1 unchanged; census gaps 101→132; ledger up, breaks still 2 |
| 8 Dec 16:19 | 0 | 0 | 0 | 1.168 | 27 | none (last buy 10:26, 5h52m ago — will pass the 6-hour mark before next check if nothing buys; enrich fails 4 and sampleFails 1 unchanged; census gaps 86→101; ledger up, breaks still 2) |
| 8 Dec 14:18 | 0 | 0 | 0 | 1.168 | 27 | none (last buy 10:26, 3h52m ago; enrich fails 3→4 and census sampleFails 0→1, both last error 429 Too Many Requests — single new fails, watching; census gaps 59→86; ledger breaks still 2) |
| 8 Dec 12:18 | 0 | 0 | 0 | 1.168 | 27 | none (last buy 10:26, 1h52m ago; ledger breaks 2, enrich 3 fails/1 x 429 — counts noted for next compare) |
| 8 Dec 11:01 (baseline) | 3 since armed 01:52 | 3 | +0.0016 (3 trades: −30%, +78%, −32%) | 1.168 | 27 | none |
