#!/usr/bin/env bash
set -uo pipefail
cd <clone>
API="localhost:$(npm run -s dev:env -- --get PORT)/api/v1"
ORIGIN="$(npm run -s dev:env -- --get WEB_ORIGINS | cut -d, -f1)"
C=(-H 'content-type: application/json' -H 'x-requested-with: poke-web' -H "origin: $ORIGIN")
I=<scratch>/probe/ingredients.json
id() { jq -r --arg s "$1" '.[] | select(.slug==$s) | .id' "$I"; }
echo '$ curl -X POST $API/auth/login -H "x-poke-slot: customer" -d {"email":"customer@dev.poke",...}'
tok=$(curl -s "${C[@]}" -H 'x-poke-slot: customer' -X POST "$API/auth/login" -d '{"email":"customer@dev.poke","password":"poke-dev-password"}' | jq -r .accessToken)
echo "access token: ${#tok} characters"
sel=$(jq -nc --arg r "$(id rice)" --arg s "$(id salmon)" --arg e "$(id edamame)" --arg y "$(id shoyu)" '[{ingredientId:$r,portions:1},{ingredientId:$s,portions:1},{ingredientId:$e,portions:1},{ingredientId:$y,portions:1}]')
body=$(jq -nc --argjson sel "$sel" '{paymentMethod:"CASH_ON_DELIVERY",contactName:"Dev Customer",phone:"0900000000",address:"1 Demo Street, District 1",lines:[{kind:"CUSTOM_BOWL",selection:$sel,quantity:1}],expectedTotalVnd:100000}')
echo '$ curl -X POST $API/orders -H "authorization: Bearer <token>" -H "idempotency-key: <uuid>" -d <body>'
echo "body: $body"
curl -s -w '\nHTTP %{http_code}\n' "${C[@]}" -H "authorization: Bearer $tok" -H "idempotency-key: $(cat /proc/sys/kernel/random/uuid)" -X POST "$API/orders" -d "$body" | jq -c 'del(.traceId)? // .' 2>/dev/null || true
echo '$ curl -X POST $API/bowls/quote (same selection)'
curl -s -w '\nHTTP %{http_code}\n' "${C[@]}" -X POST "$API/bowls/quote" -d "{\"selection\":$sel}"
