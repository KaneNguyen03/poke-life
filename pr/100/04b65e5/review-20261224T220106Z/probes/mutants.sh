#!/usr/bin/env bash
set -uo pipefail
c=<scratch>/clone
log=<scratch>/logs/mutants.log
repeat="${REPEAT:-2}"
cd "$c" || exit 1
for m in "$@"; do
  git checkout -q -- apps/web/src/shared/i18n/i18n.tsx apps/web/src/features/bowl-builder/BowlBuilderPage.tsx apps/web/index.html
  python3 <scratch>/mutate.py "$m" >/dev/null || { echo "== $m: could not apply" | tee -a "$log"; continue; }
  {
    echo "== mutant $m ($(date -u +%T), load $(cut -d' ' -f1 /proc/loadavg))"
    git diff --stat | tail -1
    git diff -U1 | grep -E '^[+-][^+-]' | sed 's/^/    /'
  } >>"$log"
  if ! npm run build -w @poke-life/web ><scratch>/logs/mutant-build-$m.log 2>&1; then
    echo "   build failed (see mutant-build-$m.log)" | tee -a "$log"
    continue
  fi
  npx --no-install playwright test e2e/header.spec.ts -g "the first three frames" --repeat-each "$repeat" --reporter=list ><scratch>/logs/mutant-run-$m.log 2>&1
  code=$?
  {
    echo "   playwright exit $code"
    grep -E '^\s+(✓|✘|-)\s' <scratch>/logs/mutant-run-$m.log | sed -E 's/the first three frames a cold load of the builder paints are in the language chosen, its heading and the page.s lang: //' | sed 's/^/   /'
    grep -E '^\s+[0-9]+ (passed|failed|flaky)' <scratch>/logs/mutant-run-$m.log | sed 's/^/   /'
    grep -E '^\s+[-+]\s+"(lang|heading)"' <scratch>/logs/mutant-run-$m.log | sort | uniq -c | head -6 | sed 's/^/   /'
  } >>"$log"
done
git checkout -q -- apps/web/src/shared/i18n/i18n.tsx apps/web/src/features/bowl-builder/BowlBuilderPage.tsx apps/web/index.html
git status --short >>"$log"
echo "mutants done" >>"$log"
