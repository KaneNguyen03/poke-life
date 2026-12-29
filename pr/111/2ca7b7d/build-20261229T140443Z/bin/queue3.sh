#!/usr/bin/env bash
export REPO=<checkout> LIMIT=1500
while ! grep -q queue2-done <scratch>/out/runs.txt; do sleep 10; done
<scratch>/bin/run.sh block-head-00 <checkout>/scripts/qa <scratch>/bin/block.sh
(cd <checkout> && nice -n 10 npm run lint > <scratch>/out/lint.txt 2>&1; echo "lint exit=$? $(date -u +%H:%M)" >> <scratch>/out/runs.txt)
export LIMIT=3600
<scratch>/bin/run.sh whole-1 <checkout>/scripts/qa <checkout>/scripts/qa/qa.test.sh
export LIMIT=1500
for i in $(seq -w 1 20); do <scratch>/bin/run.sh block-head-$i <checkout>/scripts/qa <scratch>/bin/block.sh; done
export LIMIT=3600
<scratch>/bin/run.sh whole-2 <checkout>/scripts/qa <checkout>/scripts/qa/qa.test.sh
<scratch>/bin/run.sh whole-3 <checkout>/scripts/qa <checkout>/scripts/qa/qa.test.sh
echo queue3-done >> <scratch>/out/runs.txt
