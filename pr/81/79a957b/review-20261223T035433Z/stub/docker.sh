#!/usr/bin/env bash
set -u
base=""
prev=""
for a in "$@"; do
  if [ "$prev" = "-v" ] && [[ "$a" == *:/eval ]]; then base="${a%:/eval}"; fi
  prev="$a"
done
printf '%s\n' "$@" > "$STUB_LOG/args.txt"
[ -n "$base" ] || { echo "stub: no /eval mount" >&2; exit 99; }
exec bash "$STUB_DIR/session.sh" "$base"
