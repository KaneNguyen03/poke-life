#!/usr/bin/env bash
# thirty.sh: the changed and new checks alone, 30 times, then the whole file 3 times
S="$(cd "$(dirname "$0")/.." && pwd)"; cd "$S"
[ -e logs/q1.done ] || tail --pid="$1" -f /dev/null
for n in $(seq -w 1 30); do LOG=thirty probe/run.sh "t$n" new.test.sh "$S/repo/scripts/qa" race,new4,new5; done
cp new.test.sh repo/scripts/qa/qa.test.sh
for n in 1 2 3; do
  for i in $(seq 12); do l=$(cut -d' ' -f1 /proc/loadavg); awk -v l=$l 'BEGIN{exit !(l<=15)}' && break; sleep 30; done
  t0=$(date +%s); (ulimit -v 8388608; cd repo && exec nice -n 10 timeout -k 5 7200 bash scripts/qa/qa.test.sh) > "logs/whole$n.txt" 2>&1; rc=$?
  { echo "whole$n load=$l secs=$(($(date +%s) - t0)) exit=$rc $(tail -n 1 logs/whole$n.txt)"; grep '^FAIL' logs/whole$n.txt | cut -c1-600; } >> logs/whole.txt
done
date -u > logs/thirty.done
