#!/usr/bin/env bash
set -uo pipefail
L=/tmp/tmp.3lPTC7n9tG/logs/live
cd /tmp/tmp.3lPTC7n9tG/clone || exit 1
api=$(npm run -s dev:env -- --get PORT)
web=$(npm run -s dev:env -- --get POKE_WEB_PORT)
B="http://localhost:$api/api/v1"
ORIGIN="http://localhost:$web"
JAR=$L/cookies.txt
rm -f "$JAR"

step() ( set -o pipefail; n=$1; shift; { echo "\$ $*"; "$@"; s=$?; echo "exit=$s"; exit "$s"; } 2>&1 | tee "$L/$n.txt" )

step 02-create-sandbox curl -sS -c "$JAR" -b "$JAR" -X POST -o "$L/02-body.json" -w 'http=%{http_code}\n' "$B/demo/sandboxes" &&
  cat "$L/02-body.json" | jq '{user: .user.id, role: .user.role, sandbox: .sandbox.id}' | tee -a "$L/02-create-sandbox.txt"
CT=$(jq -r .accessToken "$L/02-body.json")

step 03-admin-session curl -sS -c "$JAR" -b "$JAR" -X POST -H "authorization: Bearer $CT" -o /dev/null -w 'http=%{http_code}\n' "$B/demo/sandboxes/current/admin-session"
step 04-admin-refresh curl -sS -c "$JAR" -b "$JAR" -X POST -H 'x-poke-slot: admin' -H 'x-requested-with: poke-web' -H "origin: $ORIGIN" -o "$L/04-body.json" -w 'http=%{http_code}\n' "$B/auth/refresh" &&
  jq '{user: .user.id, role: .user.role, sandbox: .user.sandboxId}' "$L/04-body.json" | tee -a "$L/04-admin-refresh.txt"
AT=$(jq -r .accessToken "$L/04-body.json")

step 05-catalog-ingredients curl -sS -o "$L/05-ingredients.json" -w 'http=%{http_code}\n' "$B/ingredients"
step 05-catalog-products curl -sS -o "$L/05-products.json" -w 'http=%{http_code}\n' "$B/products"
ing() { jq -r --arg s "$1" '(if type=="array" then . else .items end)[] | select(.slug==$s) | .id' "$L/05-ingredients.json"; }
RICE=$(ing rice); SALMON=$(ing salmon); EDAMAME=$(ing edamame); SHOYU=$(ing shoyu)
jq -r '(if type=="array" then . else .items end)[] | "\(.slug) \(.kind) \(.priceVnd) \(.kcal)"' "$L/05-products.json" | tee "$L/05-products.txt"
jq -r '(if type=="array" then . else .items end)[] | "\(.slug) \(.category) \(.priceVnd) \(.kcalPerPortion)"' "$L/05-ingredients.json" | tee "$L/05-ingredients.txt"
SIDE=$(jq -c '[(if type=="array" then . else .items end)[] | select(.kind=="SIDE")][0]' "$L/05-products.json")
SIDE_ID=$(jq -r .id <<<"$SIDE"); SIDE_KCAL=$(jq -r .kcal <<<"$SIDE"); SIDE_PRICE=$(jq -r .priceVnd <<<"$SIDE")
echo "side: $(jq -r .slug <<<"$SIDE") kcal=$SIDE_KCAL price=$SIDE_PRICE" | tee "$L/05-side.txt"

SEL=$(jq -nc --arg r "$RICE" --arg s "$SALMON" --arg e "$EDAMAME" --arg y "$SHOYU" '[{ingredientId:$r,portions:1},{ingredientId:$s,portions:2},{ingredientId:$e,portions:1},{ingredientId:$y,portions:1}]')
step 06-quote curl -sS -H 'content-type: application/json' -d "{\"selection\":$SEL}" -o "$L/06-quote.json" -w 'http=%{http_code}\n' "$B/bowls/quote" && cat "$L/06-quote.json" | tee -a "$L/06-quote.txt"; echo
BOWL_PRICE=$(jq -r .priceVnd "$L/06-quote.json")
EXPECTED=$((BOWL_PRICE + SIDE_PRICE + 15000))
BODY=$(jq -nc --argjson sel "$SEL" --arg side "$SIDE_ID" --argjson exp "$EXPECTED" '{paymentMethod:"CASH_ON_DELIVERY",contactName:"Fictional Customer",phone:"0900 000 000",address:"1 Fictional Street",lines:[{kind:"CUSTOM_BOWL",selection:$sel,quantity:1},{kind:"PRODUCT",productId:$side,quantity:1}],expectedTotalVnd:$exp}')
echo "$BODY" > "$L/07-request.json"
KEY=$(node -e 'console.log(crypto.randomUUID())')
step 07-place curl -sS -H "authorization: Bearer $CT" -H 'content-type: application/json' -H "idempotency-key: $KEY" -d "$BODY" -o "$L/07-order.json" -w 'http=%{http_code}\n' "$B/orders" &&
  jq '{status, totalKcal, subtotalVnd, deliveryFeeVnd, totalVnd, paymentStatus, lines: [.lines[] | {kind, nameEn, unitPriceVnd, unitKcal, quantity}]}' "$L/07-order.json" | tee -a "$L/07-place.txt"
ORDER=$(jq -r .id "$L/07-order.json")
echo "expected totalKcal = 705 + $SIDE_KCAL = $((705 + SIDE_KCAL))" | tee -a "$L/07-place.txt"

step 08-preparing curl -sS -H "authorization: Bearer $AT" -H 'content-type: application/json' -d '{"to":"PREPARING"}' -o "$L/08-body.json" -w 'http=%{http_code}\n' "$B/admin/orders/$ORDER/transition" &&
  jq '{status, events: [.events[] | {from, to, by}]}' "$L/08-body.json" | tee -a "$L/08-preparing.txt"
step 09-delivered curl -sS -H "authorization: Bearer $AT" -H 'content-type: application/json' -d '{"to":"DELIVERED"}' -o "$L/09-body.json" -w 'http=%{http_code}\n' "$B/admin/orders/$ORDER/transition" &&
  jq '{status, code, detail}' "$L/09-body.json" | tee -a "$L/09-delivered.txt"
echo "ORDER=$ORDER" > "$L/ids.txt"
echo "SANDBOX=$(jq -r .sandbox.id "$L/02-body.json")" >> "$L/ids.txt"
