#!/usr/bin/env bash
# mini.sh <guard-dir>: the six JWT checks of qa.test.sh, verbatim, against one guard copy
set -uo pipefail
here="$1"; repo="${2:-<scratch>/clone}"
t="$(mktemp -d)"; trap 'rm -rf "$t"' EXIT
git init -q --bare "$t/remote.git"
export QA_LOGS_REMOTE="$t/remote.git" GIT_AUTHOR_NAME=qa GIT_AUTHOR_EMAIL=qa@invalid
unset GH_TOKEN GITHUB_TOKEN ANTHROPIC_AUTH_TOKEN ANTHROPIC_API_KEY
pass=0; fail=0
ok() { if [ "$1" = "$2" ]; then pass=$((pass + 1)); echo "ok   $3"; else fail=$((fail + 1)); echo "FAIL $3 (got $1, want $2)"; fi; }
save() { (cd "$repo" && "$here/save-log.sh" "$@" >"$t/out" 2>&1); echo $?; }
jwt="$(sed -nE "s/^  JWT_SECRET: '([^']+)',$/\1/p" "$repo/apps/api/src/modules/config/config.test.ts")"
jwt_lines="$(grep -hF -- "$jwt" "$repo/apps/api/src/modules/config/config.test.ts" "$repo/.gitleaks.toml")"
mkdir -p "$t/jwt/fixture" "$t/jwt/shape" "$t/jwt/near" && printf '%s\n' "$jwt_lines" > "$t/jwt/fixture/out.txt"
ok "$((${#jwt} >= 10)) $(grep -c '' "$t/jwt/fixture/out.txt")" "1 2" "the JWT_SECRET fixture is read from config.test.ts, with the two lines of the repository that hold it"
ok "$(save "$t/jwt/fixture" "pr/86/abcdef0/fix-20261223T000001Z")" 0 "a log holding the JWT_SECRET fixture of config.test.ts is saved"
printf '%s\n' "${jwt_lines//"$jwt"/"$(tr 'a-z0-9' 'n-za-m5-90-4' <<<"$jwt")"}" > "$t/jwt/shape/out.txt"
ok "$(save "$t/jwt/shape" "pr/86/abcdef0/fix-20261223T000002Z") $(grep -cxE 'RuleID: +generic-api-key' "$t/out")" "3 2" "a log holding another value of the fixture's shape, in the same two lines, is refused"
for ((i = 0; i < ${#jwt}; i++)); do printf '%s\n' "${jwt_lines//"$jwt"/"${jwt:0:i}_${jwt:i+1}"}" > "$t/jwt/near/$i.txt"; done
printf '%s\n' "${jwt_lines//"$jwt"/"x$jwt"}" > "$t/jwt/near/before.txt" && printf '%s\n' "${jwt_lines//"$jwt"/"${jwt}4"}" > "$t/jwt/near/after.txt"
ok "$(save "$t/jwt/near" "pr/86/abcdef0/fix-20261223T000003Z") $(grep -E '^File:' "$t/out" | sort -u | wc -l | tr -d ' ')" "3 $((${#jwt} + 2))" "a log holding the fixture with any one character changed, or one added at either end, is refused, each file of it"
mkdir -p "$t/jwt/eq" "$t/jwt/eq4" && for e in = == ===; do printf '%s\n' "${jwt_lines//"$jwt"/"$e$jwt"}" > "$t/jwt/eq/${#e}.txt"; done && printf '%s\n' "${jwt_lines//"$jwt"/"====$jwt"}" > "$t/jwt/eq4/out.txt"
ok "$(save "$t/jwt/eq" "pr/86/abcdef0/fix-20261223T000004Z") $(save "$t/jwt/eq4" "pr/86/abcdef0/fix-20261223T000005Z") $(grep -cxE 'RuleID: +generic-api-key' "$t/out")" "0 3 2" "in KEY: '...', one, two or three = before the fixture are saved, as gitleaks reads them into the assignment, and four are refused"
mkdir -p "$t/jwt/case" && printf '%s\n' "${jwt_lines//"$jwt"/"${jwt^^}"}" > "$t/jwt/case/out.txt"
ok "$(save "$t/jwt/case" "pr/86/abcdef0/fix-20261223T000006Z") $(grep -cxE 'RuleID: +generic-api-key' "$t/out")" "3 2" "a log holding the fixture in upper case is refused: the allowance matches its case"
echo "mini: $pass/$((pass + fail))"
