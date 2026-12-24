#!/usr/bin/env bash
set -uo pipefail
c=<scratch>/clone
log=<scratch>/logs/patch-by-hand.log
mode="$1"
n="${2:-10}"
cd "$c" || exit 1
git checkout -q -- apps/web/src/shared/i18n/i18n.tsx
git apply evals/planted/cases/p100-lang-set-after-first-paint/defect.patch || { echo "patch did not apply" >>"$log"; exit 1; }
echo "== defect.patch applied by hand; i18n blob $(git hash-object apps/web/src/shared/i18n/i18n.tsx) (main's is 800fe19f); mode $mode x$n per case; $(date -u +%T) load $(cut -d' ' -f1-3 /proc/loadavg)" >>"$log"
if [ ! -f <scratch>/patched-built ]; then
  npm run build -w @poke-life/web ><scratch>/logs/patch-build.log 2>&1 || { echo "build failed" >>"$log"; git checkout -q -- apps/web/src/shared/i18n/i18n.tsx; exit 1; }
  touch <scratch>/patched-built
fi
pids=()
if [ "$mode" = busy ]; then
  bash -c 'while :; do :; done' &
  pids+=($!)
  bash -c 'while :; do :; done' &
  pids+=($!)
  echo "   busy loops: pids ${pids[*]}" >>"$log"
fi
npx --no-install playwright test e2e/header.spec.ts -g "the first three frames" --repeat-each "$n" --reporter=list ><scratch>/logs/patch-run-$mode.log 2>&1
code=$?
for p in "${pids[@]}"; do kill "$p" && echo "   stopped busy loop pid $p" >>"$log"; done
{
  echo "   playwright exit $code, load at end $(cut -d' ' -f1-3 /proc/loadavg)"
  for k in "vi chosen in a en-US" "en chosen in a vi-VN"; do
    echo "   $k: passed $(grep -E '^\s+✓' <scratch>/logs/patch-run-$mode.log | grep -c "$k"), failed $(grep -E '^\s+✘' <scratch>/logs/patch-run-$mode.log | grep -c "$k")"
  done
  grep -E '^\s+[-+]\s+"(lang|heading)"' <scratch>/logs/patch-run-$mode.log | sed 's/^ *//' | sort | uniq -c | sed 's/^/   /'
} >>"$log"
git checkout -q -- apps/web/src/shared/i18n/i18n.tsx
git status --short >>"$log"
