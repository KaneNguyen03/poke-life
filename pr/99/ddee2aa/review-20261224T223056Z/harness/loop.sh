#!/usr/bin/env bash
# Item 9: node --test infra/test/deploy.test.mjs 50 times; runs 16-30 with both cores kept busy by
# two loops of this script, stopped by their pids at the end.
set -u
cd <scratch>/clone || exit 1
out=<scratch>/logs/loop
mkdir -p "$out"
b1= b2=
stop() { [[ -n $b1 ]] && kill "$b1" "$b2" 2>/dev/null; wait "$b1" "$b2" 2>/dev/null; echo "busy loops $b1 $b2 stopped"; b1=; }
trap stop EXIT
for i in $(seq 1 30); do
  if ((i == 16)); then
    bash -c 'while :; do :; done' & b1=$!
    bash -c 'while :; do :; done' & b2=$!
    echo "busy loops started: $b1 $b2"
  fi
  s=$(date +%s.%N)
  node --test infra/test/deploy.test.mjs > "$out/run-$i.txt" 2>&1
  e=$?
  printf 'run %2d exit=%d %s %5.1fs load=%s %s\n' "$i" "$e" "$( ((i > 15)) && echo busy || echo plain)" \
    "$(echo "$(date +%s.%N) - $s" | bc)" "$(cut -d' ' -f1 /proc/loadavg)" "$(grep -E '^ℹ (pass|fail)' "$out/run-$i.txt" | tr '\n' ' ')"
done
stop
trap - EXIT
