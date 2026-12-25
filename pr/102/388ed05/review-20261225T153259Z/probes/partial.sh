#!/usr/bin/env bash
# partial.sh <qa-dir> <out-file>: archive-ci-run.sh on a planted-defects run (stand-in gh) against a bare remote that takes the
# first push and refuses every later one as a race; what qa-logs holds of the attempt afterwards.
set -uo pipefail
qa="$1"; out="$2"
w="$(mktemp -d)"
mkdir -p "$w/repo" && git -C "$w/repo" init -q && git -C "$w/repo" remote add origin https://github.com/o/r.git
git init -q --bare "$w/remote.git"
export QA_LOGS_REMOTE="$w/remote.git" GIT_AUTHOR_NAME=qa GIT_AUTHOR_EMAIL=qa@invalid GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid GITHUB_REPOSITORY=o/r QA_LOGS_RACE_MS="3000 100 400"
unset GH_TOKEN GITHUB_TOKEN ANTHROPIC_AUTH_TOKEN ANTHROPIC_API_KEY GITHUB_ACTIONS QA_LOGS_REPLACE
printf '#!/bin/sh\n[ -e "%s" ] || exit 0\necho "error: cannot lock ref '"'"'refs/heads/qa-logs'"'"': is at 1111111111111111111111111111111111111111 but expected 2222222222222222222222222222222222222222" >&2\nexit 1\n' "$w/landed" > "$w/remote.git/hooks/pre-receive"
printf '#!/bin/sh\n: > "%s"\n' "$w/landed" > "$w/remote.git/hooks/post-receive"
chmod 700 "$w/remote.git/hooks/pre-receive" "$w/remote.git/hooks/post-receive"
mkdir -p "$w/bin" "$w/stub/api"
cat > "$w/bin/gh" <<'GH'
#!/usr/bin/env bash
if [ "$1" = api ]; then
  shift; filter=""; path=""
  while [ $# -gt 0 ]; do case "$1" in --jq) filter="$2"; shift 2 ;; -H) shift 2 ;; -*) shift ;; *) path="$1"; shift ;; esac; done
  f="$STUB/api/$(printf '%s' "${path%%\?*}" | tr '/' '_')"
  [ -f "$f" ] || { echo "gh: Not Found (HTTP 404)" >&2; exit 1; }
  if [ -n "$filter" ]; then jq -r "$filter" "$f"; else cat "$f"; fi
  exit
fi
cmd="$1"; sub="$2"; shift 2
exec "$STUB/$cmd-$sub" "$@"
GH
chmod 700 "$w/bin/gh"
A="$w/stub/api/repos_o_r"
psha=68e68f1c6a59a4c281a4ac4ad74b5220f3c7313c
echo "{\"id\":502,\"run_attempt\":1,\"name\":\"planted-defects\",\"event\":\"pull_request\",\"conclusion\":\"success\",\"head_branch\":\"b\",\"head_sha\":\"$psha\",\"run_started_at\":\"2026-12-03T10:15:00Z\",\"html_url\":\"https://x/502\"}" > "${A}_actions_runs_502_attempts_1"
echo '{"jobs":[]}' > "${A}_actions_runs_502_attempts_1_jobs"
echo '[{"number":47}]' > "${A}_commits_${psha}_pulls"
printf '#!/bin/sh\nwhile [ $# -gt 0 ]; do [ "$1" = --dir ] && d="$2"; shift; done\nmkdir -p "$d/planted-defects" && cp "$STUB/planted.json" "$d/planted-defects/results.json"\n' > "$w/stub/run-download"
chmod 700 "$w/stub/run-download"
jq -n '{tier:"pr", commit:"e9a50c5e9a50c5e9a50c5e9a50c5e9a50c5e9a50", total:1, notes:[], redefined:[], results:[
  {id:"p14-jwt-secret-default", result:"CAUGHT", evidence:"FAIL  |unit| src/modules/config/config.test.ts > parseEnv > names every missing variable"}]}' > "$w/stub/planted.json"
rc=0; t0=$(date +%s)
(cd "$w/repo" && PATH="$w/bin:$PATH" STUB="$w/stub" "$qa/archive-ci-run.sh" 502 1 > "$w/out" 2>&1) || rc=$?
{
  echo "archive-ci-run.sh 502 1: exit $rc after $(( $(date +%s) - t0 )) s"
  grep -E '^(saved|save-log: could not push)' "$w/out" | sed -E 's/[0-9a-f]{40}/<sha>/g; s/^/    /'
  echo "    qa-logs holds the run's folder: $(git -C "$w/remote.git" cat-file -e qa-logs:ci/2026-12-03/planted-defects-502-1-68e68f1/meta.json 2>/dev/null && echo yes || echo no)"
  echo "    qa-logs holds the pr tier's scored results: $(git -C "$w/remote.git" cat-file -e qa-logs:evals/planted-pr/20261203T101500Z-502-1-68e68f1/results.json 2>/dev/null && echo yes || echo no)"
} >> "$out"
rm -rf "$w"
