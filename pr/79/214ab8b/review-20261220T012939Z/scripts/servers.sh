#!/usr/bin/env bash
# start: the built API and vite preview of the built web, each detached, pids written to files
set -u
S=<scratch>
C=$S/clone
cmd=${1:-start}
WEB_PORT=$(node "$C/scripts/dev-env.mjs" --get POKE_WEB_PORT)
API_PORT=$(node "$C/scripts/dev-env.mjs" --get PORT)
if [ "$cmd" = start ]; then
  (cd "$C/apps/api" && TRUSTED_PROXY_IPS=127.0.0.1,::1 exec setsid node --env-file-if-exists=../../.env dist/main.js) >> "$S/logs/api.log" 2>&1 < /dev/null &
  echo $! > "$S/api.pid"
  (cd "$C/apps/web" && exec setsid node ../../node_modules/vite/bin/vite.js preview --port "$WEB_PORT" --strictPort) >> "$S/logs/web.log" 2>&1 < /dev/null &
  echo $! > "$S/web.pid"
  for i in $(seq 1 60); do
    curl -fsS "http://localhost:$API_PORT/api/v1/readyz" > /dev/null 2>&1 && curl -fsS "http://localhost:$WEB_PORT/" > /dev/null 2>&1 && break
    sleep 1
  done
  echo "api pid $(cat $S/api.pid), web pid $(cat $S/web.pid)"
  curl -fsS "http://localhost:$API_PORT/api/v1/readyz" | head -c 200; echo
elif [ "$cmd" = stop ]; then
  for f in api web; do
    pid=$(cat "$S/$f.pid" 2>/dev/null) || continue
    if [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null; then kill "$pid" && echo "stopped $f pid $pid"; else echo "$f pid $pid not running"; fi
  done
fi
