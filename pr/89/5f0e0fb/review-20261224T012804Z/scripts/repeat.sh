#!/usr/bin/env bash
# 20 runs of the changed spec file in a row; runs 11-20 with two busy loops of our own,
# stopped by their exact pids after each run. Summary in logs/30-repeat-summary.txt.
S=<scratch>
out="$S/logs/30-repeat"
mkdir -p "$out"
sum="$S/logs/30-repeat-summary.txt"
cd "$S/clone" || exit 9
echo "run exit seconds early_press_test test1 load_at_start busy_pids" > "$sum"
gate() {
  local start waited l
  start=$(date +%s)
  while :; do
    l=$(cut -d' ' -f1 /proc/loadavg)
    waited=$(( $(date +%s) - start ))
    awk "BEGIN{exit !($l <= 6)}" && return 0
    if [ $waited -ge 480 ] && awk "BEGIN{exit !($l < 9)}"; then echo "note: run $1 started at load $l after ${waited}s" >> "$sum"; return 0; fi
    if [ $waited -ge 960 ]; then echo "note: run $1 started at load $l after ${waited}s (forced)" >> "$sum"; return 0; fi
    sleep 15
  done
}
for i in $(seq 1 20); do
  gate "$i"
  load=$(cut -d' ' -f1 /proc/loadavg)
  pids=""
  if [ "$i" -gt 10 ]; then
    bash -c 'while :; do :; done' & p1=$!
    bash -c 'while :; do :; done' & p2=$!
    pids="$p1,$p2"
  fi
  s=$(date +%s.%N)
  "$S/scripts/noai" npx playwright test e2e/ai-suggest.spec.ts > "$out/run-$i.log" 2>&1
  rc=$?
  e=$(date +%s.%N)
  if [ -n "$pids" ]; then kill "$p1" "$p2"; wait "$p1" "$p2" 2>/dev/null; fi
  t=$(grep -E 'ai-suggest.spec.ts:389' "$out/run-$i.log" | grep -oE '\([0-9.]+m?s\)$' | tail -1)
  t1=$(grep -E 'ai-suggest.spec.ts:99' "$out/run-$i.log" | grep -oE '\([0-9.]+m?s\)$' | tail -1)
  echo "$i $rc $(awk "BEGIN{printf \"%.1f\", $e-$s}") ${t:-none} ${t1:-none} $load ${pids:--}" >> "$sum"
done
echo "end" >> "$sum"
