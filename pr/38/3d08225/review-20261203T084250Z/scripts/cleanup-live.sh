#!/usr/bin/env bash
set -uo pipefail
L=/tmp/tmp.3lPTC7n9tG/logs/live
cd /tmp/tmp.3lPTC7n9tG/clone || exit 1
api=$(npm run -s dev:env -- --get PORT)
web=$(npm run -s dev:env -- --get POKE_WEB_PORT)
B="http://localhost:$api/api/v1"
ORIGIN="http://localhost:$web"
step() ( set -o pipefail; n=$1; shift; { echo "\$ $*"; "$@"; s=$?; echo "exit=$s"; exit "$s"; } 2>&1 | tee "$L/$n.txt" )
psqlc() { scripts/docker.sh compose -f infra/compose.dev.yml exec -T db psql -U poke -d "$(npm run -s dev:env -- --get POKE_DB_NAME)" -At -c "$1"; }
uuid() { node -e 'console.log(crypto.randomUUID())'; }

source "$L/ids.txt"
SA=$SANDBOX
CT_A=$(jq -r .accessToken "$L/02-body.json")
REQ=$(cat "$L/07-request.json")

# Already run once (A2 placed and cancelled, sandbox B made, B1 moved): reuse them
CT_B=$(jq -r .accessToken "$L/21-b.json"); SB=$(jq -r .sandbox.id "$L/21-b.json")
JB=$L/cookies-b.txt
AT_B=$(curl -sS -c "$JB" -b "$JB" -X POST -H 'x-poke-slot: admin' -H 'x-requested-with: poke-web' -H "origin: $ORIGIN" "$B/auth/refresh" | jq -r .accessToken)
A2=$(psqlc "select id from orders where sandbox_id='$SA' and id <> '$ORDER'")
B1=$(psqlc "select id from orders where sandbox_id='$SB'")
# Cross-sandbox probes, live
AT_A=$(jq -r .accessToken "$L/04-body.json")
curl -sS -H "authorization: Bearer $AT_B" "$B/admin/orders" > "$L/22-b-admin-list.json"
jq -r --arg o "$ORDER" --arg a2 "$A2" --arg sa "$SA" '"orders listed: \(length); ids: \([.[].id]); of sandbox A: \([.[] | select(.id == $o or .id == $a2)] | length)"' "$L/22-b-admin-list.json" | tee "$L/22-b-admin-lists-a.txt"
step 23-b-admin-moves-a curl -sS -H "authorization: Bearer $AT_B" -H 'content-type: application/json' -d '{"to":"CANCELLED"}' -w '\nhttp=%{http_code}\n' "$B/admin/orders/$ORDER/transition"
step 24-b-customer-reads-a curl -sS -H "authorization: Bearer $CT_B" -w '\nhttp=%{http_code}\n' "$B/orders/$ORDER"
step 25-a-admin-moves-b curl -sS -H "authorization: Bearer $AT_A" -H 'content-type: application/json' -d '{"to":"CANCELLED","reason":"x"}' -w '\nhttp=%{http_code}\n' "$B/admin/orders/$B1/transition"

# A real customer (dev seed account) with an order
CT_R=$(curl -sS -X POST -H 'content-type: application/json' -H 'x-poke-slot: customer' -d '{"email":"customer@dev.poke","password":"poke-dev-password"}' "$B/auth/login" | jq -r .accessToken)
R1=$(curl -sS -H "authorization: Bearer $CT_R" -H 'content-type: application/json' -H "idempotency-key: $(uuid)" -d "$REQ" "$B/orders" | jq -r .id)
echo "A orders: $ORDER $A2; B order: $B1; real order: $R1" | tee "$L/26-ids.txt"

counts() {
  psqlc "select 'sandbox='||s, 'users='||(select count(*) from users where sandbox_id='$1'), 'orders='||(select count(*) from orders where sandbox_id='$1'), 'lines='||(select count(*) from order_lines l join orders o on o.id=l.order_id where o.sandbox_id='$1'), 'ingredient_lines='||(select count(*) from order_line_ingredients i join order_lines l on l.id=i.order_line_id join orders o on o.id=l.order_id where o.sandbox_id='$1'), 'events='||(select count(*) from order_events e join orders o on o.id=e.order_id where o.sandbox_id='$1'), 'payments='||(select count(*) from payments p join orders o on o.id=p.order_id where o.sandbox_id='$1') from (select count(*) s from sandboxes where id='$1') x"
}
byid() { psqlc "select 'orders='||(select count(*) from orders where id in ($1)), 'lines='||(select count(*) from order_lines where order_id in ($1)), 'events='||(select count(*) from order_events where order_id in ($1)), 'payments='||(select count(*) from payments where order_id in ($1)), 'events_with_actor='||(select count(*) from order_events where actor_id is not null and order_id in ($1))"; }
total() { psqlc "select 'all: orders='||(select count(*) from orders)||' lines='||(select count(*) from order_lines)||' ingredient_lines='||(select count(*) from order_line_ingredients)||' events='||(select count(*) from order_events)||' payments='||(select count(*) from payments)||' users='||(select count(*) from users)||' sandboxes='||(select count(*) from sandboxes)"; }
{
  echo "before cleanup"; echo "A: $(counts "$SA" | tr '\n|' '  ')"; echo "B: $(counts "$SB" | tr '\n|' '  ')"
  echo "A by id: $(byid "'$ORDER','$A2'" | tr '|' ' ')"; echo "real: $(byid "'$R1'" | tr '|' ' ')"; total
} | tee "$L/27-before.txt"

step 28-expire psqlc "update sandboxes set expires_at = now() - interval '20 minutes' where id = '$SA' returning id"
step 29-cleanup npm run -s demo:cleanup -w @poke-life/api
{
  echo "after cleanup"; echo "A: $(counts "$SA" | tr '\n|' '  ')"; echo "B: $(counts "$SB" | tr '\n|' '  ')"
  echo "A by id: $(byid "'$ORDER','$A2'" | tr '|' ' ')"; echo "real: $(byid "'$R1'" | tr '|' ' ')"; total
  echo "seed sandbox: $(psqlc "select count(*) from sandboxes where id in (select sandbox_id from users where sandbox_id is not null) or ip_hash='seed'")"
} | tee "$L/30-after.txt"
