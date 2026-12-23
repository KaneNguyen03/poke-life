#!/usr/bin/env bash
set -u
C=<scratch>/clone
OUT=<scratch>/logs/mutations.txt
:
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
mut M27 "$T" "  Object.keys(WATCHED).filter((k) => !same(sorted(subject?.[k]), sorted(current[k])));" "  [];" "trend"
mut M28 "$T" '      why.push(`Blocker recall ${recall(now)} < ${recall(before)}`);' "      void 0;" "trend"
mut M29 "$T" "export function isReviewRun(file) {" "export function isReviewRun(file) {
  return false;" "trend"
git status --porcelain
