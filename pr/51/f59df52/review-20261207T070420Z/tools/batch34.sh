#!/usr/bin/env bash
set -uo pipefail
S=/tmp/tmp.GSpUVA5OMX
G=$S/bin/gate.sh
mkdir -p $S/logs/wrap $S/logs/probes
for w in W1 W2 W3 W4 W5; do
  echo "== $w"
  git -C $S/mut checkout -q -- scripts
  node $S/bin/mutate.mjs $S/mut $w
  git -C $S/mut diff -- scripts > $S/logs/wrap/$w-change.diff
  s=$(date +%s)
  (cd $S/mut && TMPDIR=$S/tmp GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid $G bash scripts/qa/qa.test.sh) > $S/logs/wrap/$w-qa-test.txt 2> $S/logs/wrap/$w-gate.txt
  echo "exit $? in $(( $(date +%s) - s ))s"
  git -C $S/mut checkout -q -- scripts
  grep -nE "^FAIL|^qa scripts self-test" $S/logs/wrap/$w-qa-test.txt
done
run_probe() {
  local wt="$1" window="$2" name="$3"
  echo "== probe $name"
  (cd $S/$wt && TMPDIR=$S/tmp PROBE_WINDOW=$window $G node --test --test-reporter=spec --test-name-pattern "$4" scripts/qa/probe51.test.mjs) > $S/logs/probes/$name.txt 2>&1
  echo "exit $?"
  grep -E '^\{|^✔|^✖|AssertionError' $S/logs/probes/$name.txt
}
run_probe probe node P3-head-node-e 'P3:'
run_probe base date P3-main-date 'P3:'
run_probe probe node P4-head 'P4:'
git -C $S/probe checkout -q -- scripts
node $S/bin/mutate.mjs $S/probe O11
run_probe probe node P4-head-reverted-line 'P4:'
git -C $S/probe checkout -q -- scripts
echo "batch34 done"
ps -eo pid=,args= | grep -F "$S/tmp/" | grep -v grep || true
