#!/usr/bin/env bash
S=$S
while read -r label runner qahere prefix nl how; do
  [ -e "$S/stop" ] && { echo "stopped before $label" >> "$S/log.txt"; exit 0; }
  [ "$prefix" = - ] && prefix=
  "$S/bin/run.sh" "$label" "$runner" "$qahere" "$prefix" "$nl" "$how"
done < "$1"
echo "queue $1 done" >> "$S/log.txt"
