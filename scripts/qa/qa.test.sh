#!/usr/bin/env bash
# qa.test.sh: self-test of scripts/qa/ against a local bare repository (never the real qa-logs).
# Needs git, node and gitleaks. Run: bash scripts/qa/qa.test.sh   (CI: workflow qa-scripts)
# Each check names the failure it guards against: QA review 6103310703 on #18 (M1-M9, S1-S4) and
# QA review 6103674627 (SF1-SF6, N1-N11). archive-ci-run.sh, archive-pr.sh and qa-log.mjs run
# against a stub gh on PATH that serves fixtures, so nothing here touches GitHub.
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
ok "$(save "$t/secret" "pr/1/abcdef0/review-20261129T000002Z")" 3 "M3 a folder holding a GitHub token exits 3 (may not be kept)"
mkdir -p "$t/envtok"; tok="$(fake_token)"; echo "x $tok" > "$t/envtok/env.txt"
ok "$(GH_TOKEN="$tok" save "$t/envtok" "pr/1/abcdef0/review-20261129T000003Z")" 3 "a folder holding the value of \$GH_TOKEN exits 3"
ok "$(cd "$repo" && PATH=/usr/bin:/bin "$here/save-log.sh" "$t/logs" "pr/1/abcdef0/review-20261129T000004Z" >"$t/nogl" 2>&1; echo $?)" 1 "S1 without gitleaks nothing is saved (exit 1)"
grep -q 'gitleaks is not installed' "$t/nogl"; ok $? 0 "S1 and the message says why"
git -C "$t/remote.git" cat-file -e "qa-logs:pr/1/abcdef0/review-20261129T000004Z" 2>/dev/null; ok $? 128 "S1 and the folder is not on the branch"
# M8: in GitHub run logs only the generic rule is relaxed; a provider token is still refused.
# The high-entropy value is made at run time, so the repository holds no secret-looking literal.
mkdir -p "$t/runlog" && echo "api_key = '$(head -c 60 /dev/urandom | base64 | tr -dc A-Za-z0-9 | head -c 32)'" > "$t/runlog/run-123.log"
ok "$(save "$t/runlog" "ci/2026-11-29/ci-124-1-abcdef0")" 0 "M8 an entropy match in run-123.log is kept (masked test data)"
mkdir -p "$t/runlog2" && echo "token $(fake_token)" > "$t/runlog2/run-125.log"
ok "$(save "$t/runlog2" "ci/2026-11-29/ci-125-1-abcdef0")" 3 "M8 a GitHub token in run-125.log is refused"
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
# --- QA review 6103674627 on #18 -------------------------------------------------------------
png1x1() { base64 -d <<<'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='; }
# zip <out> <name-inside> <content-file>: a stored (uncompressed) zip, so its size is predictable.
mkzip() { python3 -c 'import sys,zipfile; z=zipfile.ZipFile(sys.argv[1],"w",zipfile.ZIP_STORED); z.write(sys.argv[3],sys.argv[2]); z.close()' "$@"; }
# SF1: images and zips are scanned for what they really are.
mkdir -p "$t/sf1a" && echo "token $(fake_token)" > "$t/sf1a/shot.png"
ok "$(save "$t/sf1a" "pr/1/abcdef0/live-20261129T000010Z")" 3 "SF1 a shot.png that is really text (holding a token) is refused"
mkdir -p "$t/sf1e" && echo "harmless text" > "$t/sf1e/notes.zip"
ok "$(save "$t/sf1e" "pr/1/abcdef0/live-20261129T000014Z")" 3 "SF1 a .zip that is not a zip is refused, even with nothing secret in it"
grep -q 'notes.zip is text/plain, not application/zip' "$t/out"; ok $? 0 "SF1 and the message says what it really is"
mkdir -p "$t/sf1b" && { png1x1; printf 'tEXtComment\0token %s' "$(fake_token)"; } > "$t/sf1b/shot.png"
ok "$(save "$t/sf1b" "pr/1/abcdef0/live-20261129T000011Z")" 3 "SF1 a real PNG carrying a token in its text is refused"
echo "{\"headers\":{\"authorization\":\"token $(fake_token)\"}}" > "$t/har" && mkdir -p "$t/sf1c" && mkzip "$t/sf1c/trace.zip" network.har "$t/har"
ok "$(save "$t/sf1c" "pr/1/abcdef0/live-20261129T000012Z")" 3 "SF1 a trace.zip whose network.har holds a token is refused"
echo '{"ok":true}' > "$t/har2" && mkdir -p "$t/sf1d" && png1x1 > "$t/sf1d/shot.png" && mkzip "$t/sf1d/trace.zip" network.har "$t/har2"
ok "$(save "$t/sf1d" "pr/1/abcdef0/live-20261129T000013Z")" 0 "SF1 a clean PNG and a clean trace.zip are saved"
# N5, N-a: QA_LOGS_REPLACE replaces qa-log.md only.
ok "$(QA_LOGS_REPLACE=ci/2026-11-29/ci-123-2-abcdef0 save "$t/runlog" "ci/2026-11-29/ci-123-2-abcdef0")" 2 "N5 QA_LOGS_REPLACE on a log folder is refused"
git -C "$t/remote.git" cat-file -e "qa-logs:ci/2026-11-29/ci-123-2-abcdef0/run-123.log" 2>/dev/null; ok $? 128 "N5 and nothing was merged into the folder"
echo "v1" > "$t/ql.md"; ok "$(save "$t/ql.md" qa-log.md)" 0 "qa-log.md is saved"
echo "v2" > "$t/ql.md"; ok "$(QA_LOGS_REPLACE=qa-log.md save "$t/ql.md" qa-log.md)" 0 "and QA_LOGS_REPLACE=qa-log.md regenerates it"
ok "$(git -C "$t/remote.git" show qa-logs:qa-log.md)" v2 "the regenerated copy is the one on the branch"
# N4: a push error that is not a race is not retried.
git init -q --bare "$t/hooked.git" && printf '#!/bin/sh\necho "refused by a hook" >&2\nexit 1\n' > "$t/hooked.git/hooks/pre-receive" && chmod +x "$t/hooked.git/hooks/pre-receive"
ok "$(QA_LOGS_REMOTE="$t/hooked.git" save "$t/logs" "evals/hooked/20261129T000000Z")" 1 "N4 a push refused by a hook exits 1"
ok "$(grep -c 'push rejected' "$t/out")" 1 "N4 after one attempt, not five"
grep -q 'not a race' "$t/out"; ok $? 0 "N4 and says it was not a race"

# keep-reports.sh caps and types (N1-N3, SF1).
mkdir -p "$t/k/in/big" "$t/k/out"
for i in $(seq -w 1 13); do head -c 2097152 /dev/zero > "$t/k/in/big/r$i.xml"; done
"$here/keep-reports.sh" "$t/k/in" "$t/k/out"
ok "$(find "$t/k/out/reports" -name '*.xml' | wc -l | tr -d ' ')" 12 "N1 twelve 2 MB reports fit in 25 MB, the thirteenth does not"
grep -q 'over the 25 MB total: big/r13.xml' "$t/k/out/dropped.txt"; ok $? 0 "N1 and the thirteenth is recorded as over the total"
mkdir -p "$t/k2/in" "$t/k2/out"
head -c 11000000 /dev/urandom > "$t/k2/blob" && mkzip "$t/k2/in/trace-big.zip" b "$t/k2/blob"
head -c 9000000 /dev/urandom > "$t/k2/blob" && mkzip "$t/k2/in/trace-ok.zip" b "$t/k2/blob"
mkzip "$t/k2/in/other.zip" b "$t/har2"
echo "not an image" > "$t/k2/in/fake.png"; png1x1 > "$t/k2/in/real.png"; echo "not a zip" > "$t/k2/in/trace-fake.zip"
"$here/keep-reports.sh" "$t/k2/in" "$t/k2/out"
ok "$(cd "$t/k2/out/reports" && ls | tr '\n' ' ')" "real.png trace-ok.zip " "N2 N3 SF1 kept: a real PNG and a 9 MB trace zip, nothing else"
grep -q 'over 10485760 bytes: trace-big.zip' "$t/k2/out/dropped.txt"; ok $? 0 "N2 an 11 MB trace zip is dropped as over 10 MB"
grep -q 'type not kept: other.zip' "$t/k2/out/dropped.txt"; ok $? 0 "N3 a zip not named trace*.zip is dropped"
grep -q 'content is text/plain, not image/png: fake.png' "$t/k2/out/dropped.txt"; ok $? 0 "SF1 a .png that is text is dropped, with the reason"
grep -q 'content is text/plain, not application/zip: trace-fake.zip' "$t/k2/out/dropped.txt"; ok $? 0 "SF1 a trace .zip that is not a zip is dropped"

# A stub gh: `gh api <path>` serves $STUB/api/<path with / as _, query dropped> (through --jq when
# given); `gh <cmd> <sub> ...` runs $STUB/<cmd>-<sub>. Every call is logged in $STUB/calls.
mkdir -p "$t/bin" "$t/stub/api"
cat > "$t/bin/gh" <<'GH'
#!/usr/bin/env bash
echo "$*" >> "$STUB/calls"
if [ "$1" = api ]; then
  shift; filter=""; path=""
  while [ $# -gt 0 ]; do case "$1" in --jq) filter="$2"; shift 2 ;; -*) shift ;; *) path="$1"; shift ;; esac; done
  f="$STUB/api/$(printf '%s' "${path%%\?*}" | tr '/' '_')"
  [ -f "$f" ] || { echo "stub gh: no fixture for $path" >&2; exit 1; }
  if [ -n "$filter" ]; then jq -r "$filter" "$f"; else cat "$f"; fi
  exit
fi
cmd="$1"; sub="$2"; shift 2
[ -x "$STUB/$cmd-$sub" ] || { echo "stub gh: no $cmd $sub" >&2; exit 1; }
exec "$STUB/$cmd-$sub" "$@"
GH
chmod +x "$t/bin/gh"
stub() { (cd "$repo" && PATH="$t/bin:$PATH" STUB="$t/stub" GITHUB_REPOSITORY=o/r "$@" >"$t/out" 2>&1); echo $?; }
A="$t/stub/api/repos_o_r"
# archive-ci-run.sh: run 500 has attempts 1 and 2; only attempt 2's fixtures exist.
echo '{"id":500,"run_attempt":2,"name":"CI","event":"pull_request","conclusion":"failure","head_branch":"b","head_sha":"abcdef0123456789abcdef0123456789abcdef01","run_started_at":"2026-11-29T01:00:00Z","html_url":"https://x/500"}' > "${A}_actions_runs_500_attempts_2"
echo '{"jobs":[{"id":71,"name":"unit","conclusion":"failure","started_at":"a","completed_at":"b"},{"id":72,"name":"lint","conclusion":"success","started_at":"a","completed_at":"b"}]}' > "${A}_actions_runs_500_attempts_2_jobs"
echo '[{"number":7}]' > "${A}_commits_abcdef0123456789abcdef0123456789abcdef01_pulls"
head -c 6000000 /dev/zero | tr '\0' 'x' > "${A}_actions_jobs_71_logs"
printf '#!/bin/sh\necho "no valid artifacts found to download" >&2; exit 1\n' > "$t/stub/run-download"; chmod +x "$t/stub/run-download"
ok "$(stub "$here/archive-ci-run.sh" 500 2)" 0 "archive-ci-run.sh archives a run through the stub"
d="qa-logs:ci/2026-11-29/ci-500-2-abcdef0"
git -C "$t/remote.git" cat-file -e "$d/meta.json" 2>/dev/null; ok $? 0 "N11 the folder is the attempt asked for (ci-500-2-abcdef0)"
ok "$(git -C "$t/remote.git" show "$d/meta.json" | jq -c '[.attempt, .pull_requests, [.jobs[].conclusion]]')" '[2,[7],["failure","success"]]' "meta.json holds the attempt, the PR and the job conclusions"
ok "$(git -C "$t/remote.git" cat-file -s "$d/failed-jobs.log")" 5242880 "N7 failed-jobs.log is cut at 5 MB"
git -C "$t/remote.git" cat-file -e "$d/artifacts-none.txt" 2>/dev/null; ok $? 0 "a run with no artifacts says so"
printf '#!/bin/sh\necho "HTTP 502: Bad Gateway" >&2; exit 1\n' > "$t/stub/run-download"
echo '{"id":501,"run_attempt":1,"name":"CI","event":"push","conclusion":"success","head_branch":"main","head_sha":"abcdef0123456789abcdef0123456789abcdef01","run_started_at":"2026-11-29T02:00:00Z","html_url":"https://x/501"}' > "${A}_actions_runs_501_attempts_1"
echo '{"jobs":[]}' > "${A}_actions_runs_501_attempts_1_jobs"
ok "$(stub "$here/archive-ci-run.sh" 501 1)" 1 "N6 a download error exits 1 instead of recording no artifacts"
git -C "$t/remote.git" cat-file -e "qa-logs:ci/2026-11-29/ci-501-1-abcdef0" 2>/dev/null; ok $? 128 "N6 and nothing is saved, so a later run can archive it"

# archive-pr.sh and qa-log.mjs on PR 7: review 1 is kept already; 2 is new; 3 is a stranger's;
# 4 does not open with the QA line; 5 quotes a token; 6 cannot be fetched (a transient error);
# 8, the last, is a stranger's.
QA="Independent QA review by a Claude Opus 5.5 agent."
sha=1234567890abcdef1234567890abcdef12345678
rev() { jq -n --arg id "$1" --arg u "$2" --arg b "$3" --arg at "$4" --arg sha "$sha" '{id:($id|tonumber), user:{login:$u}, body:$b, commit_id:$sha, submitted_at:$at, html_url:"https://x/r"}'; }
{ rev 1 o "$QA kept. Verdict: pass" 2026-11-29T01:00:00Z; rev 2 o "$QA
new

Verdict: pass" 2026-11-29T02:00:00Z; rev 3 stranger "$QA

Verdict: fail" 2026-11-29T03:00:00Z; rev 4 o "drive-by review

Verdict: fail" 2026-11-29T04:00:00Z; rev 5 o "$QA quoting token $(fake_token)

Verdict: fail" 2026-11-29T05:00:00Z; rev 6 o "$QA

Verdict: pass" 2026-11-29T06:00:00Z; rev 8 stranger "$QA

Verdict: fail" 2026-11-29T08:00:00Z; } | jq -s . > "${A}_pulls_7_reviews"
for i in 1 2 3 4 5; do jq ".[$((i - 1))]" "${A}_pulls_7_reviews" > "${A}_pulls_7_reviews_$i"; done
echo '[]' > "${A}_issues_7_comments"
printf '#!/bin/sh\nexit 0\n' > "$t/stub/run-list"; chmod +x "$t/stub/run-list"
echo '{"tree":[{"path":"pr/7/1234567/review-20261129T010000Z"}]}' > "${A}_git_trees_qa-logs"
ok "$(stub "$here/archive-pr.sh" 7)" 0 "SF2 archive-pr.sh exits 0 although one review is refused and one fails"
grep -q 'archive-pr: 1 saved, 1 kept already, 1 withheld, 1 skipped' "$t/out"; ok $? 0 "SF2 N9 one saved, one kept already, one withheld, one skipped"
git -C "$t/remote.git" cat-file -e "qa-logs:pr/7/1234567/review-20261129T020000Z/review.md" 2>/dev/null; ok $? 0 "N9 the new review is archived"
git -C "$t/remote.git" show "qa-logs:pr/7/1234567/review-20261129T050000Z/withheld.txt" 2>/dev/null | grep -qE '^RuleID: +github-pat$'; ok $? 0 "SF2 the refused review is recorded as withheld, naming the rule"
git -C "$t/remote.git" show "qa-logs:pr/7/1234567/review-20261129T050000Z/withheld.txt" | grep -q 'ghp_'; ok $? 1 "SF2 and the record holds no token"
ok "$(git -C "$t/remote.git" ls-tree --name-only qa-logs:pr/7/1234567 | tr '\n' ' ')" "review-20261129T020000Z review-20261129T050000Z " "SF3 the stranger's review and the one without the QA line are not archived"
grep -q 'review 6 on #7 skipped' "$t/out"; ok $? 0 "SF2 the review that failed to fetch is reported as skipped"
# qa-log.mjs: the last QA review is 6; text from GitHub is hostile.
evil='evil | name ](https://evil.example) [l](https://evil.example)'
jq -n --arg t "$evil" --arg sha "$sha" '[{number:7, title:$t, state:"open", merged_at:null, head:{sha:$sha}}]' > "${A}_pulls"
jq -n --arg d "$evil" '[{context:"qa-review", state:"success", description:$d, creator:{login:"o"}, updated_at:"2026-11-29T07:00:00Z"}]' > "${A}_commits_${sha}_statuses"
jq -n --arg n "$evil" '{workflow_runs:[{id:9, name:$n, conclusion:"success"}]}' > "${A}_actions_runs"
echo '{"commit":{"sha":"feedbeef"}}' > "${A}_branches_qa-logs"
ok "$(stub node "$here/qa-log.mjs" --from 1)" 0 "qa-log.mjs builds the table through the stub"
r7="$(grep '^| \[#7\]' "$t/out")"
ok "$(awk -F'(^|[^\\\\])[|]' '{print NF}' <<<"$r7")" 10 "SF3 N8 the row has 8 cells, whatever the title, run name and status say"
sed 's/`[^`]*`//g' <<<"$r7" | grep -q 'evil'; ok $? 1 "SF3 no text from GitHub is outside a code span (no forged link)"
ok "$(awk -F' [|] ' '{print $3}' <<<"$r7")" '`pass`' "SF3 SF4 the verdict is the exact last line of QA review 6, not the stranger's later fail"
# SF5 (and N10): every workflow that runs on pull requests or on a schedule is archived.
names="$(sed -n 's/^ *workflows: *\[\(.*\)\]/\1/p' "$repo/.github/workflows/test-logs.yml" | tr -d ' ' | tr ',' '\n')"
missing=""
for w in "$repo"/.github/workflows/*.yml; do
  grep -qE '^  (pull_request|schedule):' "$w" || continue
  n="$(sed -n 's/^name: *//p' "$w" | head -1)"
  grep -qx -- "$n" <<<"$names" || missing="$missing $n"
done
ok "${missing:-none}" none "N10 every workflow run on pull requests or a schedule is in test-logs.yml"
# The unit tests of qa-log.mjs.
node "$here/qa-log.test.mjs" > "$t/unit" 2>&1; ok $? 0 "qa-log.mjs unit tests ($(tail -1 "$t/unit"))"
bash "$here/scratch.test.sh" > "$t/scratch" 2>&1; ok $? 0 "scratch.sh self-test ($(tail -1 "$t/scratch"))"
grep '^FAIL' "$t/scratch"
echo "qa scripts self-test: $pass/$((pass + fail)) passed"
[ "$fail" -eq 0 ]
