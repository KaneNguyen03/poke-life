#!/usr/bin/env bash
set -u
base=""
prev=""
args=()
for a in "$@"; do
  if [ "$prev" = "-v" ] && [[ "$a" == *:/eval ]]; then base="${a%:/eval}"; fi
  args+=("$a")
  prev="$a"
  if [[ "$a" == node:26-bookworm@sha256:* ]]; then break; fi
done
printf '%s\n' "$@" > "$STUB_LOG/args.txt"
cp "$STUB_DIR/probe.sh" "$base/probe.sh"
exec <scratch>/clone/scripts/docker.sh "${args[@]}" bash /eval/probe.sh
