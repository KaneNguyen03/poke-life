#!/usr/bin/env bash
set -u
domain="$1"; file="$2"; out="$3"; n="$4"
cd "$domain" || exit 2
: > "$out/counts.txt"; : > "$out/exits.txt"
for i in $(seq 1 "$n"); do
  before=$(wc -l < "$out/counts.txt")
  REPAIR_COUNTS="$out/counts.txt" nice -n 10 ../../node_modules/.bin/vitest run "$file" --reporter=dot > "$out/last.log" 2>&1
  code=$?
  after=$(wc -l < "$out/counts.txt")
  [ "$after" -gt "$before" ] || echo "none" >> "$out/counts.txt"
  echo "$i $code" >> "$out/exits.txt"
  [ "$code" = 0 ] || cp "$out/last.log" "$out/fail-$i.log"
done
echo done >> "$out/exits.txt"
