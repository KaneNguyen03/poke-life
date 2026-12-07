#!/usr/bin/env bash
set -uo pipefail
S=/tmp/tmp.w4iPIPuJhh
G=$S/bin/gate.sh
out=$S/logs/steady
mkdir -p $out
cd $S/clone
echo "head $(git rev-parse HEAD), changed tracked files: $(git status --porcelain --untracked-files=no | wc -l)"
echo "start $(date -u +%FT%TZ)"
left() { ps -eo pid=,args= | grep -E "$S/tmp/|$S/clone/scripts/qa/allure-run.sh" | grep -v grep | awk '{print $1}' | tr '\n' ' '; }
for i in $(seq 1 10); do
  s=$(date +%s)
  TMPDIR=$S/tmp $G node --test scripts/qa/allure.test.mjs > $out/full-$i.txt 2>&1
  code=$?
  echo "full $i exit $code $(( $(date +%s) - s ))s $(grep -E '^ℹ (pass|fail|cancelled)' $out/full-$i.txt | tr '\n' ' ') $(grep '^gate:.*running' $out/full-$i.txt | sed 's/, running.*//') left:[$(left)]"
done
echo "full done $(date -u +%FT%TZ)"
for i in $(seq 1 30); do
  s=$(date +%s)
  TMPDIR=$S/tmp $G systemd-run --user --scope --quiet -p CPUQuota=25% node --test --test-reporter=spec \
    --test-name-pattern 'S2: an interrupt at the load gate' --test-name-pattern 'S2: TERM' \
    --test-name-pattern 'S2: a signal case whose wait times out' \
    --test-name-pattern 'S4: the recording time comes from the run' --test-name-pattern 'S4: one recording result per feature' \
    scripts/qa/allure.test.mjs > $out/quota-$i.txt 2>&1
  code=$?
  echo "quota $i exit $code $(( $(date +%s) - s ))s $(grep -E '^ℹ (pass|fail|cancelled)' $out/quota-$i.txt | tr '\n' ' ') $(grep '^gate:.*running' $out/quota-$i.txt | sed 's/, running.*//') left:[$(left)]"
done
echo "end $(date -u +%FT%TZ)"
