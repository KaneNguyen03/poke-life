#!/usr/bin/env bash
# sets.sh <label> <dist folder> <quiet|busy|fresh> <n> <grep>
set -uo pipefail
S=<scratch>
c=$S/clone
label="$1"; dist="$2"; mode="$3"; n="$4"; grep="$5"
log=$S/logs/sets.log
cd "$c" || exit 1
rm -rf apps/web/dist && cp -r "$dist" apps/web/dist
pids=()
if [ "$mode" = busy ]; then
  bash -c 'while :; do :; done' &
  pids+=($!)
  bash -c 'while :; do :; done' &
  pids+=($!)
fi
echo "== $label $mode x$n ($(date -u +%T), load $(cut -d' ' -f1-3 /proc/loadavg)) web build $(ls apps/web/dist/assets | grep -E '^index-.*\.js$') ${pids[*]:+busy loop pids ${pids[*]}}" >>"$log"
files=()
if [ "$mode" = fresh ]; then
  for i in $(seq 1 "$n"); do
    f=$S/logs/$label-$mode-$i.json
    CI=1 PLAYWRIGHT_JSON_OUTPUT_NAME=$f npx --no-install playwright test e2e/header.spec.ts -g "$grep" --reporter=json >/dev/null 2>$S/logs/$label-$mode-$i.err
    echo "   invocation $i: exit $? (load $(cut -d' ' -f1 /proc/loadavg))" >>"$log"
    files+=("$f")
  done
else
  f=$S/logs/$label-$mode.json
  PLAYWRIGHT_JSON_OUTPUT_NAME=$f npx --no-install playwright test e2e/header.spec.ts -g "$grep" --repeat-each "$n" --reporter=json >/dev/null 2>$S/logs/$label-$mode.err
  echo "   playwright exit $?" >>"$log"
  files+=("$f")
fi
for p in "${pids[@]}"; do kill "$p" && echo "   stopped busy loop pid $p" >>"$log"; done
echo "   load at end $(cut -d' ' -f1-3 /proc/loadavg)" >>"$log"
node $S/classify.mjs "${files[@]}" > $S/logs/$label-$mode.classified.txt
tail -1 $S/logs/$label-$mode.classified.txt | sed 's/^/   /' >>"$log"
