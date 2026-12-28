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
date +%s%3N >> "$t/racing.tries"
echo "error: cannot lock ref 'refs/heads/qa-logs': is at 1111111111111111111111111111111111111111 but expected 0000000000000000000000000000000000000000" >&2
exit 1
HOOK
chmod 700 "$t/racing.git/hooks/pre-receive"
before="$(date +%s%3N)"
racing() { (cd "$repo" && QA_LOGS_REMOTE="$t/racing.git" QA_LOGS_RACE_MS="4000 100 400" timeout -k 5 60 "$here/save-log.sh" "$t/logs" "evals/racing/20261224T000000Z" > "$t/racing.out$1" 2>&1); echo $?; }
ok "$(racing 1)" 1 "a remote that refuses every push as a race ends the save with exit 1"
after="$(date +%s%3N)"
ok "$(grep -cE '^save-log: could not push in 4 s \(pushes lost to a race: '"$(grep -c '' "$t/racing.tries")"'; retries that could not fetch qa-logs: 0\); nothing was saved, run the same save again$' "$t/racing.out1") $((after - before >= 4000)) $((after - $(head -n 1 "$t/racing.tries") < 7000)) $(($(grep -c '' "$t/racing.tries") > 2))" "1 1 1 1" "at its 4 s deadline, not sooner and not much later, after more than two tries, and says so"
echo "measure: after-before=$((after - before)) after-first=$((after - $(head -n 1 "$t/racing.tries"))) tries=$(grep -c "" "$t/racing.tries")"
echo "qa scripts self-test: $pass/$((pass + fail)) passed"
[ "$fail" -eq 0 ]
