#!/usr/bin/env bash
# archive-ci-run.sh <run-id> [<attempt>]
#
# Keeps one attempt of one GitHub Actions run for good, whatever the workflow (CI, docs,
# agent-guard, pr-guards, planted-defects, defect-register): the run's metadata and job
# conclusions, a summary.md, the log of every failed job, and the machine-readable reports its
# jobs uploaded. Saves them to qa-logs at ci/<YYYY-MM-DD>/<workflow>-<run-id>-<attempt>-<sha7>/
# with save-log.sh. Run by .github/workflows/test-logs.yml after every such run, and by hand to
# backfill. A re-run is a new attempt and gets its own folder.
#
# Artifact files are content a pull request controls, committed to a branch that never shrinks,
# so only text reports are kept (keep-reports.sh), each at most 2 MB, 25 MB in all:
#   *.xml (JUnit), coverage-summary.json, results.json, results.md
# Everything else (screenshots, traces, any binary) stays a CI artifact for 90 days and is
# recorded in dropped.txt with its size, sha256 and a link to the artifact.
# Prevents: the evidence behind a verdict disappearing with GitHub's 90-day retention.
set -euo pipefail
run="${1:?run id}"
attempt="${2:-}"
here="$(cd "$(dirname "$0")" && pwd)"
repo="${GITHUB_REPOSITORY:-KaneNguyen03/poke-life}"
out="$(mktemp -d)"
dl="$(mktemp -d)"
trap 'rm -rf "$out" "$dl"' EXIT

# The REST API, not `gh run view --json`, so any gh version works (2.45 has no attempt field).
[ -n "$attempt" ] || attempt="$(gh api "repos/$repo/actions/runs/$run" --jq .run_attempt)"
gh api "repos/$repo/actions/runs/$run/attempts/$attempt" > "$dl/run.json"
gh api --paginate "repos/$repo/actions/runs/$run/attempts/$attempt/jobs" --jq '.jobs[] | {name, conclusion, started: .started_at, completed: .completed_at, id}' |
  jq -s . > "$dl/jobs.json"
jq --slurpfile jobs "$dl/jobs.json" '{run: .id, attempt: .run_attempt, workflow: .name, event, conclusion, branch: .head_branch, sha: .head_sha,
  created: .run_started_at, url: .html_url, jobs: [$jobs[0][] | del(.id)]}' "$dl/run.json" > "$out/meta.json"
mv "$dl/jobs.json" "$out/.jobs.json"; rm "$dl/run.json"
attempt="$(jq -r .attempt "$out/meta.json")"
sha="$(jq -r .sha "$out/meta.json")"
day="$(jq -r '.created[0:10]' "$out/meta.json")"
workflow="$(jq -r .workflow "$out/meta.json" | tr '[:upper:]' '[:lower:]' | tr -cs 'a-z0-9' '-' | sed 's/^-*//; s/-*$//')"
prs="$(gh api "repos/$repo/commits/$sha/pulls" --jq '[.[].number]' 2>/dev/null || echo '[]')"
jq --argjson prs "$prs" '. + {pull_requests: $prs}' "$out/meta.json" > "$out/m" && mv "$out/m" "$out/meta.json"

# Artifacts: "no artifact" is a fact worth keeping; any other download error stops the archive,
# so the run can be archived again later instead of being recorded as missing for good.
if ! err="$(gh run download "$run" --repo "$repo" --dir "$dl" 2>&1)"; then
  if printf '%s' "$err" | grep -qi 'no valid artifacts\|no artifacts'; then
    echo "no artifacts in this run" > "$out/artifacts-none.txt"
  else
    echo "archive-ci-run: could not download the artifacts of run $run: $err" >&2
    exit 1
  fi
fi
gh api "repos/$repo/actions/runs/$run/artifacts?per_page=100" > "$out/.artifacts.json" 2>/dev/null || echo '{}' > "$out/.artifacts.json"
"$here/keep-reports.sh" "$dl" "$out" "https://github.com/$repo/actions/runs/$run" "$out/.artifacts.json"
rm -f "$out/.artifacts.json"

for job in $(jq -r '.[] | select(.conclusion == "failure") | .id' "$out/.jobs.json"); do
  { echo "=== job $job"; gh api "repos/$repo/actions/jobs/$job/logs" 2>/dev/null || echo "(log not available)"; } >> "$out/failed-jobs.log"
done
rm -f "$out/.jobs.json"
[ ! -f "$out/failed-jobs.log" ] || { head -c 5242880 "$out/failed-jobs.log" | tr -d '\000' | { iconv -c -f UTF-8 -t UTF-8 || true; } > "$out/f" && mv "$out/f" "$out/failed-jobs.log"; }
node "$here/junit-summary.mjs" "$out" > "$out/summary.md" || echo "summary.md could not be built; the raw files are kept" > "$out/summary.md"
"$here/save-log.sh" "$out" "ci/$day/$workflow-$run-$attempt-${sha:0:7}" "qa-logs: $workflow run $run attempt $attempt on ${sha:0:7}"
"$here/is-text.sh" "$out/summary.md" >/dev/null && cat "$out/summary.md"
evals="$(mktemp -d -p "$dl")"
dests="$(node "$here/eval-results.mjs" "$out" "ci/$day/$workflow-$run-$attempt-${sha:0:7}" "$evals")"
for dest in $dests; do "$here/save-log.sh" "$evals/$dest" "$dest" "qa-logs: $dest, scored from $workflow run $run attempt $attempt"; done
