#!/usr/bin/env bash
S=<scratch>; L=$S/logs; note() { echo "$(date -u +%H:%M:%S) load $(cut -d' ' -f1 /proc/loadavg) $*" >> $L/queue.txt; }
while kill -0 3740763 2>/dev/null; do sleep 3; done; note "gate lifted: no wait from here"
for m in $(cat $S/bin/mutants.txt); do bash $S/bin/run.sh mut-$m $S/mut/$m $S/bin/block.sh; done; note mutants done
echo "fill forever inside good" > $S/bin/twenty.txt; REPO=$S/clone nice -n 10 bash $S/drv/bin/driver.sh main-again $S/main/scripts/qa > $L/09-driver-main-again.out 2>&1; cp $S/drv/out/driver-main-again.tsv $L/09-driver-main-again.tsv; note driver rerun done
for i in $(seq -w 1 30); do bash $S/bin/run.sh block-head-$i $S/head/scripts/qa $S/bin/block.sh; done; note blocks done
note "whole-2 starts"; l="$(cut -d' ' -f1 /proc/loadavg)" s=$(date +%s)
(cd $S/headrepo; ulimit -v 8388608; nice -n 10 timeout -k 5 5400 bash scripts/qa/qa.test.sh) > $L/whole-2.txt 2>&1; rc=$?
echo "whole-2 load=$l time=$(($(date +%s)-s))s exit=$rc | $(tail -n 1 $L/whole-2.txt) | red: $(grep '^FAIL' $L/whole-2.txt | cut -c1-200 | paste -sd ';')" >> $L/runs.txt
note ALL DONE
