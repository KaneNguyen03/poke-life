#!/usr/bin/env bash
start=$(date +%s)
load() { cut -d' ' -f1 /proc/loadavg; }
under() { awk -v l="$(load)" -v m="$1" 'BEGIN { exit !(l <= m) }'; }
while :; do
  waited=$(( $(date +%s) - start ))
  if under 6; then echo "load $(load) after ${waited}s: start"; exit 0; fi
  if [ "$waited" -ge 480 ] && under 8.99; then echo "load $(load) after ${waited}s (over 6 for 8 min, under 9): start"; exit 0; fi
  if [ "$waited" -ge 960 ]; then echo "load $(load) after ${waited}s (16 min): start whatever the load"; exit 0; fi
  read -r -t 15 <> <(:) || true
done
