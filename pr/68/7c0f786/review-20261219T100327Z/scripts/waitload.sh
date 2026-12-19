#!/usr/bin/env bash
# waits until the 1-minute load is <= 6, or under 8 once it has stayed above 6 for 8 minutes
start=$(date +%s)
while :; do
  l=$(cut -d' ' -f1 /proc/loadavg)
  t=$(( $(date +%s) - start ))
  if awk -v l="$l" -v t="$t" 'BEGIN{exit !((l<=6) || (t>=480 && l<8))}'; then
    echo "load ok $(date -u +%T) load1=$l waited=${t}s" | tee -a <home>/qa/pr68-r3/notes/load.log
    exit 0
  fi
  sleep 5
done
