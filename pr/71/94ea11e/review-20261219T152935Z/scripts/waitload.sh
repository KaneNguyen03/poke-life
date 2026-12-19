#!/usr/bin/env bash
start=$(date +%s)
while :; do
  l=$(cut -d' ' -f1 /proc/loadavg)
  waited=$(( $(date +%s) - start ))
  if awk -v l="$l" 'BEGIN{exit !(l<=6)}'; then echo "load $l after ${waited}s: start"; exit 0; fi
  if [ "$waited" -ge 480 ] && awk -v l="$l" 'BEGIN{exit !(l<8)}'; then echo "load $l after ${waited}s (above 6 for 8 min, under 8): start"; exit 0; fi
  if [ "$waited" -ge 1500 ]; then echo "load $l after ${waited}s: still high, giving up"; exit 1; fi
  timeout 15 tail -f /dev/null 2>/dev/null
done
