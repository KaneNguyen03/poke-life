S=<scratch>; until grep -q 'QUEUE3 DONE' $S/logs/queue.txt; do sleep 5; done
bash $S/bin/run.sh m2-head $S/head/scripts/qa $S/bin/m2.sh; bash $S/bin/run.sh m2-M04 $S/mut/M04-test-skipped-on-first-try $S/bin/m2.sh; echo "QUEUE4 DONE" >> $S/logs/queue.txt
