#!/usr/bin/env bash
# Stop the API started by live.sh (its pid file) and start the built API again, same log.
cd /tmp/tmp.Lr3KYqM6On/clone
pidfile=/tmp/tmp.ycmlHxlUKw/api.pid
p=$(cat $pidfile); kill -TERM "$p"; for i in $(seq 1 40); do kill -0 "$p" 2>/dev/null || break; sleep 0.25; done
api=$(npm run -s dev:env -- --get PORT)
( cd apps/api && exec node --env-file-if-exists=../../.env dist/main.js ) >> /tmp/tmp.ycmlHxlUKw/api.log 2>&1 &
echo $! > $pidfile
for i in $(seq 1 60); do curl -sf "localhost:$api/api/v1/readyz" >/dev/null && break; sleep 0.5; done
echo "api restarted pid $(cat $pidfile), readyz $(curl -s -o /dev/null -w '%{http_code}' localhost:$api/api/v1/readyz)"
