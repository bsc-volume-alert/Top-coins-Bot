#!/usr/bin/env bash
# every 5 min (cron): follow branch older-coins; restart the recorder only when montra/ itself changed.
# The commit the recorder is really running is kept in /root/montra-data/live.txt, so a restart that failed is tried again next time.
cd /root/montra-src || exit 0
git fetch -q --depth 1 origin older-coins || exit 0
git reset -q --hard origin/older-coins
NEW=$(git rev-parse HEAD); LIVE=/root/montra-data/live.txt; OLD=$(cat "$LIVE" 2>/dev/null)
[ "$OLD" = "$NEW" ] && exit 0
if [ -n "$OLD" ] && git cat-file -e "$OLD^{commit}" 2>/dev/null && [ -z "$(git diff --name-only "$OLD" "$NEW" -- montra)" ]; then echo "$NEW" > "$LIVE"; exit 0; fi
if ${PM2:-pm2} restart montra >/dev/null; then echo "$NEW" > "$LIVE"; echo "$(date -u +%FT%TZ) updated to ${NEW:0:7}, restarted"; else echo "$(date -u +%FT%TZ) restart FAILED at ${NEW:0:7}, will retry"; fi
