#!/usr/bin/env bash
# usage: loop.sh <block> <case> <mode patched|clean> <n> ; appends to logs/runs.tsv
set -uo pipefail
S=<scratch>; C=$S/clone; block=$1 id=$2 mode=$3 n=$4
cf=$C/evals/planted/cases/$id/case.json; pf=$C/evals/planted/cases/$id/defect.patch
cmd=$(node -p "require('$cf').check.command")
mkdir -p $S/logs/runs/$id
cd $C || exit 9
[[ -z $(git status --porcelain) ]] || { echo "dirty clone" >&2; exit 9; }
if [[ $mode == patched ]]; then git apply "$pf" || exit 9; trap 'git -C '"$C"' apply -R '"$pf"'' EXIT; fi
for ((i = 1; i <= n; i++)); do
  load=$(cut -d' ' -f1 /proc/loadavg); t0=$(date +%s.%N); at=$(date -u +%H:%M:%S)
  o=$S/logs/runs/$id/$block-$mode-$i.txt
  nice -n 10 bash -c "$cmd" >"$o" 2>&1; rc=$?
  secs=$(echo "$(date +%s.%N) - $t0" | bc)
  j=$(node $S/tools/judge.mjs "$cf" "$o")
  printf '%s\t%s\t%s\t%s\t%s\t%s\tload=%s\trc=%s\t%.1fs\t%s\n' "$at" "$block" "$id" "$mode" "$i" "$(git status --porcelain | wc -l)" "$load" "$rc" "$secs" "$j" >> $S/logs/runs.tsv
done
