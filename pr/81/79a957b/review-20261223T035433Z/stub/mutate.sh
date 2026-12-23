#!/usr/bin/env bash
set -u
C=<scratch>/clone
OUT=<scratch>/logs/mutations.txt
: > "$OUT"
cd "$C" || exit 1
[ -z "$(git status --porcelain)" ] || { echo "clone not clean" >&2; exit 1; }
mut() {
  local id="$1" file="$2" from="$3" to="$4" tests="$5"
  if ! grep -qF -- "$from" "$file"; then echo "$id NOT APPLIED (text not found)" | tee -a "$OUT"; return; fi
  FROM="$from" TO="$to" python3 - "$file" <<'EOF'
import os, sys
p = sys.argv[1]; s = open(p).read(); f = os.environ['FROM']; t = os.environ['TO']
open(p, 'w').write(s.replace(f, t, 1))
EOF
  local res="" any=0
  for t in $tests; do
    local rc line
    case "$t" in
      trend) node scripts/qa/eval-trend.test.mjs > <scratch>/logs/m.out 2>&1; rc=$? ;;
      score) node evals/review/score.test.mjs > <scratch>/logs/m.out 2>&1; rc=$? ;;
      qa) bash scripts/qa/qa.test.sh > <scratch>/logs/m.out 2>&1; rc=$? ;;
    esac
    line="$(grep -m1 -E '^FAIL' <scratch>/logs/m.out | cut -c1-110)"
    res="$res $t=$rc${line:+ ($line)}"
    [ "$rc" = 0 ] || any=1
  done
  git checkout -q -- "$file"
  echo "$id $([ $any = 1 ] && echo KILLED || echo SURVIVED):$res" | tee -a "$OUT"
}
T=scripts/qa/eval-trend.mjs
mut M1 "$T" "if (now.blocker_recall < before.blocker_recall)" "if (now.blocker_recall <= before.blocker_recall)" "trend"
mut M2 "$T" "if (now.false_blockers > before.false_blockers)" "if (now.false_blockers >= before.false_blockers)" "trend"
mut M3 "$T" "if (run.cases === 0) return 'no cases';" "" "trend"
mut M4 "$T" "  runner: 'the runner'," "" "trend"
mut M5 "$T" "if (trend.runs.length < before) {" "if (trend.runs.length <= before) {" "trend"
mut M6 "$T" "const RUN_ROW = /^\| \`\d{4}-\d{2}-\d{2}T/;" "const RUN_ROW = /^NEVER/;" "trend"
mut M7 "$T" "runs.sort((a, b) => b.started.localeCompare(a.started) || b.folder.localeCompare(a.folder));" "runs.sort((a, b) => a.started.localeCompare(b.started) || a.folder.localeCompare(b.folder));" "trend"
mut M8 "$T" "  if (m.found_blockers > m.expected_blockers) return false;" "" "trend"
mut M9 "$T" "if (!isValidResults(file) || file.suite !== 'review') return false;" "if (!isValidResults(file)) return false;" "trend"
mut M10 "$T" "  if (!trend.runs.length) {" "  if (false) {" "trend"
mut M11 "$T" '${code(run.subject.model)}' '${run.subject.model}' "trend"
mut M12 "$T" "  if (failing.length)" "  if (false)" "trend"
mut M13 "$T" "...failing.map((p) => \`\${p} fails the check of a review run\`)," "" "trend"
mut M14 "$T" "env: { ...process.env, QA_LOGS_REPLACE: PAGE }" "env: { ...process.env }" "trend"
mut M15 "$T" "const stale = runs.length ? staleOf(runs[0].subject, current) : [];" "const stale = runs.length ? staleOf(runs[runs.length - 1].subject, current) : [];" "trend"
mut M16 "$T" "    : m.blocker_recall === null;" "    : true;" "trend"
S=evals/review/score.mjs
mut M17 "$S" "const ended = (id) => folders.has(id) && existsSync(join(opts.reviews, id, 'exit.txt'));" "const ended = (id) => false;" "score"
mut M18 "$S" "        !(e.isFile() && e.name === 'results.json')," "        true," "score trend"
mut M19 "$S" "    (missing.length || twice.length || failed.length || strays.length)" "    (missing.length || failed.length || strays.length)" "score"
mut M20 "$S" "  runner: blobOf(RUNNER)," "" "trend"
mut M21 "$S" "      runner: blobOf(RUNNER)," "" "score trend"
mut M22 "$S" "(path, i) => (i ? folders.has(id) : files.has(\`\${id}.md\`)) && isFile(path)," "(path, i) => (i ? true : files.has(\`\${id}.md\`)) && isFile(path)," "score"
L=scripts/qa/save-log.sh
mut M23 "$L" '|qa-log\.md|evals/review/trend\.md)$ ]] || [[ "$dest" == *..* ]]' '|qa-log\.md|evals/review/[a-z.]+)$ ]] || [[ "$dest" == *..* ]]' "qa"
mut M24 "$L" '{ [ "$replace" != "$dest" ] || ! [[' '{ ! [[' "qa"
W=.github/workflows/qa-log.yml
mut M25 "$W" "          GH_TOKEN: \${{ github.token }}
          GIT_AUTHOR_NAME: github-actions[bot]
          GIT_AUTHOR_EMAIL: 41898282+github-actions[bot]@users.noreply.github.com
        run: node scripts/qa/eval-trend.mjs --save" "          GIT_AUTHOR_NAME: github-actions[bot]
          GIT_AUTHOR_EMAIL: 41898282+github-actions[bot]@users.noreply.github.com
        run: node scripts/qa/eval-trend.mjs --save" "qa"
mut M26 "$W" "        run: node scripts/qa/eval-trend.mjs --save" "        run: node scripts/qa/eval-trend.mjs --save || true" "qa"
git status --porcelain
