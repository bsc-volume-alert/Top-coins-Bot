# BNB News-Burst viewer and offline trading modules

This branch leaves the watch-only recorder unchanged. No signer, armed mode, orders, private RPC calls from the website, or withdrawal endpoint. Do not fund or use this release for real orders.

## Review locally

Use Node 22.23 or newer in this directory. Install the locked dependencies for wallet and ABI tests with npm ci --ignore-scripts.

    node grad.test.mjs
    node platform.test.mjs
    node simulation.test.mjs
    node wallet.test.mjs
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

## Disarmed commissioning review

From a separate checkout of this branch on the BNB host, use the existing private BNB_DIR and run `node readiness.mjs 3`. The report checks up to three graduated destinations and three recently active curve tokens. This consumes provider calls, including possible fallback. It needs the recorder database, watch-only status and configured primary RPC. It never signs, broadcasts or writes to the feed database. The approximate $3 simulation uses the status price, which may be stale. The simulated balance override does not prove wallet solvency. Missing or unsupported routes cannot pass. Never infer live eligibility from this report.

The new sellCheck compares token balances before and after purchase, checks both sale timings against a fixed block height, rechecks the block hash and reports the worse gas-inclusive loss using the provider gas quote. It retains diagnostic zero minimums unless explicitly given minTokens and minWei. Tax separation, production bounds and migration while holding still require independent verification.

## Vault provisioning is separate from funding

Provision only after server isolation and source review on the dedicated BNB host. The interactive wallet.mjs init command requires a private root TTY and the exact deployment path below /root/bnb-burst/repo/reports/books/bnb. It writes an encrypted Ethereum V3 keystore under /root/bnb-burst/vault outside the repository. The host path guard cannot independently authenticate a droplet. Confirm its identity first. Use a strong unique passphrase held privately by the owner. Never send it through chat, logs, scripts or the dashboard. Loss of either the passphrase or keystore can permanently lose funds. Establish a secure owner-controlled recovery procedure before funding.

Use wallet.mjs verify in the same private console to decrypt and independently compare the displayed public address. Never fund a test fixture, an address supplied by chat or an unverified address. This tool does not unlock the running bot. The host must isolate the signer from deployment and dashboard access before production use.

## Live market preview

Use Node 24 with outbound HTTPS to bsc-rpc.publicnode.com. Run node preview.mjs and node snapshot.mjs to build the separate illustrative dashboard and dated server report. Run node --use-env-proxy live.mjs for a loopback-only market reader on port 3000. The --cloud-preview option is for the authenticated private Cloud preview only. This preview has no built-in authentication, signer, recorder credentials or access to the trading database.

The public endpoint is sampled on demand, roughly every five seconds. The market page follows eight factory-checked pairs from the 15 December diagnostic and Flap Portal events. The last 666 blocks ending three blocks behind the tip approximate five minutes. Provider omissions and reorganisations are possible. Data older than 30 seconds is flagged. Never use this view to trigger orders.

For the separate HTTPS recorder viewer (web.mjs), set BNB_VIEW_DATA to a private writable directory outside BNB_DIR. Give the viewer account read-only access to recorder status and SQLite files including WAL and shared memory, with no access to secrets. Without BNB_VIEW_DATA the local default is the existing data directory.
