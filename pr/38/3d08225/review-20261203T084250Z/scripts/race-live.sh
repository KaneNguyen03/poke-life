#!/usr/bin/env bash
set -uo pipefail
L=/tmp/tmp.3lPTC7n9tG/logs/live
cd /tmp/tmp.3lPTC7n9tG/clone || exit 1
api=$(npm run -s dev:env -- --get PORT)
B="http://localhost:$api/api/v1"
psqlc() { scripts/docker.sh compose -f infra/compose.dev.yml exec -T db psql -U poke -d "$(npm run -s dev:env -- --get POKE_DB_NAME)" -At -c "$1"; }
uuid() { node -e 'console.log(crypto.randomUUID())'; }
AR=$(curl -sS -X POST -H 'content-type: application/json' -H 'x-poke-slot: admin' -d '{"email":"admin@dev.poke","password":"poke-dev-password"}' "$B/auth/login" | jq -r .accessToken)
CB=$(jq -r .accessToken "$L/21-b.json")
SOUP=$(psqlc "select id from products where slug='miso-soup'")
BODY=$(jq -nc --arg p "$SOUP" '{paymentMethod:"CASH_ON_DELIVERY",contactName:"Fictional Customer",phone:"0900 000 000",address:"1 Fictional Street",lines:[{kind:"PRODUCT",productId:$p,quantity:1}],expectedTotalVnd:40000}')
N=${1:-5}; ROUNDS=${2:-5}
for r in $(seq 1 "$ROUNDS"); do
  id=$(curl -sS -H "authorization: Bearer $CB" -H 'content-type: application/json' -H "idempotency-key: $(uuid)" -d "$BODY" "$B/orders" | jq -r .id)
  for i in $(seq 1 "$N"); do
    curl -sS -H "authorization: Bearer $AR" -H 'content-type: application/json' -d '{"to":"PREPARING"}' -w ' %{http_code}\n' "$B/admin/orders/$id/transition" | jq -rR 'split(" ") | (.[-1]) + ":" + ((.[:-1] | join(" ") | fromjson | .code) // "ok")' > "$L/race-$r-$i.txt" &
  done
  wait
  res=$(cat "$L"/race-"$r"-*.txt | sort | uniq -c | tr -s ' ' | tr '\n' ',')
  rm -f "$L"/race-"$r"-*.txt
  echo "round $r ($N concurrent): $res db: $(psqlc "select status||' v'||version||' events='||(select count(*) from order_events where order_id='$id') from orders where id='$id'") load: $(cut -d' ' -f1 /proc/loadavg)"
done
