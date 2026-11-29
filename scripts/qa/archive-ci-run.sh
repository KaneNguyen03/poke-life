#!/usr/bin/env bash
# archive-ci-run.sh <run-id>
#
# Keeps one GitHub Actions run of the CI workflow for good: its test reports (JUnit XML per
# workspace, and the API's database tests) and coverage summary from the `test-reports*` artifacts, the run's metadata and job
# conclusions, a summary.md of test counts, and the log of every failed job. Saves them to
# qa-logs at ci/<YYYY-MM-DD>/<run-id>-<sha7>/ with save-log.sh.
# Run by .github/workflows/test-logs.yml after every CI run, and by hand to backfill old runs.
# Prevents: the evidence behind a verdict disappearing with GitHub's 90-day retention.
set -euo pipefail
run="${1:?run id}"
here="$(cd "$(dirname "$0")" && pwd)"
repo="${GITHUB_REPOSITORY:-KaneNguyen03/poke-life}"
out="$(mktemp -d)"
trap 'rm -rf "$out"' EXIT

gh run view "$run" --repo "$repo" --json databaseId,name,event,status,conclusion,headBranch,headSha,createdAt,url,jobs \
  | jq '{run: .databaseId, workflow: .name, event, conclusion, branch: .headBranch, sha: .headSha, created: .createdAt, url,
        jobs: [.jobs[] | {name, conclusion, started: .startedAt, completed: .completedAt}]}' > "$out/meta.json"
sha="$(jq -r .sha "$out/meta.json")"
day="$(jq -r '.created[0:10]' "$out/meta.json")"
prs="$(gh api "repos/$repo/commits/$sha/pulls" --jq '[.[].number]' 2>/dev/null || echo '[]')"
jq --argjson prs "$prs" '. + {pull_requests: $prs}' "$out/meta.json" > "$out/m" && mv "$out/m" "$out/meta.json"

if gh run download "$run" --repo "$repo" --pattern 'test-reports*' --dir "$out/reports" 2>/dev/null && [ -n "$(ls -A "$out/reports" 2>/dev/null)" ]; then
  # Keep the small, machine-readable files for good; the HTML coverage stays a 90-day artifact.
  find "$out/reports" -path '*coverage*' -type f ! -name coverage-summary.json -delete
  find "$out/reports" -type d -empty -delete
else
  echo "no test-reports artifact (runs before the logs PR, or expired)" > "$out/reports-missing.txt"
fi
if jq -e '.jobs | any(.conclusion == "failure")' "$out/meta.json" >/dev/null; then
  gh run view "$run" --repo "$repo" --log-failed > "$out/failed-jobs.log" 2>&1 || true
fi
node "$here/junit-summary.mjs" "$out" > "$out/summary.md"
cat "$out/summary.md"
"$here/save-log.sh" "$out" "ci/$day/$run-${sha:0:7}" "qa-logs: CI run $run on ${sha:0:7}"
