#!/usr/bin/env bash
cd <scratch>/clone || exit 1
L=<scratch>/logs
step() {
  local name=$1; shift
  while :; do
    load=$(cut -d' ' -f1 /proc/loadavg)
    if awk -v l="$load" 'BEGIN{exit !(l<=6)}'; then break; fi
    echo "waiting before $name, load $load $(date -u +%T)" >> "$L/load-waits.txt"; sleep 30
  done
  echo "load before $name: $(cut -d' ' -f1-3 /proc/loadavg)" > "$L/$name.txt"
  echo "\$ $*" >> "$L/$name.txt"
  local t0=$(date +%s)
  "$@" >> "$L/$name.txt" 2>&1
  local rc=$?
  echo "exit=$rc seconds=$(( $(date +%s) - t0 ))" >> "$L/$name.txt"
  echo "$name exit=$rc"
}
step 15-db-reset npm run db:reset
step 16-test-int npm run test:int -w @poke-life/api
step 17-e2e-all npm run test:e2e
step 18-e2e-chat-1 npx playwright test e2e/chat.spec.ts
step 19-e2e-chat-2 npx playwright test e2e/chat.spec.ts
step 20-e2e-chat-3 npx playwright test e2e/chat.spec.ts
