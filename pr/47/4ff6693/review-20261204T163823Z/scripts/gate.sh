#!/usr/bin/env bash
# usage: gate.sh <logname> <command...>; waits for load <= 4, logs output + exit + duration
name="$1"; shift
<scratch>/waitload.sh >/dev/null
start=$(date +%s)
"$@" > "<scratch>/logs/$name.txt" 2>&1
code=$?
echo "exit $code in $(( $(date +%s) - start ))s (load before: $(cut -d' ' -f1 /proc/loadavg))" >> "<scratch>/logs/$name.txt"
echo "$name: exit $code"
exit $code
