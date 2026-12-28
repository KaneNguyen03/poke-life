#!/usr/bin/env bash
# paced.sh <label> <clone> <outfile>: wait for 1-min load <= 10 or 6 min, then one nice'd qa.test.sh run
label="$1" clone="$2" out="$3" res=<scratch>/logs/runs.txt
t0=$(date +%s)
while :; do
  l=$(cut -d' ' -f1 /proc/loadavg)
  awk -v l="$l" 'BEGIN { exit !(l <= 10) }' && break
  [ $(( $(date +%s) - t0 )) -ge 360 ] && break
  sleep 60
done
start=$(date +%s); l=$(cut -d' ' -f1 /proc/loadavg)
echo "$label start $(date -u +%FT%TZ) load1=$l waited=$((start - t0))s" >> "$res"
(cd "$clone" && nice -n 10 timeout -k 5 3000 bash scripts/qa/qa.test.sh) > "$out" 2>&1
rc=$?
echo "$label end $(date -u +%FT%TZ) rc=$rc secs=$(( $(date +%s) - start )) $(tail -n 1 "$out") fails: $(grep '^FAIL' "$out" | cut -c1-200 | paste -sd ';')" >> "$res"
