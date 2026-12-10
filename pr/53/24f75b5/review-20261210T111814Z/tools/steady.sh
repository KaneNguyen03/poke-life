#!/usr/bin/env bash
# steady.sh: 10 whole allure.test.mjs runs without quota, then 30 runs of the signal cases and the new case under CPUQuota=25%
S=/tmp/tmp.1HiEPmFnYu; c=$S/clone; out=$S/logs/steady; mkdir -p $out
git -C $c checkout -q -- scripts/qa
echo "start $(date -u +%FT%TZ) head $(git -C $c rev-parse HEAD)" >> $out/summary.txt
leftovers() { local l=""; for p in /proc/[0-9]*; do tr '\0' ' ' < $p/cmdline 2>/dev/null | grep -qF "$S/tmp" && l="$l ${p#/proc/}"; done; echo "${l:- none}"; }
[ "${1:-all}" = quota ] || for i in $(seq 1 10); do
  g="$($S/tools/gate.sh)"; s0=$(date +%s)
  (cd $c && TMPDIR=$S/tmp node --test scripts/qa/allure.test.mjs) > $out/full-$i.txt 2>&1; code=$?
  sleep 1
  printf 'full %2d exit %s %4ss %s | %s | left:%s\n' $i $code $(( $(date +%s) - s0 )) "$(grep -E '^ℹ (pass|fail) ' $out/full-$i.txt | tr '\n' ' ')" "$g" "$(leftovers)" >> $out/summary.txt
  [ $code = 0 ] || grep -E '^✖|Error' $out/full-$i.txt | head -5 >> $out/summary.txt
done
[ "${1:-all}" = full ] || for i in $(seq 1 30); do
  g="$($S/tools/gate.sh)"; s0=$(date +%s)
  (cd $c && TMPDIR=$S/tmp systemd-run --user --scope -q -p CPUQuota=25% node --test --test-reporter=spec --test-name-pattern 'S2: ' --test-name-pattern 'cleanup still' scripts/qa/allure.test.mjs) > $out/quota-$i.txt 2>&1; code=$?
  sleep 1
  slow="$(grep -oE '^✔ [^(]*\(([0-9.]+)ms\)' $out/quota-$i.txt | sed -E 's/.*\(([0-9.]+)ms\)/\1/' | sort -n | tail -1)"
  printf 'quota %2d exit %s %4ss %s slowest case %s ms | %s | left:%s\n' $i $code $(( $(date +%s) - s0 )) "$(grep -E '^ℹ (pass|fail) ' $out/quota-$i.txt | tr '\n' ' ')" "${slow:-?}" "$g" "$(leftovers)" >> $out/summary.txt
  [ $code = 0 ] || grep -E '^✖|Error' $out/quota-$i.txt | head -5 >> $out/summary.txt
done
echo "end $(date -u +%FT%TZ)" >> $out/summary.txt
