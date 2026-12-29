#!/usr/bin/env bash
export REPO=<checkout> LIMIT=1500
while ! grep -q queue4-done <scratch>/out/runs.txt; do sleep 20; done
<scratch>/bin/run.sh block-main-red-final <scratch>/main/scripts/qa <scratch>/bin/block.sh
echo queue5-done >> <scratch>/out/runs.txt
