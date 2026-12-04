#!/usr/bin/env bash
# start|stop the clone's built API and vite preview; pids kept by exact file
set -u
S=<scratch>; C=$S/clone
api_port=$(cd $C && node scripts/dev-env.mjs --get PORT); web_port=$(cd $C && node scripts/dev-env.mjs --get POKE_WEB_PORT)
case "$1" in
  start)
    (cd $C/apps/api && exec env ${EXTRA_ENV:-} node --env-file-if-exists=../../.env dist/main.js) > $S/logs/api-server.log 2>&1 &
    echo $! > $S/pids/api.pid
    (cd $C/apps/web && exec node $C/node_modules/vite/bin/vite.js preview --port $web_port --strictPort) > $S/logs/web-server.log 2>&1 &
    echo $! > $S/pids/web.pid
    for i in $(seq 1 60); do
      curl -sf "localhost:$api_port/api/v1/readyz" >/dev/null && curl -sf "localhost:$web_port/" >/dev/null && { echo "started api pid $(cat $S/pids/api.pid), web pid $(cat $S/pids/web.pid)"; exit 0; }
      sleep 1
    done
    echo "servers did not start"; exit 1 ;;
  stop)
    for n in api web; do
      f=$S/pids/$n.pid; [ -f $f ] || continue; p=$(cat $f)
      if kill -0 $p 2>/dev/null; then kill $p; echo "stopped $n pid $p"; fi
      rm -f $f
    done ;;
esac
