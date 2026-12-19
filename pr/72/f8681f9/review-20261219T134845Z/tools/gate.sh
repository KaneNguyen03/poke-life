#!/usr/bin/env bash
# Wait until the 1-minute load is <= 6, or 8 minutes have passed and it is < 8. Print what happened.
start=$(date +%s)
while :; do
  load=$(cut -d' ' -f1 /proc/loadavg)
  waited=$(( $(date +%s) - start ))
  if awk -v l="$load" 'BEGIN{exit !(l <= 6)}'; then
    echo "gate: load $load <= 6 after ${waited}s, $(date -u +%H:%M:%SZ)"; exit 0
  fi
  if [ "$waited" -ge 480 ] && awk -v l="$load" 'BEGIN{exit !(l < 8)}'; then
    echo "gate: load $load < 8 after ${waited}s (8-minute rule), $(date -u +%H:%M:%SZ)"; exit 0
  fi
  if [ "$waited" -ge 560 ]; then
    echo "gate: load $load still high after ${waited}s; not starting"; exit 1
  fi
  timeout 15 tail -f /dev/null || true
done
