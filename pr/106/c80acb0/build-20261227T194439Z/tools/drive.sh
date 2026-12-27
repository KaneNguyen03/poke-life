#!/usr/bin/env bash
set -u
V=<scratch>
phase="$1"; from="$2"; to="$3"; gate="${4:-gate}"
case "$phase" in
  old) dir="$V/main"; path="$V/standin:$PATH"; keep=1 ;;
  quiet) dir="$V/head"; path="$PATH"; keep="" ;;
  standin) dir="$V/head"; path="$V/standin:$PATH"; keep="" ;;
  busy) dir="$V/head"; path="$PATH"; keep="" ;;
  mut-*|mainmut-*) dir="$V/${phase%%-*}"; [ "$dir" = "$V/mainmut" ] && dir="$V/main"; path="$PATH"; keep="" ;;
  *) echo "bad phase" >&2; exit 2 ;;
esac
load() { cut -d' ' -f1 /proc/loadavg; }
for i in $(seq "$from" "$to"); do
  s=$(date +%s)
  if [ "$gate" = gate ]; then
    while ! awk -v l="$(load)" 'BEGIN { exit !(l <= 10) }' && [ $(( $(date +%s) - s )) -lt 360 ]; do sleep 10; done
  fi
  l=$(load); waited=$(( $(date +%s) - s )); at=$(date -u +%FT%TZ); t0=$(date +%s%N)
  out="$V/log/$phase-$i.out"
  ( cd "$dir" && PATH="$path" VERIFY_LOG="$V/log/$phase.jsonl" KEEP_SCRATCH="$keep" timeout -k 5 600 nice -n 10 node evals/review/run-case.test.mjs ) > "$out" 2>&1
  rc=$?
  secs=$(awk -v a="$t0" -v b="$(date +%s%N)" 'BEGIN { printf "%.1f", (b - a) / 1e9 }')
  started=""
  if [ -n "$keep" ]; then
    sc=$(tail -2 "$out" | head -1)
    case "$sc" in
      /tmp/run-case-test-*) [ -e "$sc/slow-mark.started" ] && started=yes || started=no; rm -rf -- "$sc" ;;
      *) started="?" ;;
    esac
  fi
  fails=$(grep -A1 '^FAIL' "$out" | tr '\n' ' ' | tr -s ' ' | cut -c1-300)
  printf '%s\t%s\tload=%s\twaited=%ss\t%s\t%ss\trc=%s\t%s\tstarted=%s\t%s\n' "$phase" "$i" "$l" "$waited" "$at" "$secs" "$rc" "$(tail -1 "$out")" "$started" "$fails" >> "$V/log/runs.tsv"
done
