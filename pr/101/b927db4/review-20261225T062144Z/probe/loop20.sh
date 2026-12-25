#!/usr/bin/env bash
S=<S>
cd "$S/clone"
mkdir -p "$S/out/loop"
busy=()
for i in $(seq 1 20); do
  w=0
  while ! awk -v l="$(cut -d' ' -f1 /proc/loadavg)" 'BEGIN{exit !(l <= 7)}' && ((w < 300)); do sleep 10; w=$((w + 10)); done
  gate="gate waited ${w}s at load $(cut -d' ' -f1 /proc/loadavg)"
  if ((i == 11)); then
    for _ in 1 2; do (exec -a qa101c-busy-loop bash -c 'while :; do :; done') & busy+=($!); done
    echo "busy loops started: ${busy[*]}" >>"$S/out/loop/summary.txt"
  fi
  t0=$SECONDS
  nice -n 10 node --test infra/test/job.test.mjs infra/test/backup.test.mjs infra/test/restore.test.mjs >"$S/out/loop/run-$i.log" 2>&1
  rc=$?
  echo "run $i: exit=$rc $(grep -E '^ℹ (tests|pass|fail) ' "$S/out/loop/run-$i.log" | tr '\n' ' ') secs=$((SECONDS - t0)) end-load=$(cut -d' ' -f1 /proc/loadavg) busy=$([[ ${#busy[@]} -gt 0 ]] && echo yes || echo no) ($gate)" >>"$S/out/loop/summary.txt"
done
kill "${busy[@]}"
wait "${busy[@]}" 2>/dev/null
echo "busy loops stopped: ${busy[*]}; still alive: $(ps -o pid= -p "${busy[0]}","${busy[1]}" | wc -l)" >>"$S/out/loop/summary.txt"
echo done >>"$S/out/loop/summary.txt"
