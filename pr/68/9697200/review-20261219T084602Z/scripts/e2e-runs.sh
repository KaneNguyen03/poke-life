#!/usr/bin/env bash
# e2e runs of the board case: clean three times, then with single mutants applied to a fresh web build
cd <scratch>/clone || exit 1
M=<scratch>/logs/mutants
W=<home>/qa/pr68-r2/notes/waitload.sh
run() {
  name=$1; shift
  git checkout -q -- apps/web
  [ $# -gt 0 ] && python3 <home>/qa/pr68-r2/notes/apply-mutants.py . "$@" > "$M/e2e-$name.txt" 2>&1
  $W >/dev/null
  npm run build -w @poke-life/web >> "$M/e2e-$name.txt" 2>&1 || { echo "$name build failed"; return; }
  npm run test:e2e -- e2e/admin-orders.spec.ts $EXTRA >> "$M/e2e-$name.txt" 2>&1
  code=$?
  echo "exit $code" >> "$M/e2e-$name.txt"
  echo "$name: exit $code $(grep -E '[0-9]+ (passed|failed)' "$M/e2e-$name.txt" | tr '\n' ' ')"
}
EXTRA="--repeat-each=3" run clean-x3
EXTRA="" run M6 M6
EXTRA="" run R3 R3
EXTRA="" run R1-R2-R7 R1 R2 R7
git checkout -q -- apps/web
$W >/dev/null
npm run build -w @poke-life/web > "$M/rebuild-clean.txt" 2>&1; echo "rebuild clean exit $?"
git status --short
