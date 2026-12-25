#!/usr/bin/env bash
set -u
S=<S>
cd "$S/clone"
step() {
  local name=$1; shift
  local load
  load=$(cut -d' ' -f1 /proc/loadavg)
  echo "[$(date -u +%H:%M:%S)] start $name load=$load" >> "$S/logs/03-checks-summary.log"
  local t0=$SECONDS
  "$@" > "$S/logs/03-$name.log" 2>&1
  local rc=$?
  echo "[$(date -u +%H:%M:%S)] end $name exit=$rc secs=$((SECONDS - t0))" >> "$S/logs/03-checks-summary.log"
}
step lint npm run lint
step typecheck npm run typecheck
step test npm test
step build npm run build
step lint-again npm run lint
echo done >> "$S/logs/03-checks-summary.log"
