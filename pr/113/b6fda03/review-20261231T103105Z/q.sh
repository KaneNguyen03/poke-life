#!/bin/bash
S=<scratch>
nice -n 10 bash $S/work/probes.sh > $S/logs/item3-5-probes.txt 2>&1; echo "probes $(date -u +%T)" >> $S/work/done
. $S/work/muts.sh
{ one head cut-small.sh $S/h/scripts/qa; one main cut-small.sh $S/m/scripts/qa; while read -r n; do one $n cut-small.sh $S/mut/$n; done < $S/work/small; while read -r n; do one $n cut.sh $S/mut/$n; done < $S/work/big; } > $S/logs/item3-4-wrong-changes.txt 2>&1
echo "wrong $(date -u +%T)" >> $S/work/done
for i in 1 2 3 4 5 6 7 8 9 10; do
 : > $S/work/sampling; ( while [ -e $S/work/sampling ]; do du -sB1 $S/tmp 2>/dev/null | cut -f1; sleep 0.5; done ) > $S/work/bytes$i &
 p=$!; one "new checks run $i" cut-timed.sh $S/h/scripts/qa > $S/work/r 2>&1; rm -f $S/work/sampling; wait $p
 echo "$(cat $S/work/r) | three checks $(cat $S/work/marks 2>/dev/null) s | at most $(sort -n $S/work/bytes$i | tail -1) bytes" >> $S/logs/item6-ten-runs.txt
done; echo "ten $(date -u +%T)" >> $S/work/done
unset GH_TOKEN GITHUB_TOKEN ANTHROPIC_AUTH_TOKEN ANTHROPIC_API_KEY
for i in 1 2; do
 for k in $(seq 32); do awk '{exit !($1<=20)}' /proc/loadavg && break; sleep 15; done
 f=$(df --output=avail -BM / | tail -1 | tr -dc 0-9); [ "$f" -ge 5000 ] || { echo "DISK $f MB before whole $i" >> $S/logs/item6-whole.txt; exit 9; }
 l=$(cut -d' ' -f1 /proc/loadavg); t0=$(date +%s); at=$(date -u +%T)
 (ulimit -v 8388608; cd $S/clone; TMPDIR=$S/tmp GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid nice -n 10 timeout -k 5 7200 bash scripts/qa/qa.test.sh) > $S/logs/whole$i-output.txt 2>&1; rc=$?
 echo "whole $i | start $at load $l free $f MB | exit $rc | $(($(date +%s)-t0)) s | $(tail -1 $S/logs/whole$i-output.txt)" >> $S/logs/item6-whole.txt; grep '^FAIL' $S/logs/whole$i-output.txt >> $S/logs/item6-whole.txt
done; echo "whole $(date -u +%T)" >> $S/work/done
