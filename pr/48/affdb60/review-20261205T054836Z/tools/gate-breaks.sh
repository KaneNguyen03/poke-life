#!/usr/bin/env bash
# Breaks the archive step two ways, one at a time, runs qa.test.sh, restores. usage: gate-breaks.sh <clone>
set -uo pipefail
c="$1"; f="$c/scripts/qa/archive-ci-run.sh"
cp "$f" "$c/../archive-ci-run.sh.orig"
export PATH="$HOME/.local/bin:$PATH" GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid
brk() {
  local name="$1" from="$2" to="$3"
  cp "$c/../archive-ci-run.sh.orig" "$f"
  grep -qF -- "$from" "$f" || { echo "$name: NOT APPLIED"; return; }
  python3 -I -c 'import sys; p,a,b=sys.argv[1:]; s=open(p).read(); open(p,"w").write(s.replace(a,b,1))' "$f" "$from" "$to"
  echo "## $name"
  echo "\$ git diff -- scripts/qa/archive-ci-run.sh"; git -C "$c" diff -- scripts/qa/archive-ci-run.sh | grep '^[-+][^-+]'
  echo "\$ bash scripts/qa/qa.test.sh"
  (cd "$c" && bash scripts/qa/qa.test.sh) > "$c/../gate.out" 2>&1; local rc=$?
  grep -E '^FAIL|self-test:' "$c/../gate.out"
  echo "exit $rc"
  cp "$c/../archive-ci-run.sh.orig" "$f"
}
brk "G1 the step scores but never saves (the save-log.sh call in the loop is a no-op)" \
  'for dest in $dests; do "$here/save-log.sh" "$evals/$dest" "$dest"' \
  'for dest in $dests; do true "$here/save-log.sh" "$evals/$dest" "$dest"'
brk "G2 the scorer's exit is swallowed (a refused run exits 0)" \
  'dests="$(node "$here/eval-results.mjs" "$out" "ci/$day/$workflow-$run-$attempt-${sha:0:7}" "$evals")"' \
  'dests="$(node "$here/eval-results.mjs" "$out" "ci/$day/$workflow-$run-$attempt-${sha:0:7}" "$evals" || true)"'
rm -f "$c/../archive-ci-run.sh.orig" "$c/../gate.out"
echo "restored: git diff --stat [$(git -C "$c" diff --stat)]"
