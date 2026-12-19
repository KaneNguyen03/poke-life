#!/usr/bin/env bash
# usage: step.sh <logname> <command...>  — waits for 1-min load <= 6 (or < 8 after 8 min), runs in clone, logs exit
name="$1"; shift
log="<scratch>/logs/$name.log"
start=$(date +%s)
while :; do
  l=$(cut -d' ' -f1 /proc/loadavg)
  waited=$(( $(date +%s) - start ))
  if awk "BEGIN{exit !($l <= 6)}"; then break; fi
  if [ $waited -ge 480 ] && awk "BEGIN{exit !($l < 8)}"; then echo "load $l after ${waited}s wait; starting under 8" >> "$log.load"; break; fi
  sleep 15
done
cd <scratch>/clone || exit 1
{
  echo "\$ $*"
  echo "start $(date -u +%FT%TZ) load $(cut -d' ' -f1-3 /proc/loadavg) waited ${waited}s"
} > "$log"
"$@" >> "$log" 2>&1
code=$?
echo "exit $code end $(date -u +%FT%TZ) load $(cut -d' ' -f1-3 /proc/loadavg)" >> "$log"
tail -n 3 "$log"
exit $code
