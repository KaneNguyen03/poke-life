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
S=<scratch>; mkdir -p "$t/logs" && echo "hello" > "$t/logs/a.txt"
scopeval=none
fake_token() { local v; v="ghp_$(head -c 60 /dev/urandom | base64 | tr -dc A-Za-z0-9 | head -c 36)"; echo "$v" >> "$t/tokens"; printf '%s' "$v"; }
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
raw() { sed -E 's/[0-9a-f]{40}/<sha>/g' "$t/out" | grep -vE '^http' | cut -c1-230 | sed 's/^/    /'; }
ls_() { git -C "$t/arch.git" ls-tree -r --name-only "qa-logs:$1" 2>/dev/null | paste -sd ' '; }
drop() { sed -i "s#/b.txt\"#/$1\"#" "$t/race-part/git"; }
par() { rm -rf "$t/race-$1"; racer "$@"; }
tree() { git -C "$t/arch.git" ls-tree -r -t --name-only qa-logs | jq -R '{path: .}' | jq -s '{tree: .}' > "${B}_git_trees_qa-logs"; }
c=ci/2026-11-29/ci-500-2-abcdef0
echo "== C1 archive-ci-run.sh, a racer landed all but summary.md"; par part $c; drop summary.md
echo "  exit $(PATH="$t/bin:$t/race-part:$PATH" QA_LOGS_REMOTE="$t/arch.git" stub "$here/archive-ci-run.sh" 500 2); holds: $(ls_ $c)"; raw | grep -E 'saved|exists|nothing'
sed 's/"run_attempt":2/"run_attempt":3/' "${A}_actions_runs_500_attempts_2" > "${A}_actions_runs_500_attempts_3"; cp "${A}_actions_runs_500_attempts_2_jobs" "${A}_actions_runs_500_attempts_3_jobs"; c=ci/2026-11-29/ci-500-3-abcdef0
echo "== C2 archive-ci-run.sh, a racer landed the same whole folder"; par same $c
echo "  exit $(PATH="$t/bin:$t/race-same:$PATH" QA_LOGS_REMOTE="$t/arch.git" stub "$here/archive-ci-run.sh" 500 3); holds: $(ls_ $c)"; raw | grep -E 'saved|exists|nothing'
apr 18 91@2026-12-07T01:00:00Z; echo '[{"id":5,"created_at":"2026-12-07T00:30:00Z","html_url":"https://x/c","body":"evidence"}]' > "${B}_issues_18_comments"; v=pr/18/1234567/review-20261207T010000Z
echo "== C3 archive-review.sh, a racer landed all but comments.md (review.md is this review's)"; par part $v; drop comments.md
echo "  exit $(PATH="$t/race-part:$PATH" stub2 "$here/archive-review.sh" 18 91); holds: $(ls_ $v)"; raw
tree; echo "  then archive-pr.sh: exit $(stub2 "$here/archive-pr.sh" 18); holds: $(ls_ $v)"; raw
echo "  then archive-review.sh again: exit $(stub2 "$here/archive-review.sh" 18 91); holds: $(ls_ $v)"; raw
rm -f "${B}_commits_qa-logs"; echo '{"tree":[]}' > "${B}_git_trees_qa-logs"
apr 20 92@2026-12-07T01:00:00Z; cp "${B}_issues_18_comments" "${B}_issues_20_comments"; v=pr/20/1234567/review-20261207T010000Z
echo "== C4 archive-review.sh, a racer landed the folder without review.md"; par part $v; drop review.md
echo "  exit $(PATH="$t/race-part:$PATH" stub2 "$here/archive-review.sh" 20 92); holds: $(ls_ $v)"; raw
tree; echo "  then archive-pr.sh: exit $(stub2 "$here/archive-pr.sh" 20); holds: $(ls_ $v)"; raw
rm -f "${B}_commits_qa-logs"; echo '{"tree":[]}' > "${B}_git_trees_qa-logs"
apr 21 93@2026-12-07T01:00:00Z; v=pr/21/1234567/review-20261207T010000Z
echo "== C5 archive-review.sh, a racer landed the same whole folder"; par same $v; : > "$t/stub2/calls"
echo "  exit $(PATH="$t/race-same:$PATH" stub2 "$here/archive-review.sh" 21 93); holds: $(ls_ $v); questions to qa-logs through gh: $(grep -c 'commits/qa-logs' "$t/stub2/calls")"; raw
rm -f "${B}_commits_qa-logs"
wh() { apr "$1" "$2@2026-12-08T01:00:00Z"; tok="$(fake_token)"; f="${B}_pulls_$1_reviews_$2"; jq --arg k "$tok" '.body += " " + $k' "$f" > "$t/x" && mv "$t/x" "$f"; jq -s . "$f" > "${B}_pulls_$1_reviews"; }
wh 19 95; v=pr/19/1234567/review-20261208T010000Z
echo "== C6 archive-pr.sh, a withheld note loses to the same note"; par same $v
echo "  exit $(PATH="$t/race-same:$PATH" stub2 "$here/archive-pr.sh" 19); holds: $(ls_ $v)"; raw | grep -E 'saved|withheld|skipped'
rm -f "${B}_commits_qa-logs"; wh 22 96; v=pr/22/1234567/review-20261208T010000Z
echo "== C7 archive-pr.sh, a withheld note loses to a folder with one more file"; par other $v
echo "  exit $(PATH="$t/race-other:$PATH" stub2 "$here/archive-pr.sh" 22); holds: $(ls_ $v)"; raw | grep -E 'saved|withheld|skipped'
rm -f "${B}_commits_qa-logs"; wh 23 97; v=pr/23/1234567/review-20261208T010000Z
echo "== C8 archive-pr.sh, a withheld note loses to another save elsewhere"; par file evals/zz/20261229T000000Z
echo "  exit $(PATH="$t/race-file:$PATH" stub2 "$here/archive-pr.sh" 23); holds: $(ls_ $v)"; raw | grep -E 'saved|withheld|skipped'
echo "== C9 qa-log.yml's line, QA_LOGS_REPLACE=qa-log.md, a racer landed another page"; echo mine > "$t/page.md"; par file qa-log.md
echo "  exit $(cd "$repo"; PATH="$t/race-file:$PATH" QA_LOGS_REMOTE="$t/arch.git" QA_LOGS_REPLACE=qa-log.md "$here/save-log.sh" "$t/page.md" qa-log.md m > "$t/out" 2>&1; echo $?); page: $(git -C "$t/arch.git" show qa-logs:qa-log.md)"; raw | grep -E '^    (saved|save-log)'
echo "== C10 eval-trend.mjs --save, a racer landed another page"
git init -q --bare "$t/ev.git"; git init -q -b qa-logs "$t/ev"; git -C "$S/clone" archive 6e9acddee97e1bfd6e3a6f7302cd87e720254aa0 evals/review | tar x -C "$t/ev"; rm -f "$t/ev/evals/review/trend.md"; git -C "$t/ev" add -A; git -C "$t/ev" -c user.name=q -c user.email=q@invalid commit -qm seed; git -C "$t/ev" push -q "$t/ev.git" qa-logs
par file evals/review/trend.md
echo "  exit $(cd "$CALLREPO"; PATH="$t/race-file:$PATH" QA_LOGS_REMOTE="$t/ev.git" node "$here/eval-trend.mjs" --save > "$t/out" 2>&1; echo $?); page's first line: $(git -C "$t/ev.git" show qa-logs:evals/review/trend.md | head -n 1); commits of the page: $(git -C "$t/ev.git" rev-list --count qa-logs -- evals/review/trend.md)"; raw | grep -E '^    (saved|save-log|eval-trend)'
R="$t/rb"; mkdir -p "$R/bin" "$R/api" "$t/rbtmp"
cat > "$R/bin/gh" <<'GH'
#!/usr/bin/env bash
echo "$*" >> "$RB/calls"
[ "$1" = api ] || { echo "stand-in gh: only api" >&2; exit 1; }
shift; inc=; filter=; path=
while [ $# -gt 0 ]; do case "$1" in -i) inc=1; shift ;; --jq) filter="$2"; shift 2 ;; -*) shift ;; *) path="$1"; shift ;; esac; done
f="$RB/api/$(printf '%s' "$path" | tr '/?&=' '____')"
n=$(($(cat "$f.n" 2>/dev/null || echo 0) + 1)); echo "$n" > "$f.n"
pick() { if [ -e "$f.$n.$1" ]; then cat "$f.$n.$1"; elif [ -e "$f.$1" ]; then cat "$f.$1"; fi; }
[ -z "$(pick kill)" ] || kill -KILL "$PPID"
status="$(pick status)"; status="${status:-200}"
if [ -n "$inc" ]; then printf 'HTTP/2.0 %s Stand-in\n' "$status"; pick head | sed 's/$/\r/'; printf 'Server: stand-in\r\n\r\n'; fi
if [ "$status" = 200 ]; then
  body="$f"; [ ! -e "$f.$n" ] || body="$f.$n"
  [ -e "$body" ] || { echo "stand-in gh: no answer for $path" >&2; exit 1; }
  if [ -n "$filter" ]; then jq -r "$filter" "$body"; else cat "$body"; fi
  exit 0
fi
printf '{"message":"%s"}' "$(pick msg)"
echo "gh: $(pick msg) (HTTP $status)" >&2
exit 1
GH
printf '#!/bin/sh\necho "$1" >> "$RB/sleeps"\n' > "$R/bin/sleep"
chmod 700 "$R/bin/gh" "$R/bin/sleep"
rb() { local remote="$1"; shift; : > "$R/calls"; : > "$R/sleeps"; rm -f "$R"/api/*.n; (cd "$repo" && PATH="$R/bin:$PATH" RB="$R" TMPDIR="$t/rbtmp" GITHUB_REPOSITORY=o/r QA_LOGS_REMOTE="$remote" "$here/rebuild-run-logs.sh" "$@" >"$t/out" 2>&1); echo $?; }
rl() { printf '{"resources":{"core":{"limit":5000,"remaining":%s,"reset":%s}}}\n' "$1" "$(($(date +%s) + ${2:-3600}))" > "$R/api/rate_limit${3:+.$3}"; }
runs() { local s="$1"; shift; printf '%s\n' "$@" | jq -R --arg s "$s" 'split(" ") | {id: (.[0] | tonumber), run_attempt: (.[1] | tonumber), run_started_at: .[2], status: "completed", conclusion: .[3], head_sha: $s}' | jq -s '{total_count: length, workflow_runs: .}' > "$R/api/repos_o_r_actions_runs_head_sha_${s}_per_page_100"; }
zipof() { printf '%b' "$2" > "$R/z$1" && logzip "$R/api/repos_o_r_actions_runs_$1_logs" 0_job.txt "$R/z$1"; }
seed() {
  local remote="$1" w="$t/rbw"; shift
  rm -rf "$w" && git init -q -b qa-logs "$w" && git init -q --bare "$remote"
  while [ $# -gt 0 ]; do mkdir -p "$w/$(dirname "$1")" && printf '%b' "$2" > "$w/$1"; shift 2; done
  git -C "$w" add -A && git -C "$w" -c user.name=qa -c user.email=qa@invalid commit -qm seed && git -C "$w" push -q "$remote" qa-logs
}
review() { printf '%s/review.md\n# Review on #%s\\n\\n- Reviewed commit: `%s`\\n\n%s/comments.md\n## Comment 1\\n\\nkept\\n\n%s/ci-runs.txt\nCI run 1: success\\n\n' "$1" "$2" "$3" "$1" "$1"; }
sa="$(printf 'a%.0s' {1..40})" sb="$(printf 'b%.0s' {1..40})" sc="$(printf 'c%.0s' {1..40})"
F1=pr/1/aaaaaaa/review-20261201T000000Z F2=pr/2/bbbbbbb/review-20261202T000000Z F3=pr/3/ccccccc/review-20261203T000000Z
mapfile -t seedargs < <(review "$F1" 1 "$sa"; review "$F2" 2 "$sb"; review "$F3" 3 "$sc")
seed "$t/rb.git" "${seedargs[@]}" "$F1/run-11.log" "" "$F1/run-12.log" "" "$F1/run-13.log" "" "$F1/run-14.log" "kept 14\n" "$F1/run-15.log" "" "$F1/run-16.log" "" "$F1/run-17.log" "" "$F1/run-18.log" "" \
  "$F2/run-21.log" "" "$F2/run-22.log" "kept 22\n" "$F3/run-31.log" "" "$F3/run-32.log" "" "pr/1/aaaaaaa/build-20261201T000000Z/run-99.log" ""
before="$(git -C "$t/rb.git" rev-parse qa-logs)"
rl 4000
runs "$sa" "11 1 2026-12-01T00:00:00Z success" "12 1 2026-12-01T00:00:00Z success" "13 1 2026-12-01T00:00:00Z skipped" "14 1 2026-12-01T00:00:00Z success" "15 1 2026-12-01T00:00:00Z success" "16 2 2099-01-01T00:00:00Z success" "18 2 2020-01-01T00:00:00Z failure"
runs "$sb" "21 1 2026-12-02T00:00:00Z success" "22 1 2026-12-02T00:00:00Z success"
runs "$sc" "31 1 2026-12-03T00:00:00Z success" "32 1 2026-12-03T00:00:00Z success"
zipof 11 "log of run 11\n" && zipof 21 "log of run 21\n" && zipof 31 "log of run 31\n"
echo 410 > "$R/api/repos_o_r_actions_runs_12_logs.status" && echo "Server Error" > "$R/api/repos_o_r_actions_runs_12_logs.msg"
echo 410 > "$R/api/repos_o_r_actions_runs_32_logs.status" && echo "Server Error" > "$R/api/repos_o_r_actions_runs_32_logs.msg"
logzip "$R/api/repos_o_r_actions_runs_13_logs"
logzip "$R/whole.zip" 0_job.txt "$R/z11" && head -c 60 "$R/whole.zip" > "$R/api/repos_o_r_actions_runs_15_logs"
zipof 18 "a\000b see https://x/?scope=$scopeval end \377\376 tail\n"
echo "== C11 rebuild-run-logs.sh (fill), a racer landed a file in the same review folder"; par file "$F2/run-29.log"
rbr() { local remote="$1"; shift; : > "$R/calls"; : > "$R/sleeps"; (cd "$repo" && PATH="$t/race-file:$R/bin:$PATH" RB="$R" TMPDIR="$t/rbtmp" GITHUB_REPOSITORY=o/r QA_LOGS_REMOTE="$remote" "$here/rebuild-run-logs.sh" "$@" >"$t/out" 2>&1); echo $?; }
echo "  exit $(rbr "$t/rb.git" "$F2"); run-21: $(git -C "$t/rb.git" show "qa-logs:$F2/run-21.log" | paste -sd '|'); racer's file: $(git -C "$t/rb.git" show "qa-logs:$F2/run-29.log")"; raw | grep -E 'saved|filled|exists|rejected' 
