#!/usr/bin/env bash
# every 5 min (cron): follow branch older-coins; restart the recorder only when montra/ itself changed.
# The commit the recorder is really running is kept in /root/montra-data/live.txt, so a restart that failed is tried again next time.
cd /root/montra-src || exit 0
git fetch -q --depth 1 origin older-coins || exit 0
git reset -q --hard origin/older-coins
P=${PM2:-pm2}; NOW=$(date -u +%FT%TZ)
# the live trader (montra/trader.mjs) runs as its own pm2 app; it starts in dry run and only the owner's page button + key file make it trade
if [ -f montra/trader.mjs ] && ! $P describe montra-trader >/dev/null 2>&1; then
  if $P start montra/trader.mjs --name montra-trader --max-memory-restart 200M >/dev/null 2>&1; then $P save >/dev/null 2>&1; echo "$NOW trader started"; else echo "$NOW trader start FAILED"; fi
fi
NEW=$(git rev-parse HEAD); LIVE=${MONTRA_LIVE_FILE:-/root/montra-data/live.txt}; OLD=$(cat "$LIVE" 2>/dev/null)
[ "$OLD" = "$NEW" ] && exit 0
REC=1; TRD=1
if [ -n "$OLD" ] && git cat-file -e "$OLD^{commit}" 2>/dev/null; then
  CH=$(git diff --name-only "$OLD" "$NEW" -- montra)
  if [ -z "$CH" ]; then echo "$NEW" > "$LIVE"; exit 0; fi
  echo "$CH" | grep -qE 'montra/(trader|live|evm)\.mjs' || TRD=0
  echo "$CH" | grep -qvE 'montra/(trader|live|evm)\.mjs' || REC=0
fi
OK=1
if [ "$TRD" = 1 ]; then if $P restart montra-trader >/dev/null 2>&1; then echo "$NOW trader restarted at ${NEW:0:7}"; else OK=0; echo "$NOW trader restart FAILED at ${NEW:0:7}, will retry"; fi; fi
if [ "$REC" = 1 ]; then if $P restart montra >/dev/null; then echo "$NOW updated to ${NEW:0:7}, restarted"; else OK=0; echo "$NOW restart FAILED at ${NEW:0:7}, will retry"; fi; fi
[ "$OK" = 1 ] && echo "$NEW" > "$LIVE"
