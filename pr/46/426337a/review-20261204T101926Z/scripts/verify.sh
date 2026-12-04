#!/usr/bin/env bash
set -u
cd /tmp/tmp.S0JQDyXhmH/clone
L=/tmp/tmp.S0JQDyXhmH/logs
step() {
  local name=$1; shift
  while awk '{exit !($1 > 4)}' /proc/loadavg; do sleep 15; done
  echo "== $name: $* (load $(cut -d' ' -f1 /proc/loadavg)) $(date -u +%T)" | tee -a $L/verify-summary.log
  "$@" > "$L/$name.log" 2>&1
  echo "   exit $? $(date -u +%T)" | tee -a $L/verify-summary.log
}
step 10-npm-ci npm ci
step 11-lint npm run lint
step 12-typecheck npm run typecheck
step 13-test npm test
step 14-build npm run build
step 15-lint-after-build npm run lint
step 16-db-reset npm run db:reset
step 17-test-int npm run test:int -w @poke-life/api
echo DONE >> $L/verify-summary.log
