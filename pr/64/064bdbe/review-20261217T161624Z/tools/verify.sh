#!/usr/bin/env bash
cd <scratch>/clone || exit 1
L=../logs/verify; mkdir -p $L
run() { local name=$1; shift; echo "== $name: $* ($(date -u +%H:%M:%S))" >> $L/summary.txt; "$@" > $L/$name.log 2>&1; local rc=$?; echo "$name exit $rc ($(date -u +%H:%M:%S))" >> $L/summary.txt; }
run lint npm run lint
run typecheck npm run typecheck
run test npm test
run build npm run build
run lint-after-build npm run lint
run db-reset npm run db:reset
run test-int npm run test:int -w @poke-life/api
run guards-selftest node scripts/guards/guards.test.mjs
run db-reset-2 npm run db:reset
run e2e npx --no-install playwright test
echo DONE >> $L/summary.txt
