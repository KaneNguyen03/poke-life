#!/usr/bin/env bash
export REPO=<checkout> LIMIT=1500
while [ ! -s <scratch>/out/runs.txt ]; do sleep 5; done
<scratch>/bin/run.sh block-main-red <scratch>/main/scripts/qa <scratch>/bin/block.sh
for l in main head; do
  s=$(date +%s); echo "driver-$l start $(date -u +%H:%M:%S) load $(cut -d' ' -f1 /proc/loadavg)" >> <scratch>/out/runs.txt
  timeout -k 5 7000 <scratch>/bin/driver.sh $l <scratch>/$l/scripts/qa > <scratch>/out/driver-$l.log 2>&1; echo "driver-$l exit=$? time=$(($(date +%s) - s))s" >> <scratch>/out/runs.txt
done
for m in $(cat <scratch>/bin/mutants.txt); do <scratch>/bin/run.sh "mut-$m" <scratch>/mut/$m/scripts/qa <scratch>/bin/block.sh; done
echo queue1-done >> <scratch>/out/runs.txt
