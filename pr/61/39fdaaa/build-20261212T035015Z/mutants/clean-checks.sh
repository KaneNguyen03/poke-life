#!/usr/bin/env bash
set -u
clone=<scratch>/clone
log=<scratch>/checks-final
mkdir -p "$log"
cd "$clone"
step() {
  local name=$1; shift
  { echo "\$ $*"; "$@"; } > "$log/$name.log" 2>&1
  local code=$?
  echo "$name exit=$code" | tee -a "$log/summary.txt"
  return 0
}
echo "head $(git rev-parse HEAD)" > "$log/summary.txt"
step 01-npm-ci npm ci
step 02-lint npm run lint
step 03-typecheck npm run typecheck
step 04-test npm test
step 05-build npm run build
step 06-lint-after-build npm run lint
step 07-db-reset npm run db:reset
step 08-test-int npm run test:int -w @poke-life/api
step 09-guards-selftest node scripts/guards/guards.test.mjs
step 10-plan-scope node scripts/guards/plan-scope.mjs --title "feat(web): restyle the menu, the bowl builder and the cart" --body-file <scratch>/body-draft.md --base origin/main
step 11-e2e npm run test:e2e
echo done >> "$log/summary.txt"
