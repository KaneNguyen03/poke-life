#!/bin/bash
cd <checkout> || exit 1
for i in 1 2 3 4 5; do
  if [ $i = 4 ]; then
    sh -c 'while :; do :; done' & echo $! > <scratch>/steady/busy1.pid
    sh -c 'while :; do :; done' & echo $! > <scratch>/steady/busy2.pid
    sleep 5
  fi
  echo "run $i start $(date -u +%FT%TZ) load $(cut -d' ' -f1-3 /proc/loadavg)"
  npm run -s db:reset > <scratch>/steady/dbreset-$i.txt 2>&1 || echo "db:reset failed"
  start=$(date +%s)
  node evals/planted/run.mjs --tier e2e --timeout 180 --out <scratch>/steady/run-$i > <scratch>/steady/run-$i.txt 2>&1
  echo "run $i exit $? in $(( $(date +%s) - start )) s, load $(cut -d' ' -f1-3 /proc/loadavg)"
  grep -E "^(baseline|CAUGHT|SURVIVED|FAILED_OTHERWISE|STALE|BASELINE_FAILS|TIMED_OUT|planted)" <scratch>/steady/run-$i.txt | cut -c1-110
done
for f in busy1 busy2; do p=$(cat <scratch>/steady/$f.pid); kill "$p" && echo "stopped $f pid $p"; done
