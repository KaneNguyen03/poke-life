#!/usr/bin/env bash
# go.sh <label> <main|head checks> <scripts dir> <blocks> <log>: one bounded, niced run of cut-out checks
S=<scratch>/work; label=$1 which=$2 dir=$3 blocks=$4 log=$5
python3 -I "$S/probe/cut.py" "$S/$which.test.sh" "$dir" "$S/out/$label.sh" "$blocks" || exit 1
l=$(cut -d' ' -f1 /proc/loadavg) t0=$(date +%s)
(cd "$dir" && ulimit -v 8388608 && exec nice -n 10 timeout -k 5 600 bash "$S/out/$label.sh") > "$S/out/$label.out" 2>&1; rc=$?
{ echo "$label [$which checks: $blocks] load=$l secs=$(($(date +%s) - t0)) exit=$rc $(tail -n 1 "$S/out/$label.out")"; grep '^FAIL' "$S/out/$label.out" | cut -c1-520 | sed 's/^/    /'; } | tee -a "$log"
