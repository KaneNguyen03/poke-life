#!/usr/bin/env bash
set -uo pipefail
s=<scratch>
cd "$s/clone" || exit 1
step() { echo; echo "== $1"; shift; "$@"; echo "exit $?"; }
export GUARDS_REPO="$s/clone"
title="$(gh pr view 78 --json title --jq .title)"
gh pr view 78 --json body --jq .body > "$s/qa/body.md"

step "extract main's guards (as CI does)" bash scripts/guards/extract-base.sh origin/main "$s/guards" HEAD
step "npm run lint" bash -c 'npm run lint 2>&1 | tail -8'
step "guards self-test (PR copy, job guards-selftest)" bash -c 'set -o pipefail; node scripts/guards/guards.test.mjs 2>&1 | tail -4'
step "doc-links self-test" bash -c 'set -o pipefail; node scripts/guards/doc-links.test.mjs 2>&1 | tail -4'
step "doc-links --list" bash -c 'node scripts/guards/doc-links.mjs --list 2>&1 | tail -3'
step "module-table self-test" bash -c 'node scripts/guards/module-table.test.mjs 2>&1 | grep -E "^ℹ (tests|pass|fail)"'
step "module-table" bash -c 'node scripts/guards/module-table.mjs 2>&1 | tail -3'
step "plan-scope (main's copy) --pr 78" node "$s/guards/scripts/guards/plan-scope.mjs" --pr 78
step "plan-scope (main's copy) --title --body-file" node "$s/guards/scripts/guards/plan-scope.mjs" --title "$title" --body-file "$s/qa/body.md" --base origin/main --head HEAD
step "pr-title (main's copy): $title" env PR_TITLE="$title" node "$s/guards/scripts/guards/pr-title.mjs"
step "harness-change (main's copy)" node "$s/guards/scripts/guards/harness-change.mjs" --base origin/main --head HEAD
step "no-env-files (main's copy)" bash "$s/guards/scripts/guards/no-env-files.sh" .
step "no-exists-only-tests (main's copy)" node "$s/guards/scripts/guards/no-exists-only-tests.mjs"
step "npm test -w @poke-life/config" bash -c 'npm test -w @poke-life/config 2>&1 | grep -E "^ℹ (tests|pass|fail)"'
step "npm run typecheck -w @poke-life/config" bash -c 'npm run typecheck -w @poke-life/config 2>&1 | tail -2'
step "prettier --check on the two files" npx --no-install prettier --check packages/config/allure/index.js packages/config/allure/index.test.js
step "added comment lines" bash -c "git diff origin/main...HEAD | grep -nE '^\+.*(//|/\*|#)' || echo 'none'"
step "lockfile in sync (package-lock-only)" bash -c 'git diff --quiet origin/main...HEAD -- package-lock.json package.json && echo "package.json and package-lock.json not changed by the PR"'
if command -v gitleaks >/dev/null; then
  step "gitleaks on the PR commits" gitleaks git . --no-banner --redact --log-opts="origin/main..HEAD"
else
  echo; echo "== gitleaks: not on PATH"
fi
step "merge-tree equals the tested tree" bash -c 'echo "merge-tree $(git merge-tree --write-tree origin/main c10a509b57b6b632b071eb0dc0c41d804b132509)"; echo "tested    $(git rev-parse HEAD^{tree})"; echo "head tree $(git rev-parse c10a509b57b6b632b071eb0dc0c41d804b132509^{tree})"'
step "clone still clean" git status --porcelain
