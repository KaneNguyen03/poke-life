#!/usr/bin/env bash
# one.sh <label> <variant> <head|main|headt|maint> [keep]: one run, one line in results.tsv
set -uo pipefail
S=<scratch>; label=$1; v=$2; w=$3; keep=${4:-}
T=$S/run-$label-$w; O=$S/out-$label-$w; mkdir $T $O; log=$S/logs/$label-$w.txt
l0=$(cut -d' ' -f1 /proc/loadavg); t0=$(date +%s%N)
KEEP_SCRATCH=$keep QA_OUT=$O TMPDIR=$T nice -n 10 timeout -k 5 600 node $S/bench/$v/evals/review/$w.test.mjs > $log 2>&1; rc=$?
secs=$(( ($(date +%s%N)-t0)/100000000 )); l1=$(cut -d' ' -f1 /proc/loadavg)
saw=""; if [ -n "$keep" ]; then k=$(grep "^$T/run-case-test-" $log); saw="mark=[$(tr '\n' ' ' < $k/signal-mark.started)] after=[$(ls -A $k/signal-tmp | tr '\n' ' ')]"; rm -rf -- "$k"; fi
printf '%s\t%s\trc=%s\t%s\tsecs=%s.%s\tload=%s->%s\tleftTMP=%s\tleftOUT=%s\t%s\n' "$label" "$w" $rc "$(tail -1 $log | grep -o '[0-9]*/[0-9]* passed' || grep -o '[0-9]*/[0-9]* passed' $log)" $((secs/10)) $((secs%10)) $l0 $l1 $(ls -A $T | wc -l) $(ls -A $O | wc -l) "$saw" >> $S/logs/results.tsv
sleep 4; chmod -R u+rwX $T; rm -rf -- $T $O
