#!/usr/bin/env bash
set -u
S=<S>
cd "$S/clone"
gate() {
  local i l
  for ((i = 0; i < 36; i++)); do
    l=$(cut -d' ' -f1 /proc/loadavg)
    awk -v l="$l" 'BEGIN{exit !(l <= 7)}' && break
    sleep 10
  done
  echo "[$(date -u +%H:%M:%S)] gate waited $((i * 10))s load=$(cut -d' ' -f1 /proc/loadavg)" >>"$S/logs/checks-summary.log"
}
step() {
  local name=$1; shift
  gate
  local t0=$SECONDS
  "$@" >"$S/logs/check-$name.log" 2>&1
  echo "[$(date -u +%H:%M:%S)] $name exit=$? secs=$((SECONDS - t0))" >>"$S/logs/checks-summary.log"
}
step infra node --test infra/test/
step ops bash -c 'cd apps/api && npx vitest run src/modules/ops/ops.test.ts'
step lint npm run lint
step typecheck npm run typecheck
step test npm test
step build npm run build
step lint-again npm run lint
step guards node scripts/guards/guards.test.mjs
step plan-scope node scripts/guards/plan-scope.mjs --pr 101
step doc-links node scripts/guards/doc-links.mjs
echo done >>"$S/logs/checks-summary.log"
