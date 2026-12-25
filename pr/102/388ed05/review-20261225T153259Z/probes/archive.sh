#!/usr/bin/env bash
# archive.sh <qa-dir> <out-dir>: archive-review.sh and archive-pr.sh against a stand-in gh and a local bare repository.
set -uo pipefail
qa="$1"; out="$2"; mkdir -p "$out"
w="$(mktemp -d)"
mkdir -p "$w/repo" && git -C "$w/repo" init -q && git -C "$w/repo" remote add origin https://github.com/o/r.git
git init -q --bare "$w/remote.git"
export QA_LOGS_REMOTE="$w/remote.git" GIT_AUTHOR_NAME=qa GIT_AUTHOR_EMAIL=qa@invalid GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid GITHUB_REPOSITORY=o/r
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
  if [ -f "$f.empty" ]; then exit 0; fi
  [ -f "$f" ] || { echo "gh: Not Found (HTTP 404)" >&2; exit 1; }
  if [ -n "$filter" ]; then jq -r "$filter" "$f"; else cat "$f"; fi
  exit
fi
cmd="$1"; sub="$2"; shift 2
[ -x "$STUB/$cmd-$sub" ] || { echo "stub gh: no $cmd $sub" >&2; exit 1; }
exec "$STUB/$cmd-$sub" "$@"
GH
chmod 700 "$w/bin/gh"
A="$w/stub/api/repos_o_r"
sha=1234567890abcdef1234567890abcdef12345678
QA="Independent QA review by a Claude agent."
rev() { jq -n --arg id "$1" --arg b "$2" --arg at "$3" --arg sha "$sha" '{id:($id|tonumber), user:{login:"o"}, body:$b, commit_id:$sha, submitted_at:$at, html_url:"https://x/r"}'; }
rev 21 "$QA Verdict: pass" 2026-11-29T02:00:00Z > "${A}_pulls_11_reviews_21"
rev 22 "$QA second review in the same second. Verdict: pass" 2026-11-29T02:00:00Z > "${A}_pulls_11_reviews_22"
jq -s . "${A}_pulls_11_reviews_21" > "${A}_pulls_11_reviews"
echo '[]' > "${A}_issues_11_comments"
printf '#!/bin/sh\necho 41\n' > "$w/stub/run-list"; chmod 700 "$w/stub/run-list"
printf '#!/bin/sh\necho "log read the first time"\n' > "$w/stub/run-view"; chmod 700 "$w/stub/run-view"
d="pr/11/1234567/review-20261129T020000Z"
C="${A}_contents_${d//\//_}_review.md"
tip() { git -C "$w/remote.git" rev-parse -q --verify qa-logs || echo none; }
case_() { # case_ <name> <script> <args...>
  local c="$1"; shift; local rc=0 before after
  before="$(tip)"; : > "$w/stub/calls"
  (cd "$w/repo" && PATH="$w/bin:$PATH" STUB="$w/stub" "$@" > "$w/out" 2>&1) || rc=$?
  after="$(tip)"
  {
    printf '%s: exit %s; qa-logs %s; gh calls %s (%s)\n' "$c" "$rc" "$([ "$before" = "$after" ] && echo unchanged || echo "moved")" "$(grep -c '' "$w/stub/calls")" \
      "$(sed -E 's/ --jq .*//; s/-H Accept: application\/vnd.github.raw //; s/[0-9a-f]{40}/<sha>/g' "$w/stub/calls" | tr '\n' ';' | cut -c1-300)"
    sed -E "s#$w#<W>#g; s/[0-9a-f]{40}/<sha>/g" "$w/out" | cut -c1-300 | sed 's/^/    | /'
  } >> "$out/summary.txt"
}
: > "$out/summary.txt"
R="$qa/archive-review.sh"; P="$qa/archive-pr.sh"
echo '{"sha":"0000000000000000000000000000000000000000"}' > "${A}_commits_qa-logs"
case_ A1-not-archived-saves "$R" 11 21
echo "{\"sha\":\"$(tip)\"}" > "${A}_commits_qa-logs"
git -C "$w/remote.git" show "qa-logs:$d/review.md" > "$C"
printf '#!/bin/sh\necho "log read at another moment"\n' > "$w/stub/run-view"
case_ A2-archived-already "$R" 11 21
case_ A3-folder-holds-another-review "$R" 11 22
printf 'gh: Not Found (HTTP 404)\n' > "${A}_commits_qa-logs.fail"
case_ A4-branch-404-other-bytes "$R" 11 21
printf '#!/bin/sh\necho "log read the first time"\n' > "$w/stub/run-view"
case_ A4b-branch-404-same-bytes "$R" 11 21
rm -f "${A}_commits_qa-logs.fail"; printf '#!/bin/sh\necho "log read at another moment"\n' > "$w/stub/run-view"
printf 'gh: Server Error (HTTP 500)\n' > "$C.fail"; case_ A5-contents-500 "$R" 11 21; rm -f "$C.fail"
printf 'gh: API rate limit exceeded for user (HTTP 403)\n' > "$C.fail"; case_ A6-contents-rate-limit "$R" 11 21; rm -f "$C.fail"
: > "$C.empty"; case_ A7-contents-answers-nothing "$R" 11 21; rm -f "$C.empty"
printf 'gh: Server Error (HTTP 500)\n' > "${A}_commits_qa-logs.fail"; printf 'gh: Server Error (HTTP 500)\n' > "${A}_pulls_11_reviews.fail"
case_ A8-github-down-after-review-read "$R" 11 21
rm -f "${A}_commits_qa-logs.fail" "${A}_pulls_11_reviews.fail"
printf 'gh: API rate limit exceeded for user (HTTP 403)\n' > "${A}_commits_qa-logs.fail"; printf 'gh: API rate limit exceeded for user (HTTP 403)\n' > "${A}_pulls_11_reviews.fail"
case_ A8b-rate-limit-on-every-read-after-the-review "$R" 11 21
rm -f "${A}_commits_qa-logs.fail" "${A}_pulls_11_reviews.fail"
case_ A9-archive-pr-tree-unreadable "$P" 11
jq -s . "${A}_pulls_11_reviews_21" "${A}_pulls_11_reviews_22" > "${A}_pulls_11_reviews"
case_ A10-archive-pr-two-reviews-same-second-tree-unreadable "$P" 11
jq -n --arg p "$d" '{tree:[{path:$p}]}' > "${A}_git_trees_qa-logs"
case_ A11-archive-pr-two-reviews-same-second-tree-read "$P" 11
rm -rf "$w"
