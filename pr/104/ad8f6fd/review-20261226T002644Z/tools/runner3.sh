#!/usr/bin/env bash
S=<scratch>; C=$S/clone; out=$S/logs/item3-runner-only.tsv
cd $C
for id in $(cut -f1 $S/logs/item2-apply.txt); do
  g=$($S/tools/gate.sh); echo "$(date -u +%H:%M:%S) runner3 $id $g" >> $S/logs/gates.txt
  for i in 1 2 3; do
    [[ -z $(git status --porcelain) ]] || { echo dirty >> $out; exit 9; }
    l=$(cut -d' ' -f1 /proc/loadavg); o=$S/logs/runner-$id-$i.txt
    nice -n 10 node evals/planted/run.mjs --only "$id" > $o 2>&1 </dev/null; rc=$?
    printf '%s\t%s\t%s\tload=%s\texit=%s\t%s\t%s\n' "$(date -u +%H:%M:%S)" "$id" "$i" "$l" "$rc" "$(grep -m1 -E '^baseline' $o | cut -c1-40)" "$(grep -m1 -E "^(CAUGHT|SURVIVED|STALE|FAILED_OTHERWISE|BASELINE_FAILS|TIMED_OUT)" $o | cut -c1-200)" >> $out
  done
done
echo "$(date -u +%H:%M:%S) runner3 done" >> $S/logs/gates.txt
for t in "node evals/planted/run.test.mjs" "node scripts/guards/guards.test.mjs"; do
  g=$($S/tools/gate.sh); echo "$(date -u +%H:%M:%S) $t $g" >> $S/logs/gates.txt
  nice -n 10 $t > "$S/logs/item1-$(basename ${t##* } .mjs).txt" 2>&1 </dev/null; echo "$(date -u +%H:%M:%S) $t exit $?" >> $S/logs/gates.txt
done
echo "$(date -u +%H:%M:%S) selftests done" >> $S/logs/gates.txt
