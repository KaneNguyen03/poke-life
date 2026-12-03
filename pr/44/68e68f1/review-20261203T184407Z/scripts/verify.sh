#!/usr/bin/env bash
set -u
cd /tmp/tmp.sN95cKdYOH/clone
L=/tmp/tmp.sN95cKdYOH/logs
step() {
  local name=$1; shift
  while [ "$(awk '{print int($1)}' /proc/loadavg)" -ge 4 ]; do sleep 15; done
  echo "== $name: $* (load $(cut -d' ' -f1 /proc/loadavg)) $(date -u +%T)" | tee -a $L/verify-summary.log
  "$@" > "$L/$name.log" 2>&1
  local rc=$?
  echo "   exit $rc $(date -u +%T)" | tee -a $L/verify-summary.log
  return 0
}
step 02-lint npm run lint
step 03-typecheck npm run typecheck
step 04-test npm test
step 05-build npm run build
step 06-lint-after-build npm run lint
step 07-db-reset npm run db:reset
step 08-test-int npm run test:int -w @poke-life/api
echo DONE >> $L/verify-summary.log
