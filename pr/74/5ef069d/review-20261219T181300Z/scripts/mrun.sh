#!/usr/bin/env bash
# mrun.sh <name> [mainlib]: apply mutant, run planted self-test, report, restore
set -u
c=<scratch>/clone; cd "$c" || exit 9
name=$1; f=evals/planted/lib.mjs
case "$name" in test-*) f=evals/planted/run.test.mjs ;; esac
[ "${2:-}" = mainlib ] && git show 905cfc5f061527271e5f88e17a257bb3b2a5b44b:evals/planted/lib.mjs > evals/planted/lib.mjs
node <scratch>/scripts/mutate.mjs "$f" "$name" || exit 9
git diff -U0 -- evals/planted | grep -E '^[-+] ' | sed 's/^/  diff: /'
out=$(node evals/planted/run.test.mjs 2>&1); st=$?
echo "$out" > "<scratch>/logs/30-mutant-$name${2:+-$2}.log"
echo "  result: exit $st; $(echo "$out" | grep -E '^[0-9]+/[0-9]+ passed'); failing: $(echo "$out" | grep -E '^FAIL ' | cut -c1-60 | tr '\n' ';')"
git checkout -- evals/planted/lib.mjs evals/planted/run.test.mjs
echo "  restored: [$(git status --porcelain | tr '\n' ' ')]"
