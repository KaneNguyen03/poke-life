#!/usr/bin/env bash
set -u
C=<clone>
O=<work>/r3/verify; mkdir -p "$O"; : > "$O/summary.txt"
cd "$C"
step() {
  local name=$1; shift
  while [ "$(cut -d' ' -f1 /proc/loadavg | cut -d. -f1)" -gt 6 ]; do sleep 15; done
  local start=$(date +%s)
  "$@" > "$O/$name.log" 2>&1
  local code=$?
  echo "$name exit=$code ($(( $(date +%s) - start ))s)" >> "$O/summary.txt"
}
step npm-ci npm ci
step lint npm run lint
step typecheck npm run typecheck
step test npm test
step build npm run build
step lint-after-build npm run lint
step db-reset npm run db:reset
step test-int npm run test:int -w @poke-life/api
step guards-selftest node scripts/guards/guards.test.mjs
step e2e npx --no-install playwright test
echo DONE >> "$O/summary.txt"
