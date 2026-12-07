#!/usr/bin/env bash
set -uo pipefail
while :; do
  one="$(cut -d' ' -f1 /proc/loadavg)"
  awk -v l="$one" 'BEGIN{exit !(l<=4)}' && break
  echo "gate: $(date -u +%T) load $one > 4, waiting" >&2
  sleep 20
done
echo "gate: $(date -u +%T) load $(cut -d' ' -f1 /proc/loadavg), running: $*" >&2
"$@"
