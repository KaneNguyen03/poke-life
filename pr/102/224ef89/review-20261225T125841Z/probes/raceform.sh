#!/usr/bin/env bash
set -euo pipefail
line="error: cannot lock ref 'refs/heads/qa-logs': is at 1111111111111111111111111111111111111111 but expected 0000000000000000000000000000000000000000"
for size in 300 5000 20000 70000 140000; do
  err="$line"$'\n'"$(head -c $((size > ${#line} ? size - ${#line} : 1)) /dev/zero | tr '\0' 'x')"
  pipe=0; here=0
  for i in $(seq 300); do
    if ! printf '%s' "$err" | grep -qiE 'fetch first|non-fast-forward|cannot lock ref'; then pipe=$((pipe + 1)); fi
    if ! grep -qiE 'fetch first|non-fast-forward|cannot lock ref' <<<"$err"; then here=$((here + 1)); fi
  done
  echo "error text of ${#err} bytes: read as 'not a race' by main's pipe $pipe/300 times, by the head's here-string $here/300 times"
done
nul="$(printf "x\0 cannot lock ref" 2>/dev/null)"; grep -qiE 'cannot lock ref' <<<"$nul" && echo "an error text with a NUL byte (dropped by command substitution, with a warning): still read as a race"
