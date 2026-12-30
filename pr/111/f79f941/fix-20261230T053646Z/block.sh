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
mkdir -p "$t/logs" && echo "hello" > "$t/logs/a.txt"
git init -q --bare "$t/racing.git" && git init -q --bare "$t/refetch.git" && git init -q --bare "$t/longerr.git"
ok "$(QA_LOGS_REMOTE="$t/racing.git" save "$t/logs" "evals/racing/20261223T000000Z") $(QA_LOGS_REMOTE="$t/refetch.git" save "$t/logs" "evals/refetch/20261223T000000Z") $(QA_LOGS_REMOTE="$t/longerr.git" save "$t/logs" "evals/longerr/20261223T000000Z")" "0 0 0" "three more remotes get a qa-logs branch"
cat > "$t/refetch.git/hooks/pre-receive" <<HOOK
#!/bin/sh
[ -e "$t/refetch.refused" ] && exit 0
: > "$t/refetch.refused"
echo "error: cannot lock ref 'refs/heads/qa-logs': is at 1111111111111111111111111111111111111111 but expected 0000000000000000000000000000000000000000" >&2
exit 1
HOOK
mkdir -p "$t/git-refetch" && printf '#!/bin/sh\ncase " $* " in *" fetch -q --depth 1 "*) echo x >> "%s"; [ "$(grep -c "" "%s")" = 2 ] && exit 128 ;; esac\nexec "%s" "$@"\n' "$t/refetch.n" "$t/refetch.n" "$(command -v git)" > "$t/git-refetch/git"
chmod 700 "$t/refetch.git/hooks/pre-receive" "$t/git-refetch/git"
ok "$(PATH="$t/git-refetch:$PATH" QA_LOGS_REMOTE="$t/refetch.git" QA_LOGS_RACE_MS="20000 100 400" save "$t/logs" "evals/refetch/20261224T000000Z") $(grep -c '^save-log: qa-logs could not be fetched for attempt 2, after a race with another push; trying again$' "$t/out") $(git -C "$t/refetch.git" cat-file -e qa-logs:evals/refetch/20261224T000000Z/a.txt && echo landed)" "0 1 landed" "a retry whose fetch fails, as when the ref moves under it, waits and tries again, and the save lands"
cat > "$t/longerr.git/hooks/pre-receive" <<HOOK
#!/bin/sh
[ -e "$t/longerr.refused" ] && exit 0
: > "$t/longerr.refused"
echo "error: cannot lock ref 'refs/heads/qa-logs': is at 1111111111111111111111111111111111111111 but expected 0000000000000000000000000000000000000000" >&2
seq 4000 | sed 's/^/a long refusal, line /' >&2
exit 1
HOOK
chmod 700 "$t/longerr.git/hooks/pre-receive"
ok "$(QA_LOGS_REMOTE="$t/longerr.git" QA_LOGS_RACE_MS="20000 100 400" save "$t/logs" "evals/longerr/20261224T000000Z") $(grep -c 'not a race' "$t/out") $(git -C "$t/longerr.git" cat-file -e qa-logs:evals/longerr/20261224T000000Z/a.txt && echo landed)" "0 0 landed" "a race refusal followed by 130 KB of text is still read as a race (pipefail with grep -q once took it for another error), and the save lands"
cat > "$t/racing.git/hooks/pre-receive" <<HOOK
#!/bin/sh
[ "\$(cat "$t/racing.tries" 2>/dev/null | wc -l)" -lt 300 ] || exit 1
echo "\$((\$(cat "$t/clock.now") - \$(head -n 1 "$t/clock.log")))" >> "$t/racing.tries"
echo "error: cannot lock ref 'refs/heads/qa-logs': is at 1111111111111111111111111111111111111111 but expected 0000000000000000000000000000000000000000" >&2
exit 1
HOOK
mkdir -p "$t/clock"
cat > "$t/clock/date" <<CLOCK
#!/bin/sh
[ "\$*" = +%s%3N ] && [ "\$(grep -c '' "$t/clock.log")" -lt 100 ] || exit 1
tee -a "$t/clock.log" < "$t/clock.now"
echo "\$((\$(cat "$t/clock.now") + 1))" > "$t/clock.now"
CLOCK
cat > "$t/clock/sleep" <<CLOCK
#!/bin/sh
case "\$1" in "" | *[!0-9.]* | *.*.*) exit 1 ;; esac
echo "\$((\$(cat "$t/clock.now") + \$(awk -v s="\$1" 'BEGIN { printf "%d", s * 1000 + 0.5 }')))" > "$t/clock.now"
CLOCK
chmod 700 "$t/racing.git/hooks/pre-receive" "$t/clock/date" "$t/clock/sleep"
racing() { date +%s%3N > "$t/clock.now" && : > "$t/clock.log" && (cd "$repo" && PATH="$t/clock:$PATH" QA_LOGS_REMOTE="$t/racing.git" QA_LOGS_RACE_MS="4000 100 400" "$here/save-log.sh" "$t/logs" "evals/racing/20261224T000000Z" > "$t/racing.out$1" 2>&1); echo $?; mv "$t/clock.log" "$t/clock.log$1"; }
ok "$(racing 1)" 1 "a remote that refuses every push as a race ends the save with exit 1"
ok "$(grep -cE '^save-log: could not push in 4 s \(pushes lost to a race: '"$(grep -c '' "$t/racing.tries")"'; retries that could not fetch qa-logs: 0\); nothing was saved, run the same save again$' "$t/racing.out1") $(awk 'NR == 1 {first = $1} NR > 1 && last - first >= 4000 {late = 1} {last = $1} END {print (NR > 1 && last - first >= 4000), (NR > 1 && !late && last - first < 7000)}' "$t/clock.log1") $(($(grep -c '' "$t/racing.tries") > 2))" "1 1 1 1" "at its 4 s deadline, not sooner and not much later, after more than two tries, and says so"
ok "$(racing 2) $(for o in 1 2; do sed -n 's/^save-log: trying again in \([0-9.]*\) s (window [0-9.]* s)$/\1/p' "$t/racing.out$o" | head -n 3 | tr '\n' ' '; echo; done | awk 'NR == 1 {a = $0} NR == 2 {b = $0} {for (i = 1; i <= NF; i++) if ($i > 0.1 * 2 ^ (i - 1)) over++} END {print (a != b ? "differ" : "same"), over + 0}')" "1 differ 0" "a second save draws other waits, each within its window: 0.1 s, then 0.2 s, then 0.4 s"
ok "$(grep -cxF 'race="${QA_LOGS_RACE_MS:-240000 2000 8000}"' "$here/save-log.sh") $(grep -cF 'window that starts at 2 s and doubles up to 8 s, until 240 s after the first try' "$here/save-log.sh")" "1 1" "the real race times: a window of 2 s doubling up to 8 s and a deadline of 240 s, as the header states"
mkdir -p "$t/git-nofetch" && printf '#!/bin/sh\ncase " $* " in *" fetch -q --depth 1 "*) echo "$(($(cat "%s") - $(head -n 1 "%s")))" >> "%s"; [ "$(grep -c "" "%s")" -gt 1 ] && exit 128 ;; esac\nexec "%s" "$@"\n' "$t/clock.now" "$t/clock.log" "$t/nofetch.n" "$t/nofetch.n" "$(command -v git)" > "$t/git-nofetch/git" && chmod 700 "$t/git-nofetch/git"
ok "$(PATH="$t/git-nofetch:$PATH" racing 3) $(grep -cxE "save-log: could not push in 4 s \\(pushes lost to a race: 1; retries that could not fetch qa-logs: $(grep -c '^save-log: qa-logs could not be fetched for attempt' "$t/racing.out3")\\); nothing was saved, run the same save again" "$t/racing.out3") $(($(grep -c '^save-log: qa-logs could not be fetched for attempt' "$t/racing.out3") > 2))" "1 1 1" "a save whose one push lost a race and whose retries could not fetch qa-logs says so at its deadline"
ok "$(awk '$1 > 4000 {late++} END {print late + 0, (NR > 6)}' "$t/racing.tries" "$t/nofetch.n")" "0 1" "no push and no fetch of the three saves starts after their 4 s deadline: a wait that reaches it is the last"
windows() { sed -n 's/^save-log: trying again in [0-9.]* s (window \([0-9.]*\) s)$/\1/p' "$t/racing.out$1"; }
ok "$(windows 3 | head -n 4 | paste -sd ' ') $(windows 1 | awk '{w = 100 * 2 ^ (NR - 1); if (w > 400) w = 400; if (int($1 * 1000 + 0.5) != w) bad++} END {print (NR > 1 && !bad)}')" "0.100 0.200 0.400 0.400 1" "the window starts at 0.1 s and doubles up to its 0.4 s cap: 0.1, 0.2, 0.4, then 0.4, in both 4 s saves"
ok "$(QA_LOGS_RACE_MS='x[$(touch '"$t"'/raced)] 1 1' save "$t/logs" "evals/racing/20261224T000001Z") $([ -e "$t/raced" ] && echo ran || echo none)" "1 none" "a QA_LOGS_RACE_MS that is not three whole numbers stops the save (exit 1) before any of it is evaluated"
ok "$(QA_LOGS_RACE_MS="1 2" save "$t/logs" random/place) $(QA_LOGS_RACE_MS="1 2" save "$t/logs" evals/review/trend.md) $(QA_LOGS_RACE_MS="1000000000 1 1" save "$t/logs" "evals/racing/20261224T000001Z") $(grep -c 'not three whole numbers of at most nine digits' "$t/out")" "2 2 1 1" "with a malformed QA_LOGS_RACE_MS a path outside the layout is still refused as one (exit 2), and ten digits in a good path are told the limit of nine (exit 1)"
for i in 1 2 3; do echo "-- save $i"; cat "$t/racing.out$i"; echo "readings: $(grep -c "" "$t/clock.log$i")"; done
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
apr 12 41@2026-12-01T01:00:00Z 42@2026-12-01T02:00:00Z
racer same pr/12/1234567/review-20261201T010000Z
ok "$(PATH="$t/race-same:$PATH" stub2 "$here/archive-pr.sh" 12) $(grep -c '^archive-pr: 2 saved, 0 kept already, 0 withheld, 0 skipped$' "$t/out") $(git -C "$t/arch.git" log --format=%s qa-logs -- pr/12/1234567/review-20261201T010000Z | paste -sd '|') $(grep -c '^saved: pr/12/1234567/review-20261201T010000Z$' "$t/out") $(git -C "$t/arch.git" ls-tree --name-only qa-logs:pr/12/1234567 | wc -l)" "0 1 qa-logs: another archive of this review 1 2" "a save that loses a race to another archive of the same review, byte for byte, counts as saved, and the run goes on to the next review"
apr 13 51@2026-12-02T01:00:00Z 52@2026-12-02T02:00:00Z
racer other pr/13/1234567/review-20261202T010000Z
ok "$(PATH="$t/race-other:$PATH" stub2 "$here/archive-pr.sh" 13) $(grep -c '^archive-pr: 2 saved, 0 kept already, 0 withheld, 0 skipped$' "$t/out") $(git -C "$t/arch.git" log --format=%s qa-logs -- pr/13/1234567/review-20261202T010000Z | paste -sd '|') $(grep -c '^url: .*(review 51 on #13 is archived already)$' "$t/out") $(git -C "$t/arch.git" show qa-logs:pr/13/1234567/review-20261202T010000Z/run-1.log)" "0 1 qa-logs: another archive of this review 1 read at another moment" "a save whose folder another archive of the same review landed first, with other bytes, counts as saved, keeps that archive's bytes, and the run goes on"
apr 14 61@2026-12-03T01:00:00Z 62@2026-12-03T02:00:00Z
racer quiet pr/14/1234567/review-20261203T010000Z
ok "$(PATH="$t/race-quiet:$PATH" stub2 "$here/archive-pr.sh" 14) $(grep -c '^archive-pr: 1 saved, 0 kept already, 0 withheld, 1 skipped$' "$t/out") $(grep -c 'review 61 on #14 skipped (exit 1)' "$t/out") $(git -C "$t/arch.git" ls-tree --name-only qa-logs:pr/14/1234567 | tr '\n' ' ')" "0 1 1 review-20261203T020000Z " "a save that ends with exit 0 and no folder on qa-logs is reported as skipped, not saved, and the run goes on"
raced() { local mode="$1" B="$t/raced"; racer "$mode" "$2"; shift 2; rm -f "$t/race-$mode/done"; date +%s%3N > "$t/clock.now" && : > "$t/clock.log"; PATH="$t/race-$mode:$t/clock:$PATH" QA_LOGS_REMOTE="$t/arch.git" save "$@"; }
mkdir -p "$t/two" && echo one > "$t/two/a.txt" && echo two > "$t/two/b.txt" && echo mine > "$t/page.md"
part=evals/part/20261229T000000Z
ok "$(raced part "$part" "$t/two" "$part") $(grep -c '^save-log: push rejected (attempt 1): ' "$t/out") $(grep -c "^save-log: $part already exists in qa-logs with other content; logs are never overwritten$" "$t/out") $(git -C "$t/arch.git" ls-tree -r --name-only qa-logs "$part" | paste -sd ' ') $(git -C "$t/arch.git" log --format=%s qa-logs -- "$part")" "1 1 1 $part/a.txt qa-logs: another archive of this review" "a save that loses a race to one that saved part of the same files is refused as for a folder there before, and adds nothing to it"
ok "$(QA_LOGS_REPLACE=qa-log.md raced file qa-log.md "$t/page.md" qa-log.md) $(grep -c '^save-log: push rejected (attempt 1): ' "$t/out") $(git -C "$t/arch.git" show qa-logs:qa-log.md) $(git -C "$t/arch.git" rev-list --count qa-logs -- qa-log.md)" "0 1 mine 2" "a replace of the QA log that loses a race to another page still replaces it"
gap=pr/17/1234567/review-20261206T010000Z
mkdir -p "$t/gap" "$t/gapfill/${gap##*/}" && echo review > "$t/gap/review.md" && : > "$t/gap/run-1.log" && echo filled > "$t/gapfill/${gap##*/}/run-1.log"
ok "$(QA_LOGS_REMOTE="$t/arch.git" save "$t/gap" "$gap") $(QA_LOGS_FILL=pr/17/1234567 raced file "$gap/run-2.log" "$t/gapfill" pr/17/1234567) $(grep -c '^save-log: push rejected (attempt 1): ' "$t/out") $(git -C "$t/arch.git" show "qa-logs:$gap/run-1.log" "qa-logs:$gap/run-2.log" "qa-logs:$gap/review.md" | paste -sd '|')" "0 0 1 filled|read at another moment|review" "a fill that loses a race to a save in the same folder still fills its empty run log, and keeps the other save's file"
mkdir -p "$t/apr" && cp "$here/archive-pr.sh" "$t/apr/" && printf '#!/bin/sh\necho "save-log: nothing changed in a folder"\nexit 0\n' > "$t/apr/archive-review.sh" && chmod 700 "$t/apr/archive-review.sh"
ok "$(stub2 "$t/apr/archive-pr.sh" 12) $(grep -c '^archive-pr: 0 saved, 0 kept already, 0 withheld, 2 skipped$' "$t/out")" "0 1" "archive-pr.sh counts an exit 0 without a saved: or url: line as skipped and goes on"
echo "cut: $pass/$((pass + fail)) passed"; [ "$fail" -eq 0 ]
