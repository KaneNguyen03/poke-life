#!/usr/bin/env bash
# Who may call POST /payments/:orderId/simulate: 7 callers x 10 targets x 2 outcomes, against the running API.
set -u
cd /tmp/tmp.sN95cKdYOH/clone
OUT=/tmp/tmp.sN95cKdYOH/logs/authz
mkdir -p $OUT
api=$(npm run -s dev:env -- --get PORT)
B="http://localhost:$api/api/v1"
ORIGIN="http://localhost:$(npm run -s dev:env -- --get POKE_WEB_PORT)"
PW=$(grep -E '^DEV_ACCOUNT_PASSWORD=' .env.example | cut -d= -f2-)
SOUP=$(curl -s "$B/products/miso-soup" | jq -r .id)
J=$OUT/jar; mkdir -p $J

sandbox() { curl -s -X POST "$B/demo/sandboxes" -c "$J/$1" | jq -r .accessToken; }
sandbox_admin() { # $1 = customer jar name, $2 = customer token
  curl -s -o /dev/null -w '%{http_code}' -X POST "$B/demo/sandboxes/current/admin-session" -H "authorization: Bearer $2" -c "$J/$1-admin" >&2
  curl -s -X POST "$B/auth/refresh" -b "$J/$1-admin" -H 'x-poke-slot: admin' -H "origin: $ORIGIN" -H 'x-requested-with: poke-web' | jq -r .accessToken
}
login() { curl -s -X POST "$B/auth/login" -H 'content-type: application/json' -H "x-poke-slot: $2" --data "$(jq -nc --arg e "$1" --arg p "$PW" '{email:$e,password:$p}')" | jq -r .accessToken; }
order() { # $1 token, $2 method
  curl -s -X POST "$B/orders" -H "authorization: Bearer $1" -H 'content-type: application/json' -H "idempotency-key: $(cat /proc/sys/kernel/random/uuid)" \
    --data "$(jq -nc --arg p "$SOUP" --arg m "$2" '{paymentMethod:$m,contactName:"Fictional Customer",phone:"0900 000 000",address:"1 Fictional Street, District 1",lines:[{kind:"PRODUCT",productId:$p,quantity:1}],expectedTotalVnd:40000}')" | jq -r .id
}
post() { curl -s -o /dev/null -w '%{http_code}' -X POST "$B$1" -H "authorization: Bearer $2" -H 'content-type: application/json' ${3:+--data "$3"}; }
move() { for to in "${@:3}"; do echo -n "$(post "/admin/orders/$1/transition" "$2" "{\"to\":\"$to\",\"reason\":\"Delivery failed\"}") " >&2; done; }

OWNER=$(sandbox s1); ADMIN1=$(sandbox_admin s1 "$OWNER")
S2CUST=$(sandbox s2); ADMIN2=$(sandbox_admin s2 "$S2CUST")
OTHER=$(login customer@dev.poke customer); SEEDADMIN=$(login admin@dev.poke admin)
for v in OWNER ADMIN1 S2CUST ADMIN2 OTHER SEEDADMIN; do t=${!v}; echo "$v token: ${#t} chars"; done

declare -A T
T[pending_a]=$(order "$OWNER" SIMULATED_CARD)
T[pending_b]=$(order "$OWNER" SIMULATED_CARD)
T[placed]=$(order "$OWNER" SIMULATED_CARD); post "/payments/${T[placed]}/simulate" "$OWNER" '{"outcome":"succeed"}' >&2
T[preparing]=$(order "$OWNER" SIMULATED_CARD); post "/payments/${T[preparing]}/simulate" "$OWNER" '{"outcome":"succeed"}' >&2; move "${T[preparing]}" "$ADMIN1" PREPARING
T[out]=$(order "$OWNER" SIMULATED_CARD); post "/payments/${T[out]}/simulate" "$OWNER" '{"outcome":"succeed"}' >&2; move "${T[out]}" "$ADMIN1" PREPARING OUT_FOR_DELIVERY
T[delivered]=$(order "$OWNER" SIMULATED_CARD); post "/payments/${T[delivered]}/simulate" "$OWNER" '{"outcome":"succeed"}' >&2; move "${T[delivered]}" "$ADMIN1" PREPARING OUT_FOR_DELIVERY DELIVERED
T[failed]=$(order "$OWNER" SIMULATED_CARD); post "/payments/${T[failed]}/simulate" "$OWNER" '{"outcome":"decline"}' >&2
T[voided]=$(order "$OWNER" SIMULATED_CARD); post "/orders/${T[voided]}/cancel" "$OWNER" >&2
T[refunded]=$(order "$OWNER" SIMULATED_CARD); post "/payments/${T[refunded]}/simulate" "$OWNER" '{"outcome":"succeed"}' >&2; move "${T[refunded]}" "$ADMIN1" CANCELLED
T[cash]=$(order "$OWNER" CASH_ON_DELIVERY)
T[missing]=$(cat /proc/sys/kernel/random/uuid)
echo >&2
for k in "${!T[@]}"; do
  [ "$k" = missing ] && { echo "$k ${T[$k]} (no such order)"; continue; }
  echo "$k ${T[$k]} $(curl -s "$B/orders/${T[$k]}" -H "authorization: Bearer $OWNER" | jq -r '.status + " " + .paymentMethod + " " + .paymentStatus')"
done | sort > $OUT/targets.txt
cat $OUT/targets.txt

snapshot() { curl -s "$B/orders/$1" -H "authorization: Bearer $OWNER" | jq -c '{status,paymentStatus,updatedAt,n:(.events|length)}'; }
row() { # caller token outcome target
  local body code
  code=$(curl -s -o $OUT/.b -w '%{http_code}' -X POST "$B/payments/$4/simulate" ${2:+-H "authorization: Bearer $2"} -H 'content-type: application/json' --data "{\"outcome\":\"$3\"}")
  body=$(jq -c '{code, detail}' < $OUT/.b 2>/dev/null)
  echo "$1 $3 $5 $code $body"
}
TARGETS="pending_a pending_b placed preparing out delivered failed voided refunded cash missing"
{
  for k in $TARGETS; do [ "$k" = missing ] || echo "before $k $(snapshot ${T[$k]})"; done
  for c in anon OTHER S2CUST ADMIN1 ADMIN2 SEEDADMIN; do
    tok=""; [ "$c" = anon ] || tok=${!c}
    for k in $TARGETS; do for o in succeed decline; do row "$c" "$tok" "$o" "${T[$k]}" "$k"; done; done
  done
  for k in $TARGETS; do [ "$k" = missing ] || echo "after-others $k $(snapshot ${T[$k]})"; done
  for k in placed preparing out delivered failed voided refunded cash missing; do for o in succeed decline; do row OWNER "$OWNER" "$o" "${T[$k]}" "$k"; done; done
  row OWNER "$OWNER" succeed "${T[pending_a]}" pending_a
  row OWNER "$OWNER" decline "${T[pending_b]}" pending_b
  for k in $TARGETS; do [ "$k" = missing ] || echo "after-owner $k $(snapshot ${T[$k]})"; done
} > $OUT/matrix.txt
echo "rows: $(grep -c -E '^(anon|OTHER|S2CUST|ADMIN1|ADMIN2|SEEDADMIN|OWNER) ' $OUT/matrix.txt)"
rm -rf $J $OUT/.b
