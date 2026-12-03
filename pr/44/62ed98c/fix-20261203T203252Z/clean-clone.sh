#!/usr/bin/env bash
set -eu
cd /tmp/tmp.3NOOMkX7ND/clone
expected=62ed98c4050e5f03acc54bfc2a87ba32d7dfe9fa
test "$(git rev-parse HEAD)" = "$expected"
log=/tmp/tmp.DdymZFbKWn/clean-clone.txt
step=/tmp/tmp.DdymZFbKWn/step.sh
printf 'head %s\nnode %s\nnpm %s\n' "$expected" "$(node --version)" "$(npm --version)" > "$log"
for command in 'npm ci' 'npm run lint' 'npm run typecheck' 'npm test' 'npm run build' 'npm run lint' 'npm run db:reset' 'npm run test:int -w @poke-life/api'; do
  if "$step" "$log" bash -c "$command"; then
    printf '%s: PASS\n' "$command"
  else
    status=$?
    printf '%s: FAIL (exit %s)\n' "$command" "$status"
    exit "$status"
  fi
done
