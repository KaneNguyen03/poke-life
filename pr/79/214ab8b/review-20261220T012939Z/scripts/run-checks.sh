#!/usr/bin/env bash
cd <scratch>/clone || exit 1
L=<scratch>/logs
step() {
  local name=$1; shift
  while :; do
    load=$(cut -d' ' -f1 /proc/loadavg)
    if awk -v l="$load" 'BEGIN{exit !(l<=6)}'; then break; fi
    echo "waiting, load $load" >> "$L/load-waits.txt"; sleep 30
  done
  echo "load before $name: $(cut -d' ' -f1-3 /proc/loadavg)" > "$L/$name.txt"
  echo "\$ $*" >> "$L/$name.txt"
  local t0=$(date +%s)
  "$@" >> "$L/$name.txt" 2>&1
  local rc=$?
  echo "exit=$rc seconds=$(( $(date +%s) - t0 ))" >> "$L/$name.txt"
  echo "$name exit=$rc"
}
step 02-lint npm run lint
step 03-typecheck npm run typecheck
step 04-test npm test
step 05-build npm run build
step 06-lint-after-build npm run lint
