#!/usr/bin/env bash
set -eu
cd /tmp/tmp.2NMxsMxYGY/clone
expected=4a6cd391dcd3923dd11252cd519ff09b5ba43d80
test "$(git rev-parse HEAD)" = "$expected"
log=/tmp/tmp.24ocVcgngA/clean-clone.txt
step=/tmp/tmp.24ocVcgngA/step.sh
printf 'rerun from npm test\n' >> "$log"
for command in 'npm test' 'npm run build' 'npm run lint' 'npm run db:reset' 'npm run test:int -w @poke-life/api'; do
  if "$step" "$log" bash -c "$command"; then
    printf '%s: PASS\n' "$command"
  else
    status=$?
    printf '%s: FAIL (exit %s)\n' "$command" "$status"
    exit "$status"
  fi
done
