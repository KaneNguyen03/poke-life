#!/usr/bin/env bash
repo=$1
log=$2
cd "$repo" || exit 2
mkdir -p "$log"
api=$(npm run -s dev:env -- --get PORT)
origin=$(npm run -s dev:env -- --get WEB_ORIGINS | cut -d, -f1)
step() ( set -o pipefail; n=$1; shift; { echo "\$ $*"; "$@"; s=$?; echo "exit=$s"; exit "$s"; } 2>&1 | tee "$log/$n.txt" )
psql_c() { scripts/docker.sh compose -f infra/compose.dev.yml exec -T db psql -U poke -c "$1"; }
{ echo "node $(node --version)"; echo "npm $(npm --version)"; echo "socket.io-client $(node -p "require('$repo/node_modules/socket.io-client/package.json').version")"; } > "$log/00-env.txt"

step 01-reset npm run db:reset || exit 1
setsid bash -c 'exec npm run dev -w @poke-life/api' > <scratch>/api-dev.log 2>&1 &
echo "$!" > <scratch>/api.pgid
for _ in $(seq 1 120); do curl -sf "localhost:$api/api/v1/readyz" > /dev/null && break; sleep 1; done
step 02-readyz curl -s "localhost:$api/api/v1/readyz" || exit 1
echo >> "$log/02-readyz.txt"
step 03-chat-round-trip node <scratch>/live.mjs "$repo" "http://localhost:$api" "$origin" <scratch>/ids.json || exit 1
sandbox=$(node -p "require('<scratch>/ids.json').sandboxId")
thread=$(node -p "require('<scratch>/ids.json').threadId")
counts="select (select count(*) from sandboxes where id = '$sandbox') as sandboxes, (select count(*) from users where sandbox_id = '$sandbox') as users, (select count(*) from chat_threads where id = '$thread') as threads, (select count(*) from chat_messages where thread_id = '$thread') as messages"
step 04-rows-before psql_c "$counts" || exit 1
step 05-expire psql_c "update sandboxes set expires_at = now() - interval '20 minutes' where id = '$sandbox'" || exit 1
step 06-cleanup npm run demo:cleanup -w @poke-life/api || exit 1
step 07-rows-after psql_c "$counts" || exit 1
