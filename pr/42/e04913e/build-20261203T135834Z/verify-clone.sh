#!/usr/bin/env bash
set -uo pipefail
clone="$1"
log="$2"
mkdir -p "$log"
wait_load() { timeout 900 bash -c 'until awk "{exit !(\$1<4)}" /proc/loadavg; do sleep 10; done'; }
step() (
  set -o pipefail
  n=$1; shift
  wait_load
  { echo "\$ $*"; echo "# load: $(cat /proc/loadavg)"; "$@"; s=$?; echo "exit=$s"; exit "$s"; } > "$log/$n.txt" 2>&1
)
cd "$clone" || exit 1
{ echo "head $(git rev-parse HEAD)"; git log --oneline -3; node --version; npm --version; } > "$log/00-clone.txt"
step 01-npm-ci npm ci &&
step 02-lint npm run lint &&
step 03-typecheck npm run typecheck &&
step 04-test npm test &&
step 05-build npm run build &&
step 06-lint-after-build npm run lint &&
step 07-audit npm audit --audit-level=high &&
step 08-db-reset npm run db:reset &&
step 09-test-int npm run test:int -w @poke-life/api
echo "verify exit=$?" > "$log/99-result.txt"
