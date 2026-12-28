#!/usr/bin/env bash
start=$(date +%s)
while :; do
  l=$(cut -d' ' -f1 /proc/loadavg)
  if awk -v l="$l" 'BEGIN { exit !(l <= 10) }' || [ $(( $(date +%s) - start )) -ge 360 ]; then echo "$l $(( $(date +%s) - start ))"; exit 0; fi
  sleep 15
done
