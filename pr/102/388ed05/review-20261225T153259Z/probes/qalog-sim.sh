#!/usr/bin/env bash
# qalog-sim.sh <qa-dir> <out-file> [QA_LOGS_RACE_MS]: the qa-log step's saves (archive-pr.sh over three reviews not yet kept,
# then qa-log.md) against a stand-in gh and a bare remote that refuses every push as a race.
set -uo pipefail
qa="$1"; out="$2"; race="${3:-}"
w="$(mktemp -d)"
mkdir -p "$w/repo" && git -C "$w/repo" init -q && git -C "$w/repo" remote add origin https://github.com/o/r.git
git init -q --bare "$w/remote.git"
export QA_LOGS_REMOTE="$w/remote.git" GIT_AUTHOR_NAME=qa GIT_AUTHOR_EMAIL=qa@invalid GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid GITHUB_REPOSITORY=o/r
unset GH_TOKEN GITHUB_TOKEN ANTHROPIC_AUTH_TOKEN ANTHROPIC_API_KEY GITHUB_ACTIONS QA_LOGS_REPLACE
[ -n "$race" ] && export QA_LOGS_RACE_MS="$race" || unset QA_LOGS_RACE_MS
mkdir -p "$w/seed" && echo seed > "$w/seed/a.txt"
(cd "$w/repo" && "$qa/save-log.sh" "$w/seed" evals/seed/20261201T000000Z >/dev/null 2>&1)
if [ "${REFUSAL:-race}" = race ]; then
printf '#!/bin/sh\necho "error: cannot lock ref '"'"'refs/heads/qa-logs'"'"': is at 1111111111111111111111111111111111111111 but expected 2222222222222222222222222222222222222222" >&2\nexit 1\n' > "$w/remote.git/hooks/pre-receive"
else
printf '#!/bin/sh\necho "error: denied by a policy of this remote" >&2\nexit 1\n' > "$w/remote.git/hooks/pre-receive"
fi
chmod 700 "$w/remote.git/hooks/pre-receive"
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
sha=1234567890abcdef1234567890abcdef12345678
for i in 1 2 3; do jq -n --arg id "2$i" --arg sha "$sha" --arg at "2026-11-29T0$i:00:00Z" '{id:($id|tonumber), user:{login:"o"}, body:"Independent QA review by a Claude agent. Verdict: pass", commit_id:$sha, submitted_at:$at, html_url:"https://x/r"}' > "${A}_pulls_11_reviews_2$i"; done
jq -s . "${A}"_pulls_11_reviews_2? > "${A}_pulls_11_reviews"
echo '[]' > "${A}_issues_11_comments"
echo '{"sha":"0000000000000000000000000000000000000000"}' > "${A}_commits_qa-logs"
printf '#!/bin/sh\necho 41\n' > "$w/stub/run-list"; printf '#!/bin/sh\necho "a run log"\n' > "$w/stub/run-view"; chmod 700 "$w/stub/run-list" "$w/stub/run-view"
echo "# QA log" > "$w/qa-log.md"
t0=$(date +%s)
(cd "$w/repo" && PATH="$w/bin:$PATH" STUB="$w/stub" "$qa/archive-pr.sh" 11 > "$w/pr.out" 2>&1); t1=$(date +%s)
(cd "$w/repo" && QA_LOGS_REPLACE=qa-log.md "$qa/save-log.sh" "$w/qa-log.md" qa-log.md > "$w/log.out" 2>&1); rc=$?; t2=$(date +%s)
{
  echo "refusal ${REFUSAL:-race}, QA_LOGS_RACE_MS=${race:-<unset>}: archive-pr.sh over 3 reviews took $((t1 - t0)) s, the qa-log.md save $((t2 - t1)) s (exit $rc); the step's saves $((t2 - t0)) s"
  grep -E '^archive-pr:' "$w/pr.out" | sed 's/^/    /'
  tail -n 1 "$w/log.out" | sed 's/^/    /'
} >> "$out"
rm -rf "$w"
