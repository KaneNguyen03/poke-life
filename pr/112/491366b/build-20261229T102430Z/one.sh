#!/usr/bin/env bash
S="$1"; name="$2"; root="$3"; d="$S/run/$name"; mkdir "$d" "$d/tmp" "$d/else"
w=0; while [ "$(awk '{print ($1<=15)}' /proc/loadavg)" = 0 ] && [ $w -lt 360 ]; do sleep 10; w=$((w+10)); done
l0=$(cut -d' ' -f1 /proc/loadavg); t0=$(date +%s)
TMPDIR="$d/tmp" PROBE_ELSE="$d/else" timeout -k 5 600 nice -n 10 node "$root/evals/review/run-case.test.mjs" > "$S/out/$name.txt" 2>&1; rc=$?
echo "$name rc=$rc $(tail -1 "$S/out/$name.txt") load=$l0->$(cut -d' ' -f1 /proc/loadavg) waited=${w}s took=$(( $(date +%s)-t0 ))s left_in_TMPDIR=$(ls -A "$d/tmp" | wc -l) left_outside=$(ls -A "$d/else" | wc -l)" >> "$S/out/results.txt"
