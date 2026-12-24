#!/usr/bin/env bash
# loop-file.sh <outdir> <n> <command...>: run the command n times in packages/domain, niced,
# keep exit codes, load per run, and the log of every red run.
set -u
out="$1"; n="$2"; shift 2
mkdir -p "$out"
cd <scratch>/clone/packages/domain || exit 1
bash <scratch>/out/gate.sh | tee "$out/gate.txt"
t0=$(date +%s)
for i in $(seq 1 "$n"); do
  cut -d' ' -f1 /proc/loadavg >> "$out/load.txt"
  RUN_INDEX=$i REPAIR_COUNT_LOG="$out/counts.txt" nice -n 10 "$@" > "$out/last.log" 2>&1
  ec=$?
  echo "$i $ec" >> "$out/exits.txt"
  if [ "$ec" -ne 0 ]; then cp "$out/last.log" "$out/red-$i.log"; fi
done
rm -f "$out/last.log"
echo "done $n runs in $(( $(date +%s) - t0 )) s, red $(awk '$2!=0' "$out/exits.txt" | wc -l)" | tee "$out/done.txt"
