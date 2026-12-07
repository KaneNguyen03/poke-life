#!/usr/bin/env bash
set -u
log="/tmp/tmp.Ua3wcltSDp/logs/$1"; shift
cd /tmp/tmp.Ua3wcltSDp/clone || exit 99
while awk -v l="$(cut -d' ' -f1 /proc/loadavg)" 'BEGIN{exit !(l>4)}'; do echo "waiting: load $(cut -d' ' -f1 /proc/loadavg)" >&2; sleep 20; done
{
  echo "\$ $*"; echo "start $(date -u +%FT%TZ) load $(cut -d' ' -f1-3 /proc/loadavg) head $(git rev-parse HEAD)"
  "$@"; code=$?
  echo "end $(date -u +%FT%TZ) exit $code"
} > "$log" 2>&1
tail -1 "$log"
