#!/usr/bin/env bash
set -u
V=<scratch>
W=<checkout>
load() { cut -d' ' -f1 /proc/loadavg; }
for i in 1 2 3; do
  s=$(date +%s)
  while ! awk -v l="$(load)" 'BEGIN { exit !(l <= 10) }' && [ $(( $(date +%s) - s )) -lt 360 ]; do sleep 10; done
  l=$(load); waited=$(( $(date +%s) - s )); at=$(date -u +%FT%TZ); t0=$(date +%s)
  ( cd "$W" && timeout -k 10 1800 nice -n 10 bash scripts/qa/qa.test.sh ) > "$V/log/qa-$i.out" 2>&1
  rc=$?
  printf 'qa\t%s\tload=%s\twaited=%ss\t%s\t%ss\trc=%s\t%s\t%s\t%s\n' "$i" "$l" "$waited" "$at" "$(( $(date +%s) - t0 ))" "$rc" "$(tail -1 "$V/log/qa-$i.out")" "$(grep 'run-case.sh tests with a stub session' "$V/log/qa-$i.out")" "$(grep '^FAIL' "$V/log/qa-$i.out" | head -3 | tr '\n' ' ')" >> "$V/log/runs.tsv"
done
