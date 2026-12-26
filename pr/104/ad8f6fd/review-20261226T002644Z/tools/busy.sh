#!/usr/bin/env bash
S=<scratch>
g=$($S/tools/gate.sh); echo "$(date -u +%H:%M:%S) busy block $g" >> $S/logs/gates.txt
nice -n 10 bash -c 'while :; do :; done' & p1=$!
nice -n 10 bash -c 'while :; do :; done' & p2=$!
echo "$(date -u +%H:%M:%S) busy loops started: pids $p1 $p2" >> $S/logs/busy-pids.txt
stop() { kill "$p1" "$p2" 2>/dev/null; wait "$p1" "$p2" 2>/dev/null; echo "$(date -u +%H:%M:%S) busy loops stopped: pids $p1 $p2 (kill by pid)" >> $S/logs/busy-pids.txt; }
trap stop EXIT
trap 'exit 130' INT TERM
while read -r id n; do
  $S/tools/loop.sh busy "$id" patched "$n" </dev/null
  $S/tools/loop.sh busy "$id" clean "$n" </dev/null
done < $S/tools/cases.txt
echo "$(date -u +%H:%M:%S) busy block done" >> $S/logs/gates.txt
