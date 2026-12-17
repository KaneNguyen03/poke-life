#!/usr/bin/env bash
# usage: serve.sh <web outDir, absolute> <log prefix> <command...>
# starts this clone's API and a vite preview of <outDir>, runs <command> with BASE set, stops both
set -u
C=<scratch>/clone
L=<scratch>/logs/servers
mkdir -p "$L"
cd "$C" || exit 1
out=$1; tag=$2; shift 2
api=$(node scripts/dev-env.mjs --get PORT); web=$(node scripts/dev-env.mjs --get POKE_WEB_PORT)
TRUSTED_PROXY_IPS=127.0.0.1,::1 setsid npm run start -w @poke-life/api > "$L/$tag-api.log" 2>&1 &
apid=$!
setsid npm run preview -w @poke-life/web -- --port "$web" --outDir "$out" > "$L/$tag-web.log" 2>&1 &
wpid=$!
echo "$tag: api pgid $apid, web pgid $wpid" >> "$L/pids.txt"
stop() { kill -TERM -- "-$apid" "-$wpid" 2>/dev/null; wait "$apid" "$wpid" 2>/dev/null; echo "$tag: stopped $apid $wpid" >> "$L/pids.txt"; }
trap stop EXIT
for i in $(seq 1 90); do
  curl -sf "localhost:$api/api/v1/readyz" > /dev/null && curl -sf "localhost:$web/" > /dev/null && break
  sleep 1
done
curl -sf "localhost:$api/api/v1/readyz" > /dev/null || { echo "api not ready"; exit 1; }
curl -sf "localhost:$web/" > /dev/null || { echo "web not ready"; exit 1; }
BASE="http://localhost:$web" "$@"
