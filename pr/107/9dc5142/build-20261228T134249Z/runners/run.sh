#!/usr/bin/env bash
label="$1" runner="$2" qahere="$3" prefix="${4:-}" nl="${5:-10}" how="${6:-quiet}"
S=$S
g="$("$S/bin/gate.sh")"
out="$S/out/$label.txt"; mkdir -p "$S/out"
lim=600; case "$runner" in */qa.test.sh) lim=3600 ;; esac
t0=$(date +%s%3N)
PATH="${prefix:+$prefix:}$PATH" QA_HERE="$qahere" QA_REPO=$W timeout -k 5 "$lim" nice -n "$nl" bash "$runner" > "$out" 2>&1; rc=$?
t1=$(date +%s%3N)
echo "$label rc=$rc how=$how nice=$nl load=${g% *} waited=${g#* }s took=$((t1 - t0))ms end_load=$(cut -d' ' -f1 /proc/loadavg) | $(grep -E '^(FAIL|measure|record|tries|qa scripts)' "$out" | tr '\n' ' ')" >> "$S/log.txt"
