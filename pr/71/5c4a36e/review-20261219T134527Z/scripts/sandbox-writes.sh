#!/usr/bin/env bash
set -uo pipefail
cd <clone>
API="localhost:$(npm run -s dev:env -- --get PORT)/api/v1"
J=<scratch>/probe/jar
mkdir -p "$J"
ORIGIN="$(npm run -s dev:env -- --get WEB_ORIGINS | cut -d, -f1)"
C=(-H 'content-type: application/json' -H 'x-requested-with: poke-web' -H "origin: $ORIGIN")

echo '## real admin signs in'
real=$(curl -s -c "$J/real" "${C[@]}" -H 'x-poke-slot: admin' -X POST "$API/auth/login" \
  -d '{"email":"admin@dev.poke","password":"poke-dev-password"}' | jq -r .accessToken)
echo "real admin token: ${#real} characters"
snap() { curl -s -H "authorization: Bearer $real" "$API/admin/ingredients?limit=50"; curl -s -H "authorization: Bearer $real" "$API/admin/products?limit=50"; }
before=$(snap | sha256sum | cut -c1-16)
echo "catalog hash before: $before"

echo '## a demo starts, then "Open admin view"'
cust=$(curl -s -c "$J/demo" -b "$J/demo" "${C[@]}" -X POST "$API/demo/sandboxes" | jq -r .accessToken)
echo "demo customer token: ${#cust} characters"
code=$(curl -s -o /dev/null -w '%{http_code}' -c "$J/demo" -b "$J/demo" "${C[@]}" -H "authorization: Bearer $cust" -X POST "$API/demo/sandboxes/current/admin-session")
echo "admin-session: HTTP $code"
demo=$(curl -s -c "$J/demo" -b "$J/demo" "${C[@]}" -H 'x-poke-slot: admin' -X POST "$API/auth/refresh" | jq -r .accessToken)
echo "demo admin token: ${#demo} characters"
curl -s -H "authorization: Bearer $demo" "$API/me" | jq -c '{role, sandbox: (.sandboxId != null)}' 2>/dev/null || true

echo '## what the demo admin reads: the same catalog as the real admin?'
mine=$(curl -s -H "authorization: Bearer $demo" "$API/admin/ingredients?limit=50"; curl -s -H "authorization: Bearer $demo" "$API/admin/products?limit=50")
echo "demo admin's catalog hash: $(printf '%s' "$mine" | sha256sum | cut -c1-16) (real admin's: $before)"

ing=$(curl -s -H "authorization: Bearer $real" "$API/admin/ingredients?limit=50" | jq -r '.[] | select(.slug=="edamame") | .id')
bowl=$(curl -s -H "authorization: Bearer $real" "$API/admin/products?limit=50" | jq -r '.[] | select(.slug=="classic-salmon") | .id')
rice=$(curl -s -H "authorization: Bearer $real" "$API/admin/ingredients?limit=50" | jq -r '.[] | select(.category=="BASE") | .id' | head -1)

w() {
  local label=$1 method=$2 path=$3 body=${4:-}
  local args=(-s -w '\nHTTP %{http_code}' -H "authorization: Bearer $demo" "${C[@]}" -X "$method" "$API$path")
  [ -n "$body" ] && args+=(-d "$body")
  local out; out=$(curl "${args[@]}")
  echo "$label: $(echo "$out" | tail -1) $(echo "$out" | head -n -1 | jq -c '{code}' 2>/dev/null)"
}
echo '## each catalog write, as the demo admin'
w 'create ingredient' POST /admin/ingredients '{"slug":"sandbox-yuzu","nameEn":"Yuzu","nameVi":"Yuzu","category":"TOPPING","kcalPerPortion":10,"priceVnd":5000,"portionGrams":20}'
w 'edit ingredient' PATCH "/admin/ingredients/$ing" '{"nameEn":"Edamame by sandbox"}'
w 'availability' PATCH "/admin/ingredients/$ing" '{"isAvailable":false}'
w 'archive ingredient' POST "/admin/ingredients/$ing/archive"
w 'create side' POST /admin/products '{"kind":"SIDE","slug":"sandbox-side","nameEn":"S","nameVi":"S","descEn":"S","descVi":"S","priceVnd":1000,"kcal":10}'
w 'create bowl' POST /admin/products "{\"kind\":\"SIGNATURE_BOWL\",\"slug\":\"sandbox-bowl\",\"nameEn\":\"B\",\"nameVi\":\"B\",\"descEn\":\"B\",\"descVi\":\"B\",\"priceVnd\":1000,\"recipe\":[{\"ingredientId\":\"$rice\",\"portions\":1}]}"
w 'edit product' PATCH "/admin/products/$bowl" '{"priceVnd":1}'
w 'photo address' PATCH "/admin/products/$bowl" '{"imageUrl":"https://example.com/x.webp"}'
w 'recipe' PATCH "/admin/products/$bowl/recipe" "{\"recipe\":[{\"ingredientId\":\"$rice\",\"portions\":5}]}"
w 'archive product' POST "/admin/products/$bowl/archive"
w 'invalid body' POST /admin/products '{"nope":1}'
after=$(snap | sha256sum | cut -c1-16)
echo "catalog hash after: $after ($( [ "$before" = "$after" ] && echo unchanged || echo CHANGED))"
