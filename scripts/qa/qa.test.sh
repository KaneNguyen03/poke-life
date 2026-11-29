#!/usr/bin/env bash
# qa.test.sh: self-test of scripts/qa/ against a local bare repository (never the real qa-logs).
# Needs git, node and gitleaks. Run: bash scripts/qa/qa.test.sh   (CI: workflow qa-scripts)
# Each check names the failure it guards against (QA review 6103310703 on #18, M1-M9 and S1-S4).
set -uo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
repo="$(git -C "$here" rev-parse --show-toplevel)"
t="$(mktemp -d)"
trap 'rm -rf "$t"' EXIT
git init -q --bare "$t/remote.git"
export QA_LOGS_REMOTE="$t/remote.git" GIT_AUTHOR_NAME=qa GIT_AUTHOR_EMAIL=qa@invalid
unset GH_TOKEN GITHUB_TOKEN ANTHROPIC_AUTH_TOKEN ANTHROPIC_API_KEY
pass=0; fail=0
ok() { if [ "$1" = "$2" ]; then pass=$((pass + 1)); echo "ok   $3"; else fail=$((fail + 1)); echo "FAIL $3 (got $1, want $2)"; fi; }
save() { (cd "$repo" && "$here/save-log.sh" "$@" >"$t/out" 2>&1); echo $?; }
fake_token() { printf 'ghp_%s' "$(head -c 60 /dev/urandom | base64 | tr -dc A-Za-z0-9 | head -c 36)"; }
mkdir -p "$t/logs" && echo "hello" > "$t/logs/a.txt"

# M1: a path outside the layout is refused.
ok "$(save "$t/logs" random/place)" 2 "M1 a path outside the layout exits 2"
ok "$(save "$t/logs" "pr/1/abcdef0/review-20261129T000000Z/../../x")" 2 "M1 .. in a path exits 2"
# The layouts, new and old CI folders included, are accepted.
ok "$(save "$t/logs" "ci/2026-11-29/ci-123-2-abcdef0")" 0 "layout ci/<date>/<workflow>-<run>-<attempt>-<sha7> is saved"
ok "$(save "$t/logs" "ci/2026-11-29/123-abcdef0")" 0 "the old layout ci/<date>/<run>-<sha7> is still accepted"
# M2: an existing folder is never overwritten.
ok "$(save "$t/logs" "ci/2026-11-29/ci-123-2-abcdef0")" 1 "M2 saving to an existing folder exits 1"
# M4: saves only append (no force push): the first commit is an ancestor of the last.
first="$(git -C "$t/remote.git" rev-list --max-parents=0 qa-logs)"
ok "$(save "$t/logs" "pr/1/abcdef0/review-20261129T000001Z")" 0 "a review folder is saved"
git -C "$t/remote.git" merge-base --is-ancestor "$first" qa-logs; ok $? 0 "M4 history only grows (first commit is an ancestor of the tip)"
ok "$(git -C "$t/remote.git" rev-list --count qa-logs)" 3 "M4 three saves, three commits"
# M3, S1: secrets are refused, and nothing is saved without gitleaks.
mkdir -p "$t/secret" && echo "token=$(fake_token)" > "$t/secret/out.txt"
ok "$(save "$t/secret" "pr/1/abcdef0/review-20261129T000002Z")" 1 "M3 a folder holding a GitHub token exits 1"
mkdir -p "$t/envtok"; tok="$(fake_token)"; echo "x $tok" > "$t/envtok/env.txt"
ok "$(GH_TOKEN="$tok" save "$t/envtok" "pr/1/abcdef0/review-20261129T000003Z")" 1 "a folder holding the value of \$GH_TOKEN exits 1"
ok "$(cd "$repo" && PATH=/usr/bin:/bin "$here/save-log.sh" "$t/logs" "pr/1/abcdef0/review-20261129T000004Z" >"$t/nogl" 2>&1; echo $?)" 1 "S1 without gitleaks nothing is saved (exit 1)"
grep -q 'gitleaks is not installed' "$t/nogl"; ok $? 0 "S1 and the message says why"
git -C "$t/remote.git" cat-file -e "qa-logs:pr/1/abcdef0/review-20261129T000004Z" 2>/dev/null; ok $? 128 "S1 and the folder is not on the branch"
# M8: in GitHub run logs only the generic rule is relaxed; a provider token is still refused.
# The high-entropy value is made at run time, so the repository holds no secret-looking literal.
mkdir -p "$t/runlog" && echo "api_key = '$(head -c 60 /dev/urandom | base64 | tr -dc A-Za-z0-9 | head -c 32)'" > "$t/runlog/run-123.log"
ok "$(save "$t/runlog" "ci/2026-11-29/ci-124-1-abcdef0")" 0 "M8 an entropy match in run-123.log is kept (masked test data)"
mkdir -p "$t/runlog2" && echo "token $(fake_token)" > "$t/runlog2/run-125.log"
ok "$(save "$t/runlog2" "ci/2026-11-29/ci-125-1-abcdef0")" 1 "M8 a GitHub token in run-125.log is refused"
# Pushes racing each other all land.
for i in 1 2 3; do (cd "$repo" && "$here/save-log.sh" "$t/logs" "evals/race-test/20261129T00000${i}Z" >/dev/null 2>&1; echo $? > "$t/race$i") & done; wait
ok "$(cat "$t/race1" "$t/race2" "$t/race3" | tr -d '\n')" 000 "three saves at once all exit 0"
ok "$(git -C "$t/remote.git" ls-tree --name-only qa-logs:evals/race-test | wc -l | tr -d ' ')" 3 "M4 and all three folders are on the branch (a force push would drop one)"
grep -nE 'push[^#]*( -f\b|--force|\+[a-z])' "$here/save-log.sh" >/dev/null; ok $? 1 "M4 save-log.sh never force-pushes (the branch protection refuses it too)"
# S4, M5: only allowed report files are kept, within size limits, and every drop is recorded.
mkdir -p "$t/dl/test-reports/apps/api/reports" "$t/dl/test-reports-api" "$t/dl/evil" "$t/arch"
echo '<testsuites tests="1" failures="1"/>' > "$t/dl/test-reports/apps/api/reports/junit.xml"
echo '<testsuites tests="36" failures="0"/>' > "$t/dl/test-reports-api/junit-int.xml"
echo 'alert(1)' > "$t/dl/evil/payload.js"
head -c 3000000 /dev/zero > "$t/dl/evil/huge.xml"
"$here/keep-reports.sh" "$t/dl" "$t/arch"
ok "$(find "$t/arch/reports" -type f | wc -l | tr -d ' ')" 2 "M5 S4 both JUnit reports kept, from test-reports and test-reports-api"
ok "$(grep -c '' "$t/arch/dropped.txt")" 2 "S4 a .js file and a 3 MB file are dropped and recorded"
# M6: the summary counts failures.
echo '{"run":1,"jobs":[]}' > "$t/arch/meta.json"
node "$here/junit-summary.mjs" "$t/arch" | grep -q '| reports/test-reports/apps/api/reports/junit.xml | 1 | 1 |'; ok $? 0 "M6 summary.md shows failures=1"
# M7, M9, B1, S3: workflow settings that keep every result.
grep -qE '^ *concurrency:' "$repo/.github/workflows/test-logs.yml"; ok $? 1 "B1 M7 test-logs has no concurrency group (a group cancels pending archives)"
grep -q -- '--outputFile.junit=reports/junit.xml' "$repo/.github/workflows/ci.yml"; ok $? 0 "M9 the unit job writes JUnit reports"
grep -q -- '--outputFile.junit=reports/junit-int.xml' "$repo/.github/workflows/ci.yml"; ok $? 0 "M9 the api job writes JUnit reports"
grep -q 'archive-ci-run.sh "$RUN_ID" "$RUN_ATTEMPT"' "$repo/.github/workflows/test-logs.yml"; ok $? 0 "S3 test-logs passes the run attempt to the archive"
echo "qa scripts self-test: $pass/$((pass + fail)) passed"
[ "$fail" -eq 0 ]
