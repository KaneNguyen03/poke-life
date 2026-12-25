#!/usr/bin/env bash
set -uo pipefail
S=<scratch>
log=$S/logs/runner-p100.log
cd $S/clone || exit 1
rm -rf apps/web/dist && cp -r $S/dist-head apps/web/dist
for i in 1 2 3 4 5; do
  deadline=$(( $(date +%s) + 360 ))
  until awk -v l="$(cut -d' ' -f1 /proc/loadavg)" 'BEGIN{exit !(l<=7)}' || [ "$(date +%s)" -ge "$deadline" ]; do sleep 20; done
  npm run db:reset >$S/logs/db-reset-runner-$i.log 2>&1
  echo "== run $i ($(date -u +%T), load $(cut -d' ' -f1-3 /proc/loadavg), db reset exit $?)" >>"$log"
  node evals/planted/run.mjs --tier e2e --only p100-lang-set-after-first-paint >$S/logs/runner-$i.out 2>&1
  code=$?
  grep -E '^(baseline|CAUGHT|SURVIVED|FAILED_OTHERWISE|BASELINE_FAILS|TIMED_OUT|PORT_HELD|STALE)|^planted defects' $S/logs/runner-$i.out | cut -c1-230 | sed 's/^/   /' >>"$log"
  echo "   exit $code, load at end $(cut -d' ' -f1-3 /proc/loadavg)" >>"$log"
done
git status --short >>"$log"
echo "runner done" >>"$log"
