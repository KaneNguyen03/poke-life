#!/usr/bin/env bash
# race-pr.sh <P> <Q> <bytes> <first pr> <prs>: two archive-pr.sh over the same PR (3 reviews each) at once.
P="$1"; Q="$2"; export BYTES="$3"; first="$4"; n="$5"
source <scratch>/p2/harness.sh
for ((k = 0; k < n; k++)); do
  pr=$((first + k))
  for j in 1 2 3; do id=$((pr * 10 + j)); review "$pr" "$id" "$(date -u -d "2026-12-02T00:00:00Z + $id seconds" +%Y-%m-%dT%H:%M:%SZ)"; done
  ( ulimit -v 8388608; run timeout -k 5 600 "$Q/archive-pr.sh" "$pr" > "$P/p-$pr-a" 2>&1; echo $? > "$P/p-$pr-a.rc" ) &
  a=$!
  ( ulimit -v 8388608; run timeout -k 5 600 "$Q/archive-pr.sh" "$pr" > "$P/p-$pr-b" 2>&1; echo $? > "$P/p-$pr-b.rc" ) &
  b=$!
  wait "$a" "$b"
  held="$(git -C "$P/arch.git" ls-tree --name-only "qa-logs:pr/$pr/1234567" 2>/dev/null | wc -l)"
  printf '%s\t%s\t%s\t%s\t%s\theld %s of 3\n' "$pr" "$(cat "$P/p-$pr-a.rc")" "$(grep '^archive-pr:' "$P/p-$pr-a")" "$(cat "$P/p-$pr-b.rc")" "$(grep '^archive-pr:' "$P/p-$pr-b")" "$held" >> "$P/race-pr-$BYTES.tsv"
done
