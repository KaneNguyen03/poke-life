#!/usr/bin/env bash
set -uo pipefail
repo="$1"; s="$2"; name="$3"; edit="$4"
w="$s/mut/$name"; rm -rf "$w"; mkdir -p "$w"
cp -R "$repo/scripts/qa" "$w/qa"
python3 -I -c '
import sys
p, edit = sys.argv[1], sys.argv[2]
q = chr(39) * 3
lines = open(p).read().split("\n")
i = max(n for n, l in enumerate(lines) if l.startswith("regexes = [" + q + "^"))
v = lines[i][len("regexes = [" + q + "^"):-len("$" + q + "]")]
if edit == "unanchored": lines[i] = "regexes = [" + q + v + q + "]"
elif edit == "prefix-stopword": lines[i - 1:i + 1] = ["stopwords = [" + chr(39) + v[:13] + chr(39) + "]"]
elif edit == "line-keyword": lines[i - 1:i + 1] = ["regexTarget = \"line\"", "regexes = [" + q + "JWT_SECRET" + q + "]"]
elif edit == "path-like-repo": lines[i - 1:i + 1] = ["paths = [" + q + "(^|/)[^/]+\\.txt$" + q + "]"]
elif edit != "none": sys.exit("unknown mutant " + edit)
open(p, "w").write("\n".join(lines))
' "$w/qa/gitleaks-logs.toml" "$edit"
here="$w/qa"; t="$w/t"; mkdir -p "$t"; git init -q --bare "$t/remote.git"
export QA_LOGS_REMOTE="$t/remote.git" GIT_AUTHOR_NAME=qa GIT_AUTHOR_EMAIL=qa@invalid
unset GH_TOKEN GITHUB_TOKEN ANTHROPIC_AUTH_TOKEN ANTHROPIC_API_KEY
pass=0; fail=0
ok() { if [ "$1" = "$2" ]; then pass=$((pass + 1)); echo "ok   $3"; else fail=$((fail + 1)); echo "FAIL $3 (got $1, want $2)"; fi; }
save() { (cd "$repo" && "$here/save-log.sh" "$@" >"$t/out" 2>&1); echo $?; }
eval "$(sed -n '/^jwt="\$(sed/,/each file of it"$/p' "$repo/scripts/qa/qa.test.sh")"
echo "mutant $name: $pass/$((pass + fail)) passed"
