#!/usr/bin/env bash
# run.sh <label> <test-file> <scripts-dir> <blocks>
S="$(cd "$(dirname "$0")/.." && pwd)"
python3 -I "$S/probe/slice.py" "$2" "$3" "$S/out/$1.sh" "$4" || exit 1
for i in $(seq 12); do l=$(cut -d' ' -f1 /proc/loadavg); awk -v l=$l 'BEGIN{exit !(l<=15)}' && break; sleep 30; done
t0=$(date +%s)
(ulimit -v 8388608; exec nice -n 10 timeout -k 5 600 bash "$S/out/$1.sh") > "$S/out/$1.out" 2>&1; rc=$?
{ echo "$1 [$4] load=$l secs=$(($(date +%s) - t0)) exit=$rc $(tail -n 1 "$S/out/$1.out")"; grep '^FAIL' "$S/out/$1.out" | cut -c1-600 | sed 's/^/    /'; } | tee -a "$S/logs/${LOG:-runs}.txt"
