#!/usr/bin/env bash
set -u
cd /tmp/tmp.C5lCrMve4m/clone || exit 1
L=/tmp/tmp.C5lCrMve4m/logs
waitload() {
  while :; do
    l=$(cut -d' ' -f1 /proc/loadavg)
    awk -v l="$l" 'BEGIN{exit !(l<=4)}' && break
    echo "$(date -u +%T) load $l > 4, waiting" >> "$L/03-verify-summary.log"
    sleep 30
  done
  echo "$(date -u +%T) load $(cut -d' ' -f1 /proc/loadavg) start $1" >> "$L/03-verify-summary.log"
}
step() {
  name="$1"; shift
  waitload "$name"
  s=$(date +%s)
  "$@" > "$L/03-$name.log" 2>&1
  rc=$?
  echo "$(date -u +%T) $name exit $rc ($(( $(date +%s) - s ))s)" >> "$L/03-verify-summary.log"
  return 0
}
: > "$L/03-verify-summary.log"
step lint npm run lint
step typecheck npm run typecheck
step unit npm test
step build npm run build
step lint2 npm run lint
step dbreset npm run db:reset
step testint npm run test:int -w @poke-life/api
step e2e1 npm run test:e2e
step e2e2 npm run test:e2e
step e2e3 npm run test:e2e
echo "$(date -u +%T) done" >> "$L/03-verify-summary.log"
