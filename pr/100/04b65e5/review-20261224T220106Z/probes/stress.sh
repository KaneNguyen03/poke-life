#!/usr/bin/env bash
set -uo pipefail
c=<scratch>/clone
log=<scratch>/logs/stress.log
mode="$1"
n="${2:-20}"
cd "$c" || exit 1
pids=()
if [ "$mode" = busy ]; then
  bash -c 'while :; do :; done' &
  pids+=($!)
  bash -c 'while :; do :; done' &
  pids+=($!)
  echo "busy loops started: pids ${pids[*]}" >>"$log"
fi
echo "== stress $mode x$n per case at $(date -u +%T), load $(cut -d' ' -f1-3 /proc/loadavg), head $(git rev-parse --short HEAD), i18n $(git hash-object apps/web/src/shared/i18n/i18n.tsx)" >>"$log"
npx --no-install playwright test e2e/header.spec.ts -g "the first three frames" --repeat-each "$n" --reporter=list ><scratch>/logs/stress-$mode-run.log 2>&1
code=$?
end_load="$(cut -d' ' -f1-3 /proc/loadavg)"
for p in "${pids[@]}"; do kill "$p" && echo "stopped busy loop pid $p" >>"$log"; done
{
  echo "   playwright exit $code, load at end $end_load"
  grep -cE '^\s+✓' <scratch>/logs/stress-$mode-run.log | sed 's/^/   passed lines: /'
  grep -cE '^\s+✘' <scratch>/logs/stress-$mode-run.log | sed 's/^/   failed lines: /'
  grep -E '^\s+[0-9]+ (passed|failed|flaky)|^\s+[0-9.]+(s|m)' <scratch>/logs/stress-$mode-run.log | sed 's/^/   /'
  grep -oE 'browser \([0-9.]+(ms|s)\)' <scratch>/logs/stress-$mode-run.log | sed -E 's/browser \((.*)\)/\1/' | sort -n | tr '\n' ' ' | sed 's/^/   durations: /'
  echo
} >>"$log"
