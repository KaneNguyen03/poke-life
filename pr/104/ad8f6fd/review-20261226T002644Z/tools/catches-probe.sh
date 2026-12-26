#!/usr/bin/env bash
set -uo pipefail
S=<scratch>; C=$S/clone; out=$S/logs/item4-catches-probe.txt
cd $C; [[ -z $(git status --porcelain) ]] || { echo dirty; exit 9; }
probe() { # id file line sed-expr label
  local id=$1 file=$2 line=$3 expr=$4 label=$5
  echo "### $id: $label ($file:$line)" >> $out
  sed -i "${line}${expr}" "$file"; git diff -U0 -- "$file" | grep '^[-+][^-+]' | cut -c1-160 >> $out
  echo "load $(cut -d' ' -f1 /proc/loadavg)" >> $out
  nice -n 10 node evals/planted/run.mjs --only "$id" > $S/logs/catches-$id-$label.txt 2>&1; echo "runner exit $?" >> $out
  grep -E "^(baseline|CAUGHT|SURVIVED|STALE|FAILED_OTHERWISE|BASELINE_FAILS|TIMED_OUT)|planted defects" $S/logs/catches-$id-$label.txt | cut -c1-250 >> $out
  git checkout -q -- "$file"; [[ -z $(git status --porcelain) ]] || { echo "revert failed" >> $out; exit 9; }
  echo >> $out
}
probe p91-job-no-db-wait infra/test/job.test.mjs 290 's/Array(36)/Array(35)/' test-broken-otherwise
probe p91-restore-open-session infra/test/restore.test.mjs 326 "s/^  it('refuses, before it writes/  it.skip('refuses, before it writes/" named-test-skipped
probe p91-sentry-follows-redirect apps/api/src/modules/ops/ops.test.ts 245 "s/^  it('sends nothing to the address a redirect names/  it.skip('sends nothing to the address a redirect names/" named-test-skipped
probe p91-sentry-follows-redirect apps/api/src/modules/ops/ops.test.ts 264 's/toHaveLength(1)/toHaveLength(2)/' test-broken-otherwise
echo "### vitest -t matching no test (clean tree)" >> $out
echo "load $(cut -d' ' -f1 /proc/loadavg)" >> $out
nice -n 10 npm test -w @poke-life/api -- src/modules/ops -t "a title no test has zzq" > $S/logs/catches-vitest-nomatch.txt 2>&1; echo "exit $?" >> $out
grep -E "Tests |Test Files|No test" $S/logs/catches-vitest-nomatch.txt >> $out
echo "### node pattern matching no test (clean tree)" >> $out
nice -n 10 node --test --test-reporter=spec --test-name-pattern="a title no test has zzq" infra/test/restore.test.mjs > $S/logs/catches-node-nomatch.txt 2>&1; echo "exit $?" >> $out
grep -E "^ℹ (tests|pass|fail|skipped)|^[✔✖]" $S/logs/catches-node-nomatch.txt >> $out
