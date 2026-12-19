#!/usr/bin/env bash
# runs the repository's checks one at a time in the scratch clone, each after the load gate
cd <scratch>/clone || exit 1
L=<scratch>/logs
W=<home>/qa/pr68-r3/notes/waitload.sh
step() {
  name=$1; shift
  $W >/dev/null
  start=$(date -u +%T); load=$(cut -d' ' -f1 /proc/loadavg)
  ( time "$@" ) > "$L/$name.txt" 2>&1
  code=$?
  echo "exit $code" >> "$L/$name.txt"
  echo "$name started $start load $load exit $code"
}
step 01-npm-ci npm ci
step 02-lint npm run lint
step 03-typecheck npm run typecheck
step 04-test npm test
step 05-build npm run build
step 06-lint-after-build npm run lint
step 07-db-reset npm run db:reset
step 08-test-int npm run test:int -w @poke-life/api
step 09-e2e npm run test:e2e
step 10-guards node scripts/guards/guards.test.mjs
step 11-plan-scope node scripts/guards/plan-scope.mjs --pr 68
step 12-pr-title node scripts/guards/pr-title.mjs --title "feat(admin): orders board"
step 13-agent-guard-selftest node .claude/hooks/guard.test.mjs
echo all done
