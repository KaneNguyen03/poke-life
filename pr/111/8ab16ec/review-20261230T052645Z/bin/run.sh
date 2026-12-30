#!/usr/bin/env bash
# run.sh <name> <scripts/qa dir> <test file> : one bounded run
S=<scratch>; name="$1"; load="$(cut -d' ' -f1 /proc/loadavg)"; s=$(date +%s); at="$(date -u +%H:%M:%S)"
(ulimit -v 8388608; export QA_HERE="$2" QA_REPO="$S/clone" GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid; nice -n 10 timeout -k 5 2400 bash "$3") > "$S/logs/$name.txt" 2>&1; rc=$?
echo "$name start=$at load=$load time=$(($(date +%s) - s))s exit=$rc | $(tail -n 1 "$S/logs/$name.txt") | red: $(grep '^FAIL' "$S/logs/$name.txt" | cut -c1-140 | paste -sd ';')" >> "$S/logs/runs.txt"
