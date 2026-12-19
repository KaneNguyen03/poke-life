#!/usr/bin/env bash
set -u
clone=<scratch>/clone
out=<scratch>/logs/06-red
mkdir -p "$out"
cd "$clone" || exit 1
map=packages/config/allure/index.js

spec_annotation() {
  cat > "$1" <<EOF
import { expect, test } from './fixtures.js';

test.describe(
  'the admin users page',
  { annotation: { type: '$2', description: '$3' } },
  () => {
    test('lists the users', async ({ page }) => {
      await page.goto('/admin/users');
      await expect(page.getByRole('heading')).toBeVisible();
    });
  },
);
EOF
}

reset() {
  git checkout -q -- "$map" e2e/fixtures.ts packages/config/allure/index.test.js playwright.config.ts
  for f in e2e/zz-users.spec.ts e2e/admin/zz-users.spec.ts apps/web/src/features/admin/users/UsersPage.test.tsx apps/web/src/features/admin/users/UsersPage.tsx apps/web/src/features/admin/AdminInbox.test.tsx e2e/zz-labels.mjs apps/web/src/features/admin/chat/InboxPage.test.tsx apps/web/src/features/admin/layout/users/UsersPage.test.tsx apps/web/src/features/chat/AdminInbox.test.tsx; do
    [ -e "$f" ] && rm -- "$f"
  done
  [ -d e2e/admin ] && rmdir e2e/admin
  for d in apps/web/src/features/admin/users apps/web/src/features/admin/chat apps/web/src/features/admin/layout/users apps/web/src/features/chat; do [ -d "$d" ] && rmdir "$d"; done
  [ -z "$(git status --porcelain --untracked-files=all)" ] || { echo "TREE NOT CLEAN after $1"; git status --porcelain --untracked-files=all; exit 1; }
}

run() {
  local id="$1" what="$2" code
  (cd packages/config && node --test allure/index.test.js) > "$out/$id.txt" 2>&1
  code=$?
  {
    printf '%s | %s | exit %s\n' "$id" "$what" "$code"
    grep -E '^✖ ' "$out/$id.txt" | sort -u | sed 's/ ([0-9.]*ms)//; s/^/    /'
    grep -E "declares a feature label in a form|names Allure outside|file: 'e2e/|spec: 'e2e/|label: '|page-without-a-row|^\+   '|^\+ +'apps/" "$out/$id.txt" | sort -u | head -8 | sed 's/^/      /'
  } | tee -a "$out/summary.txt"
  reset "$id"
}

: > "$out/summary.txt"
reset start

git show origin/main:"$map" > "$map"
run R0 "main's map under the head's tests"

sed -i "s/'Admin statistics'/'Admin stats'/" "$map"
run R1 "the new feature renamed Admin stats in the map"

spec_annotation e2e/zz-users.spec.ts allure.label.feature 'Admin users'
run R2 "new spec declaring Admin users (not a value)"

cat > e2e/zz-users.spec.ts <<'EOF'
import { expect, test } from './fixtures.js';

test.describe('the admin users page', { annotation: { description: 'Admin users', type: 'allure.label.feature' } }, () => {
  test('lists the users', async ({ page }) => {
    await page.goto('/admin/users');
    await expect(page.getByRole('heading')).toBeVisible();
  });
});
EOF
run R3 "new spec, keys written description first"

mkdir -p e2e/admin
spec_annotation e2e/admin/zz-users.spec.ts allure.label.feature 'Admin users'
run R4 "new spec in a subfolder declaring Admin users"

spec_annotation e2e/zz-users.spec.ts @allure.label.feature 'Admin users'
run R5 "new spec, annotation type @allure.label.feature (allure-playwright reads it)"

cat > e2e/zz-users.spec.ts <<'EOF'
import { expect, test } from './fixtures.js';

test.describe('the admin users page', () => {
  test('lists the users @allure.label.feature:Admin_users', async ({ page }) => {
    await page.goto('/admin/users');
    await expect(page.getByRole('heading')).toBeVisible();
  });
});
EOF
run R6 "new spec, label in the test title metadata"

cat > e2e/zz-users.spec.ts <<'EOF'
import { feature } from 'allure-js-commons';
import { expect, test } from './fixtures.js';

test.describe('the admin users page', () => {
  test.beforeEach(async () => {
    await feature('Admin users');
  });

  test('lists the users', async ({ page }) => {
    await page.goto('/admin/users');
    await expect(page.getByRole('heading')).toBeVisible();
  });
});
EOF
run R7 "new spec, label through allure-js-commons feature()"

cat > e2e/zz-users.spec.ts <<'EOF'
import * as allure from 'allure-js-commons';
import { expect, test } from './fixtures.js';

test('lists the users', async ({ page }) => {
  await allure.label('feature', 'Admin users');
  await page.goto('/admin/users');
  await expect(page.getByRole('heading')).toBeVisible();
});
EOF
run R8 "new spec, label through allure-js-commons label('feature', ...)"

cat >> e2e/fixtures.ts <<'EOF'

export const adminUsers = { annotation: { type: 'allure.label.feature', description: 'Admin users' } };
EOF
run R9 "label declared in e2e/fixtures.ts (no spec file changed)"

mkdir -p apps/web/src/features/admin/users
printf 'export function UsersPage() {\n  return null;\n}\n' > apps/web/src/features/admin/users/UsersPage.tsx
printf "import { expect, it } from 'vitest';\nimport { UsersPage } from './UsersPage.js';\n\nit('renders', () => {\n  expect(UsersPage()).toBeNull();\n});\n" > apps/web/src/features/admin/users/UsersPage.test.tsx
run R10 "new admin page folder admin/users/ with a test, no row"

printf "import { expect, it } from 'vitest';\n\nit('renders', () => {\n  expect(1).toBe(1);\n});\n" > apps/web/src/features/admin/AdminInbox.test.tsx
run R11 "new admin test file directly under admin/, no row"

sed -i "\#^  'apps/web/src/features/admin/layout/': 'Auth and session slots',\$#d" "$map"
run R12 "admin layout row deleted"

sed -i "s#^  'apps/web/src/features/admin/stats/': 'Admin statistics',#  'apps/web/src/features/admin/stats/': 'Orders',#" "$map"
run R13 "admin stats web row -> Orders"

sed -i "s#^  'apps/api/src/modules/stats/': 'Admin statistics',#  'apps/api/src/modules/stats/': 'Orders',#" "$map"
run R14 "API stats module row -> Orders"

sed -i "\#^  'apps/web/src/features/admin/': 'Menu and demo entry',\$#d" "$map"
run R15 "the admin/ catch-all row (Menu) deleted"

sed -i "\#^  'apps/web/src/features/admin/': 'Menu and demo entry',\$#d" "$map"
mkdir -p apps/web/src/features/admin/users
printf 'export function UsersPage() {\n  return null;\n}\n' > apps/web/src/features/admin/users/UsersPage.tsx
printf "import { expect, it } from 'vitest';\nimport { UsersPage } from './UsersPage.js';\n\nit('renders', () => {\n  expect(UsersPage()).toBeNull();\n});\n" > apps/web/src/features/admin/users/UsersPage.test.tsx
node -e "import('$clone/packages/config/allure/index.js').then(m => console.log('    featureFor(admin/users/UsersPage.test.tsx) =', m.featureFor('apps/web/src/features/admin/users/UsersPage.test.tsx')))" | tee -a "$out/summary.txt"
run R16 "catch-all row deleted, then a new admin/users/ page with no row"

. <scratch>/tools/red-more.sh
echo "final tree: $(git status --porcelain --untracked-files=all | wc -l) changed paths" | tee -a "$out/summary.txt"
