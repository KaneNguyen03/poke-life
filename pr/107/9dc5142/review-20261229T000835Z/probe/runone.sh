#!/usr/bin/env bash
# runone.sh <label> <block file> [extra PATH dir]
S=<scratch>; label=$1 block=$2 extra=${3:-}
w=0; while :; do l=$(cut -d' ' -f1 /proc/loadavg); awk -v l="$l" 'BEGIN{exit !(l<=10)}' && break; [ $w -ge 360 ] && break; /usr/bin/sleep 20; w=$((w+20)); done
mkdir -p $S/out/$label; start=$(date +%s)
( ulimit -v "$(cat $S/probe/vlimit)"; [ -n "$extra" ] && export PATH="$extra:$PATH"; OUT=$S/out/$label nice -n 10 timeout -k 5 "$( [ "${label#W}" != "$label" ] && echo 3600 || echo 600)" bash "$block" ) > $S/logs/$label.txt 2>&1; rc=$?
end=$(date +%s)
sum=$(tail -n1 $S/logs/$label.txt)
c1=$( [ -f $S/out/$label/clock.log1 ] && awk 'NR==1{f=$1} {p=l; l=$1} END{printf "readings=%d last=+%d prev=+%d", NR, l-f, p-f}' $S/out/$label/clock.log1 || echo "no clock.log1")
tries=$( [ -f $S/out/$label/racing.tries ] && grep -c '' $S/out/$label/racing.tries)
printf '%s\tload=%s\twaited=%ss\trc=%s\t%ss\t%s\t%s\ttries_total=%s\tfails=%s\n' "$label" "$l" "$w" "$rc" "$((end-start))" "$sum" "$c1" "$tries" "$(grep -c '^FAIL' $S/logs/$label.txt)" >> $S/logs/runs.tsv
tail -n1 $S/logs/runs.tsv
