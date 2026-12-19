#!/usr/bin/env bash
set -uo pipefail
cd <clone>
target=$1
db=$(node scripts/dev-env.mjs --get POKE_DB_NAME)
sql() { scripts/docker.sh compose -f infra/compose.dev.yml exec -T db psql -U poke -d "$db" -tA -c "$1"; }
have_i=$(sql "select count(*) from ingredients")
have_p=$(sql "select count(*) from products")
echo "before: ingredients $have_i, products $have_p; target $target each"
sql "insert into ingredients (id, slug, name_en, name_vi, category, kcal_per_portion, price_vnd, portion_grams, tags, max_portions, is_available, updated_at)
     select gen_random_uuid(), 'zz-bulk-ingredient-' || lpad(n::text, 3, '0'), 'Bulk ingredient ' || n, 'Nguyên liệu ' || n, 'TOPPING', n, 1000 * n, 10, '{}', 3, true, now()
     from generate_series($have_i + 1, $target) as n on conflict do nothing" >/dev/null
sql "insert into products (id, slug, kind, name_en, name_vi, desc_en, desc_vi, price_vnd, kcal, is_available, updated_at)
     select gen_random_uuid(), 'zz-bulk-side-' || lpad(n::text, 3, '0'), 'SIDE', 'Bulk side ' || n, 'Món phụ ' || n, 'A side.', 'Một món.', 1000 * n, n, true, now()
     from generate_series($have_p + 1, $target) as n on conflict do nothing" >/dev/null
echo "after: ingredients $(sql "select count(*) from ingredients"), products $(sql "select count(*) from products")"
