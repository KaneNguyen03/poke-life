#!/usr/bin/env bash
# usage: mask-probe.sh <repo checkout> <work dir made by mktemp -d>
# Runs <repo>/scripts/qa/archive-review.sh against a stub gh and a throwaway bare remote. Every fake
# is built at run time; the output names each form and whether its value reached the saved files,
# never the value itself.
set -uo pipefail
repo="$1"; t="$2"
git init -q --bare "$t/remote.git"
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
fake() { printf 'ghh_%s' "$(head -c 120 /dev/urandom | base64 | tr -dc A-Za-z0-9 | head -c 36)"; }
declare -A V
forms=(q_review amp_entity amp_plain urlenc_upper urlenc_lower fragment json_u0026 capital_Scope numeric_entity autolink html_href md_paren other_token other_access_token path_segment runlist runlog runlog_enc)
for f in "${forms[@]}"; do V[$f]="$(fake)"; done
A="$t/stub/api/repos_o_r"
sha=1234567890abcdef1234567890abcdef12345678
QA="Independent QA review by a Claude Opus 5.5 agent."
body="$QA see [r](https://app.example/r/o/r/pull/11?scope=${V[q_review]}&tab=1) and <https://app.example/x?scope=${V[autolink]}> and [p](https://app.example/y?a=1&scope=${V[md_paren]}). Verdict: pass"
jq -n --arg b "$body" --arg sha "$sha" '{id:21, user:{login:"o"}, body:$b, commit_id:$sha, submitted_at:"2026-11-29T02:00:00Z", html_url:"https://x/r"}' > "${A}_pulls_11_reviews_21"
jq -s . "${A}_pulls_11_reviews_21" > "${A}_pulls_11_reviews"
if [ "${PROBE:-scope}" = scope ]; then
cbody="a &amp;scope=${V[amp_entity]} b https://h/p?x=1&scope=${V[amp_plain]} c https://h/r?next=https%3A%2F%2Fapp%2Fx%3Fscope%3D${V[urlenc_upper]} d next=https%3a%2f%2fapp%2fx%3fscope%3d${V[urlenc_lower]} e https://h/p#scope=${V[fragment]} f {\"u\":\"https://h/p?x=1\\u0026scope=${V[json_u0026]}\"} g https://h/p?Scope=${V[capital_Scope]} h &#38;scope=${V[numeric_entity]} i <a href=\"https://h/p?scope=${V[html_href]}\">x</a> l https://h/s/${V[path_segment]}/view"
forms=(q_review amp_entity amp_plain urlenc_upper urlenc_lower fragment json_u0026 capital_Scope numeric_entity autolink html_href md_paren path_segment runlist runlog runlog_enc)
else
cbody="j https://h/p?token=${V[other_token]}"
[ "$PROBE" = access ] && cbody="k https://h/p?access_token=${V[other_access_token]}"
forms=(q_review other_token other_access_token)
fi
jq -n --arg b "$cbody" '[{id:31, created_at:"2026-11-29T01:00:00Z", html_url:"https://x/c", body:$b}]' > "${A}_issues_11_comments"
printf '#!/bin/sh\necho 41\n' > "$t/stub/run-list"; chmod +x "$t/stub/run-list"
printf '#!/bin/sh\ncase "$*" in *--log*) echo "fetched https://h/l?scope=%s and https%%3A%%2F%%2Fh%%3Fscope%%3D%s" ;; *) echo "CI run 41: success https://h/c?scope=%s" ;; esac\n' "${V[runlog]}" "${V[runlog_enc]}" "${V[runlist]}" > "$t/stub/run-view"; chmod +x "$t/stub/run-view"
(cd "$repo" && PATH="$t/bin:$PATH" STUB="$t/stub" GITHUB_REPOSITORY=o/r QA_LOGS_REMOTE="$t/remote.git" GIT_AUTHOR_NAME=qa GIT_AUTHOR_EMAIL=qa@invalid GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid scripts/qa/archive-review.sh 11 21 > "$t/out" 2>&1)
code=$?
echo "archive-review.sh exit $code"
[ "$code" = 0 ] || sed -E 's/ghh_[A-Za-z0-9]+/ghh_<fake>/g' "$t/out" | tail -20
dir=pr/11/1234567/review-20261129T020000Z
files="$(git -C "$t/remote.git" ls-tree --name-only "qa-logs:$dir" 2>/dev/null | tr '\n' ' ')"
echo "saved files: $files"
all="$(for f in $files; do git -C "$t/remote.git" show "qa-logs:$dir/$f"; done)"
[ -n "$files" ] || { echo "NOTHING SAVED: no result"; exit 1; }
echo "scope=masked occurrences: $(grep -o 'scope=masked' <<<"$all" | wc -l)"
for f in "${forms[@]}"; do
  if grep -qF "${V[$f]:4}" <<<"$all"; then where="$(for g in $files; do git -C "$t/remote.git" show "qa-logs:$dir/$g" | grep -qF "${V[$f]:4}" && printf '%s ' "$g"; done)"; echo "LEAKED  $f in: $where"; else echo "masked  $f"; fi
done
