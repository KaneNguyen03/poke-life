#!/usr/bin/env bash
S=<scratch>; L=$S/logs; note() { echo "$(date -u +%H:%M:%S) load $(cut -d' ' -f1 /proc/loadavg) $*" >> $L/queue.txt; }
until grep -qx done $L/02-matrix.txt; do sleep 5; done; note matrix done
bash $S/bin/var.sh > $L/05-variable.txt 2>&1; note variable done
nice -n 10 bash $S/bin/deadline.sh > $L/04-deadline.txt 2>&1; note deadline done
for v in main head; do (ulimit -v 8388608; export QA_HERE=$S/${v}repo/scripts/qa QA_REPO=$S/clone CALLREPO=$S/${v}repo GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid; nice -n 10 timeout -k 5 1800 bash $S/bin/callers.sh) > $L/06-callers-$v.txt 2>&1; note callers $v exit $?; done
for v in main head; do REPO=$S/clone nice -n 10 bash $S/drv/bin/driver.sh $v $S/$v/scripts/qa > $L/09-driver-$v.out 2>&1; cp $S/drv/out/driver-$v.tsv $L/09-driver-$v.tsv; done; note driver20 done
whole() { local n=0; while [ "$(awk '{print ($1 > 20)}' /proc/loadavg)" = 1 ] && [ $n -lt 60 ]; do sleep 10; n=$((n+1)); done
 local l="$(cut -d' ' -f1 /proc/loadavg)" s=$(date +%s); note "$1 starts after waiting $((n*10)) s"
 (cd $S/headrepo; ulimit -v 8388608; nice -n 10 timeout -k 5 5400 bash scripts/qa/qa.test.sh) > $L/$1.txt 2>&1; rc=$?
 echo "$1 load=$l time=$(($(date +%s)-s))s exit=$rc | $(tail -n 1 $L/$1.txt) | red: $(grep '^FAIL' $L/$1.txt | cut -c1-200 | paste -sd ';')" >> $L/runs.txt; note "$1 done"; }
whole whole-1
bash $S/bin/run.sh block-main $S/main/scripts/qa $S/bin/block.sh
for m in $(cat $S/bin/mutants.txt); do bash $S/bin/run.sh mut-$m $S/mut/$m $S/bin/block.sh; done; note mutants done
for i in $(seq -w 1 30); do bash $S/bin/run.sh block-head-$i $S/head/scripts/qa $S/bin/block.sh; done; note blocks done
whole whole-2
note ALL DONE
