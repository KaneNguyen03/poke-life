#!/usr/bin/env bash
set -uo pipefail
L=/tmp/tmp.3lPTC7n9tG/logs/live
cd /tmp/tmp.3lPTC7n9tG/clone || exit 1
api=$(npm run -s dev:env -- --get PORT)
B="http://localhost:$api/api/v1"
psqlc() { scripts/docker.sh compose -f infra/compose.dev.yml exec -T db psql -U poke -d "$(npm run -s dev:env -- --get POKE_DB_NAME)" -At -c "$1"; }
uuid() { node -e 'console.log(crypto.randomUUID())'; }
login() { curl -sS -X POST -H 'content-type: application/json' -H "x-poke-slot: $2" -d "{\"email\":\"$1\",\"password\":\"poke-dev-password\"}" "$B/auth/login" | jq -r .accessToken; }
post() { # token key body -> "status id code"
  local out; out=$(curl -sS -H "authorization: Bearer $1" -H 'content-type: application/json' -H "idempotency-key: $2" -d "$3" -w '\n%{http_code}' "$B/orders")
  echo "${out##*$'\n'} $(jq -r '[.id // "-", .status // "-", .code // "-", (.totals|tostring)] | join(" ")' <<<"${out%$'\n'*}")"
}
CR=$(login customer@dev.poke customer)
AR=$(login admin@dev.poke admin)
CB=$(jq -r .accessToken "$L/21-b.json")
SOUP=$(psqlc "select id from products where slug='miso-soup'")
GYOZA=$(psqlc "select id from products where slug='gyoza'")
body() { jq -nc --arg p "$1" --argjson q "$2" --argjson t "$3" '{paymentMethod:"CASH_ON_DELIVERY",contactName:"Fictional Customer",phone:"0900 000 000",address:"1 Fictional Street",lines:[{kind:"PRODUCT",productId:$p,quantity:$q}],expectedTotalVnd:$t}'; }
REORDERED=$(jq -nc --arg p "$SOUP" '{expectedTotalVnd:40000,lines:[{quantity:1,productId:$p,kind:"PRODUCT"}],address:"1 Fictional Street",phone:"0900 000 000",contactName:"Fictional Customer",paymentMethod:"CASH_ON_DELIVERY"}')

{
K=$(uuid); KU=$(tr a-f A-F <<<"$K")
echo "1 first:              $(post "$CR" "$K" "$(body "$SOUP" 1 40000)")"
echo "2 same key+body:      $(post "$CR" "$K" "$(body "$SOUP" 1 40000)")"
echo "3 uppercase key:      $(post "$CR" "$KU" "$(body "$SOUP" 1 40000)")"
echo "4 reordered keys:     $(post "$CR" "$K" "$REORDERED")"
echo "5 other body:         $(post "$CR" "$K" "$(body "$SOUP" 2 65000)")"
echo "6 other user (admin): $(post "$AR" "$K" "$(body "$SOUP" 1 40000)")"
echo "7 other sandbox user: $(post "$CB" "$K" "$(body "$SOUP" 1 40000)")"
FIRST=$(post "$CR" "$K" "$(body "$SOUP" 1 40000)" | cut -d' ' -f2)
echo "8 cancel first:       $(curl -sS -X POST -H "authorization: Bearer $CR" -o /dev/null -w '%{http_code}' "$B/orders/$FIRST/cancel")"
echo "9 replay after cancel:$(post "$CR" "$K" "$(body "$SOUP" 1 40000)")"
echo "  orders of customer@dev.poke with key $K: $(psqlc "select count(*) from orders o join users u on u.id=o.user_id where u.email='customer@dev.poke' and idempotency_key='$K'")"
echo "  orders with key $K (all users): $(psqlc "select count(*) from orders where idempotency_key='$K'")"
K2=$(uuid)
post "$CR" "$K2" "$(body "$SOUP" 1 40000)" > "$L/31-twin-a.txt" & post "$CR" "$K2" "$(body "$SOUP" 1 40000)" > "$L/31-twin-b.txt" & wait
echo "10 concurrent twins:  $(cat "$L/31-twin-a.txt") | $(cat "$L/31-twin-b.txt"); rows=$(psqlc "select count(*) from orders where idempotency_key='$K2'")"
K3=$(uuid)
post "$CR" "$K3" "$(body "$SOUP" 1 40000)" > "$L/31-twin-c.txt" & post "$CR" "$K3" "$(body "$SOUP" 2 65000)" > "$L/31-twin-d.txt" & wait
echo "11 concurrent, other body: $(cat "$L/31-twin-c.txt") | $(cat "$L/31-twin-d.txt"); rows=$(psqlc "select count(*) from orders where idempotency_key='$K3'")"
echo "12 stale total:       $(post "$CR" "$(uuid)" "$(body "$SOUP" 1 39999)")"
echo "13 client price field: $(post "$CR" "$(uuid)" "$(jq -nc --arg p "$SOUP" '{paymentMethod:"CASH_ON_DELIVERY",contactName:"F",phone:"0900 000 000",address:"1 F",lines:[{kind:"PRODUCT",productId:$p,quantity:1,unitPriceVnd:1}],expectedTotalVnd:40000}')")"
echo "14 client total fields: $(post "$CR" "$(uuid)" "$(jq -nc --arg p "$SOUP" '{paymentMethod:"CASH_ON_DELIVERY",contactName:"F",phone:"0900 000 000",address:"1 F",lines:[{kind:"PRODUCT",productId:$p,quantity:1}],expectedTotalVnd:40000,totalVnd:1,totalKcal:1}')")"
echo "15 card:              $(post "$CR" "$(uuid)" "$(jq -nc --arg p "$SOUP" '{paymentMethod:"SIMULATED_CARD",contactName:"F",phone:"0900 000 000",address:"1 F",lines:[{kind:"PRODUCT",productId:$p,quantity:1}],expectedTotalVnd:40000}')")"
echo "16 card, used key:    $(post "$CR" "$K" "$(jq -nc --arg p "$SOUP" '{paymentMethod:"SIMULATED_CARD",contactName:"Fictional Customer",phone:"0900 000 000",address:"1 Fictional Street",lines:[{kind:"PRODUCT",productId:$p,quantity:1}],expectedTotalVnd:40000}')")"
echo "17 bad key:           $(post "$CR" "not-a-uuid" "$(body "$SOUP" 1 40000)")"
} 2>&1 | tee "$L/31-idempotency.txt"

{
SNAP=$(post "$CR" "$(uuid)" "$(body "$GYOZA" 1 60000)" | cut -d' ' -f2)
curl -sS -H "authorization: Bearer $CR" "$B/orders/$SNAP" | jq -c '{totalVnd,totalKcal,line: (.lines[0] | {nameEn,unitPriceVnd,unitKcal})}' | sed 's/^/before edit: /'
psqlc "update products set price_vnd = 99000, kcal = 999, name_en = 'Renamed gyoza' where slug='gyoza'" >/dev/null
curl -sS -H "authorization: Bearer $CR" "$B/orders/$SNAP" | jq -c '{totalVnd,totalKcal,line: (.lines[0] | {nameEn,unitPriceVnd,unitKcal})}' | sed 's/^/after edit:  /'
psqlc "update products set archived_at = now() where slug='gyoza'" >/dev/null
curl -sS -H "authorization: Bearer $CR" "$B/orders/$SNAP" | jq -c '{totalVnd,totalKcal,line: (.lines[0] | {nameEn,unitPriceVnd,unitKcal})}' | sed 's/^/archived:    /'
echo "order an archived product: $(post "$CR" "$(uuid)" "$(body "$GYOZA" 1 114000)")"
psqlc "update products set archived_at = null, is_available = false where slug='gyoza'" >/dev/null
echo "order an unavailable product: $(post "$CR" "$(uuid)" "$(body "$GYOZA" 1 114000)")"
psqlc "update products set price_vnd = 45000, kcal = 210, name_en = 'Vegetable gyoza', is_available = true where slug='gyoza'" >/dev/null
psqlc "update products set price_vnd = 2147483647 where slug='miso-soup'" >/dev/null
echo "price at INT4_MAX, qty 1 (total over int4): $(post "$CR" "$(uuid)" "$(body "$SOUP" 1 2147483647)")"
psqlc "update products set price_vnd = 1073741824 where slug='miso-soup'" >/dev/null
echo "price 2^30, qty 20: $(post "$CR" "$(uuid)" "$(body "$SOUP" 20 2147483647)")"
psqlc "update products set price_vnd = 2147468647 where slug='miso-soup'" >/dev/null
echo "price INT4_MAX-15000, qty 1 (total = INT4_MAX exactly): $(post "$CR" "$(uuid)" "$(body "$SOUP" 1 2147483647)")"
psqlc "update products set price_vnd = 25000 where slug='miso-soup'" >/dev/null
echo "miso restored: $(psqlc "select price_vnd from products where slug='miso-soup'"); gyoza: $(psqlc "select price_vnd||' '||kcal||' '||name_en||' '||is_available||' '||coalesce(archived_at::text,'-') from products where slug='gyoza'")"
} 2>&1 | tee "$L/32-snapshots-and-bounds.txt"
