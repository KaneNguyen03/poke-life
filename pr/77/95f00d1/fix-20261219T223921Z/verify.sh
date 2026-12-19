#!/usr/bin/env bash
clone=$1
out=$2
cd "$clone" || exit 2

gate() {
  local waited=0
  while :; do
    local load
    load=$(cut -d' ' -f1 /proc/loadavg)
    if awk -v l="$load" 'BEGIN { exit !(l <= 6) }'; then break; fi
    if [ "$waited" -ge 480 ] && awk -v l="$load" 'BEGIN { exit !(l < 8) }'; then
      echo "gate: started at load $load after ${waited}s above 6" >> "$out/gates.txt"
      break
    fi
    sleep 15
    waited=$((waited + 15))
  done
  echo "$1 start load=$(cut -d' ' -f1-3 /proc/loadavg)" >> "$out/gates.txt"
}

step() {
  local name=$1
  shift
  gate "$name"
  { echo "\$ $*"; "$@"; } > "$out/$name.txt" 2>&1
  local status=$?
  echo "exit=$status" >> "$out/$name.txt"
  echo "$name exit=$status" >> "$out/summary.txt"
}

step 01-npm-ci npm ci
step 02-lint npm run lint
step 03-typecheck npm run typecheck
step 04-test npm test
step 05-build npm run build
step 06-lint-after-build npm run lint
step 07-db-reset npm run db:reset
step 08-migrate-diff bash -c 'cd apps/api && node ../../scripts/dev-env.mjs npx --no-install prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --exit-code'
step 09-test-int npm run test:int -w @poke-life/api
step 10-test-e2e npm run test:e2e
step 11-guards-selftest node scripts/guards/guards.test.mjs
step 12-module-table bash -c 'node scripts/guards/module-table.test.mjs && node scripts/guards/module-table.mjs'
step 13-doc-links bash -c 'node scripts/guards/doc-links.test.mjs && node scripts/guards/doc-links.mjs --list'
step 14-defect-register bash -c 'node scripts/guards/defect-register.test.mjs && node scripts/guards/defect-register.mjs && node scripts/guards/v1-checks.mjs'
step 15-planted-selftest node evals/planted/run.test.mjs
step 16-planted-case node evals/planted/run.mjs --only p72-lint-module-edge-chat
echo done >> "$out/summary.txt"
