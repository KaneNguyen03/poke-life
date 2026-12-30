S=<scratch>; r() { bash $S/bin/run.sh "$@"; }
until grep -q 'ALL DONE' $S/logs/queue.txt; do sleep 5; done
r pages-head $S/head/scripts/qa $S/bin/pages.sh; r pages-M03 $S/mut/M03-test-skipped-for-a-file $S/bin/pages.sh
r T1-again $S/mut/T1-109-deadline-at-first-retry $S/bin/block.sh
r T1-under-mains-checks $S/mut/T1-109-deadline-at-first-retry $S/bin/block-of-main.sh
r mut-M12 $S/mut/M12-test-skipped-for-a-file-on-a-retry $S/bin/block.sh; r pages-M12 $S/mut/M12-test-skipped-for-a-file-on-a-retry $S/bin/pages.sh
echo "QUEUE3 DONE" >> $S/logs/queue.txt
