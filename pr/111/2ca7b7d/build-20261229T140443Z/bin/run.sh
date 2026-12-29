#!/usr/bin/env bash
# run.sh <name> <scripts dir> <test file> : one paced, bounded run, result line in out/runs.txt
L="$(cd "$(dirname "$0")/.." && pwd)"; name="$1"
n=0; while [ "$(awk '{print ($1 > 10)}' /proc/loadavg)" = 1 ] && [ $n -lt 36 ]; do sleep 10; n=$((n + 1)); done
load="$(cut -d' ' -f1 /proc/loadavg)"; s=$(date +%s); at="$(date -u +%H:%M:%S)"
(ulimit -v 8388608; QA_HERE="$2" QA_REPO="$REPO" GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid nice -n 10 timeout -k 5 "${LIMIT:-600}" bash "$3") > "$L/out/$name.txt" 2>&1; rc=$?
echo "$name start=$at waited=$((n * 10))s load=$load time=$(($(date +%s) - s))s exit=$rc $(tail -n 1 "$L/out/$name.txt") | $(grep -c '^FAIL' "$L/out/$name.txt") FAIL" | tee -a "$L/out/runs.txt"
