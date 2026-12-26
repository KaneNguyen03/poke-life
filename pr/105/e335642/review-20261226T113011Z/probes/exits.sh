#!/usr/bin/env bash
# exits.sh: every exit archive-review.sh can end with, directly and through archive-pr.sh.
P=<scratch>/p2/exits; Q=$P/q
source <scratch>/p2/harness.sh
k=0
for mode in nothing0 nothing0-tipfails exit1 exit1-tipfails other-review same-review-exit0 exit2 exit3 exit5 exit124; do
  k=$((k + 1)); pr=$((40 + k)); id=$((pr * 10 + 1))
  review "$pr" "$id" "$(date -u -d "2026-12-03T00:00:00Z + $id seconds" +%Y-%m-%dT%H:%M:%SZ)"
  rm -f "$P/fail-tip"
  rc=0; ( ulimit -v 8388608; SL_MODE=$mode run timeout -k 5 300 "$Q/archive-review.sh" "$pr" "$id" ) > "$P/ar-$mode" 2>&1 || rc=$?
  dest="$(grep -oE 'pr/[0-9]+/1234567/review-[0-9TZ]+' "$P/ar-$mode" | head -n 1)"
  # through archive-pr.sh: a fresh review of a fresh PR in the same mode
  pr2=$((pr + 100)); id2=$((pr2 * 10 + 1))
  review "$pr2" "$id2" "$(date -u -d "2026-12-04T00:00:00Z + $id2 seconds" +%Y-%m-%dT%H:%M:%SZ)"
  rm -f "$P/fail-tip"
  rc2=0; ( ulimit -v 8388608; SL_MODE=$mode run timeout -k 5 300 "$Q/archive-pr.sh" "$pr2" ) > "$P/ap-$mode" 2>&1 || rc2=$?
  {
    echo "### mode $mode"
    echo "archive-review.sh exit $rc:"; sed 's/^/    /' "$P/ar-$mode" | cut -c1-240
    echo "archive-pr.sh exit $rc2:"; sed 's/^/    /' "$P/ap-$mode" | cut -c1-300
    echo "qa-logs holds pr/$pr2: $(git -C "$P/arch.git" ls-tree -r --name-only "qa-logs:pr/$pr2" 2>/dev/null | tr '\n' ' ')"
  } >> "$P/exits.txt"
done
