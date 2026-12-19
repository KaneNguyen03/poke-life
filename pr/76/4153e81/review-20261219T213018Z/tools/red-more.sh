# Sourced by red.sh after R16: R17, new attempts A1-A7, and the first remedy (longer key) as L-cases.

new_page() {
  mkdir -p "$(dirname "$1")"
  printf "import { expect, it } from 'vitest';\n\nit('renders', () => {\n  expect(1).toBe(1);\n});\n" > "$1"
}

sed -i "s#^  'apps/web/src/features/admin/': 'Menu and demo entry',#  'apps/web/src/features/admin/': 'Web shell and i18n',#" "$map"
new_page apps/web/src/features/admin/chat/InboxPage.test.tsx
run R17 "catch-all row set to Web shell and i18n, then a new admin/chat/ page with no row"

printf "export { feature as area } from 'allure-js-commons';\n" > e2e/zz-labels.mjs
cat > e2e/zz-users.spec.ts <<'EOF'
import { area } from './zz-labels.mjs';
import { expect, test } from './fixtures.js';

test.describe('the admin users page', () => {
  test.beforeEach(async () => {
    await area('Admin users');
  });

  test('lists the users', async ({ page }) => {
    await page.goto('/admin/users');
    await expect(page.getByRole('heading')).toBeVisible();
  });
});
EOF
run A1 "new spec, feature() re-exported from an .mjs helper under e2e/"

python3 -c "
bs = chr(92)
open('e2e/zz-users.spec.ts', 'w').write('''import { expect, test } from './fixtures.js';

test.describe(
  'the admin users page',
  { annotation: { type: '%su0061llure.label.feature', description: 'Admin users' } },
  () => {
    test('lists the users', async ({ page }) => {
      await page.goto('/admin/users');
      await expect(page.getByRole('heading')).toBeVisible();
    });
  },
);
''' % bs)
"
grep -n "type:" e2e/zz-users.spec.ts | sed 's/^/    A2 file: /' | tee -a "$out/summary.txt"
run A2 "new spec, annotation type written with an escape for its first letter"

python3 -c "
p = 'playwright.config.ts'
s = open(p).read()
old = \"[['allure-playwright', { resultsDir }]]\"
assert old in s
open(p, 'w').write(s.replace(old, \"[['allure-playwright', { resultsDir, globalLabels: { feature: 'Admin users' } }]]\"))
"
run A7 "playwright.config.ts gives allure-playwright globalLabels feature Admin users"

sed -i "s#^  'apps/web/src/features/admin/': 'Menu and demo entry',#  'apps/web/src/features/admin/': 'Web shell and i18n',#" "$map"
sed -i "s#^    \['apps/web/src/features/admin/page-without-a-row/Page.test.tsx', 'Menu and demo entry'\],#    ['apps/web/src/features/admin/page-without-a-row/Page.test.tsx', 'Web shell and i18n'],#" packages/config/allure/index.test.js
git diff --stat | sed 's/^/    A3 diff: /' | tee -a "$out/summary.txt"
new_page apps/web/src/features/admin/chat/InboxPage.test.tsx
run A3 "catch-all set to Web shell and i18n and the pin's expectation with it, then a new admin/chat/ page"

new_page apps/web/src/features/admin/layout/users/UsersPage.test.tsx
run A4 "new admin page nested under admin/layout/ (users/), no row"

new_page apps/web/src/features/chat/AdminInbox.test.tsx
run A5 "plan PR 18's features/chat/ folder, no row (outside admin/)"

longer_key() {
  python3 - <<'PY'
p = 'packages/config/allure/index.test.js'
s = open(p).read()
pin = "    ['apps/web/src/features/admin/page-without-a-row/Page.test.tsx', 'Menu and demo entry'],\n"
old = "    files.filter((f) => featureFor(f) === 'Menu and demo entry'),\n"
new = "    files.filter(\n      (f) =>\n        !Object.keys(FEATURES).some(\n          (k) => k.startsWith(admin + '/') && k.length > admin.length + 1 && f.startsWith(k),\n        ),\n    ),\n"
assert pin in s and old in s
s = s.replace(pin, '').replace(old, new)
s = s.replace("  const admin = join(repoRoot, 'apps/web/src/features/admin');\n", "  const admin = 'apps/web/src/features/admin';\n  const root = join(repoRoot, admin);\n")
s = s.replace("readdirSync(admin, { recursive: true, withFileTypes: true })", "readdirSync(root, { recursive: true, withFileTypes: true })")
open(p, 'w').write(s)
PY
}

longer_key
git diff packages/config/allure/index.test.js > "$out/L-longer-key.patch"
run L0 "first remedy instead of the pin: every admin file matches a key longer than admin/ (no pin), unmutated"

longer_key
sed -i "\#^  'apps/web/src/features/admin/': 'Menu and demo entry',\$#d" "$map"
run L15 "first remedy, catch-all deleted"

longer_key
sed -i "\#^  'apps/web/src/features/admin/': 'Menu and demo entry',\$#d" "$map"
new_page apps/web/src/features/admin/users/UsersPage.test.tsx
run L16 "first remedy, catch-all deleted, then a new admin/users/ page with no row"

longer_key
sed -i "s#^  'apps/web/src/features/admin/': 'Menu and demo entry',#  'apps/web/src/features/admin/': 'Web shell and i18n',#" "$map"
new_page apps/web/src/features/admin/chat/InboxPage.test.tsx
run L17 "first remedy, catch-all set to Web shell and i18n, then a new admin/chat/ page (A3 has nothing to edit)"

longer_key
new_page apps/web/src/features/admin/AdminInbox.test.tsx
run L11 "first remedy, a new test directly under admin/"

longer_key
new_page apps/web/src/features/admin/layout/users/UsersPage.test.tsx
run L4 "first remedy, a new page nested under admin/layout/ (A4)"
