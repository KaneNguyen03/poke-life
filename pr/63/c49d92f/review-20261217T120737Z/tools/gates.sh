#!/usr/bin/env bash
set -uo pipefail
C=<scratch>/clone; L=<scratch>/logs/gates; mkdir -p "$L"
cd "$C" || exit 9
git diff --quiet || { echo "clone is not clean"; exit 9; }
title="$(gh pr view 63 --json title --jq .title)"
run() { local name="$1"; shift; local s=$SECONDS rc=0; "$@" > "$L/$name.txt" 2>&1 || rc=$?; printf '%s\texit %s\t%ss\n' "$name" "$rc" "$((SECONDS - s))" | tee -a "$L/summary.tsv"; }
: > "$L/summary.tsv"
run lint npm run lint
run typecheck npm run typecheck
run unit npm test
run guards-self-test node scripts/guards/guards.test.mjs
run doc-links-self-test node scripts/guards/doc-links.test.mjs
run doc-links node scripts/guards/doc-links.mjs --list
run plan-scope node scripts/guards/plan-scope.mjs --pr 63
run pr-title env "PR_TITLE=$title" BASE_SHA=5943ce20e2019b8e65749f6ae446a25c041b876e node scripts/guards/pr-title.mjs
run harness-change env BASE_SHA=5943ce20e2019b8e65749f6ae446a25c041b876e node scripts/guards/harness-change.mjs
run gitleaks gitleaks git . --log-opts="origin/main..c49d92f51ffc1ea8ed5793ac9235b817e3c55ef9" --redact --no-banner -v
run merge-tree sh -c 'echo "merged tree $(git merge-tree --write-tree origin/main c49d92f51ffc1ea8ed5793ac9235b817e3c55ef9)"; echo "head tree   $(git rev-parse c49d92f51ffc1ea8ed5793ac9235b817e3c55ef9^{tree})"; echo "clone tree  $(git rev-parse HEAD^{tree})"'
run tracked-env sh -c 'git ls-files | grep -E "(^|/)\.env($|\.)" || echo "no .env tracked"'
echo done
