#!/usr/bin/env bash
# usage: step.sh <logname> <cmd...>; waits for the 1-min load (<= 6, or < 9 after 8 min, any after 16 min), logs to logs/<logname>.log
S=<scratch>
name="$1"; shift
log="$S/logs/$name.log"
start=$(date +%s); note=""
while :; do
  l=$(cut -d' ' -f1 /proc/loadavg)
  waited=$(( $(date +%s) - start ))
  if awk "BEGIN{exit !($l <= 6)}"; then break; fi
  if [ $waited -ge 480 ] && awk "BEGIN{exit !($l < 9)}"; then note=" (started under 9 after 8 min)"; break; fi
  if [ $waited -ge 960 ]; then note=" (started after 16 min whatever the load)"; break; fi
  sleep 15
done
echo "load at start: $(cat /proc/loadavg) waited ${waited}s$note" > "$log"
s=$(date +%s.%N)
"$S/scripts/noai" "$@" >> "$log" 2>&1
rc=$?
e=$(date +%s.%N)
echo "exit $rc after $(awk "BEGIN{printf \"%.1f\", $e-$s}") s; load at end: $(cat /proc/loadavg)" >> "$log"
tail -1 "$log"
exit $rc
