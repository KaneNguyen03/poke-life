#!/usr/bin/env bash
# usage: step.sh <logname> <cmd...>  ; waits for load per brief, logs to logs/<logname>.log
name="$1"; shift
log="<scratch>/logs/$name.log"
start=$(date +%s)
while :; do
  l=$(cut -d' ' -f1 /proc/loadavg)
  waited=$(( $(date +%s) - start ))
  if awk "BEGIN{exit !($l <= 6)}"; then break; fi
  if [ $waited -ge 480 ] && awk "BEGIN{exit !($l < 9)}"; then echo "started at load $l after ${waited}s" >> "$log.load"; break; fi
  if [ $waited -ge 960 ]; then echo "started at load $l after ${waited}s (forced)" >> "$log.load"; break; fi
  sleep 20
done
echo "load at start: $(cat /proc/loadavg) waited ${waited}s" > "$log"
s=$(date +%s.%N)
<scratch>/noai "$@" >> "$log" 2>&1
rc=$?
e=$(date +%s.%N)
echo "exit $rc after $(awk "BEGIN{printf \"%.1f\", $e-$s}") s; load at end: $(cat /proc/loadavg)" >> "$log"
tail -1 "$log"
exit $rc
