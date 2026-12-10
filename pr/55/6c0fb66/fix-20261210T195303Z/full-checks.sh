#!/usr/bin/env bash
set -u
W=~/orca/workspaces/poke-life/arch-coderabbit
C=<scratch>/clone
L=<scratch-notes>/fix/logs/final
mkdir -p "$L"
BODY=<scratch-notes>/pr-body-v4.md
TITLE="docs(architecture): architecture page, decision records and a CodeRabbit configuration"
wait_load() {
  for _ in $(seq 1 90); do
    awk '{exit !($1<=6)}' /proc/loadavg && return
    sleep 20
  done
}
step() {
  local dir="$1" name="$2"; shift 2
  wait_load
  echo "== $name start $(date -u +%H:%M:%S) load $(cut -d' ' -f1 /proc/loadavg)"
  (cd "$dir" && "$@") > "$L/$name.log" 2>&1
  echo "== $name exit $?"
}
step "$W" w-lint npm run lint
step "$W" w-typecheck npm run typecheck
step "$W" w-unit npm test
step "$W" w-guards-selftest node scripts/guards/guards.test.mjs
step "$W" w-doc-links-selftest node scripts/guards/doc-links.test.mjs
step "$W" w-doc-links node scripts/guards/doc-links.mjs --list
step "$W" w-module-table-selftest node scripts/guards/module-table.test.mjs
step "$W" w-module-table node scripts/guards/module-table.mjs
step "$W" w-plan-scope node scripts/guards/plan-scope.mjs --title "$TITLE" --body-file "$BODY"
step "$W" w-pr-title node scripts/guards/pr-title.mjs --title "$TITLE"
step "$W" w-harness-change node scripts/guards/harness-change.mjs
step "$W" w-gitleaks gitleaks git . -c .gitleaks.toml --no-banner --redact --log-opts=origin/main..HEAD
step "$W" w-prettier npx --no-install prettier --check .coderabbit.yaml AGENTS.md scripts/guards/module-table.mjs scripts/guards/module-table.test.mjs .github/workflows/docs.yml
step "$C" c-fetch git fetch -q "$W" HEAD
step "$C" c-reset git reset -q --hard FETCH_HEAD
step "$C" c-head git rev-parse HEAD
step "$C" c-lint npm run lint
step "$C" c-typecheck npm run typecheck
step "$C" c-unit npm test
step "$C" c-build npm run build
step "$C" c-lint-after-build npm run lint
step "$C" c-dbreset npm run db:reset
step "$C" c-int npm run test:int
