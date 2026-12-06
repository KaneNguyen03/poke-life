#!/usr/bin/env bash
# usage: run-step.sh <log-name> <command...>  (runs in the clone, waits while load1 > 4)
set -u
log="/tmp/tmp.2fctDPteU0/logs/$1"; shift
cd /tmp/tmp.2fctDPteU0/clone || exit 99
while :; do
  load=$(cut -d' ' -f1 /proc/loadavg)
  awk -v l="$load" 'BEGIN{exit !(l>4)}' || break
  echo "waiting: load $load" >&2; sleep 20
done
{
  echo "\$ $*"; echo "start $(date -u +%FT%TZ) load $(cut -d' ' -f1-3 /proc/loadavg) head $(git rev-parse HEAD)"
  "$@"; code=$?
  echo "end $(date -u +%FT%TZ) exit $code"
} > "$log" 2>&1
tail -1 "$log"
