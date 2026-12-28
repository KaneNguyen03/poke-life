#!/usr/bin/env bash
set -euo pipefail
src="$1" extra="$2"
{
  sed -n '1,7p' "$src"
  echo 'here="${QA_HERE:?}"; repo="${QA_REPO:?}"'
  sed -n '10,16p' "$src"
  grep -m1 -E '^save\(\) \{' "$src"
  grep -m1 -E '^mkdir -p "\$t/logs" && echo "hello"' "$src"
  echo 'git init -q --bare "$t/racing.git"'
  echo 'ok "$(QA_LOGS_REMOTE="$t/racing.git" save "$t/logs" "evals/racing/20261223T000000Z")" 0 "the racing remote gets a qa-logs branch"'
  awk '/^cat > "\$t\/racing.git\/hooks\/pre-receive"/ {on = 1} on {print} /at its 4 s deadline, not sooner/ {on = 0}' "$src"
  cat "$extra"
  echo 'echo "qa scripts self-test: $pass/$((pass + fail)) passed"'
  echo '[ "$fail" -eq 0 ]'
}
