#!/usr/bin/env bash
# run-mutants.sh <id>...: apply each mutant in the clone, run its check, record, revert
S=/tmp/tmp.1HiEPmFnYu; c=$S/clone; out=$S/logs/mutants; mkdir -p $out $S/priv/mut
STUB="import test from 'node:test';
test('stub in place of allure.test.mjs while a qa.test.sh mutant runs', () => {});"
for id in "$@"; do
  git -C $c checkout -q -- scripts/qa
  kind=qa
  case $id in none|A*|K*|D1|O3|O11|O14|M8|M10|P[A-D]) kind=allure ;; esac
  if [ "$id" = none ] || [ "$id" = noneqa ]; then desc="no change (baseline)"
  elif [ -f $S/mutants/p51/$id.diff ] && [ "$kind" = allure ]; then git -C $c apply $S/mutants/p51/$id.diff || { echo "$id: patch failed" >> $out/summary.txt; continue; }; desc="PR 51 patch"
  elif [ "$id" = O3 ]; then git -C $c apply $S/mutants/p51/O3-mut-noquota.diff || { echo "$id: patch failed" >> $out/summary.txt; continue; }; desc="PR 51 patch"
  else node $S/tools/mutants.mjs $c $id || { echo "$id: does not apply" >> $out/summary.txt; continue; }; desc="$(node -e 'import(process.argv[1]).then(m=>console.log(m.MUTANTS[process.argv[2]][0]))' $S/tools/mutants.mjs $id)"; fi
  git -C $c diff > $out/$id.diff
  $S/tools/gate.sh > $S/priv/mut/$id.gate
  s0=$(date +%s)
  if [ "$kind" = allure ]; then
    (cd $c && TMPDIR=$S/tmp node --test --test-reporter=spec --test-name-pattern 'S2: ' --test-name-pattern 'S4: ' --test-name-pattern 'cleanup still' scripts/qa/allure.test.mjs) > $S/priv/mut/$id.out 2>&1; code=$?
    lines="$(grep -E '^✖ |^  (AssertionError|Error)' $S/priv/mut/$id.out | sort -u | cut -c1-220 | tr '\n' ';')"
    counts="$(grep -E '^ℹ (pass|fail) ' $S/priv/mut/$id.out | tr '\n' ' ')"
  else
    printf '%s\n' "$STUB" > $c/scripts/qa/allure.test.mjs
    (cd $c && TMPDIR=$S/tmp GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid bash scripts/qa/qa.test.sh) > $S/priv/mut/$id.out 2>&1; code=$?
    lines="$(grep -E '^FAIL ' $S/priv/mut/$id.out | cut -c1-220 | tr '\n' ';')"
    counts="$(grep 'qa scripts self-test' $S/priv/mut/$id.out)"
  fi
  secs=$(( $(date +%s) - s0 ))
  git -C $c checkout -q -- scripts/qa
  left=""; for p in /proc/[0-9]*; do tr '\0' ' ' < $p/cmdline 2>/dev/null | grep -qF "$S/tmp" && left="$left ${p#/proc/}"; done
  verdict=survived; [ "$code" != 0 ] && verdict=caught
  printf '%s\t%s\t%s\t%s\texit %s, %ss, %s\t%s\tleft:%s\n' "$id" "$kind" "$desc" "$verdict" "$code" "$secs" "$(cat $S/priv/mut/$id.gate)" "$counts | $lines" "${left:- none}" >> $out/summary.txt
done
git -C $c status --short
