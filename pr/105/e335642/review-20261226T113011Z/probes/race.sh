#!/usr/bin/env bash
# race.sh <P> <Q> <bytes: same|other> <pairs> <first id>: two archive-review.sh of one review at once, <pairs> times.
P="$1"; Q="$2"; export BYTES="$3"; n="$4"; first="$5"
source <scratch>/p2/harness.sh
tsv="$P/race-$BYTES.tsv"
for ((i = 0; i < n; i++)); do
  id=$((first + i))
  at="$(date -u -d "2026-12-01T00:00:00Z + $id seconds" +%Y-%m-%dT%H:%M:%SZ)"
  review 12 "$id" "$at"
  dest="pr/12/1234567/review-$(date -u -d "$at" +%Y%m%dT%H%M%SZ)"
  ( ulimit -v 8388608; run timeout -k 5 600 "$Q/archive-review.sh" 12 "$id" > "$P/o-$id-a" 2>&1; echo $? > "$P/o-$id-a.rc" ) &
  a=$!
  ( ulimit -v 8388608; run timeout -k 5 600 "$Q/archive-review.sh" 12 "$id" > "$P/o-$id-b" 2>&1; echo $? > "$P/o-$id-b.rc" ) &
  b=$!
  wait "$a" "$b"
  cls() {
    local f="$1" c=""
    grep -q '^saved:' "$f" && c+="saved,"
    grep -q 'is archived already' "$f" && c+="url-again,"
    grep -q 'nothing changed' "$f" && c+="nothing-changed,"
    grep -q 'byte for byte' "$f" && c+="byte-for-byte,"
    grep -q 'other content' "$f" && c+="other-content,"
    grep -q 'push rejected' "$f" && c+="push-rejected($(grep -c 'push rejected' "$f")),"
    grep -q 'holds another review' "$f" && c+="another-review,"
    grep -q 'ended without saving' "$f" && c+="ended-without-saving,"
    grep -qE 'error:|fatal:' "$f" && c+="git-error,"
    echo "${c%,}"
  }
  held="$(git -C "$P/arch.git" cat-file -e "qa-logs:$dest/review.md" 2>/dev/null && echo held || echo none)"
  commits="$(git -C "$P/arch.git" log --format=%h qa-logs -- "$dest" 2>/dev/null | wc -l)"
  logb="$(git -C "$P/arch.git" show "qa-logs:$dest/run-41.log" 2>/dev/null | cut -c1-40)"
  printf '%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\n' "$id" "$(cat "$P/o-$id-a.rc")" "$(cls "$P/o-$id-a")" "$(cat "$P/o-$id-b.rc")" "$(cls "$P/o-$id-b")" "$held" "$commits" "$logb" >> "$tsv"
done
