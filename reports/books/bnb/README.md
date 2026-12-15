# BNB News-Burst viewer and offline trading modules

This branch leaves the watch-only recorder unchanged. No signer, armed mode, orders, private RPC calls from the website, or withdrawal endpoint. Do not fund or use this release for real orders.

## Review locally

Use Node 22.23 or newer in this directory. No package installation is needed.

    node grad.test.mjs
    node platform.test.mjs
    node web.mjs --demo

The sample viewer binds to http://127.0.0.1:8795 and generates illustrative figures. Run it only on a private local machine. For a private local test against a recorder, set BNB_DIR to its directory and run node web.mjs --local. Both local modes have no authentication. Neither is suitable for a reverse proxy or public forwarding.

## Authenticated viewer

Run web.mjs as a separate process with no flags. Supply BNB_DIR, BNB_VIEW_USER, BNB_VIEW_PASSWORD (random, at least 20 characters), BNB_TLS_KEY and BNB_TLS_CERT (absolute paths to a private key and certificate chain) through the process environment. BNB_PORT defaults to 8795. Use a dedicated low privilege viewer account. Restrict inbound access, rate limit the TLS listener and keep credentials out of command lines, source files and URLs. A browser login grants read-only access to all records. Serve only after owner approval.

The viewer reads data/status.json and data/bnb.db and writes a separate data/platform.db. Keep that directory private. Back up SQLite via the SQLite backup API. Restart the viewer after restoring or replacing databases. The recorder's five-second status snapshot limits freshness even though the page polls every second. Market changes require a priced observation no more than five minutes before each historical checkpoint. Historical token metadata alone cannot supply historical prices.

## Review boundaries

- The dashboard follows the requested section order with a provisional gold theme. No trades in the independent journal means zero recorded settlements. Unknown infrastructure costs and balances are not inferred. Realised statistics are per settlement, so partial sales require position aggregation before live use.
- Market signals are diagnostic. The recorder lacks a durable applied block watermark, complete rollback, trustworthy economic buyer mapping, fresh validated quote history and verified V2 fills. Scanning skips the most recent reported block. A status snapshot cannot prove completeness. Missed peaks are estimates and exclude missing data. The scanner does not claim counterfactual profits.
- books.mjs accepts wallet evidence, GMGN values and executable depth when available. The current reader supplies none of these. The rule functions and exit state are offline modules. A healthy inactivity clock must restart on outages.
- ledger.mjs exercises reservation, replacement and receipt bookkeeping with caller-provided state. It is disconnected from the web API. External receipt and balance verification, gas and fee policy, restart reconciliation against chain state, loss accounting, live migration, emergency exits, authenticated operator actions and execution remain unimplemented.
- grad.mjs is a separate read-only audit. It cannot authorise curve entries. Real chain and provider tests remain outstanding.
- Before release, test failure recovery, sustained load, credentials, HTTPS, actual provider costs and alert delivery. Health messages currently go to local process output. There is no external alert delivery.
