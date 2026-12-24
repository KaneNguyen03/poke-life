#!/usr/bin/env bash
S=<scratch>; L=$S/logs
under9=""
while :; do
  l=$(cut -d' ' -f1 /proc/loadavg); now=$(date -u +%s)
  if awk -v l="$l" 'BEGIN{exit !(l<=6)}'; then echo "start: load $l <= 6 at $(date -u +%T)"; break; fi
  if awk -v l="$l" 'BEGIN{exit !(l<9)}'; then [ -z "$under9" ] && under9=$now && echo "load $l under 9 at $(date -u +%T)"; [ $((now-under9)) -ge 480 ] && { echo "start: 8 min under 9, load $l at $(date -u +%T)"; break; }; else [ -n "$under9" ] && echo "load $l back over 9 at $(date -u +%T)"; under9=""; fi
  sleep 10
done
for pair in "clone head" "main-tree main"; do set -- $pair
  cd $S/$1/packages/domain || exit 1
  : > $L/repair-counts-$2.txt; : > $L/repair-runs-$2.txt
  echo "$2: begin $(date -u +%T), load $(cut -d' ' -f1 /proc/loadavg), commit $(git -C $S/$1 rev-parse HEAD)"
  REPAIR_COUNT_LOG=$L/repair-counts-$2.txt nice -n 19 node count-runner.mjs 200 $L/repair-runs-$2.txt; echo "$2: runner exit $? end $(date -u +%T)"
  echo "$2: $(tail -1 $L/repair-runs-$2.txt); counts logged $(wc -l < $L/repair-counts-$2.txt), min $(sort -n $L/repair-counts-$2.txt | head -1), max $(sort -n $L/repair-counts-$2.txt | tail -1), counts <= 50: $(awk '$1<=50' $L/repair-counts-$2.txt | wc -l)"
done
