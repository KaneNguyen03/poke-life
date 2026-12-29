#!/usr/bin/env bash
# qa.test.sh: self-test of scripts/qa/ against a local bare repository (never the real qa-logs).
# Needs git, node and gitleaks. Run: bash scripts/qa/qa.test.sh   (CI: workflow qa-scripts)
# Each check names the failure it guards against: QA review 6103310703 on #18 (M1-M9, S1-S4) and
# QA review 6103674627 (SF1-SF6, N1-N11). archive-ci-run.sh, archive-pr.sh and qa-log.mjs run
# against a stub gh on PATH that serves fixtures, so nothing here touches GitHub.
set -uo pipefail
here="${QA_HERE:?}"; repo="${QA_REPO:?}"
t="$(mktemp -d)"
trap 'rm -rf "$t"' EXIT
git init -q --bare "$t/remote.git"
export QA_LOGS_REMOTE="$t/remote.git" GIT_AUTHOR_NAME=qa GIT_AUTHOR_EMAIL=qa@invalid
unset GH_TOKEN GITHUB_TOKEN ANTHROPIC_AUTH_TOKEN ANTHROPIC_API_KEY
pass=0; fail=0
ok() { if [ "$1" = "$2" ]; then pass=$((pass + 1)); echo "ok   $3"; else fail=$((fail + 1)); echo "FAIL $3 (got $1, want $2)"; fi; }
save() { (cd "$repo" && "$here/save-log.sh" "$@" >"$t/out" 2>&1); echo $?; }
fake_token() { local v; v="ghp_$(head -c 60 /dev/urandom | base64 | tr -dc A-Za-z0-9 | head -c 36)"; echo "$v" >> "$t/tokens"; printf '%s' "$v"; }
mkdir -p "$t/logs" && echo "hello" > "$t/logs/a.txt"
mkdir -p "$t/bin" "$t/stub/api"
cat > "$t/bin/gh" <<'GH'
#!/usr/bin/env bash
echo "$*" >> "$STUB/calls"
if [ "$1" = api ]; then
  shift; filter=""; path=""
  while [ $# -gt 0 ]; do case "$1" in --jq) filter="$2"; shift 2 ;; -*) shift ;; *) path="$1"; shift ;; esac; done
  f="$STUB/api/$(printf '%s' "${path%%\?*}" | tr '/' '_')"
  ref="$(printf '%s' "$path" | sed -n 's/.*[?&]ref=\([^&]*\).*/\1/p')"
  [ -z "$ref" ] || f="$f@$ref"
  [ ! -f "$f.fail" ] || { cat "$f.fail" >&2; exit 1; }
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
logzip() { python3 -I -c 'import sys, zipfile
with zipfile.ZipFile(sys.argv[1], "w") as z:
    for n, f in zip(sys.argv[2::2], sys.argv[3::2]):
        z.write(f, n)' "$@"; }
# archive-ci-run.sh: run 500 has attempts 1 and 2; only attempt 2's fixtures exist.
echo '{"id":500,"run_attempt":2,"name":"CI","event":"pull_request","conclusion":"failure","head_branch":"b","head_sha":"abcdef0123456789abcdef0123456789abcdef01","run_started_at":"2026-11-29T01:00:00Z","html_url":"https://x/500"}' > "${A}_actions_runs_500_attempts_2"
echo '{"jobs":[{"id":71,"name":"unit","conclusion":"failure","started_at":"a","completed_at":"b"},{"id":72,"name":"lint","conclusion":"success","started_at":"a","completed_at":"b"}]}' > "${A}_actions_runs_500_attempts_2_jobs"
echo '[{"number":7}]' > "${A}_commits_abcdef0123456789abcdef0123456789abcdef01_pulls"
{ printf 'a\0b'; head -c 5242865 /dev/zero | tr '\0' 'x'; printf '\303\251'; head -c 700000 /dev/zero | tr '\0' 'x'; } > "${A}_actions_jobs_71_logs"
printf '#!/bin/sh\necho "no valid artifacts found to download" >&2; exit 1\n' > "$t/stub/run-download"; chmod +x "$t/stub/run-download"
QA="Independent QA review by a Claude Opus 5.5 agent."
sha=1234567890abcdef1234567890abcdef12345678
mkdir -p "$t/stub2/api" && git init -q --bare "$t/arch.git"
B="$t/stub2/api/repos_o_r"
stub2() { (cd "$repo" && PATH="$t/bin:$PATH" STUB="$t/stub2" GITHUB_REPOSITORY=o/r QA_LOGS_REMOTE="$t/arch.git" "$@" >"$t/out" 2>&1); echo $?; }
arev() { jq -n --arg id "$2" --arg at "$3" --arg sha "$sha" --arg b "$QA archive $2. Verdict: pass" '{id:($id|tonumber), user:{login:"o"}, body:$b, commit_id:$sha, submitted_at:$at, html_url:"https://x/r"}' > "${B}_pulls_$1_reviews_$2"; }
apr() { local pr="$1"; shift; for r in "$@"; do arev "$pr" ${r/@/ }; done; jq -s . "${B}_pulls_${pr}_reviews_"* > "${B}_pulls_${pr}_reviews"; echo '[]' > "${B}_issues_${pr}_comments"; }
echo '{"tree":[]}' > "${B}_git_trees_qa-logs"
printf '#!/bin/sh\nexit 0\n' > "$t/stub2/run-list"; chmod +x "$t/stub2/run-list"
ok "$(QA_LOGS_REMOTE="$t/arch.git" save "$t/logs" "evals/arch/20261226T000000Z")" 0 "the archive remote gets a qa-logs branch"
cat > "$t/racegit" <<'W'
#!/bin/sh
d="$(dirname "$0")"
real="$(cat "$d/real")"
case " $* " in
  *" push -q --no-verify origin "*)
    if [ "$(cat "$d/mode")" != quiet ] && [ ! -e "$d/done" ]; then
      : > "$d/done"
      dest="$(cat "$d/dest")"
      tree="$("$real" -C "$2" rev-parse 'HEAD^{tree}')"
      if [ "$(cat "$d/mode")" != same ]; then
        export GIT_INDEX_FILE="$d/index"
        "$real" -C "$2" read-tree HEAD
        blob="$(echo "read at another moment" | "$real" -C "$2" hash-object -w --stdin)"
        case "$(cat "$d/mode")" in
          other) "$real" -C "$2" update-index --add --cacheinfo "100644,$blob,$dest/run-1.log" ;;
          file) "$real" -C "$2" read-tree 'HEAD^' && "$real" -C "$2" update-index --add --cacheinfo "100644,$blob,$dest" ;;
          part) "$real" -C "$2" update-index --force-remove "$dest/b.txt" ;;
        esac
        tree="$("$real" -C "$2" write-tree)"
        unset GIT_INDEX_FILE
      fi
      racer="$("$real" -C "$2" commit-tree "$tree" -p 'HEAD^' -m 'qa-logs: another archive of this review')"
      "$real" -C "$2" push -q origin "$racer:refs/heads/qa-logs"
      printf '{"sha":"%s"}\n' "$racer" > "$(cat "$d/fix")_commits_qa-logs"
      "$real" -C "$2" show "$racer:$dest/review.md" > "$(cat "$d/fix")_contents_$(printf '%s' "$dest" | tr / _)_review.md@$racer"
    fi ;;
  *" diff --cached --quiet "*)
    if [ "$(cat "$d/mode")" = quiet ] && [ ! -e "$d/done" ]; then : > "$d/done"; exit 0; fi ;;
esac
exec "$real" "$@"
W
racer() { mkdir -p "$t/race-$1" && cp "$t/racegit" "$t/race-$1/git" && chmod 700 "$t/race-$1/git" && command -v git > "$t/race-$1/real" && echo "$1" > "$t/race-$1/mode" && echo "$2" > "$t/race-$1/dest" && echo "$B" > "$t/race-$1/fix"; }
drop() { sed -i "s#/b.txt\"#/$1\"#" "$t/race-part/git"; }
racer part ci/2026-11-29/ci-500-2-abcdef0; drop summary.md
echo "== archive-ci-run.sh, a racer saved all of its folder but summary.md"
echo "exit $(PATH="$t/bin:$t/race-part:$PATH" QA_LOGS_REMOTE="$t/arch.git" stub "$here/archive-ci-run.sh" 500 2); holds $(git -C "$t/arch.git" ls-tree --name-only qa-logs:ci/2026-11-29/ci-500-2-abcdef0 | paste -sd ' ')"; grep -E '^(saved:|save-log: .*exists)' "$t/out"
apr 18 91@2026-12-07T01:00:00Z
echo '[{"id":5,"created_at":"2026-12-07T00:30:00Z","html_url":"https://x/c","body":"evidence"}]' > "${B}_issues_18_comments"
rm -rf "$t/race-part"; racer part pr/18/1234567/review-20261207T010000Z; drop comments.md
echo "== archive-pr.sh, a racer saved all of the review's folder but comments.md"
echo "exit $(PATH="$t/race-part:$PATH" stub2 "$here/archive-pr.sh" 18); holds $(git -C "$t/arch.git" ls-tree --name-only qa-logs:pr/18/1234567/review-20261207T010000Z | paste -sd ' ')"; grep -vE '^http' "$t/out" | cut -c1-250
rm -f "${B}_commits_qa-logs"
apr 19 95@2026-12-08T01:00:00Z
tok="$(fake_token)"; for f in "${B}_pulls_19_reviews_95"; do jq --arg k "$tok" '.body += " " + $k' "$f" > "$t/x" && mv "$t/x" "$f"; done; jq -s . "${B}_pulls_19_reviews_95" > "${B}_pulls_19_reviews"
racer same pr/19/1234567/review-20261208T010000Z
echo "== archive-pr.sh, a withheld note that loses a race to the same note"
echo "exit $(PATH="$t/race-same:$PATH" stub2 "$here/archive-pr.sh" 19)"; grep -E '^(saved:|url:|archive-pr:|::warning)' "$t/out" | cut -c1-200 | sed -E 's/[0-9a-f]{40}/<sha>/g'
