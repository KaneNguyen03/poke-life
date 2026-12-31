W=<scratch>/work; L=<scratch>/logs
until [ -e $W/q2.done ]; do sleep 5; done
for n in $(seq -w 1 30); do bash $W/probe/go.sh t$n head $W/mclone/scripts/qa race,n410,nreb $L/thirty.txt; done
echo done > $W/q3.done
rm -rf $W/mclone/m.gone; mv $W/mclone/m $W/m-kept
for n in 1 2; do
  for i in $(seq 12); do l=$(cut -d' ' -f1 /proc/loadavg); awk -v l=$l 'BEGIN{exit !(l<=15)}' && break; sleep 30; done
  t0=$(date +%s); (ulimit -v 8388608; cd <scratch>/clone && exec nice -n 10 timeout -k 5 7200 bash scripts/qa/qa.test.sh) > $L/whole$n.txt 2>&1; rc=$?
  { echo "whole$n load=$l start=$(date -u -d @$t0 +%H:%M:%S) secs=$(($(date +%s) - t0)) exit=$rc end-load=$(cut -d' ' -f1 /proc/loadavg) $(tail -n 1 $L/whole$n.txt)"; grep '^FAIL' $L/whole$n.txt | cut -c1-600; } >> $L/whole.txt
done
echo done > $W/q4.done
