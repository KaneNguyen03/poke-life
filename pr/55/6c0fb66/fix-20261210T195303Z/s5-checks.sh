#!/usr/bin/env bash
set -u
cd <scratch>/clone || exit 2
L=<scratch>/logs
wait_load() {
  for _ in $(seq 1 60); do
    awk '{exit !($1<=6)}' /proc/loadavg && return
    sleep 20
  done
}
step() {
  local name="$1"; shift
  wait_load
  echo "== $name start $(date -u +%H:%M:%S) load $(cut -d' ' -f1 /proc/loadavg)"
  "$@" > "$L/s5-$name.log" 2>&1
  echo "== $name exit $?"
}
step lint npm run lint
step typecheck npm run typecheck
step unit npm test
step build npm run build
step dbreset npm run db:reset
step int npm run test:int
step plan-scope node scripts/guards/plan-scope.mjs --title "fix(api): demo QA S5 holes" --body-file "$L/s5-body.md"
step exists node scripts/guards/no-exists-only-tests.mjs
step v1-checks node scripts/guards/v1-checks.mjs
