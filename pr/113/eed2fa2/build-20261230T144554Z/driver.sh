#!/usr/bin/env bash
# driver.sh <folder with main/ and head/, each: archive-review.sh run-log.sh> <results.tsv> [<filter regex on the case name>]
# Every case runs archive-review.sh of both heads against a stub gh, a scratch bare remote and a
# stand-in save-log.sh. One row per run: case, head, exit, calls of save-log.sh, calls of tee,
# hash of the output lines sorted, last line, remote. Cases already in the results are not run again.
set -uo pipefail
heads="$1" res="$2" only="${3:-.}"
w="$(mktemp -d /dev/shm/har-driver.XXXXXX)"
trap 'chmod -R u+w "$w"; rm -rf "$w"' EXIT
export GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_NOSYSTEM=1 GIT_AUTHOR_NAME=qa GIT_AUTHOR_EMAIL=qa@invalid GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid
export W="$w" R="$w/remote.git" DEST=pr/9/1234567/review-20261201T010000Z
sha=1234567890abcdef1234567890abcdef12345678
mkdir -p "$w/tools" "$w/api" "$w/tmp" "$w/ro"
for f in /usr/bin/*; do n="${f##*/}"; [ "$n" = tee ] || [ "$n" = gh ] || ln -s "$f" "$w/tools/$n"; done
git init -q --bare "$R"
commit() { # <parent or ""> <path> <file> : prints the new commit
  local i="$w/idx"; rm -f "$i"
  [ -z "$1" ] || GIT_INDEX_FILE="$i" git -C "$R" read-tree "$1"
  GIT_INDEX_FILE="$i" git -C "$R" update-index --add --cacheinfo "100644,$(git -C "$R" hash-object -w "$3"),$2"
  git -C "$R" commit-tree "$(GIT_INDEX_FILE="$i" git -C "$R" write-tree)" ${1:+-p "$1"} -m seed
}
echo readme > "$w/f"; new="$(commit "" README.md "$w/f")"
echo other > "$w/f"; there="$(commit "$new" "$DEST/run-1.log" "$w/f")"
printf '# Review 7 on #9\n\nkept\n' > "$w/f"; archived="$(commit "$new" "$DEST/review.md" "$w/f")"
jq -n --arg s "$sha" '{id:7,user:{login:"o"},body:"Independent QA review. Verdict: pass",commit_id:$s,submitted_at:"2026-12-01T01:00:00Z",html_url:"https://x/r"}' > "$w/api/repos_o_r_pulls_9_reviews_7"
jq -s . "$w/api/repos_o_r_pulls_9_reviews_7" > "$w/api/repos_o_r_pulls_9_reviews"; echo '[]' > "$w/api/repos_o_r_issues_9_comments"
zipof() { # <run> <prefix> <NULs turned to x> <suffix>
  truncate -s "$3" "$w/big"
  { printf "$2"; tr '\000' x < "$w/big"; printf "$4"; } | python3 -I -c 'import shutil, sys, zipfile
with zipfile.ZipFile(sys.argv[1], "w", zipfile.ZIP_DEFLATED, compresslevel=1) as z, z.open("0_job.txt", "w", force_zip64=True) as f:
    shutil.copyfileobj(sys.stdin.buffer, f)' "$w/api/repos_o_r_actions_runs_$1_logs"; rm "$w/big"; }
zipof 1 'small' 10 '\n'
zipof 2 '' 104857581 '\n'
zipof 3 '' 104857582 '\n'
echo 'gh: Server Error (HTTP 410)' > "$w/api/repos_o_r_actions_runs_4_logs.fail"
echo 'gh: Not Found (HTTP 404)' > "$w/api/repos_o_r_actions_runs_5_logs.fail"
head -c 60 "$w/api/repos_o_r_actions_runs_1_logs" > "$w/api/repos_o_r_actions_runs_6_logs"
cat > "$w/tools/gh" <<'GH'
#!/usr/bin/env bash
case "$1 $2" in "run list") cat "$W/runs"; exit ;; "run view") echo "CI run $3: success"; exit ;; esac
shift; filter= path=
while [ $# -gt 0 ]; do case "$1" in --jq) filter="$2"; shift 2 ;; -H) shift 2 ;; -*) shift ;; *) path="$1"; shift ;; esac; done
case "$path" in
  */commits/qa-logs) git -C "$R" rev-parse qa-logs; exit ;;
  */contents/*) p="${path#*/contents/}"; git -C "$R" show "${path#*ref=}:${p%%\?*}" 2>/dev/null || { echo "gh: Not Found (HTTP 404)" >&2; exit 1; }; exit ;;
esac
f="$W/api/$(printf '%s' "${path%%\?*}" | tr / _)"
[ ! -f "$f.fail" ] || { cat "$f.fail" >&2; exit 1; }
if [ -n "$filter" ]; then jq -r "$filter" "$f"; else cat "$f"; fi
GH
cat > "$w/save-log.sh" <<'S'
#!/usr/bin/env bash
set -euo pipefail
echo x >> "$W/saves"
land() {
  export GIT_INDEX_FILE="$W/sidx"; rm -f "$GIT_INDEX_FILE"; git -C "$R" read-tree qa-logs
  for f in "$1"/*; do
    if [ "$(stat -c %s "$f")" -gt 1000000 ]; then b="$(printf '<%s bytes>' "$(stat -c %s "$f")" | git -C "$R" hash-object -w --stdin)"; else b="$(git -C "$R" hash-object -w "$f")"; fi
    git -C "$R" update-index --add --cacheinfo "100644,$b,$2/${f##*/}"
  done
  git -C "$R" update-ref refs/heads/qa-logs "$(git -C "$R" commit-tree "$(git -C "$R" write-tree)" -p qa-logs -m "$3")"
}
case "$SAVE" in
  0-lines) land "$@"; echo "saved: $2"; echo "commit: abc"; echo "url: https://x/$2"; exit 0 ;;
  0-landed-silent) land "$@"; exit 0 ;;
  0-nothing-changed) echo "save-log: nothing changed in $2"; exit 0 ;;
  1-line) echo "save-log: gitleaks did not finish in 120 s; nothing was saved" >&2; exit 1 ;;
  1-silent) exit 1 ;;
  1-landed) land "$@"; echo "save-log: pushed abc, but the remote could not be asked whether qa-logs holds it; run the same save again to find out" >&2; exit 1 ;;
  2-line) echo "save-log: '$2' does not follow the layout (see the header of this script)" >&2; exit 2 ;;
  2-silent) exit 2 ;;
  3-lines) printf 'RuleID:      %s\nFile:        review.md\nLine:        7\nFingerprint: review.md:x:7\n\n' some-rule; echo "save-log: gitleaks found a secret in $1; nothing was saved" >&2; exit 3 ;;
  3-silent) exit 3 ;;
  128-line) echo "fatal: git ended" >&2; exit 128 ;;
esac
S
# Logs of 100 MiB are read once per head by its own run-log.sh; each case then gets those bytes.
cat > "$w/run-log.sh" <<'L'
. "$here/real-run-log.sh"
eval "real_$(declare -f run_log)"; eval "real_$(declare -f keep_log)"
run_log() { big="$here/cache-$2"; if [ -e "$big" ]; then : > "$3/log"; else big=; real_run_log "$@"; fi; }
keep_log() { if [ -n "$big" ]; then cat "$big"; else real_keep_log; fi; }
L
for h in main head; do mkdir "$w/$h"; cp "$heads/$h/archive-review.sh" "$w/save-log.sh" "$w/$h/"; cp "$heads/$h/run-log.sh" "$w/$h/real-run-log.sh"; cp "$w/run-log.sh" "$w/$h/"; chmod 700 "$w/$h"/*.sh; done
chmod 700 "$w/tools/gh"
for h in main head; do for r in 2 3; do
  (PATH="$w/tools"; . "$w/$h/real-run-log.sh"; mkdir "$w/c"; run_log o/r "$r" "$w/c" && keep_log < "$w/c/log" > "$w/$h/cache-$r"; rm -r "$w/c")
done; done
stat -c 'cached %n %s' "$w"/{main,head}/cache-[23] >&2
tee_mode() {
  rm -f "$w/tools/tee"
  [ "$1" != missing ] || return 0
  local log="echo x >> $w/tees"
  case "$1" in
    works) printf '#!/bin/sh\n%s\nexec /usr/bin/tee "$@"\n' "$log" ;;
    fails-before) printf '#!/bin/sh\n%s\nexit 1\n' "$log" ;;
    fails-after) printf '#!/bin/sh\n%s\n/usr/bin/tee "$@"\nexit 1\n' "$log" ;;
    read-only) printf '#!/bin/sh\n%s\nexec /usr/bin/tee %s/said\n' "$log" "$w/ro" ;;
    size-limit) printf '#!/bin/sh\n%s\nulimit -f 0\nexec /usr/bin/tee "$@"\n' "$log" ;;
    not-executable) echo x > "$w/tools/tee"; return ;;
  esac > "$w/tools/tee"
  chmod 700 "$w/tools/tee"
}
chmod 500 "$w/ro"
one() { # <review state> <log> <tee> <save>
  local name="$1/$2/$3/$4" h rc a="${!1}"
  grep -qE -- "$only" <<<"$name" || return 0
  [ "$(grep -cF -- "$name"$'\t' "$res" 2>/dev/null)" != 2 ] || return 0
  case "$2" in small) echo 1 ;; exact) echo 2 ;; over) echo 3 ;; two-one-over) printf '1\n3\n' ;; expired) echo 4 ;; not-found) echo 5 ;; read-fails) echo 6 ;; esac > "$w/runs"
  tee_mode "$3"
  for h in main head; do
    git -C "$R" update-ref refs/heads/qa-logs "$a"; : > "$w/saves"; : > "$w/tees"
    (ulimit -v 8388608; cd "$w/tmp" && PATH="$w/tools" TMPDIR="$w/tmp" SAVE="$4" GITHUB_REPOSITORY=o/r timeout -k 5 600 "$w/$h/archive-review.sh" 9 7 > "$w/out" 2>&1); rc=$?
    printf '%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\n' "$name" "$h" "$rc" "$(grep -c '' "$w/saves")" "$(grep -c '' "$w/tees")" \
      "$(sed -E "s#/tmp\.[A-Za-z0-9]+#/<tmp>#g; s#[0-9a-f]{40}#<commit>#g" "$w/out" | grep . | LC_ALL=C sort | sha256sum | cut -c1-12)" \
      "$(tail -n 1 "$w/out" | sed -E "s#$w#<w>#g; s#/tmp\.[A-Za-z0-9]+#/<tmp>#g; s#[0-9a-f]{40}#<commit>#g" | tr '\t' ' ')" \
      "$(git -C "$R" ls-tree -r --name-only qa-logs "$DEST" 2>/dev/null | while read -r p; do printf '%s=%s; ' "${p##*/}" "$(git -C "$R" show "qa-logs:$p" | tail -n 1 | cut -c1-120)"; done)" >> "$res"
  done
}
tees="works missing not-executable fails-before fails-after read-only size-limit"
new_saves="0-lines 0-landed-silent 0-nothing-changed 1-line 1-silent 1-landed 2-line 2-silent 3-lines 3-silent 128-line"
there_saves="0-nothing-changed 1-line 1-silent 2-line 2-silent 3-lines 3-silent 128-line"
for l in small expired exact over two-one-over not-found read-fails; do
  one archived "$l" works 0-lines
  case "$l" in not-found | read-fails) one new "$l" works 0-lines; one there "$l" works 0-lines; continue ;; esac
  for t in $tees; do
    for s in $new_saves; do one new "$l" "$t" "$s"; done
    for s in $there_saves; do one there "$l" "$t" "$s"; done
  done
done
echo "end" > "$res.end"
