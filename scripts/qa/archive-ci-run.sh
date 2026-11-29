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
# so only these are kept, each at most 2 MB (a Playwright trace zip 10 MB), 25 MB in all:
#   *.xml (JUnit), coverage-summary.json, results.json, results.md, trace*.zip, *.png
# Everything else, and anything over a limit, is listed in dropped.txt instead.
# Prevents: the evidence behind a verdict disappearing with GitHub's 90-day retention.
set -euo pipefail
run="${1:?run id}"
attempt="${2:-}"
here="$(cd "$(dirname "$0")" && pwd)"
repo="${GITHUB_REPOSITORY:-KaneNguyen03/poke-life}"
out="$(mktemp -d)"
dl="$(mktemp -d)"
trap 'rm -rf "$out" "$dl"' EXIT

view=(gh run view "$run" --repo "$repo")
[ -n "$attempt" ] && view+=(--attempt "$attempt")
"${view[@]}" --json databaseId,attempt,name,event,status,conclusion,headBranch,headSha,createdAt,url,jobs \
  | jq '{run: .databaseId, attempt, workflow: .name, event, conclusion, branch: .headBranch, sha: .headSha, created: .createdAt, url,
        jobs: [.jobs[] | {name, conclusion, started: .startedAt, completed: .completedAt}]}' > "$out/meta.json"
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
"$here/keep-reports.sh" "$dl" "$out"

if jq -e '.jobs | any(.conclusion == "failure")' "$out/meta.json" >/dev/null; then
  "${view[@]}" --log-failed 2> /dev/null | head -c 5242880 > "$out/failed-jobs.log" || true
fi
node "$here/junit-summary.mjs" "$out" > "$out/summary.md" || echo "summary.md could not be built; the raw files are kept" > "$out/summary.md"
cat "$out/summary.md"
"$here/save-log.sh" "$out" "ci/$day/$workflow-$run-$attempt-${sha:0:7}" "qa-logs: $workflow run $run attempt $attempt on ${sha:0:7}"
