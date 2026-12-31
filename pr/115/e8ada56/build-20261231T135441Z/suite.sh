#!/usr/bin/env bash
set -u
here=$(dirname "$0"); label=$1; n=$2
cd <checkout>
for i in $(seq 1 "$n"); do
  load=$(cut -d' ' -f1 /proc/loadavg); s=$(date +%s)
  nice -n 10 timeout -k 5 900 npm test -w @poke-life/api > "$here/$label-$i.txt" 2>&1; rc=$?
  counts=$(sed 's/\x1b\[[0-9;]*m//g' "$here/$label-$i.txt" | grep -E '^. (tests|pass|fail) [0-9]|^ +(Test Files|Tests) ' | tr -s ' ' | tr '\n' ';')
  printf '%s\t%s\tload=%s\trc=%s\twall=%ss\t%s\n' "$label" "$i" "$load" "$rc" "$(($(date +%s)-s))" "$counts" >> "$here/suite.tsv"
done
echo "$label done" >> "$here/suite.tsv"
