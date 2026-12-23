#!/usr/bin/env bash
# usage: swap.sh <outDir or ""> <name>: stop the preview this script started (pid file, then its children by
# parent pid), start one on <outDir>, record its pid.
set -u
C=<scratch>/clone
PIDF=<scratch>/preview.pid
if [ -s "$PIDF" ]; then
  top=$(cat "$PIDF")
  kids=$(ps -o pid= --ppid "$top" | tr -d ' ')
  grand=""; for k in $kids; do grand="$grand $(ps -o pid= --ppid "$k" | tr -d ' ')"; done
  for p in $grand $kids $top; do [ -n "$p" ] && kill "$p" 2>/dev/null && echo "stopped $p"; done
  : > "$PIDF"
  sleep 2
fi
[ "${1-}" = stop ] && exit 0
cd "$C" || exit 1
unset $(env | grep -o '^ANTHROPIC_[A-Za-z0-9_]*')
W=$(node scripts/dev-env.mjs --get POKE_WEB_PORT)
if [ -n "$1" ]; then extra=(--outDir "$1"); else extra=(); fi
nohup npm run preview -w @poke-life/web -- --port "$W" "${extra[@]}" > "<scratch>/live/web-preview-$2.txt" 2>&1 &
echo $! > "$PIDF"
echo "started $! on ${1:-dist}"
for i in $(seq 1 30); do curl -sf -o /dev/null "localhost:$W" && break; sleep 1; done
curl -s "localhost:$W" | grep -oE 'assets/index-[^"]+\.js'
