#!/usr/bin/env bash
set -eu
cd /tmp/tmp.YfjNvtJt98/clone
expected=141f1b2a853c6458f30581f9eb315107a050e22b
test "$(git rev-parse HEAD)" = "$expected"
log=/tmp/tmp.N5uZMjuWSE/round3/clean-clone.txt
step=/tmp/tmp.N5uZMjuWSE/step.sh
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
