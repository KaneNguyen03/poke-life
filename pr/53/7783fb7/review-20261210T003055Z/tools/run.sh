#!/usr/bin/env bash
# run.sh <log> <cmd...>: run one command from the clone, with TMPDIR inside the scratch folder; log load, time, exit, leftovers
S=/tmp/tmp.RxHMPPvMfH
log="$1"; shift
mkdir -p "$(dirname "$log")"
{
  echo "command: $*"
  echo "started: $(date -u +%FT%TZ) load $(cut -d' ' -f1-3 /proc/loadavg)"
} > "$log"
start=$(date +%s.%N)
(cd "$S/clone" && TMPDIR="$S/tmp" "$@") >> "$log" 2>&1 &
pid=$!
echo "pid: $pid" >> "$log"
wait "$pid"; code=$?
end=$(date +%s.%N)
sleep 1
left=""
for p in /proc/[0-9]*; do
  n=${p#/proc/}; [ "$n" = "$$" ] && continue
  if tr '\0' ' ' < "$p/cmdline" 2>/dev/null | grep -qF "$S/tmp"; then left="$left $n"; fi
done
{
  echo "exit code: $code"
  echo "seconds: $(echo "$end - $start" | bc)"
  echo "ended: $(date -u +%FT%TZ) load $(cut -d' ' -f1-3 /proc/loadavg)"
  echo "left running with the scratch tmp in their command line:${left:- none}"
  echo "left in scratch tmp: $(ls -A "$S/tmp" | wc -l)"
} >> "$log"
tail -5 "$log"
exit $code
