#!/usr/bin/env bash
# block.sh <1|2>: item 6 runs, one at a time, each started at a 1-minute load of 6 or less or after 4 minutes.
set -uo pipefail
S=<scratch>; L=$S/logs/12-runs; mkdir -p $L; blk="$1"; sum=$L/summary.txt
gate() { local w=0; while [ "$w" -lt 240 ]; do awk '{exit !($1 <= 6)}' /proc/loadavg && break; sleep 10; w=$((w + 10)); done; echo "$w"; }
sampler() { while :; do cut -d' ' -f1 /proc/loadavg >> "$1"; sleep 5; done; }
one() { # one <name> <cmd...>
  local name="$1"; shift; local waited ld rc t0 t1 smp
  waited=$(gate); ld=$(cut -d' ' -f1-3 /proc/loadavg)
  : > "$L/$name.load"; sampler "$L/$name.load" & smp=$!
  t0=$(date +%s); "$@" > "$L/$name.txt" 2>&1; rc=$?; t1=$(date +%s)
  kill "$smp"; wait "$smp" 2>/dev/null
  printf '%s %s: start %s UTC after waiting %s s, load at start %s; exit %s in %s s; peak 1-min load %s; %s\n' "$blk" "$name" "$(date -u -d @"$t0" +%H:%M:%S)" "$waited" "$ld" "$rc" "$((t1 - t0))" \
    "$(sort -g "$L/$name.load" | tail -n 1)" "$(grep -E 'self-test: [0-9]+/[0-9]+ passed' "$L/$name.txt" | tail -n 1)" >> "$sum"
  grep '^FAIL' "$L/$name.txt" | cut -c1-300 | sed 's/^/    /' >> "$sum"
}
full() { (cd $S/clone && env -u ANTHROPIC_API_KEY -u ANTHROPIC_AUTH_TOKEN -u ANTHROPIC_CUSTOM_HEADERS -u GH_TOKEN -u GITHUB_TOKEN GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid nice -n 10 bash scripts/qa/qa.test.sh); }
thirty() { mkdir -p "$L/$1-outs"; env -u GH_TOKEN -u GITHUB_TOKEN FOCUS=thirty THIRTY_KEEP="$L/$1-outs" QA_HERE="$2" QA_REPO=$S/clone nice -n 10 bash $S/probes/focus.test.sh; }
if [ "$blk" = 1 ]; then
  one full-1 full; one full-2 full
  for i in 1 2 3 4 5; do one "thirty-$i" thirty "thirty-$i" $S/clone/scripts/qa; done
  one thirty-K2-mutant thirty thirty-K2-mutant $S/mut/K2-window-never-doubles/scripts/qa
else
  nice -n 10 bash -c 'while :; do :; done' & b1=$!; nice -n 10 bash -c 'while :; do :; done' & b2=$!
  echo "$b1 $b2" > "$L/busy.pids"; trap 'kill "$b1" "$b2" 2>/dev/null' EXIT
  echo "$blk busy loops started: pids $b1 $b2 at $(date -u +%H:%M:%S) UTC" >> "$sum"
  one full-3-busy full; one full-4-busy full
  for i in 6 7 8 9 10; do one "thirty-$i-busy" thirty "thirty-$i-busy" $S/clone/scripts/qa; done
  kill "$b1" "$b2"; wait "$b1" "$b2" 2>/dev/null
  echo "$blk busy loops stopped: pids $b1 $b2 at $(date -u +%H:%M:%S) UTC; still running: $(ps -o pid= -p "$b1","$b2" | tr -d ' \n' || true)" >> "$sum"
fi
echo "$blk block done at $(date -u +%H:%M:%S) UTC" >> "$sum"
