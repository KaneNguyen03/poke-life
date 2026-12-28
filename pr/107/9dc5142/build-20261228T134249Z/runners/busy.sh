#!/usr/bin/env bash
S=$S
W=$W
echo $$ > "$S/driver.pid"
g="$("$S/bin/gate.sh")"
start=$(date +%s)
end=$((start + 590))
nice -n 10 sh -c 'while :; do :; done' & b1=$!
nice -n 10 sh -c 'while :; do :; done' & b2=$!
echo "busy block start=$(date -u +%T) gate_load=${g% *} waited=${g#* }s loops=$b1,$b2" >> "$S/log.txt"
stop_loops() { kill "$b1" "$b2" 2>/dev/null; wait "$b1" "$b2" 2>/dev/null; echo "busy loops $b1,$b2 stopped at $(date -u +%T)" >> "$S/log.txt"; }
trap stop_loops EXIT
one() {
  local label="$1" runner="$2" qahere="$3" left=$((end - $(date +%s)))
  local l0 t0 t1 rc out="$S/out/$label.txt"
  l0=$(cut -d' ' -f1 /proc/loadavg); t0=$(date +%s%3N)
  QA_HERE="$qahere" QA_REPO="$W" timeout -k 5 "$left" nice -n 10 bash "$runner" > "$out" 2>&1; rc=$?
  t1=$(date +%s%3N)
  echo "$label rc=$rc how=busy2 nice=10 load=$l0 took=$((t1 - t0))ms end_load=$(cut -d' ' -f1 /proc/loadavg) | $(grep -E '^(FAIL|measure|record|tries|qa scripts)' "$out" | tr '\n' ' ')" >> "$S/log.txt"
}
n=0; while [ "$n" -lt 20 ] && [ $((end - $(date +%s))) -gt 60 ]; do n=$((n + 1)); one "busy-new-$n" "$S/bin/newmin.sh" "$W/scripts/qa"; [ "$n" -ge 10 ] && break; done
o=0; while [ "$o" -lt 20 ] && [ $((end - $(date +%s))) -gt 30 ]; do o=$((o + 1)); one "busy-old-$o" "$S/bin/oldmin.sh" "$S/main/scripts/qa"; done
echo "busy block end=$(date -u +%T) new=$n old=$o" >> "$S/log.txt"
