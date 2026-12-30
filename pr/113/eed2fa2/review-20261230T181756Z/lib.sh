# lib.sh: sourced; W = a fresh folder of one probe
S=<scratch>
unset GH_TOKEN GITHUB_TOKEN ANTHROPIC_AUTH_TOKEN ANTHROPIC_API_KEY
export GIT_AUTHOR_NAME=qa GIT_AUTHOR_EMAIL=qa@invalid GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_NOSYSTEM=1
DEST=pr/9/1234567/review-20261201T010000Z
load() { cut -d' ' -f1 /proc/loadavg; }
world() { # <folder>
  export W="$1"; mkdir -p "$W/bin" "$W/api" "$W/tmp"; export R="$W/remote.git"
  git init -q --bare "$R"; printf 'readme' > "$W/f"; BASE="$(commit "" README.md "$W/f")"
  echo other > "$W/f"; THERE="$(commit "$BASE" "$DEST/run-1.log" "$W/f")"
  printf '# Review 7 on #9\n\nkept\n' > "$W/f"; KEPT="$(commit "$BASE" "$DEST/review.md" "$W/f")"
  printf '# Review 8 on #9\n\nkept\n' > "$W/f"; OTHER="$(commit "$BASE" "$DEST/review.md" "$W/f")"
  git -C "$R" update-ref refs/heads/qa-logs "$BASE"
  review "Independent QA review. Verdict: pass"
  echo 1 > "$W/runs"; zip_of 1 <(echo small log)
  cat > "$W/bin/gh" <<'GH'
#!/usr/bin/env bash
echo "gh $*" >> "$W/calls"
case "$1 $2" in "run list") cat "$W/runs"; exit ;; "run view") echo "CI run $3: success"; exit ;; esac
shift; filter= path=
while [ $# -gt 0 ]; do case "$1" in --jq) filter="$2"; shift 2 ;; -H) shift 2 ;; -*) shift ;; *) path="$1"; shift ;; esac; done
case "$path" in
  */commits/qa-logs) git -C "$R" rev-parse qa-logs; exit ;;
  */git/trees/qa-logs*) git -C "$R" ls-tree -r -t --name-only qa-logs; exit ;;
  */contents/*) p="${path#*/contents/}"; git -C "$R" show "${path#*ref=}:${p%%\?*}" 2>/dev/null || { echo "gh: Not Found (HTTP 404)" >&2; exit 1; }; exit ;;
esac
f="$W/api/$(printf '%s' "${path%%\?*}" | tr / _)"
[ ! -f "$f.fail" ] || { cat "$f.fail" >&2; exit 1; }
if [ -n "$filter" ]; then jq -r "$filter" "$f"; else cat "$f"; fi
GH
  chmod 700 "$W/bin/gh"
}
commit() { local i="$W/idx"; rm -f "$i"; [ -z "$1" ] || GIT_INDEX_FILE="$i" git -C "$R" read-tree "$1"
  GIT_INDEX_FILE="$i" git -C "$R" update-index --add --cacheinfo "100644,$(git -C "$R" hash-object -w "$3"),$2"
  git -C "$R" commit-tree "$(GIT_INDEX_FILE="$i" git -C "$R" write-tree)" ${1:+-p "$1"} -m seed; }
review() { local a="$W/api/repos_o_r"; jq -n --arg b "$1" '{id:7,user:{login:"o"},body:$b,commit_id:"1234567890abcdef1234567890abcdef12345678",submitted_at:"2026-12-01T01:00:00Z",html_url:"https://x/r"}' > "${a}_pulls_9_reviews_7"
  jq -s . "${a}_pulls_9_reviews_7" > "${a}_pulls_9_reviews"; echo '[]' > "${a}_issues_9_comments"; }
zip_of() { python3 -I -c 'import shutil,sys,zipfile
with zipfile.ZipFile(sys.argv[1],"w",zipfile.ZIP_DEFLATED,compresslevel=1) as z, z.open("0_job.txt","w",force_zip64=True) as f, open(sys.argv[2],"rb") as i: shutil.copyfileobj(i,f)' "$W/api/repos_o_r_actions_runs_$1_logs" "$2"; }
fresh() { git -C "$R" update-ref refs/heads/qa-logs "${1:-$BASE}"; : > "$W/calls"; }
holds() { git -C "$R" ls-tree -r --name-only qa-logs "$DEST" | sed 's#.*/##' | paste -sd,; }
standin() { # <m|h> <folder>: that head's script beside a stand-in save-log.sh
  mkdir -p "$2"; cp "$S/$1/scripts/qa/archive-review.sh" "$S/$1/scripts/qa/run-log.sh" "$2/"
  cat > "$2/save-log.sh" <<'X'
#!/usr/bin/env bash
set -euo pipefail
land() { export GIT_INDEX_FILE="$W/sidx"; rm -f "$GIT_INDEX_FILE"; git -C "$R" read-tree qa-logs
  for f in "$1"/*; do git -C "$R" update-index --add --cacheinfo "100644,$(git -C "$R" hash-object -w "$f"),$2/${f##*/}"; done
  git -C "$R" update-ref refs/heads/qa-logs "$(git -C "$R" commit-tree "$(git -C "$R" write-tree)" -p qa-logs -m "$3")"; }
case "$SAVE" in
  0-saved) land "$@"; echo "save-log: a note" >&2; echo "saved: $2"; echo "commit: abc"; echo "url: https://x/$2" ;;
  0-unsaid) echo "save-log: nothing changed in $2" ;;
  0-landed-unsaid) land "$@" ;;
  0-stderr-saved) echo "saved: on stderr, nothing landed" >&2 ;;
  1) echo "save-log: gitleaks did not finish in 120 s; nothing was saved" >&2; exit 1 ;;
  1-landed) land "$@"; echo "save-log: pushed abc, but the remote could not be asked" >&2; exit 1 ;;
  2) echo "save-log: does not follow the layout" >&2; exit 2 ;;
  3) printf 'RuleID:      some-rule\nFile:        review.md\nLine:        7\nFingerprint: review.md:x:7\n\n'; echo "save-log: gitleaks found a secret in $1; nothing was saved" >&2; exit 3 ;;
  sig) echo "save-log: a line" >&2; kill -KILL $$ ;;
esac
X
  chmod 700 "$2"/*.sh; }
run() { # <script> ... in a bounded subshell; the caller redirects
  (ulimit -v 8388608; cd "$S/clone" && PATH="${XPATH:+$XPATH:}$W/bin:$PATH" TMPDIR="$W/tmp" GITHUB_REPOSITORY=o/r QA_LOGS_REMOTE="$R" exec nice -n 10 timeout -k 5 600 "$@"); }
