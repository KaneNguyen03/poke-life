#!/usr/bin/env bash
set -eu
cd /tmp/tmp.6mEHJr5QTF/clone
expected=3911b5e7c8fd512d1e41f73b6665b1bfaf5c34b2
test "$(git rev-parse HEAD)" = "$expected"
log=/tmp/tmp.24ocVcgngA/cr/clean-clone.txt
step=/tmp/tmp.24ocVcgngA/step.sh
printf 'head %s\n' "$expected" > "$log"
for command in 'npm ci' 'npm run lint' 'npm run typecheck' 'npm test' 'npm run build' 'npm run lint' 'npm run db:reset' 'npm run test:int -w @poke-life/api'; do
  if "$step" "$log" bash -c "$command"; then
    printf '%s: PASS\n' "$command"
  else
    status=$?
    printf '%s: FAIL (exit %s)\n' "$command" "$status"
    exit "$status"
  fi
done
