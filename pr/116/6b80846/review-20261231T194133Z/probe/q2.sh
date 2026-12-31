W=<scratch>/work; T=$W/probe/try.sh; L=<scratch>/logs
until [ -e $W/q1.done ]; do sleep 5; done
echo "load=$(cut -d' ' -f1 /proc/loadavg)" > $L/item4-ran.txt; bash $W/probe/clock.sh >> $L/item4-ran.txt 2>&1
bash $T head race $L/wrong-on-head.txt one-more-reading
bash $T head n410 $L/wrong-on-head.txt h-end-half-undone-2
bash $T head nreb $L/wrong-on-head.txt w-silent-second-save
bash $T head arch $L/survivors-whole-block.txt m09-no-reset h-whole-last-line-only
bash $T head rebuild $L/survivors-whole-block.txt s-size-only s-first-line-only k-reset-only-with-runs k-failed-list-resets w-second-save-when-only-record m14
bash $T fixbytes nreb $L/remedies.txt s-size-only s-first-line-only
bash $T fixcap race $L/remedies.txt c-only-at-largest-window X1
bash $W/probe/go.sh fixbytes-asis fixbytes $W/mclone/scripts/qa nreb $L/remedies.txt
bash $W/probe/go.sh fixcap-asis fixcap $W/mclone/scripts/qa race $L/remedies.txt
echo done > $W/q2.done
