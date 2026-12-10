#!/usr/bin/env bash
S=/tmp/tmp.1HiEPmFnYu; c=$S/clone; out=$S/logs/ten-runs; mkdir -p $out
git -C $c status --short > $out/status-before.txt
for i in $(seq 1 10); do
  g="$($S/tools/gate.sh)"; s0=$(date +%s)
  (cd $c && TMPDIR=$S/tmp GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid bash scripts/qa/qa.test.sh) > $out/run-$i.txt 2>&1; code=$?
  sleep 1
  left=""; for p in /proc/[0-9]*; do tr '\0' ' ' < $p/cmdline 2>/dev/null | grep -qF "$S/tmp" && left="$left ${p#/proc/}"; done
  printf 'run %2d exit %s %4ss %s | %s | processes left:%s | entries left in TMPDIR: %s\n' $i $code $(( $(date +%s) - s0 )) "$(grep 'qa scripts self-test' $out/run-$i.txt)" "$g" "${left:- none}" "$(ls -A $S/tmp | wc -l)" >> $out/summary.txt
  grep '^FAIL' $out/run-$i.txt | head -5 >> $out/summary.txt
done
git -C $c status --short > $out/status-after.txt
echo done
