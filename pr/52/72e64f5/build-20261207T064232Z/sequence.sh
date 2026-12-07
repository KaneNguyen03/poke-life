#!/usr/bin/env bash
set -u
clone=/tmp/tmp.twhqUD1N8C/clone
log=/tmp/tmp.63kIW1TJYg/seq
mkdir -p "$log"
cd "$clone" || exit 1
git rev-parse HEAD > "$log/head.txt"
gate() {
  for _ in $(seq 1 30); do
    awk -v l="$(cut -d' ' -f1 /proc/loadavg)" 'BEGIN{exit !(l<=4)}' && return
    sleep 20
  done
}
run() {
  local name=$1; shift
  gate
  { echo "load: $(uptime)"; echo "\$ $*"; } > "$log/$name.log"
  "$@" >> "$log/$name.log" 2>&1
  local status=$?
  echo "# exit $status" >> "$log/$name.log"
  echo "$name exit=$status load-at-start=$(sed -n 1p "$log/$name.log" | grep -o 'average: [0-9.]*')"
  return $status
}
run 01-npm-ci npm ci &&
run 02-lint npm run lint &&
run 03-typecheck npm run typecheck &&
run 04-unit npm test &&
run 05-build npm run build &&
run 06-lint-again npm run lint &&
run 07-db-reset npm run db:reset &&
run 08-test-int npm run test:int &&
run 09-test-e2e npm run test:e2e
echo "sequence exit=$?"
