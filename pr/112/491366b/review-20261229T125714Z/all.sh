#!/usr/bin/env bash
S=<scratch>; W=$S/w
for v in true $(cat $W/variants); do for w in main head; do $W/one.sh $v $v $w; done; done
echo "$(date -u +%FT%TZ) expected before the runs: 5 timing pairs all pass; steady 30 of 30 pass" >> $S/logs/results.tsv
for i in 1 2 3 4 5; do for w in maint headt; do $W/one.sh time-$i true $w; done; done
for i in $(seq -w 1 30); do $W/one.sh steady-$i true head keep; done
echo END >> $S/logs/results.tsv
