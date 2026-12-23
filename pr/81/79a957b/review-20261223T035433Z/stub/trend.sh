#!/usr/bin/env bash
set -u
S=<scratch>
C=$S/clone
REAL=$S/score/A/results.json
T=$S/trend
rm -rf -- "$T"; mkdir -p "$T"
G=$(dirname "$(command -v gitleaks)")
ENVS=(env -i "HOME=$HOME" "PATH=$G:/usr/local/bin:/usr/bin:/bin" GIT_AUTHOR_NAME=qa GIT_AUTHOR_EMAIL=qa@invalid)
mk() {
  jq --arg s "$2" --argjson f "$3" --argjson x "$4" --argjson e "${5:-10}" \
    '.started=$s | .metrics={blocker_recall:(if $e==0 then null else $f/$e end), expected_blockers:$e, found_blockers:$f, false_blockers:$x}' \
    "$REAL" > "$1"
}
remote() {
  local name="$1"; shift
  local r="$T/$name.git" w="$T/$name.work"
  git init -q --bare "$r"
  git init -q "$w"
  git -C "$w" checkout -q --orphan qa-logs
  while [ $# -gt 0 ]; do mkdir -p "$w/$(dirname "$1")"; cp "$2" "$w/$1"; shift 2; done
  git -C "$w" add -A
  git -C "$w" -c user.name=t -c user.email=t@invalid commit -qm fixture
  git -C "$w" push -q "$r" qa-logs
  echo "$r"
}
trend() { (cd "$C" && "${ENVS[@]}" QA_LOGS_REMOTE="$1" node scripts/qa/eval-trend.mjs ${2:+"$2"}); }

mk "$T/r1.json" 2026-12-01T10:00:00Z 8 1
mk "$T/r2.json" 2026-12-10T10:00:00Z 10 0
mk "$T/r3.json" 2026-12-20T10:00:00Z 9 0
R=$(remote figures evals/review/20261201T100000Z/results.json "$T/r1.json" evals/review/20261210T100000Z/results.json "$T/r2.json" evals/review/20261220T100000Z/results.json "$T/r3.json")
echo "== figures: three runs (8/10 f1, 10/10 f0, 9/10 f0), default mode"
trend "$R" > "$T/page1.md"; echo "exit $?"; grep -E '^\| `' "$T/page1.md"; grep -E 'STALE|Current' "$T/page1.md" | cut -c1-80
trend "$R" > "$T/page2.md"; cmp -s "$T/page1.md" "$T/page2.md" && echo "same input, same bytes: yes" || echo "same input, same bytes: NO"
R2=$(remote order evals/review/20261220T100000Z/results.json "$T/r3.json" evals/review/20261201T100000Z/results.json "$T/r1.json" evals/review/20261210T100000Z/results.json "$T/r2.json")
trend "$R2" > "$T/page3.md"; cmp -s "$T/page1.md" "$T/page3.md" && echo "other commit order, same bytes: yes" || echo "other commit order, same bytes: NO"
echo "== --check on it (newest 9/10 after 10/10: DROP)"; trend "$R" --check; echo "exit $?"

echo "== STALE per watched file"
for f in .claude/skills/review-pr/SKILL.md evals/review/prompt.md evals/review/cases/rv-scope-main-ts/case.json evals/review/run-case.sh NEW-CASE-FILE; do
  if [ "$f" = NEW-CASE-FILE ]; then echo x > "$C/evals/review/cases/rv-scope-main-ts/extra.txt"; else printf ' ' >> "$C/$f"; fi
  out="$(trend "$R" --check)"; rc=$?
  echo "$f: --check exit $rc: $(grep STALE <<<"$out")"
  if [ "$f" = NEW-CASE-FILE ]; then rm -f -- "$C/evals/review/cases/rv-scope-main-ts/extra.txt"; else git -C "$C" checkout -q -- "$f"; fi
done
sed -i 's/^model=claude-opus-5-5$/model=claude-opus-5-6/' "$C/evals/review/run-case.sh"; echo "model literal changed: $(trend "$R" --check | grep STALE)"; git -C "$C" checkout -q -- evals/review/run-case.sh
git -C "$C" status --porcelain

echo "== DROP"
mk "$T/d1.json" 2026-12-01T10:00:00Z 10 0; mk "$T/d2.json" 2026-12-02T10:00:00Z 10 0
R=$(remote eq evals/review/20261201T100000Z/results.json "$T/d1.json" evals/review/20261202T100000Z/results.json "$T/d2.json"); echo "equal figures: --check $(trend "$R" --check >/dev/null; echo $?)"
mk "$T/d3.json" 2026-12-02T10:00:00Z 10 1
R=$(remote fb evals/review/20261201T100000Z/results.json "$T/d1.json" evals/review/20261202T100000Z/results.json "$T/d3.json"); echo "false Blockers 0 then 1: $(trend "$R" --check | head -1); exit $(trend "$R" --check >/dev/null; echo $?)"
jq '.cases=0 | .passed=0 | .failed=0 | .outcomes=[] | .metrics={blocker_recall:null,expected_blockers:0,found_blockers:0,false_blockers:0}' "$REAL" | jq '.started="2026-12-03T10:00:00Z"' > "$T/d4.json"
R=$(remote zero evals/review/20261201T100000Z/results.json "$T/d1.json" evals/review/20261203T100000Z/results.json "$T/d4.json"); echo "cases 0: $(trend "$R" --check | head -1)"
mk "$T/d5.json" 2026-12-04T10:00:00Z 9 0 10; mk "$T/d6.json" 2026-12-05T10:00:00Z 10 0 11
R=$(remote denom evals/review/20261204T100000Z/results.json "$T/d5.json" evals/review/20261205T100000Z/results.json "$T/d6.json"); echo "9/10 then 10/11 (a case added): $(trend "$R" --check | head -1)"

echo "== no silent shrink"
mk "$T/s1.json" 2026-12-01T10:00:00Z 10 0; mk "$T/s2.json" 2026-12-02T10:00:00Z 10 0
R=$(remote shrink evals/review/20261201T100000Z/results.json "$T/s1.json" evals/review/20261202T100000Z/results.json "$T/s2.json")
trend "$R" --save > "$T/save1.log" 2>&1; echo "first --save: exit $? ($(grep -E '^(saved|save-log)' "$T/save1.log" | tr '\n' ' '))"
trend "$R" --save > "$T/save2.log" 2>&1; echo "same runs again: exit $? ($(grep -E '^(saved|save-log)' "$T/save2.log" | tr '\n' ' '))"
w=$T/shrink.work; git -C "$w" pull -q "$R" qa-logs 2>/dev/null; echo '{"schema":1}' > "$w/evals/review/20261202T100000Z/results.json"; git -C "$w" add -A; git -C "$w" -c user.name=t -c user.email=t@invalid commit -qm break; git -C "$w" push -q "$R" HEAD:qa-logs
trend "$R" --save > "$T/save3.log" 2>&1; echo "one run file now fails the check: --save exit $? ($(grep -E 'eval-trend|saved' "$T/save3.log" | tr '\n' ' '))"
echo "page on remote rows: $(git -C "$R" show qa-logs:evals/review/trend.md | grep -c '^| `20')"

echo "== empty and missing remote"
E=$(remote empty README.md "$REAL"); trend "$E" --save; echo "no review run: exit $?; page on remote: $(git -C "$E" cat-file -e qa-logs:evals/review/trend.md 2>/dev/null && echo yes || echo no)"
trend "$T/none.git" --save; echo "no remote: exit $?"

echo "== injection"
jq '.subject.model="x` | <img src=x onerror=alert(1)> | [l](https://evil.example)\n# H"' "$T/r3.json" > "$T/i1.json"
printf "{ \x60x|y\x60\n" > "$T/bad.json"; R=$(remote inj "evals/review/20261220T100000Z<b>x</b>/results.json" "$T/i1.json" "evals/review/bad|cell/results.json" "$T/r2.json" "evals/review/broken\x60x/results.json" "$T/bad.json")
trend "$R" | grep -E '^\| `|^- `'
