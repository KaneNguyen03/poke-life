#!/usr/bin/env bash
case "$3" in *withheld*) exec <scratch>/clone/scripts/qa/save-log.sh "$@" ;; esac
case "$SL_MODE" in
  nothing0) echo "save-log: nothing changed in $2"; exit 0 ;;
  nothing0-tipfails) touch "$P/fail-tip"; echo "save-log: nothing changed in $2"; exit 0 ;;
  exit1) echo "save-log: push rejected (attempt 1): not a race" >&2; exit 1 ;;
  exit1-tipfails) touch "$P/fail-tip"; echo "save-log: push rejected (attempt 1): not a race" >&2; exit 1 ;;
  other-review) d="$(mktemp -d)"; printf '# Review 999 on #12\n\nanother\n' > "$d/review.md"; <scratch>/clone/scripts/qa/save-log.sh "$d" "$2" "other" > "$P/nested.out" 2>&1; echo "save-log: $2 already exists in qa-logs with other content; logs are never overwritten" >&2; exit 1 ;;
  same-review-exit0) d="$(mktemp -d)"; cp "$1/review.md" "$d/"; <scratch>/clone/scripts/qa/save-log.sh "$d" "$2" "partial" > "$P/nested2.out" 2>&1; echo "save-log: nothing changed in $2"; exit 0 ;;
  exit2|exit3|exit5|exit124) echo "save-log: stand-in exit ${SL_MODE#exit}" >&2; exit "${SL_MODE#exit}" ;;
esac
