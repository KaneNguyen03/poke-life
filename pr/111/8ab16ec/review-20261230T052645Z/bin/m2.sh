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
ok "$(save "$t/logs" "ci/2026-11-29/ci-123-2-abcdef0")" 0 "layout ci/<date>/<workflow>-<run>-<attempt>-<sha7> is saved"
# M2: an existing folder is never overwritten.
mkdir -p "$t/logs-other" && echo "other content" > "$t/logs-other/a.txt"
ok "$(save "$t/logs-other" "ci/2026-11-29/ci-123-2-abcdef0") $(grep -c 'already exists in qa-logs with other content' "$t/out")" "1 1" "M2 saving other content to an existing folder exits 1: it is never overwritten"
commits="$(git -C "$t/remote.git" rev-list --count qa-logs)"
ok "$(save "$t/logs" "ci/2026-11-29/ci-123-2-abcdef0") $(grep -c '^saved: ci/2026-11-29/ci-123-2-abcdef0$' "$t/out") $(($(git -C "$t/remote.git" rev-list --count qa-logs) - commits))" "0 1 0" "saving the same files to a folder that holds them byte for byte reports saved (exit 0) and commits nothing"
# M4: saves only append (no force push): the first commit is an ancestor of the last.
echo "cut: $pass/$((pass + fail)) passed"; [ "$fail" -eq 0 ]
