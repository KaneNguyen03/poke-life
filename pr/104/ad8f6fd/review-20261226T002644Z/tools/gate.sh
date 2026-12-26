#!/usr/bin/env bash
# wait until 1-min load <= 6, at most 240 s; prints what it waited
start=$(date +%s)
while :; do
  l=$(cut -d' ' -f1 /proc/loadavg)
  if awk -v l="$l" 'BEGIN{exit !(l<=6)}'; then echo "gate: load $l after $(( $(date +%s)-start )) s"; break; fi
  if (( $(date +%s) - start >= 240 )); then echo "gate: load $l, started after 240 s wait"; break; fi
  sleep 10
done
