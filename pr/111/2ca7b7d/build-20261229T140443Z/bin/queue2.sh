#!/usr/bin/env bash
export REPO=<checkout>
while ! grep -q queue1-done <scratch>/out/runs.txt; do sleep 10; done
for l in main head; do for p in realclock pairs; do timeout -k 5 3000 bash <scratch>/bin/$p.sh $l <scratch>/$l/scripts/qa > <scratch>/out/$p-$l.txt 2>&1; echo "$p-$l exit=$?" >> <scratch>/out/runs.txt; done; done
echo queue2-done >> <scratch>/out/runs.txt
