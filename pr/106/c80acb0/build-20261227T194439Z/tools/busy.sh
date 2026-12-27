#!/usr/bin/env bash
set -u
V=<scratch>
load() { cut -d' ' -f1 /proc/loadavg; }
s=$(date +%s)
while ! awk -v l="$(load)" 'BEGIN { exit !(l <= 10) }' && [ $(( $(date +%s) - s )) -lt 360 ]; do sleep 10; done
echo "gate load=$(load) waited=$(( $(date +%s) - s ))s at=$(date -u +%FT%TZ)" >> "$V/log/busy-block.txt"
nice -n 10 timeout -s KILL 600 sh -c 'while :; do :; done' & p1=$!
nice -n 10 timeout -s KILL 600 sh -c 'while :; do :; done' & p2=$!
b=$(date +%s)
echo "loops pids $p1 $p2 started $(date -u +%FT%TZ)" >> "$V/log/busy-block.txt"
i=0
while [ $i -lt 10 ] && [ $(( $(date +%s) - b )) -lt 540 ]; do
  i=$((i + 1))
  "$V/tools/drive.sh" busy "$i" "$i" nogate
done
kill -TERM "$p1" "$p2" 2>/dev/null
wait "$p1" "$p2" 2>/dev/null
echo "loops stopped $(date -u +%FT%TZ) after $(( $(date +%s) - b ))s, runs $i, alive: $(ps -o pid= -p "$p1","$p2" | tr -d ' ' | tr '\n' ' ')" >> "$V/log/busy-block.txt"
