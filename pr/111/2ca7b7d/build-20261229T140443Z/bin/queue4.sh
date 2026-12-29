#!/usr/bin/env bash
export REPO=<checkout> LIMIT=1500
while ! grep -q queue3-done <scratch>/out/runs.txt; do sleep 20; done
for m in R3g-own-lost-commit R3h-first-tip; do <scratch>/bin/run.sh "mut-$m" <scratch>/mut/$m/scripts/qa <scratch>/bin/block.sh; done
echo queue4-done >> <scratch>/out/runs.txt
