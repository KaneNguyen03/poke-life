#!/usr/bin/env bash
printf '%s %s\n' "$(date -u +%H:%M:%S.%N | cut -c1-12)" "$*" >> "$GHW_CALLS"
if [ "$1" = api ]; then
  for a in "$@"; do
    case "$a" in
      repos/*/git/trees/qa-logs*|repos/*/commits/qa-logs|repos/*/contents/*) echo "gh wrapper: hidden read $a" >&2; exit 1 ;;
    esac
  done
fi
exec /usr/bin/gh "$@"
