#!/usr/bin/env bash
set -u
C=<scratch>/clone
L=<scratch>/logs
B=59c1301f6df902076755c9b97542a0a61aa2e1b8
cd "$C" || exit 1
[ -z "$(git status --porcelain)" ] || { echo "clone not clean"; exit 1; }
red() {
  local label="$1" test="$2"; shift 2
  "$@"
  node "$test" > "$L/red.out" 2>&1; local rc=$?
  echo "$label: $test exit $rc | $(tail -1 "$L/red.out") | $(grep -m2 -E '^FAIL' "$L/red.out" | cut -c1-120 | tr '\n' ' ')"
  git checkout -q -- .
}
red "M15 (STALE from the oldest run)" scripts/qa/eval-trend.test.mjs \
  sed -i 's/staleOf(runs\[0\].subject, current)/staleOf(runs[runs.length - 1].subject, current)/' scripts/qa/eval-trend.mjs
red "S1 red: runner of 59c1301" evals/review/run-case.test.mjs \
  sh -c "git show $B:evals/review/run-case.sh > evals/review/run-case.sh"
red "N1 red: runner of e1a222d" evals/review/run-case.test.mjs \
  sh -c "git show e1a222d7:evals/review/run-case.sh > evals/review/run-case.sh"
red "S2 red: scorer of 1304559" evals/review/score.test.mjs \
  sh -c "git show 13045598:evals/review/score.mjs > evals/review/score.mjs"
red "N5 red: the old 'two reviews' rule" evals/review/score.test.mjs \
  sed -i 's/const twice = cases.filter((c) => files.has(`${c.id}.md`) \&\& folders.has(c.id)).map((c) => c.id);/const twice = cases.filter((c) => reviewFile(c.id).length > 1).map((c) => c.id);/' evals/review/score.mjs
red "N3 red: the two case.json of 59c1301" evals/review/score.test.mjs \
  sh -c "for c in rv-v1-s3-simulate-anyones-order rv-v1-s5-jwt-secret-fallback; do git show $B:evals/review/cases/\$c/case.json > evals/review/cases/\$c/case.json; done"
git status --porcelain
