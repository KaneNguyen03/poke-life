#!/usr/bin/env bash
set -u
cd /tmp/tmp.sN95cKdYOH/clone
LOG=/tmp/tmp.Ghb9vxVMJ1
step() ( set -o pipefail; n=$1; shift; { echo "\$ $*"; "$@"; s=$?; echo "exit=$s"; exit "$s"; } 2>&1 | tee "$LOG/$n.txt" )
api=$(npm run -s dev:env -- --get PORT)
dbname=$(npm run -s dev:env -- --get POKE_DB_NAME)
B="http://localhost:$api/api/v1"
psqlc() { scripts/docker.sh compose -f infra/compose.dev.yml exec -T db psql -U poke -d "$dbname" -v ON_ERROR_STOP=1 "$@"; }
# a call: method path token [body] [extra header]; prints "HTTP <code>" then the body
call() {
  local m=$1 p=$2 t=$3 b=${4:-} h=${5:-}
  local args=(-s -o /tmp/tmp.Ghb9vxVMJ1/.body -w '%{http_code}' -X "$m" "$B$p" -H 'content-type: application/json')
  [ -n "$t" ] && args+=(-H "authorization: Bearer $t")
  [ -n "$h" ] && args+=(-H "$h")
  [ -n "$b" ] && args+=(--data "$b")
  local code; code=$(curl "${args[@]}")
  echo "HTTP $code"; cat /tmp/tmp.Ghb9vxVMJ1/.body; echo
}
export -f call psqlc; export B dbname

{ echo "head $(git rev-parse HEAD)"; echo "node $(node --version)"; echo "npm $(npm --version)"; echo "curl $(curl --version | head -1)"; echo "jq $(jq --version)"; echo "api port $api"; date -u; } > $LOG/00-env.txt

step 01-reset npm run db:reset || exit 1

( cd apps/api && echo "\$ npm run start -w @poke-life/api (built dist/main.js)" && exec node --env-file-if-exists=../../.env dist/main.js ) > $LOG/api.log 2>&1 &
echo $! > $LOG/api.pid
boot=$(date +%s)
for i in $(seq 1 60); do curl -sf "localhost:$api/api/v1/readyz" >/dev/null && break; sleep 0.5; done
step 02-readyz curl -s -w '\nHTTP %{http_code}\n' "localhost:$api/api/v1/readyz" || exit 1
echo "boot_epoch=$boot" >> $LOG/00-env.txt

step 03-sandbox call POST /demo/sandboxes "" "" || exit 1
TOKEN=$(sed -n 3p $LOG/03-sandbox.txt | jq -r .accessToken)
step 04-product call GET /products/miso-soup "" || exit 1
PID=$(sed -n 3p $LOG/04-product.txt | jq -r .id)
ORDER=$(jq -nc --arg p "$PID" '{paymentMethod:"SIMULATED_CARD",contactName:"Fictional Customer",phone:"0900 000 000",address:"1 Fictional Street, District 1",lines:[{kind:"PRODUCT",productId:$p,quantity:1}],expectedTotalVnd:40000}')

step 05-card-order-1 call POST /orders "$TOKEN" "$ORDER" "idempotency-key: $(cat /proc/sys/kernel/random/uuid)" || exit 1
O1=$(sed -n 3p $LOG/05-card-order-1.txt | jq -r .id)
step 06-succeed call POST /payments/$O1/simulate "$TOKEN" '{"outcome":"succeed"}' || exit 1

step 07-card-order-2 call POST /orders "$TOKEN" "$ORDER" "idempotency-key: $(cat /proc/sys/kernel/random/uuid)" || exit 1
O2=$(sed -n 3p $LOG/07-card-order-2.txt | jq -r .id)
step 08-decline call POST /payments/$O2/simulate "$TOKEN" '{"outcome":"decline"}' || exit 1

step 09-card-order-3 call POST /orders "$TOKEN" "$ORDER" "idempotency-key: $(cat /proc/sys/kernel/random/uuid)" || exit 1
O3=$(sed -n 3p $LOG/09-card-order-3.txt | jq -r .id)
step 10-age-16-min psqlc -c "UPDATE orders SET created_at = now() - interval '16 minutes' WHERE id = '$O3' RETURNING id, status, created_at, now() AS db_now" || exit 1
aged=$(date +%s)
for i in $(seq 1 75); do
  s=$(curl -s "$B/orders/$O3" -H "authorization: Bearer $TOKEN" | jq -r .status)
  [ "$s" = CANCELLED ] && break
  sleep 2
done
done_at=$(date +%s)
echo "aged at +$((aged-boot)) s after boot; seen CANCELLED at +$((done_at-boot)) s after boot ($((done_at-aged)) s after aging), with no call" > $LOG/11-expiry-timing.txt
step 11-expired-order call GET /orders/$O3 "$TOKEN" ""
step 12-rows psqlc -c "SELECT o.id, o.status, o.version, p.method, p.status AS payment, p.amount_vnd FROM orders o JOIN payments p ON p.order_id = o.id ORDER BY o.number" -c "SELECT order_id, \"from\", \"to\", actor_id IS NULL AS by_system, reason FROM order_events ORDER BY created_at, id"
grep -E "payment_expiry" $LOG/api.log > $LOG/13-api-expiry-log.txt
echo "TOKEN_FILE"; echo "$TOKEN" > /tmp/tmp.sN95cKdYOH/.live-token; echo "$PID" > /tmp/tmp.sN95cKdYOH/.pid-soup
echo "O1=$O1 O2=$O2 O3=$O3"
