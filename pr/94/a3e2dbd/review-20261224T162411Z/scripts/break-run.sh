#!/usr/bin/env bash
# break-run.sh <name>: apply one break to repair.ts, run the head's seeded file once and the
# unseeded property (main's form) 200 times in-process, then restore repair.ts.
set -u
name="$1"
o=<scratch>/out/breaks/$name
mkdir -p "$o"
bash <scratch>/out/gate.sh > "$o/gate.txt"
cd <scratch>/clone || exit 1
python3 <scratch>/out/breaks.py "$name" > "$o/apply.txt" || exit 1
git diff -- packages/domain/src/repair.ts > "$o/break.diff"
cd packages/domain || exit 1
echo "load $(cut -d' ' -f1-3 /proc/loadavg)" > "$o/load.txt"
nice -n 10 ../../node_modules/.bin/vitest run src/repair.test.ts > "$o/seeded.log" 2>&1
echo "$?" > "$o/seeded.exit"
SWEEP_MODE=unseeded SWEEP_N=200 SWEEP_OUT="$o/unseeded.jsonl" nice -n 10 \
  ../../node_modules/.bin/vitest run --config vitest.probe.config.mts > "$o/unseeded.log" 2>&1
echo "$?" > "$o/unseeded.exit"
cd <scratch>/clone && git checkout -q -- packages/domain/src/repair.ts
git diff --quiet -- packages/domain/src/repair.ts || echo "RESTORE FAILED $name"
s=$(tail -1 "$o/unseeded.jsonl")
echo "$name seeded_exit=$(cat "$o/seeded.exit") unseeded=$s"
