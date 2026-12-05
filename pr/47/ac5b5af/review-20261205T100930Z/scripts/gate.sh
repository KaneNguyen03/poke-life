#!/usr/bin/env bash
name="$1"; shift
<scratch>/waitload.sh >/dev/null
start=$(date +%s)
"$@" > "<scratch>/logs/$name.txt" 2>&1
code=$?
echo "exit $code in $(( $(date +%s) - start ))s" >> "<scratch>/logs/$name.txt"
echo "$name: exit $code"
exit $code
