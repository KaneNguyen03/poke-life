#!/usr/bin/env bash
# qa.test.sh: self-test of scripts/qa/ against a local bare repository (never the real qa-logs).
# Needs git, node and gitleaks. Run: bash scripts/qa/qa.test.sh   (CI: workflow qa-scripts)
# Each check names the failure it guards against: QA review 6103310703 on #18 (M1-M9, S1-S4) and
# QA review 6103674627 (SF1-SF6, N1-N11). archive-ci-run.sh, archive-pr.sh and qa-log.mjs run
# against a stub gh on PATH that serves fixtures, so nothing here touches GitHub.
set -uo pipefail
here="${QA_HERE:?}"; repo="${QA_REPO:?}"
t="$(mktemp -d)"
trap 'rm -rf "$t"' EXIT
git init -q --bare "$t/remote.git"
export QA_LOGS_REMOTE="$t/remote.git" GIT_AUTHOR_NAME=qa GIT_AUTHOR_EMAIL=qa@invalid
unset GH_TOKEN GITHUB_TOKEN ANTHROPIC_AUTH_TOKEN ANTHROPIC_API_KEY
pass=0; fail=0
ok() { if [ "$1" = "$2" ]; then pass=$((pass + 1)); echo "ok   $3"; else fail=$((fail + 1)); echo "FAIL $3 (got $1, want $2)"; fi; }
save() { (cd "$repo" && "$here/save-log.sh" "$@" >"$t/out" 2>&1); echo $?; }
mkdir -p "$t/logs" && echo "hello" > "$t/logs/a.txt"
mkdir -p "$t/runlog"; echo x > "$t/runlog/run-1.log"; save "$t/logs" "ci/2026-11-29/ci-123-2-abcdef0" > /dev/null
# N5, N-a: QA_LOGS_REPLACE replaces qa-log.md only.
ok "$(QA_LOGS_REPLACE=ci/2026-11-29/ci-123-2-abcdef0 save "$t/runlog" "ci/2026-11-29/ci-123-2-abcdef0")" 2 "N5 QA_LOGS_REPLACE on a log folder is refused"
git -C "$t/remote.git" cat-file -e "qa-logs:ci/2026-11-29/ci-123-2-abcdef0/run-123.log" 2>/dev/null; ok $? 128 "N5 and nothing was merged into the folder"
echo "v1" > "$t/ql.md"; ok "$(save "$t/ql.md" qa-log.md)" 0 "qa-log.md is saved"
echo "v2" > "$t/ql.md"; ok "$(QA_LOGS_REPLACE=qa-log.md save "$t/ql.md" qa-log.md)" 0 "and QA_LOGS_REPLACE=qa-log.md regenerates it"
ok "$(git -C "$t/remote.git" show qa-logs:qa-log.md)" v2 "the regenerated copy is the one on the branch"
mkdir -p "$t/trend" && echo "page 1" > "$t/trend/trend.md"
ok "$(QA_LOGS_REPLACE=evals/review/trend.md save "$t/logs" "evals/review/20261220T000000Z")" 2 "proof 8 QA_LOGS_REPLACE=evals/review/trend.md on a run folder is refused"
ok "$(QA_LOGS_REPLACE=evals/review/20261220T000000Z save "$t/logs" "evals/review/20261220T000000Z")" 2 "proof 8 QA_LOGS_REPLACE on a review run folder is refused"
ok "$(QA_LOGS_REPLACE=evals/review/trend.md save "$t/ql.md" qa-log.md) $(QA_LOGS_REPLACE=qa-log.md save "$t/trend/trend.md" evals/review/trend.md)" "2 2" "proof 8 QA_LOGS_REPLACE names the one file it replaces"
ok "$(save "$t/trend/trend.md" evals/other/trend.md) $(save "$t/trend/trend.md" evals/review/trend.mdx) $(save "$t/trend/trend.md" evals/review/x/trend.md)" "2 2 2" "proof 8 the layout gains evals/review/trend.md and nothing beside it"
ok "$(save "$t/trend" evals/review/trend.md) $(git -C "$t/remote.git" cat-file -e qa-logs:evals/review/trend.md 2>/dev/null; echo $?)" "2 128" "proof 8 a folder is never saved as evals/review/trend.md"
ok "$(save "$t/trend/trend.md" evals/review/trend.md)" 0 "the review trend page is saved"
echo "page 2" > "$t/trend/trend.md"
ok "$(save "$t/trend/trend.md" evals/review/trend.md)" 1 "and without QA_LOGS_REPLACE it is never overwritten"
ok "$(QA_LOGS_REPLACE=evals/review/trend.md save "$t/trend/trend.md" evals/review/trend.md) $(git -C "$t/remote.git" show qa-logs:evals/review/trend.md)" "0 page 2" "QA_LOGS_REPLACE=evals/review/trend.md replaces it"
echo "cut: $pass/$((pass + fail)) passed"; [ "$fail" -eq 0 ]
