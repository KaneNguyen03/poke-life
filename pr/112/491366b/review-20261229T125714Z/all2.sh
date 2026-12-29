#!/usr/bin/env bash
S=<scratch>; W=$S/w
until grep -qx END $S/logs/results.tsv; do sleep 10; done
for w in maino heado; do $W/one.sh same-path true $w; done
for v in $(cat $W/variants2); do for w in main head; do $W/one.sh $v $v $w; done; done
echo END2 >> $S/logs/results.tsv
