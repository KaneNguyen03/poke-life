#!/usr/bin/env bash
# usage: mutate.sh <patch-name> <unit:yes|no> [playwright args...]
# applies mut/<name>.patch in the clone, rebuilds the web when it touches apps/, runs the web unit
# tests (optional) and Playwright, logs to logs/m-<name>-*.log, then reverts.
S=<scratch>
name="$1"; unit="$2"; shift 2
cd "$S/clone" || exit 9
[ -z "$(git status --porcelain --untracked-files=no)" ] || { echo "dirty tree, refusing"; exit 9; }
git apply "$S/mut/$name.patch" || { echo "patch $name does not apply"; exit 9; }
summary="$S/logs/m-$name-summary.log"
{ echo "mutant $name"; git diff --stat; } > "$summary"
if git diff --name-only | grep -q '^apps/'; then
  "$S/scripts/step.sh" "m-$name-build" npm run build -w @poke-life/web >> "$summary" || echo "BUILD FAILED" >> "$summary"
fi
if [ "$unit" = yes ]; then
  (cd apps/web && "$S/scripts/step.sh" "m-$name-unit" npx vitest run) >> "$summary"
  grep -E '^\s+(Tests|Test Files)\s|^ (FAIL|×) ' "$S/logs/m-$name-unit.log" | sort -u | head -20 >> "$summary"
fi
"$S/scripts/step.sh" "m-$name-e2e" npx playwright test "$@" >> "$summary"
grep -E '^\s+[0-9]+ (passed|failed|flaky|did not run)|^\s+✘|^\s+[0-9]+\) \[chromium\]' "$S/logs/m-$name-e2e.log" | sed -E 's/(›[^›]{0,90})[^›]*$/\1…/' >> "$summary"
git checkout -q -- .
[ -z "$(git status --porcelain --untracked-files=no)" ] || echo "REVERT FAILED" >> "$summary"
if git diff --name-only HEAD@{0} >/dev/null 2>&1; then :; fi
cat "$summary"
