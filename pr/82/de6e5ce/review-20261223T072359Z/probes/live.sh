#!/usr/bin/env bash
set -u
C=<scratch>/clone
L=<scratch>/live
NOAI=<scratch>/bin/noai
mkdir -p "$L"
cd "$C"
api=$(npm run -s dev:env -- --get PORT)
step() ( set -o pipefail; n=$1; shift; { echo "\$ $*"; "$@"; s=$?; echo "exit=$s"; exit "$s"; } 2>&1 | tee "$L/$n.txt" >/dev/null )
{
  echo "node $(node --version), npm $(npm --version)"
  echo "commit $(git rev-parse HEAD)"
  echo "API environment: every ANTHROPIC_* variable of the session removed; ANTHROPIC_API_KEY unset;"
  echo "ANTHROPIC_AUTH_TOKEN and ANTHROPIC_BASE_URL set to dummy values (dummy-ambient-token, https://dummy-ambient-gateway.invalid);"
  echo "every fetch of the API processes recorded by a preload (02-fetch-spy.log)"
} > "$L/00-env.txt"
step 01-reset "$NOAI" npm run db:reset || exit 1
: > "$L/02-fetch-spy.log"
setsid "$NOAI" env ANTHROPIC_AUTH_TOKEN=dummy-ambient-token ANTHROPIC_BASE_URL=https://dummy-ambient-gateway.invalid \
  QA_FETCH_SPY_LOG="$L/02-fetch-spy.log" NODE_OPTIONS="--import file://<scratch>/bin/fetch-block.mjs" \
  npm run dev -w @poke-life/api > "$L/02-api.log" 2>&1 &
pgid=$!
echo "api pgid $pgid" > <scratch>/logs/live-api-pgid.txt
for i in $(seq 1 120); do curl -sf "localhost:$api/api/v1/readyz" > "$L/02-readyz.txt" 2>&1 && break; sleep 1; done
echo "readyz after ${i}s: $(cat "$L/02-readyz.txt")"
node <scratch>/bin/live.mjs "http://localhost:$api" "$L" > "$L/live-stdout.txt" 2>&1
echo "live.mjs exit $?" >> "$L/live-stdout.txt"
sleep 1
kill -TERM -- "-$pgid" 2>/dev/null
sleep 3
kill -KILL -- "-$pgid" 2>/dev/null
sleep 1
if ss -ltn | grep -q ":$api "; then echo "port still in use" > "$L/23-teardown.txt"; else echo "API stopped; its port is free" > "$L/23-teardown.txt"; fi
{
  echo "ai_fallback_only lines in the API log: $(grep -c 'ai_fallback_only' "$L/02-api.log")"
  grep -o 'ai_fallback_only reason=[A-Za-z_]*' "$L/02-api.log" | sort | uniq -c
  echo "fetch calls recorded: $(grep -c '^fetch ' "$L/02-fetch-spy.log")"
  echo "fetch calls to a host other than localhost/127.0.0.1: $(grep '^fetch ' "$L/02-fetch-spy.log" | grep -vc 'host=\(localhost\|127\.0\.0\.1\)')"
  echo "preload loaded in $(grep -c 'spy loaded' "$L/02-fetch-spy.log") processes"
} > "$L/24-door.txt"
sed -i -E "s/:$api\b/:<api-port>/g; s/\b$api\b/<api-port>/g" "$L"/*.txt "$L"/*.md "$L"/*.json "$L"/*.log 2>/dev/null
sed -i -E 's/pid=[0-9]+/pid=<pid>/g' "$L/02-fetch-spy.log"
sed -i -E 's/^(Datasource "db": PostgreSQL database ).*$/\1<this checkout'"'"'s>, at <host>:<port>/; s#/tmp/tmp\.[A-Za-z0-9]+#<scratch>#g; s#/home/[a-z]+/#<home>/#g; s/poke_[0-9a-f]{6}/<db>/g' "$L"/*.txt "$L"/*.md "$L"/*.json "$L"/*.log 2>/dev/null
cat "$L/09-compare.md" "$L/24-door.txt" "$L/23-teardown.txt"
