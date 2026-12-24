#!/bin/bash
cd <checkout> || exit 1
O=<scratch>
under=0
while :; do
  l=$(cut -d' ' -f1 /proc/loadavg)
  awk -v l=$l 'BEGIN{exit !(l<=6)}' && break
  if awk -v l=$l 'BEGIN{exit !(l<9)}'; then under=$((under+15)); else under=0; fi
  [ $under -ge 480 ] && break
  sleep 15
done
echo "gate passed $(date -u +%FT%TZ) load $(cut -d' ' -f1-3 /proc/loadavg) (under 9 for ${under} s)"
npm run -s db:reset > $O/dbreset-4.txt 2>&1 || { echo "db:reset failed; run 4 not started"; exit 3; }
sh -c 'while :; do :; done' & echo $! > $O/busy3.pid
sh -c 'while :; do :; done' & echo $! > $O/busy4.pid
sleep 5
echo "run 4 start $(date -u +%FT%TZ) load $(cut -d' ' -f1-3 /proc/loadavg)"
start=$(date +%s)
node evals/planted/run.mjs --tier e2e --timeout 180 --out $O/run-4 > $O/run-4.txt 2>&1
echo "run 4 exit $? in $(( $(date +%s) - start )) s, load $(cut -d' ' -f1-3 /proc/loadavg)"
grep -E "^(baseline|CAUGHT|SURVIVED|FAILED_OTHERWISE|STALE|BASELINE_FAILS|TIMED_OUT|PORT_HELD|planted)" $O/run-4.txt | cut -c1-110
for f in busy3 busy4; do p=$(cat $O/$f.pid); kill "$p" && echo "stopped $f pid $p"; done
