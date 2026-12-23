#!/usr/bin/env bash
# usage: step.sh <logname> <command...>  (runs in the clone, without ANTHROPIC_* vars, after the load rule)
set -u
name="$1"; shift
log="<scratch>/logs/$name.log"
load() { cut -d' ' -f1 /proc/loadavg; }
waited=0
while awk -v l="$(load)" 'BEGIN{exit !(l>6)}' && [ $waited -lt 480 ]; do sleep 20; waited=$((waited+20)); done
note=""
if awk -v l="$(load)" 'BEGIN{exit !(l>6)}'; then
  note="load above 6 for 8 min"
  w2=0
  while awk -v l="$(load)" 'BEGIN{exit !(l>=9)}' && [ $w2 -lt 480 ]; do sleep 20; w2=$((w2+20)); done
  waited=$((waited+w2))
fi
cd <scratch>/clone || exit 99
unset $(env | grep -o '^ANTHROPIC_[A-Za-z0-9_]*')
start=$(date +%s)
{ echo "\$ $*"; echo "load at start: $(cat /proc/loadavg) (waited ${waited}s) $note"; } > "$log"
"$@" >> "$log" 2>&1
code=$?
echo "exit $code in $(( $(date +%s) - start ))s" >> "$log"
echo "$name: exit $code in $(( $(date +%s) - start ))s; $(sed -n 2p "$log")"
exit $code
