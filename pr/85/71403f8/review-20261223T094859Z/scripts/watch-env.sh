#!/usr/bin/env bash
for i in $(seq 1 150); do
  for p in $(pgrep -u ubuntu -f "dist/main.js"); do
    [ "$(readlink /proc/$p/cwd)" = "<scratch>/clone/apps/api" ] || continue
    n=$(tr '\0' '\n' < /proc/$p/environ | grep -c '^ANTHROPIC_API_KEY=')
    e=$(tr '\0' '\n' < /proc/$p/environ | grep -c '^ANTHROPIC_API_KEY=$')
    echo "API process env: ANTHROPIC_API_KEY entries=$n empty=$e"
    exit 0
  done
  sleep 1
done
echo "API process not found"
