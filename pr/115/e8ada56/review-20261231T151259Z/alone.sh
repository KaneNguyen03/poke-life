#!/usr/bin/env bash
S=<scratch>; T='sends nothing to the address a redirect names, and logs the failure'
for i in $(seq 1 30); do
  for v in main phase head; do bash $S/bin/run.sh $v alone-$v $i src/modules/ops/ops.test.ts -t "$T"; done
done
echo done > $S/logs/alone.done
