#!/usr/bin/env bash
set -u
repo="$1"; out="$2"
map="$repo/packages/config/allure/index.js"
run() {
  local name="$1"
  ( cd "$repo/packages/config" && node --test --test-name-pattern='every row|e2e spec declares|admin page is filed' allure/index.test.js ) > "$out/red-$name.txt" 2>&1
  local code=$?
  echo "exit $code" >> "$out/red-$name.txt"
  echo "== $name (exit $code)"
  grep -E "^(✔|✖) " "$out/red-$name.txt" | head -3
  grep -E "^\s+(\+ |actual:|message:|e2e/.* declares)" "$out/red-$name.txt" | grep -v "^\s*+ actual - expected" | head -6
}
restore() { git -C "$repo" checkout -- packages/config/allure/index.js; }

sed -i "s/'Admin statistics'/'Admin stats'/" "$map"; git -C "$repo" diff --stat; run M1-feature-renamed; restore

printf "import { test } from './fixtures';\ntest.describe('users', { annotation: { type: 'allure.label.feature', description: 'Admin users' } }, () => {});\n" > "$repo/e2e/zz-probe-users.spec.ts"
run M2-new-spec-unknown-label; rm -- "$repo/e2e/zz-probe-users.spec.ts"

printf "import { test } from './fixtures';\ntest.describe('form', { annotation: { description: 'Orders', type: 'allure.label.feature' } }, () => {});\n" > "$repo/e2e/zz-probe-form.spec.ts"
run M3-new-spec-unreadable-label; rm -- "$repo/e2e/zz-probe-form.spec.ts"

sed -i "\#'apps/web/src/features/admin/orders/': 'Orders',#d" "$map"; git -C "$repo" diff --stat; run M4-orders-row-deleted; restore

mkdir "$repo/apps/web/src/features/admin/users"
printf "export {};\n" > "$repo/apps/web/src/features/admin/users/UsersPage.test.tsx"
run M5-new-admin-page-without-row
rm -- "$repo/apps/web/src/features/admin/users/UsersPage.test.tsx"; rmdir -- "$repo/apps/web/src/features/admin/users"

sed -i "s#'apps/web/src/features/admin/catalog/': 'Catalog',#'apps/web/src/features/admin/catalog/': 'Orders',#" "$map"; git -C "$repo" diff --stat; run M6-catalog-row-wrong-feature; restore

sed -i "\#'apps/api/test/stats/': 'Admin statistics',#d" "$map"; git -C "$repo" diff --stat; run M7-api-stats-test-row-deleted; restore

echo "== after restore"; git -C "$repo" status --porcelain --untracked-files=all; echo "status-end"
