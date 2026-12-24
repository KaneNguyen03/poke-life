#!/bin/bash
cd <checkout> || exit 1
O=<scratch>; mkdir -p $O
for i in 1 2 3; do
  if [ $i = 3 ]; then
    sh -c 'while :; do :; done' & echo $! > $O/busy1.pid
    sh -c 'while :; do :; done' & echo $! > $O/busy2.pid
    sleep 5
  fi
  echo "run $i start $(date -u +%FT%TZ) load $(cut -d' ' -f1-3 /proc/loadavg)"
  npm run -s db:reset > $O/dbreset-$i.txt 2>&1 || echo "db:reset failed"
  start=$(date +%s)
  node evals/planted/run.mjs --tier e2e --timeout 180 --out $O/run-$i > $O/run-$i.txt 2>&1
  echo "run $i exit $? in $(( $(date +%s) - start )) s, load $(cut -d' ' -f1-3 /proc/loadavg)"
  grep -E "^(baseline|CAUGHT|SURVIVED|FAILED_OTHERWISE|STALE|BASELINE_FAILS|TIMED_OUT|PORT_HELD|planted)" $O/run-$i.txt | cut -c1-110
done
for f in busy1 busy2; do p=$(cat $O/busy1.pid 2>/dev/null); [ $f = busy2 ] && p=$(cat $O/busy2.pid); kill "$p" && echo "stopped $f pid $p"; done
