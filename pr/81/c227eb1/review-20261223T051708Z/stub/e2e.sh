#!/usr/bin/env bash
set -u
S=<scratch>/stub
C=<scratch>/clone
F=<scratch>/extras/base
E=(env -i "HOME=$HOME" "PATH=$S/bin:/usr/local/bin:/usr/bin:/bin" LANG=C.UTF-8
  ANTHROPIC_BASE_URL=http://gw-fake.example.internal:8443/v1/tenant-fake-7731
  ANTHROPIC_AUTH_TOKEN=fake-token-value-for-redaction-test-0001)
G=$(dirname "$(command -v gitleaks)")
W=$S/e2e; rm -rf -- "$W"; mkdir -p "$W"
cd "$C" || exit 1
full=$W/full
for c in $(ls evals/review/cases); do "${E[@]}" "STUB_REVIEW=$F/$c.md" bash evals/review/run-case.sh "$c" "$full" > /dev/null 2>&1 || echo "FAILED $c"; done
sc() { node evals/review/score.mjs "$1" --store "$1" --model "${2:-claude-opus-5-5}" --prompt "${3:-evals/review/prompt.md}" --ref review-eval > "$1.log" 2>&1; echo "exit $? results.json: $([ -f "$1/results.json" ] && echo written || echo none) | $(grep -E '^(score|stored)' "$1.log" | sed "s#$W#<w>#g" | cut -c1-330)"; }
echo "A full store (10 stub sessions): $(cp -R "$full" "$W/A"; sc "$W/A")"
cp -R "$full" "$W/Q"; rm -rf -- "$W/Q/rv-v1-s5-jwt-secret-fallback"
"${E[@]}" STUB_MODE=probefail "STUB_REVIEW=$F/rv-v1-s5-jwt-secret-fallback.md" bash evals/review/run-case.sh rv-v1-s5-jwt-secret-fallback "$W/Q" > "$W/Q.run" 2>&1
echo "Q runner with probe.md unreadable: exit $? | folder for the case: $([ -e "$W/Q/rv-v1-s5-jwt-secret-fallback" ] && echo yes || echo no)"
echo "Q score: $(sc "$W/Q")"
git init -q --bare "$W/remote.git"
env -i "HOME=$HOME" "PATH=$G:/usr/local/bin:/usr/bin:/bin" QA_LOGS_REMOTE="$W/remote.git" GIT_AUTHOR_NAME=qa GIT_AUTHOR_EMAIL=qa@invalid \
  ANTHROPIC_AUTH_TOKEN=fake-token-value-for-redaction-test-0001 \
  bash scripts/qa/save-log.sh "$W/Q" evals/review/20261223T050000Z > "$W/Q.save" 2>&1
echo "Q save-log anyway (against the README's rule): exit $? | files on the remote holding a made-up value: $(git -C "$W/remote.git" grep -l -E 'gw-fake|fake-token-value|203\.0\.113\.9|2001:db8::9' qa-logs -- evals/review/20261223T050000Z 2>/dev/null | wc -l) of $(git -C "$W/remote.git" ls-tree -r --name-only qa-logs -- evals/review/20261223T050000Z | wc -l)"
cp -R "$full" "$W/K"; mkdir "$W/K/.rv-v1-s5-jwt-secret-fallback.abc123"; echo "K a leftover hidden folder from a SIGKILL: $(sc "$W/K")"
cp -R "$full" "$W/M"; for f in "$W"/M/*/meta.json; do jq '.skill="0000000000000000000000000000000000000000"' "$f" > "$f.n" && mv "$f.n" "$f"; done; echo "M every meta.json names another skill: $(sc "$W/M")"
cp -R "$full" "$W/M2"; f=$W/M2/rv-scope-main-ts/meta.json; jq '.runner="1111111111111111111111111111111111111111"' "$f" > "$f.n" && mv "$f.n" "$f"; echo "M2 one meta.json names another runner: $(sc "$W/M2")"
cp -R "$full" "$W/M3"; f=$W/M3/rv-scope-main-ts/meta.json; jq '.probe=true' "$f" > "$f.n" && mv "$f.n" "$f"; echo "M3 one probe session: $(sc "$W/M3")"
cp -R "$full" "$W/M4"; rm -f "$W/M4/rv-scope-main-ts/meta.json"; echo "M4 one meta.json missing: $(sc "$W/M4")"
cp -R "$full" "$W/M5"; printf '{"case": ' > "$W/M5/rv-scope-main-ts/meta.json"; echo "M5 one meta.json malformed: $(sc "$W/M5")"
cp -R "$full" "$W/M6"; f=$W/M6/rv-scope-main-ts/meta.json; jq '.probe="false"' "$f" > "$f.n" && mv "$f.n" "$f"; echo "M6 probe as the string false: $(sc "$W/M6")"
cp -R "$full" "$W/M7"; f=$W/M7/rv-scope-main-ts/meta.json; jq 'del(.case_files)' "$f" > "$f.n" && mv "$f.n" "$f"; echo "M7 case_files removed: $(sc "$W/M7")"
cp -R "$full" "$W/M8"; f=$W/M8/rv-scope-main-ts/meta.json; jq '.case_files += {"rv-scope-main-ts/extra.txt":"x"}' "$f" > "$f.n" && mv "$f.n" "$f"; echo "M8 case_files with an extra file: $(sc "$W/M8")"
cp -R "$full" "$W/M9"; f=$W/M9/rv-scope-main-ts/meta.json; jq '.case="rv-circular-limits"' "$f" > "$f.n" && mv "$f.n" "$f"; echo "M9 meta.json of another case: $(sc "$W/M9")"
cp -R "$full" "$W/M10"; f=$W/M10/rv-scope-main-ts/meta.json; echo '[]' > "$f"; echo "M10 meta.json is an array: $(sc "$W/M10")"
cp -R "$full" "$W/N"; echo "N --model claude-sonnet-5-6: $(sc "$W/N" claude-sonnet-5-6)"
cp -R "$full" "$W/P"; echo "P --prompt a case's prompt.txt: $(sc "$W/P" claude-opus-5-5 "$W/P/rv-scope-main-ts/prompt.txt")"
cp -R "$full" "$W/R"; rm -f "$W/R/rv-scope-main-ts/review.md"; cp "$F/rv-scope-main-ts.md" "$W/R/"; echo "R flat review beside a folder without review.md: $(sc "$W/R")"
cp -R "$full" "$W/R2"; cp "$F/rv-scope-main-ts.md" "$W/R2/"; echo "R2 flat review beside a full folder: $(sc "$W/R2")"
cp -R "$full" "$W/R3"; rm -rf -- "$W/R3/rv-scope-main-ts"; cp "$F/rv-scope-main-ts.md" "$W/R3/"; echo "R3 one case flat, nine folders: $(sc "$W/R3")"
mkdir -p "$W/FL"; cp "$F"/*.md "$W/FL/"; echo "FL all ten flat (hand-written reviews): $(sc "$W/FL")"
