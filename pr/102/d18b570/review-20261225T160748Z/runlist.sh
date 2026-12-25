#!/usr/bin/env bash
# runlist.sh <qa-dir> <out-file>: archive-review.sh when one of "the rest" of GitHub's reads fails (stand-in gh, local bare remote).
set -uo pipefail
qa="$1"; out="$2"
w="$(mktemp -d)"
mkdir -p "$w/repo" && git -C "$w/repo" init -q && git -C "$w/repo" remote add origin https://github.com/o/r.git
export GIT_AUTHOR_NAME=qa GIT_AUTHOR_EMAIL=qa@invalid GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid GITHUB_REPOSITORY=o/r
unset GH_TOKEN GITHUB_TOKEN ANTHROPIC_AUTH_TOKEN ANTHROPIC_API_KEY GITHUB_ACTIONS QA_LOGS_REPLACE QA_LOGS_RACE_MS
mkdir -p "$w/bin" "$w/stub/api"
cat > "$w/bin/gh" <<'GH'
#!/usr/bin/env bash
echo "$*" >> "$STUB/calls"
if [ "$1" = api ]; then
  shift; filter=""; path=""
  while [ $# -gt 0 ]; do case "$1" in --jq) filter="$2"; shift 2 ;; -H) shift 2 ;; -*) shift ;; *) path="$1"; shift ;; esac; done
  f="$STUB/api/$(printf '%s' "${path%%\?*}" | tr '/' '_')"
  if [ -f "$f.fail" ]; then cat "$f.fail" >&2; exit 1; fi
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
for id in 21 22; do jq -n --arg id "$id" --arg sha "$sha" --arg at "2026-11-29T0${id: -1}:00:00Z" '{id:($id|tonumber), user:{login:"o"}, body:"Independent QA review by a Claude agent. Verdict: pass", commit_id:$sha, submitted_at:$at, html_url:"https://x/r"}' > "${A}_pulls_11_reviews_$id"; done
jq -s . "${A}"_pulls_11_reviews_2? > "${A}_pulls_11_reviews"
echo '[]' > "${A}_issues_11_comments"
echo '{"sha":"0000000000000000000000000000000000000000"}' > "${A}_commits_qa-logs"
run() { # run <case> <review id> <run-list script> <run-view script>
  local rc=0 r; r="$w/$1.git"; git init -q --bare "$r"
  printf '%s\n' "$3" > "$w/stub/run-list"; printf '%s\n' "$4" > "$w/stub/run-view"; chmod 700 "$w/stub/run-list" "$w/stub/run-view"
  (cd "$w/repo" && PATH="$w/bin:$PATH" STUB="$w/stub" QA_LOGS_REMOTE="$r" "$qa/archive-review.sh" 11 "$2" > "$w/out" 2>&1) || rc=$?
  local d; d="$(git -C "$r" ls-tree -d --name-only -r qa-logs 2>/dev/null | grep -E 'review-[0-9TZ]+$' | head -n 1)"
  {
    echo "$1: exit $rc; saved folder: ${d:-none}; its files: $( [ -n "$d" ] && git -C "$r" ls-tree --name-only "qa-logs:$d" | tr '\n' ' ')"
    sed -E "s#$w#<W>#g; s/[0-9a-f]{40}/<sha>/g" "$w/out" | grep -vE '^(commit|url):' | cut -c1-200 | sed 's/^/    | /'
    [ -n "$d" ] && git -C "$r" show "qa-logs:$d/run-41.log" 2>/dev/null | sed 's/^/    run-41.log: /'
  } >> "$out"
}
: > "$out"
run R1-all-reads-answer 21 '#!/bin/sh
echo 41' '#!/bin/sh
case "$*" in *--log*) echo "a run log" ;; *) echo "CI run 41: success" ;; esac'
run R2-run-list-fails 21 '#!/bin/sh
echo "gh: API rate limit exceeded for user (HTTP 403)" >&2; exit 1' '#!/bin/sh
echo never'
run R3-run-log-read-fails 22 '#!/bin/sh
echo 41' '#!/bin/sh
case "$*" in *--log*) echo "gh: API rate limit exceeded for user (HTTP 403)" >&2; exit 1 ;; *) echo "CI run 41: success" ;; esac'
run R4-run-json-read-fails 22 '#!/bin/sh
echo 41' '#!/bin/sh
case "$*" in *--log*) echo "a run log" ;; *) echo "gh: API rate limit exceeded for user (HTTP 403)" >&2; exit 1 ;; esac'
printf 'gh: API rate limit exceeded for user (HTTP 403)\n' > "${A}_issues_11_comments.fail"
run R5-comments-read-fails 21 '#!/bin/sh
echo 41' '#!/bin/sh
echo x'
rm -rf "$w"
