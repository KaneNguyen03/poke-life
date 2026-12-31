#!/usr/bin/env bash
# try.sh <main|head checks> <blocks> <log> <wrong change>...
S=<scratch>/work; which=$1 blocks=$2 log=$3; shift 3
for m in "$@"; do
  d="$S/mclone/m/$m"; [ -e "$d" ] || python3 -I "$S/probe/wrong.py" "$S/mclone/scripts/qa" "$d" "$m" || { echo "$m: NOT MADE" | tee -a "$log"; continue; }
  bash -n "$d/save-log.sh" && bash -n "$d/run-log.sh" && bash -n "$d/rebuild-run-logs.sh" || echo "$m: SYNTAX" | tee -a "$log"
  bash "$S/probe/go.sh" "$which-$m-${blocks//,/-}" "$which" "$d" "$blocks" "$log"
done
