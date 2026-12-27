#!/usr/bin/env bash
# steady.sh <n>: one paced whole run of qa.test.sh in the scratch clone.
set -uo pipefail
n="${1:?run number}"
d=<scratch>/steady
clone=<scratch>/clone
[ ! -e "$d/run-$n.log" ] || { echo "run $n exists"; exit 2; }
w0=$(date +%s)
while :; do
  l=$(cut -d' ' -f1 /proc/loadavg)
  waited=$(( $(date +%s) - w0 ))
  if awk -v l="$l" 'BEGIN{exit !(l <= 10)}' || [ "$waited" -ge 360 ]; then break; fi
  timeout 15 tail -f /dev/null 2>/dev/null
done
start=$(date -u +%H:%M:%S); s0=$(date +%s%N)
(cd "$clone" && nice -n 10 bash scripts/qa/qa.test.sh) > "$d/run-$n.log" 2>&1
rc=$?
secs=$(awk -v a="$s0" -v b="$(date +%s%N)" 'BEGIN{printf "%.1f", (b-a)/1e9}')
lend=$(cut -d' ' -f1 /proc/loadavg)
sum=$(grep -E '^qa scripts self-test: ' "$d/run-$n.log" | tail -n 1)
fails=$(grep -c '^FAIL ' "$d/run-$n.log")
printf '%s\t%s\t%ss\t%s\t%ss\t%s\texit %s\t%s\tFAIL lines %s\n' "$n" "$start" "$waited" "$l" "$secs" "$lend" "$rc" "$sum" "$fails" | tee -a "$d/steady.tsv"
