#!/usr/bin/env bash
set -eu
cd /tmp/tmp.xSreiqpeTy/clone
expected=426337a97ab7bcc0684f4fa15d5781c680180d3d
test "$(git rev-parse HEAD)" = "$expected"
log=/tmp/tmp.N5uZMjuWSE/clean-clone.txt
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
