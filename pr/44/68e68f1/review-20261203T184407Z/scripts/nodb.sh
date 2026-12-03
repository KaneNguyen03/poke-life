#!/usr/bin/env bash
# The built API with no reachable database: boots, answers /healthz, logs the failed tick at ~60 s, stays up.
set -u
cd /tmp/tmp.sN95cKdYOH/clone/apps/api
OUT=/tmp/tmp.sN95cKdYOH/logs/process; mkdir -p $OUT
port=$(cd ../.. && npm run -s dev:env -- --get POKE_WEB_PORT)
( DATABASE_URL='postgresql://nobody:nothing@127.0.0.1:1/none' PORT=$port node --env-file-if-exists=../../.env dist/main.js; echo "exit=$?" ) > $OUT/nodb-api.log 2>&1 &
t0=$(date +%s)
for i in $(seq 1 40); do curl -s -o /dev/null "localhost:$port/healthz" && break; sleep 0.5; done
{
echo "boot +$(( $(date +%s) - t0 )) s: healthz $(curl -s -o /dev/null -w '%{http_code}' localhost:$port/healthz) readyz $(curl -s -o /dev/null -w '%{http_code}' localhost:$port/api/v1/readyz)"
sleep 75
echo "+$(( $(date +%s) - t0 )) s: healthz $(curl -s -o /dev/null -w '%{http_code}' localhost:$port/healthz) readyz $(curl -s -o /dev/null -w '%{http_code}' localhost:$port/api/v1/readyz)"
echo "pid alive: $(pgrep -f "PORT=$port" >/dev/null; ss -ltnp | grep -c ":$port ")"
} > $OUT/nodb-probe.txt
pid=$(ss -ltnp | grep ":$port " | grep -oE 'pid=[0-9]+' | head -1 | cut -d= -f2)
kill -TERM "$pid"; sleep 2
cat $OUT/nodb-probe.txt
sed 's/\x1b\[[0-9;]*m//g' $OUT/nodb-api.log | grep -E "payment_expiry|Nest application successfully started|exit=|ERROR" | cut -c1-200
