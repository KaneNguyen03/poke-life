#!/usr/bin/env bash
set -uo pipefail
repo="$1"; s="$2"; name="$3"; toml="$4"
w="$s/run/$name"; rm -rf "$w"; mkdir -p "$w"
cp -R "$repo/scripts/qa" "$w/qa" && cp "$toml" "$w/qa/gitleaks-logs.toml"
here="$w/qa"; t="$w/t"; mkdir -p "$t"; git init -q --bare "$t/remote.git"
export QA_LOGS_REMOTE="$t/remote.git" GIT_AUTHOR_NAME=qa GIT_AUTHOR_EMAIL=qa@invalid
unset GH_TOKEN GITHUB_TOKEN ANTHROPIC_AUTH_TOKEN ANTHROPIC_API_KEY
pass=0; fail=0
ok() { if [ "$1" = "$2" ]; then pass=$((pass + 1)); echo "ok   $3"; else fail=$((fail + 1)); echo "FAIL $3 (got $1, want $2)"; fi; }
save() { (cd "$repo" && "$here/save-log.sh" "$@" >"$t/out" 2>&1); echo $?; }
last="$(grep -n 'pr/86/abcdef0/' "$repo/scripts/qa/qa.test.sh" | tail -1 | cut -d: -f1)"
first="$(grep -n '^jwt="\$(sed' "$repo/scripts/qa/qa.test.sh" | cut -d: -f1)"
eval "$(sed -n "${first},${last}p" "$repo/scripts/qa/qa.test.sh")"
echo "$name: $pass/$((pass + fail)) passed"
