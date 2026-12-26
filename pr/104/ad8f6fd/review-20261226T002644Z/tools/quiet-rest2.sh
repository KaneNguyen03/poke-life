#!/usr/bin/env bash
S=<scratch>
g=$($S/tools/gate.sh); echo "$(date -u +%H:%M:%S) quiet2 p99-deploy-pull-status-unmapped $g" >> $S/logs/gates.txt
$S/tools/loop.sh quiet2 p99-deploy-pull-status-unmapped patched 8
$S/tools/loop.sh quiet2 p99-deploy-pull-status-unmapped clean 15
sed -n '/^p91-job-failure-not-reported/,$p' $S/tools/cases.txt | while read -r id n; do
  g=$($S/tools/gate.sh); echo "$(date -u +%H:%M:%S) quiet2 $id $g" >> $S/logs/gates.txt
  $S/tools/loop.sh quiet2 "$id" patched "$n" </dev/null
  $S/tools/loop.sh quiet2 "$id" clean "$n" </dev/null
done
echo "$(date -u +%H:%M:%S) quiet block done" >> $S/logs/gates.txt
