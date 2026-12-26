#!/usr/bin/env bash
# run a case's clean check with one tool replaced by a stub that fails as a missing command does
set -uo pipefail
S=<scratch>; C=$S/clone; out=$S/logs/item5-tools-probe.txt
cd $C; [[ -z $(git status --porcelain) ]] || { echo dirty; exit 9; }
probe() { # tool id
  local tool=$1 id=$2 sh=$S/shadow-$1
  mkdir -p $sh; printf '#!/bin/sh\necho "%s: command not found (probe stub)" >&2\nexit 127\n' "$tool" > $sh/$tool; chmod +x $sh/$tool
  local cmd; cmd=$(node -p "require('$C/evals/planted/cases/$id/case.json').check.command")
  local o=$S/logs/tools-$tool-$id.txt
  echo "load $(cut -d' ' -f1 /proc/loadavg)" > $o
  env PATH="$sh:$PATH" nice -n 10 bash -c "$cmd" >> $o 2>&1; local rc=$?
  printf '%s missing, %s clean check: exit %s; %s\n' "$tool" "$id" "$rc" "$(node $S/tools/judge.mjs $C/evals/planted/cases/$id/case.json $o | cut -f2,3)" >> $out
  awk '/failing tests:/{s=1} s && /(!==|did not match|ESRCH|timed out|Command failed|ENOENT|Error)/{print "    first error: " $0; exit}' $o | cut -c1-200 >> $out
}
probe ps p91-backup-impossible-date
probe curl p91-backup-impossible-date
probe openssl p91-backup-impossible-date
probe curl p91-job-failure-not-reported
probe openssl p91-job-failure-not-reported
probe setsid p91-restore-report-interruptible
probe setsid p88-deploy-restore-signals-not-ignored
probe setsid p88-deploy-tunnel-start-in-terminal-group
probe flock p88-deploy-migration-status-unmapped
probe git p88-current-not-ignored
probe ps p91-backup-no-db-wait
echo "### runner with ps missing" >> $out
echo "load $(cut -d' ' -f1 /proc/loadavg)" >> $out
env PATH="$S/shadow-ps:$PATH" nice -n 10 node evals/planted/run.mjs --only p91-backup-impossible-date > $S/logs/tools-runner-ps.txt 2>&1; echo "runner exit $?" >> $out
grep -E "^(baseline|CAUGHT|SURVIVED|STALE|FAILED_OTHERWISE|BASELINE_FAILS)|planted defects" $S/logs/tools-runner-ps.txt | cut -c1-250 >> $out
grep -m3 -E "ps: command not found|ps.*probe stub|Command failed: ps" $S/logs/tools-runner-ps.txt | cut -c1-200 >> $out
