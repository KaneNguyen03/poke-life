#!/usr/bin/env bash
set -uo pipefail
S=<scratch>
cd $S/clone
step() {
  local n=$1 name=$2; shift 2
  $S/probe/waitload.sh > /dev/null
  local t=$(date +%s)
  ( "$@" ) > "$S/logs/$n-$name.log" 2>&1
  local code=$?
  echo "$n $name exit $code ($(( $(date +%s) - t ))s) load $(cut -d' ' -f1 /proc/loadavg)" | tee -a $S/logs/summary.txt
}
step 02 lint npm run lint
step 03 typecheck npm run typecheck
step 04 test npm test
step 05 build npm run build
step 06 lint-after-build npm run lint
step 07 db-reset npm run db:reset
step 08 test-int npm run test:int -w @poke-life/api
step 09 guards-selftest node scripts/guards/guards.test.mjs
step 10 no-exists-only node scripts/guards/no-exists-only-tests.mjs
step 11 plan-scope node scripts/guards/plan-scope.mjs --pr 71
step 12 pr-title node scripts/guards/pr-title.mjs --title "feat(admin): catalog management"
step 13 harness node scripts/guards/harness-change.mjs
step 14 gitleaks gitleaks git . --no-banner --redact --verbose -c .gitleaks.toml --log-opts=origin/main..HEAD
step 15 no-env bash scripts/guards/no-env-files.sh .
step 16 e2e npm run test:e2e
step 17 e2e-catalog-x3 npx playwright test e2e/catalog.spec.ts --repeat-each=3
echo done >> $S/logs/summary.txt
