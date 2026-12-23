#!/usr/bin/env bash
# usage: swap.sh <outDir or ""> <logname>: stop my preview (pids whose cwd is in my clone), start one on <outDir>
set -u
C=<scratch>/clone
for pid in $(ps -eo pid,cmd | grep -E "vite preview|npm run preview" | grep -v grep | awk '{print $1}'); do
  [ "$(readlink /proc/$pid/cwd 2>/dev/null | cut -c1-25)" = "<scratch>/clone" ] && kill "$pid" && echo "stopped $pid"
done
sleep 2
cd "$C" || exit 1
unset $(env | grep -o '^ANTHROPIC_[A-Za-z0-9_]*')
W=$(node scripts/dev-env.mjs --get POKE_WEB_PORT)
if [ -n "$1" ]; then extra=(--outDir "$1"); else extra=(); fi
nohup npm run preview -w @poke-life/web -- --port "$W" "${extra[@]}" > "<live>/web-preview-$2.txt" 2>&1 &
echo "started $! on ${1:-dist}"
for i in $(seq 1 30); do curl -sf -o /dev/null "localhost:$W" && break; sleep 1; done
curl -s "localhost:$W" | grep -oE 'assets/index-[^"]+\.js'
