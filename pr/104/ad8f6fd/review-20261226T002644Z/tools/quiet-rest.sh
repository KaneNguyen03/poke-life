#!/usr/bin/env bash
S=<scratch>
while read -r id n; do
  g=$($S/tools/gate.sh); echo "$(date -u +%H:%M:%S) quiet $id $g" >> $S/logs/gates.txt
  $S/tools/loop.sh quiet "$id" patched "$n"
  $S/tools/loop.sh quiet "$id" clean "$n"
done < $S/tools/cases-rest.txt
echo "$(date -u +%H:%M:%S) quiet block done" >> $S/logs/gates.txt
