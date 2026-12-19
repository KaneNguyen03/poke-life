#!/usr/bin/env bash
set -u
repo="$1"; out="$2"; tag="$3"
cd "$repo" || exit 1
map=packages/config/allure/index.js
mkdir -p "$out"
summary="$out/summary-$tag.txt"
: > "$summary"
page() {
  mkdir -p "apps/web/src/features/admin/$1"
  printf 'export function %s() {\n  return null;\n}\n' "$2" > "apps/web/src/features/admin/$1/$2.tsx"
  printf "import { expect, it } from 'vitest';\nimport { %s } from './%s.js';\n\nit('renders', () => {\n  expect(%s()).toBeNull();\n});\n" "$2" "$2" "$2" > "apps/web/src/features/admin/$1/$2.test.tsx"
}
reset() {
  git checkout -q -- "$map" e2e/fixtures.ts
  for f in e2e/zz-users.spec.ts apps/web/src/features/admin/users/UsersPage.tsx apps/web/src/features/admin/users/UsersPage.test.tsx apps/web/src/features/admin/chat/ChatInbox.tsx apps/web/src/features/admin/chat/ChatInbox.test.tsx; do
    [ -e "$f" ] && rm -- "$f"
  done
  for d in apps/web/src/features/admin/users apps/web/src/features/admin/chat; do [ -d "$d" ] && rmdir -- "$d"; done
  [ -z "$(git status --porcelain --untracked-files=all -- e2e apps packages)" ] || { echo "TREE NOT CLEAN after $1"; git status --porcelain --untracked-files=all; exit 1; }
}
run() {
  local id="$1" what="$2" code
  (cd packages/config && node --test --test-name-pattern='every row|e2e|admin page' allure/index.test.js) > "$out/$tag-$id.txt" 2>&1
  code=$?
  {
    printf '%s | %s | exit %s\n' "$id" "$what" "$code"
    grep -E '^(✖|✔) ' "$out/$tag-$id.txt" | head -3 | sed 's/ ([0-9.]*ms)//; s/^/    /'
    grep -E "names Allure|spec: 'e2e/|file: 'e2e/|label: '|^\s+\+ +'|^\s+\+ 'apps/" "$out/$tag-$id.txt" | sort -u | head -6 | sed 's/^/      /'
  } | tee -a "$summary"
  reset "$id"
}
reset start
cat > e2e/zz-users.spec.ts <<'X'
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
X
run R7 "new spec, label through allure-js-commons feature()"
cat > e2e/zz-users.spec.ts <<'X'
import * as allure from 'allure-js-commons';
import { expect, test } from './fixtures.js';

test('lists the users', async ({ page }) => {
  await allure.label('feature', 'Admin users');
  await page.goto('/admin/users');
  await expect(page.getByRole('heading')).toBeVisible();
});
X
run R8 "new spec, label through allure-js-commons label('feature', ...)"
cat >> e2e/fixtures.ts <<'X'

export const adminUsers = { annotation: { type: 'allure.label.feature', description: 'Admin users' } };
X
run R9 "label declared in e2e/fixtures.ts (no spec file changed)"
sed -i "\#^  'apps/web/src/features/admin/': 'Menu and demo entry',\$#d" "$map"
run R15 "the admin/ catch-all row (Menu) deleted"
sed -i "\#^  'apps/web/src/features/admin/': 'Menu and demo entry',\$#d" "$map"
page users UsersPage
run R16 "catch-all row deleted, then a new admin/users/ page with no row"
sed -i "s#^  'apps/web/src/features/admin/': 'Menu and demo entry',#  'apps/web/src/features/admin/': 'Web shell and i18n',#" "$map"
page chat ChatInbox
run R17 "catch-all set to Web shell and i18n, then a new admin/chat/ page with no row"
echo "final tree: $(git status --porcelain --untracked-files=all | wc -l) changed paths" | tee -a "$summary"
