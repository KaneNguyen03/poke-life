#!/usr/bin/env bash
# stamp.sh: the changed and new checks once, each line with the time it was printed
S="$(cd "$(dirname "$0")/.." && pwd)"; cut -d' ' -f1-3 /proc/loadavg
(ulimit -v 8388608; exec nice -n 10 timeout -k 5 600 bash "$S/out/t30.sh") 2>&1 | while IFS= read -r l; do echo "$(date +%s.%N | cut -c1-14) $l"; done
