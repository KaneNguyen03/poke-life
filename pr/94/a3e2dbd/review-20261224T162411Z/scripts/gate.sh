#!/usr/bin/env bash
# Wait until the 1-minute load is 6 or less, or 8 minutes have passed and it is under 9.
start=$(date +%s)
while :; do
  l=$(cut -d' ' -f1 /proc/loadavg)
  waited=$(( $(date +%s) - start ))
  if awk -v l="$l" 'BEGIN{exit !(l<=6)}'; then break; fi
  if [ "$waited" -ge 480 ] && awk -v l="$l" 'BEGIN{exit !(l<9)}'; then break; fi
  sleep 15
done
echo "gate: start $(date -u +%FT%TZ) load $(cut -d' ' -f1-3 /proc/loadavg) after ${waited}s"
