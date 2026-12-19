#!/bin/bash
log="$1"; shift
start=$(date +%s)
while :; do
  l=$(cut -d' ' -f1 /proc/loadavg)
  el=$(( $(date +%s) - start ))
  if awk "BEGIN{exit !($l<=6)}"; then break; fi
  if [ "$el" -ge 480 ] && awk "BEGIN{exit !($l<8)}"; then echo "gate: load stayed above 6 for ${el}s; started at $l (under 8)" >> "$log"; break; fi
  sleep 10
done
echo "gate: start load=$l waited=${el}s at $(date -u +%FT%TZ)" >> "$log"
cd <scratch>/clone || exit 9
( time "$@" ) >> "$log" 2>&1
rc=$?
echo "exit $rc" >> "$log"
echo "gate: end at $(date -u +%FT%TZ) load=$(cut -d' ' -f1 /proc/loadavg)" >> "$log"
exit $rc
