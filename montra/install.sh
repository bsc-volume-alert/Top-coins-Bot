#!/usr/bin/env bash
# Montra recorder — one-time install (owner 2 Dec 2026). Read-only research program: no wallet, no trading, no keys printed.
# Puts the code in /root/montra-src (branch older-coins), runs it under pm2 as "montra" (memory cap 400 MB),
# opens port 8794, and adds a 5-minute auto-update so later changes go live by themselves.
set -e
REPO=https://github.com/bsc-volume-alert/Top-coins-Bot.git
[ -d /root/montra-src/.git ] || git clone -q --depth 1 -b older-coins "$REPO" /root/montra-src
cd /root/montra-src && git fetch -q --depth 1 origin older-coins && git reset -q --hard origin/older-coins
mkdir -p /root/montra-data
if pm2 describe montra >/dev/null 2>&1; then pm2 restart montra >/dev/null; else pm2 start montra/recorder.mjs --name montra --max-memory-restart 400M --node-args="--max-old-space-size=350" >/dev/null; fi
pm2 save >/dev/null
if command -v ufw >/dev/null && ufw status | grep -q "Status: active"; then ufw allow 8794/tcp >/dev/null; fi
PM2=$(command -v pm2)
# "|| true": with an empty crontab grep finds nothing and exits 1, which under set -e ended the bracket before the echo (the cron line was never added, 2 Dec)
( crontab -l 2>/dev/null | grep -v montra/update.sh || true; echo "*/5 * * * * PM2=$PM2 bash /root/montra-src/montra/update.sh >> /root/montra-data/update.log 2>&1" ) | crontab -
sleep 5; pm2 describe montra | grep -E "status|restarts" | head -2
KEY=$(grep -E '^WEB_KEY=' /root/older/.env | cut -d= -f2- | tr -d '"')
echo; echo "Montra recorder installed. Your page:"; echo "http://159.89.50.72:8794/?k=$KEY"
