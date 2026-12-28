#!/usr/bin/env bash
set -euo pipefail
src="$1" extra="$2"
{
  sed -n '1,7p' "$src"
  echo 'here="${QA_HERE:?}"; repo="${QA_REPO:?}"'
  sed -n '10,16p' "$src"
  grep -m1 -E '^save\(\) \{' "$src"
  grep -m1 -E '^mkdir -p "\$t/logs" && echo "hello"' "$src"
  awk '/^git init -q --bare "\$t\/racing.git"/ {on = 1} on {print} /a QA_LOGS_RACE_MS that is not three whole numbers/ {on = 0}' "$src"
  cat "$extra"
  echo 'echo "qa scripts self-test: $pass/$((pass + fail)) passed"'
  echo '[ "$fail" -eq 0 ]'
}
