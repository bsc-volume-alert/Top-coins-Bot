#!/usr/bin/env bash
# Every 10 minutes: push the dashboard's data files (no keys) to the GitHub branch "older-data" so the run can be watched remotely.
#
# READ-ONLY JOBS (owner 29 Nov 2026 01:59 UK: "Please do it, so it'll be much easier, so we can analyze everything quickly"): once a
# minute it also looks at reports/books/jobs/next.txt on the notes branch (older-coins). One line: <id> <tool>.mjs [arguments].
# A NEW id runs that tool — only a file of reports/books/tools/ on the same branch — at the lowest priority, at most 15 minutes and
# 512 MB, and its printout is published at once to older-data as jobs/<id>.txt. "DB" in the arguments is the run's database.
# The tools open the database read-only; nothing here changes the bot, its settings or its database, reads a key, or restarts
# anything. The bot's own folder is not fetched into (its own clone in $OUT/jobs/repo), so the auto-update is never disturbed.
HERE="$(cd "$(dirname "$0")/.." && pwd)"; OUT="${OLDER_OUT:-/mnt/volume_1794164707392/older}"; URL="${OLDER_PUB_URL:-$(git -C "$HERE" remote get-url origin)}"
RUN="${OLDER_RUN:-valid11}"; DB="${OLDER_JOB_DB:-$OUT/older-$RUN.db}"; JD="$OUT/jobs"; EVERY="${OLDER_PUB_EVERY:-600}"; TICK="${OLDER_JOB_TICK:-60}"
publish() {
  [ -f "$OUT/pub/state.json" ] || return 0
  if grep -rIlE 'api-key=[A-Za-z0-9]{8}|jup_[0-9a-f]{16}|X-APIKEY' "$OUT/pub" >/dev/null 2>&1; then echo "possible key in pub files - not publishing"; return 0; fi
  local T; T="$(mktemp -d)"; cp "$OUT"/pub/*.json "$T"/ 2>/dev/null; [ -d "$OUT/pub/jobs" ] && cp -r "$OUT/pub/jobs" "$T"/ 2>/dev/null
  pm2 logs older --nostream --lines 30 2>/dev/null | sed -E 's/api-key=[A-Za-z0-9-]+/api-key=***/g; s/jup_[0-9a-f]+/jup_***/g' > "$T/log-tail.txt" || true
  ( cd "$T" && git init -q && git checkout -q -b older-data && git add . && git -c user.name="older-data" -c user.email="noreply@example.com" commit -q -m "older data $(date -u +%FT%TZ)" && git push -q -f "$URL" older-data ) >/dev/null 2>&1 && echo "published $(date -u +%T)" || echo "publish failed $(date -u +%T)"
  rm -rf "$T"; }
job() { # returns 0 when a job ran (so the result is published at once)
  mkdir -p "$JD" "$OUT/pub/jobs" "$HERE/.jobs" || return 1
  [ -d "$JD/repo" ] || git init -q --bare "$JD/repo" || return 1
  git -C "$JD/repo" fetch -q "$URL" "+older-coins:refs/heads/coins" 2>/dev/null || return 1
  local line id tool args a safe=1
  line="$(git -C "$JD/repo" show coins:reports/books/jobs/next.txt 2>/dev/null | head -n 1 | tr -d '\r')"; [ -n "$line" ] || return 1
  read -r id tool args <<< "$line"
  [[ "$id" =~ ^[A-Za-z0-9_-]{1,40}$ ]] || return 1; [[ "$tool" =~ ^[a-z0-9_]{1,40}\.mjs$ ]] || return 1
  grep -qxF "$id" "$JD/done.txt" 2>/dev/null && return 1
  echo "$id" >> "$JD/done.txt" # once only, whatever happens next
  for a in $args; do [[ "$a" =~ ^[A-Za-z0-9._-]{1,64}$ ]] || safe=0; done
  local R="$OUT/pub/jobs/$id.txt"
  if [ "$safe" != 1 ]; then echo "job $id refused: an argument has characters other than letters, digits, . _ -" > "$R"; return 0; fi
  if ! git -C "$JD/repo" show "coins:reports/books/tools/$tool" > "$HERE/.jobs/$tool" 2>/dev/null; then echo "job $id: no tool reports/books/tools/$tool on older-coins" > "$R"; return 0; fi
  local argv=(); for a in $args; do [ "$a" = DB ] && argv+=("$DB") || argv+=("$a"); done
  { echo "job $id · $tool ${args} · started $(date -u '+%F %T') UTC"; ( cd "$HERE" && timeout 900 nice -n 19 node --max-old-space-size=512 ".jobs/$tool" "${argv[@]}" ) 2>&1 | head -c 200000 | sed -E 's/api-key=[A-Za-z0-9-]+/api-key=***/g; s/jup_[0-9a-f]+/jup_***/g'; echo "finished $(date -u '+%F %T') UTC (exit ${PIPESTATUS[0]})"; } > "$R.tmp" 2>&1
  mv "$R.tmp" "$R"; rm -f "$HERE/.jobs/$tool"
  ls -1t "$OUT/pub/jobs"/*.txt 2>/dev/null | tail -n +21 | xargs -r rm -f # the last 20 results are kept
  echo "job $id done $(date -u +%T)"; return 0; }
n=0
while true; do
  sleep "$TICK"; n=$((n + TICK))
  if job; then publish; n=0; continue; fi
  if [ "$n" -ge "$EVERY" ]; then publish; n=0; fi
done
