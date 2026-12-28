#!/usr/bin/env bash
set -u
S=<scratch>; T=$S/tools; B=$S/logs/busy-block.txt
w=0; while :; do l=$(cut -d' ' -f1 /proc/loadavg); awk -v l="$l" 'BEGIN { exit !(l <= 10) }' && break; [ "$w" -ge 360 ] && break; sleep 15; w=$((w + 15)); done
printf 'gate load=%s waited=%ss at %s\n' "$l" "$w" "$(date -u +%FT%TZ)" > "$B"
nice -n 10 sh -c 'while :; do :; done' & p1=$!
nice -n 10 sh -c 'while :; do :; done' & p2=$!
printf 'loops pids %s %s started %s\n' "$p1" "$p2" "$(date -u +%FT%TZ)" >> "$B"
t0=$(date +%s)
SKIPGATE=1 DEADLINE=$((t0 + 540)) "$T/driver.sh" "$T/queue-busy.tsv"
kill "$p1" "$p2"; sleep 1
alive=$(ps -o pid= -p "$p1","$p2" | tr -d ' ' | tr '\n' ' ')
printf 'loops stopped %s after %ss, alive after kill: %s\n' "$(date -u +%FT%TZ)" "$(( $(date +%s) - t0 ))" "${alive:-none}" >> "$B"
