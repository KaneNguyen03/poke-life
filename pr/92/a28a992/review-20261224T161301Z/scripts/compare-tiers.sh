#!/bin/bash
S=<scratch>
cd $S/clone || exit 1
gate() {
  local start=$(date +%s)
  while :; do
    local l=$(cut -d' ' -f1 /proc/loadavg) waited=$(( $(date +%s) - start ))
    awk -v l=$l 'BEGIN{exit !(l<=6)}' && break
    [ $waited -ge 480 ] && awk -v l=$l 'BEGIN{exit !(l<9)}' && break
    sleep 20
  done
  echo "$(date -u +%H:%M:%S) load $(cut -d' ' -f1-3 /proc/loadavg) start $1" >> $S/logs/compare-gate.log
}
for tier in v1 db pr; do
  for who in head main; do
    gate "$tier-$who"
    if [ $who = head ]; then r=evals/planted/run.mjs; else r=$S/main-planted/evals/planted/run.mjs; fi
    s=$(date +%s)
    $S/bin/noai node $r --root $S/clone --cases $S/clone/evals/planted/cases --tier $tier --out $S/out/$tier-$who > $S/logs/$tier-$who.log 2>&1
    echo "$tier-$who exit $? $(( $(date +%s) - s )) s" >> $S/logs/compare-gate.log
  done
done
echo done >> $S/logs/compare-gate.log
