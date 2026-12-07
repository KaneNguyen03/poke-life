#!/usr/bin/env bash
# usage: live-run.sh <locale>   (reviewer's run of plan PR 12's live scenario on the built apps)
set -u
locale=$1
log=/tmp/tmp.ODxi5IHj6B
clone=/tmp/tmp.Ua3wcltSDp/clone
cd "$clone" || exit 99
api=$(npm run -s dev:env -- --get PORT); web=$(npm run -s dev:env -- --get POKE_WEB_PORT)
step() ( set -o pipefail; n=$1; shift; { echo "\$ $*"; "$@"; s=$?; echo "exit=$s"; exit "$s"; } 2>&1 | tee "$log/$n.txt" )
while awk -v l="$(cut -d' ' -f1 /proc/loadavg)" 'BEGIN{exit !(l>4)}'; do sleep 20; done
step "$locale-01-reset" npm run db:reset || exit 1
(cd apps/api && exec node --env-file-if-exists=../../.env dist/main.js) > "$log/$locale-api.log" 2>&1 &
apipid=$!
(cd apps/web && exec node ../../node_modules/vite/bin/vite.js preview --port "$web" --strictPort) > "$log/$locale-web.log" 2>&1 &
webpid=$!
echo "$apipid $webpid" > "/tmp/tmp.Ua3wcltSDp/live-pids-$locale"
for i in $(seq 1 60); do curl -sf "localhost:$api/api/v1/readyz" > /dev/null && curl -sf "localhost:$web/" > /dev/null && break; sleep 1; done
step "$locale-02-readyz" curl -sS "localhost:$api/api/v1/readyz"
step "$locale-03-scenario" node /tmp/tmp.Ua3wcltSDp/qa/live.mjs "$locale" "http://localhost:$web" "$log"
code=$?
kill "$apipid" "$webpid"
wait "$apipid" "$webpid" 2>/dev/null
sleep 1
step "$locale-04-ports-free" bash -c "ss -ltn | grep -E ':($api|$web)\\b' || echo 'ports free'"
exit $code
