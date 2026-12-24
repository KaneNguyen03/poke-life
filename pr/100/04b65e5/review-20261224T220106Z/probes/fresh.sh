#!/usr/bin/env bash
set -uo pipefail
c=<scratch>/clone
log=<scratch>/logs/fresh-ci-runs.log
n="${1:-12}"
cd "$c" || exit 1
git checkout -q -- apps/web/src/shared/i18n/i18n.tsx
git apply evals/planted/cases/p100-lang-set-after-first-paint/defect.patch || exit 1
npm run build -w @poke-life/web ><scratch>/logs/fresh-build.log 2>&1 || { echo build failed >>"$log"; git checkout -q -- apps/web/src/shared/i18n/i18n.tsx; exit 1; }
git checkout -q -- apps/web/src/shared/i18n/i18n.tsx
echo "== defect.patch built into apps/web/dist (sources restored after the build); $n fresh invocations of the case's playwright step with CI=1 (one retry), as the runner runs it; $(date -u +%T)" >>"$log"
for i in $(seq 1 "$n"); do
  l="$(cut -d' ' -f1 /proc/loadavg)"
  out="$(CI=1 npx --no-install playwright test e2e/header.spec.ts -g "the first three frames a cold load of the builder paints are in the language chosen, its heading and the page's lang: vi chosen in a en-US browser" --reporter=list 2>&1)"
  code=$?
  summary="$(grep -E '^\s+[0-9]+ (passed|failed|flaky)' <<<"$out" | tr -s ' ' | tr '\n' ' ')"
  echo "   run $i: exit $code (load $l) $summary -> $([ $code -eq 0 ] && echo SURVIVED || echo CAUGHT)" >>"$log"
done
git status --short >>"$log"
