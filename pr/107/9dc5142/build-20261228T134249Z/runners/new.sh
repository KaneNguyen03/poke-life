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
echo x >> "$t/racing.tries"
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
mkdir -p "$t/git-nofetch" && printf '#!/bin/sh\ncase " $* " in *" fetch -q --depth 1 "*) echo x >> "%s"; [ "$(grep -c "" "%s")" -gt 1 ] && exit 128 ;; esac\nexec "%s" "$@"\n' "$t/nofetch.n" "$t/nofetch.n" "$(command -v git)" > "$t/git-nofetch/git" && chmod 700 "$t/git-nofetch/git"
ok "$(PATH="$t/git-nofetch:$PATH" racing 3) $(grep -cxE "save-log: could not push in 4 s \\(pushes lost to a race: 1; retries that could not fetch qa-logs: $(grep -c '^save-log: qa-logs could not be fetched for attempt' "$t/racing.out3")\\); nothing was saved, run the same save again" "$t/racing.out3") $(($(grep -c '^save-log: qa-logs could not be fetched for attempt' "$t/racing.out3") > 2))" "1 1 1" "a save whose one push lost a race and whose retries could not fetch qa-logs says so at its deadline"
windows() { sed -n 's/^save-log: trying again in [0-9.]* s (window \([0-9.]*\) s)$/\1/p' "$t/racing.out$1"; }
ok "$(windows 3 | head -n 4 | paste -sd ' ') $(windows 1 | awk '{w = 100 * 2 ^ (NR - 1); if (w > 400) w = 400; if (int($1 * 1000 + 0.5) != w) bad++} END {print (NR > 1 && !bad)}')" "0.100 0.200 0.400 0.400 1" "the window starts at 0.1 s and doubles up to its 0.4 s cap: 0.1, 0.2, 0.4, then 0.4, in both 4 s saves"
ok "$(QA_LOGS_RACE_MS='x[$(touch '"$t"'/raced)] 1 1' save "$t/logs" "evals/racing/20261224T000001Z") $([ -e "$t/raced" ] && echo ran || echo none)" "1 none" "a QA_LOGS_RACE_MS that is not three whole numbers stops the save (exit 1) before any of it is evaluated"
for i in 1 2 3; do echo "record $i: readings=$(grep -c "" "$t/clock.log$i") span=$(( $(tail -n 1 "$t/clock.log$i") - $(head -n 1 "$t/clock.log$i") )) waits=$(grep -c "^save-log: trying again" "$t/racing.out$i")"; done; echo "tries(racing.tries all runs)=$(grep -c "" "$t/racing.tries")"
echo "qa scripts self-test: $pass/$((pass + fail)) passed"
[ "$fail" -eq 0 ]
