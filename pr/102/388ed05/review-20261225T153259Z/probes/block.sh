#!/usr/bin/env bash
# block.sh: the re-review's paced runs, one at a time; each starts at a 1-minute load of 7 or less, or after 6 minutes.
set -uo pipefail
S=<scratch>; L=$S/logs/07-runs; mkdir -p $L; sum=$L/summary.txt
gate() { local w=0; while [ "$w" -lt 360 ]; do awk '{exit !($1 <= 7)}' /proc/loadavg && break; sleep 10; w=$((w + 10)); done; echo "$w"; }
sampler() { while :; do cut -d' ' -f1 /proc/loadavg >> "$1"; sleep 5; done; }
one() { # one <name> <busy:0|1> <cmd...>
  local name="$1" busy="$2"; shift 2; local waited ld rc t0 t1 smp b1= b2=
  waited=$(gate)
  if [ "$busy" = 1 ]; then
    nice -n 10 bash -c 'while :; do :; done' & b1=$!; nice -n 10 bash -c 'while :; do :; done' & b2=$!
    echo "$b1 $b2" >> "$L/busy.pids"; trap 'kill "$b1" "$b2" 2>/dev/null' EXIT
  fi
  ld=$(cut -d' ' -f1-3 /proc/loadavg)
  : > "$L/$name.load"; sampler "$L/$name.load" & smp=$!
  t0=$(date +%s); "$@" > "$L/$name.txt" 2>&1; rc=$?; t1=$(date +%s)
  kill "$smp"; wait "$smp" 2>/dev/null
  if [ "$busy" = 1 ]; then kill "$b1" "$b2"; wait "$b1" "$b2" 2>/dev/null; trap - EXIT; fi
  printf '%s: start %s UTC after waiting %s s, load at start %s%s; exit %s in %s s; peak 1-min load %s; %s; %s\n' "$name" "$(date -u -d @"$t0" +%H:%M:%S)" "$waited" "$ld" \
    "$([ "$busy" = 1 ] && echo " (busy loops $b1 $b2, stopped: $(ps -o pid= -p "$b1","$b2" >/dev/null && echo NO || echo yes))")" "$rc" "$((t1 - t0))" \
    "$(sort -g "$L/$name.load" | tail -n 1)" "$(grep -E 'self-test: [0-9]+/[0-9]+ passed' "$L/$name.txt" | tail -n 1)" "$(cat "$L/$name-keep/margin.txt" 2>/dev/null)" >> "$sum"
  grep '^FAIL' "$L/$name.txt" | cut -c1-300 | sed 's/^/    /' >> "$sum"
}
focus() { mkdir -p "$L/$1-keep"; env -u GH_TOKEN -u GITHUB_TOKEN RACING_KEEP="$L/$1-keep" QA_HERE=$S/head-qa/scripts/qa QA_REPO=$S/clone nice -n 10 bash $S/probes/focus.test.sh; }
thirty() { mkdir -p "$L/$1-outs"; env -u GH_TOKEN -u GITHUB_TOKEN FOCUS=thirty THIRTY_KEEP="$L/$1-outs" QA_HERE=$S/head-qa/scripts/qa QA_REPO=$S/clone nice -n 10 bash $S/probes/focus.test.sh; }
full() { (cd $S/clone && env -u ANTHROPIC_API_KEY -u ANTHROPIC_AUTH_TOKEN -u ANTHROPIC_CUSTOM_HEADERS -u GH_TOKEN -u GITHUB_TOKEN GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid nice -n 10 bash scripts/qa/qa.test.sh); }
for i in 1 2 3 4 5; do one "focus-$i" 0 focus "focus-$i"; done
for i in 6 7 8 9 10; do one "focus-$i-busy" 1 focus "focus-$i-busy"; done
one full-1 0 full; one full-2 0 full
for i in 1 2 3; do one "thirty-$i" 0 thirty "thirty-$i"; done
echo "done at $(date -u +%H:%M:%S) UTC" >> "$sum"
