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
git init -q --bare "$t/racing.git"
ok "$(QA_LOGS_REMOTE="$t/racing.git" save "$t/logs" "evals/racing/20261223T000000Z")" 0 "the racing remote gets a qa-logs branch"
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
echo "record: readings=$(grep -c "" "$t/clock.log1") first=$(head -n 1 "$t/clock.log1") stop-first=$(( $(tail -n 1 "$t/clock.log1") - $(head -n 1 "$t/clock.log1") )) last-before-stop=$(( $(tail -n 2 "$t/clock.log1" | head -n 1) - $(head -n 1 "$t/clock.log1") )) tries=$(grep -c "" "$t/racing.tries") waits=$(grep -c "^save-log: trying again" "$t/racing.out1")"
echo "qa scripts self-test: $pass/$((pass + fail)) passed"
[ "$fail" -eq 0 ]
