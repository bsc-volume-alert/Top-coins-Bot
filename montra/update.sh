#!/usr/bin/env bash
# every 5 min (cron): follow branch older-coins; restart the recorder only when montra/ itself changed
cd /root/montra-src || exit 0
git fetch -q --depth 1 origin older-coins || exit 0
OLD=$(git rev-parse HEAD); NEW=$(git rev-parse origin/older-coins); [ "$OLD" = "$NEW" ] && exit 0
CH=$(git diff --name-only "$OLD" "$NEW" -- montra | wc -l)
git reset -q --hard origin/older-coins
if [ "$CH" -gt 0 ]; then ${PM2:-pm2} restart montra >/dev/null && echo "$(date -u +%FT%TZ) updated to ${NEW:0:7}, restarted"; fi
