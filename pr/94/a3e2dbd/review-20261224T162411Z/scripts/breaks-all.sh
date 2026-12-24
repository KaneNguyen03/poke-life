#!/usr/bin/env bash
# Baseline (no break) unseeded 2000 times in-process, then every break one at a time.
set -u
O=<scratch>/out
cd <scratch>/clone/packages/domain || exit 1
bash $O/gate.sh | tee $O/breaks-gate.txt
mkdir -p $O/breaks/b00-none
SWEEP_MODE=unseeded SWEEP_N=2000 SWEEP_OUT=$O/breaks/b00-none/unseeded.jsonl nice -n 10 \
  ../../node_modules/.bin/vitest run --config vitest.probe.config.mts > $O/breaks/b00-none/unseeded.log 2>&1
echo "b00-none unseeded=$(tail -1 $O/breaks/b00-none/unseeded.jsonl)"
for b in $(python3 $O/breaks.py --list); do
  bash $O/break-run.sh "$b"
done
echo "load at end $(cut -d' ' -f1-3 /proc/loadavg)"
git -C <scratch>/clone status --short
