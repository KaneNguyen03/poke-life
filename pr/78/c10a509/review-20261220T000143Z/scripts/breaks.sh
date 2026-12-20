#!/usr/bin/env bash
set -uo pipefail
c=<scratch>/clone
cd "$c" || exit 1
map=packages/config/allure/index.js
spec=packages/config/allure/index.test.js

selftest() {
  local out code
  out="$(cd packages/config && node --test allure/index.test.js 2>&1)"; code=$?
  echo "  self-test exit $code; $(printf '%s\n' "$out" | grep -E '^ℹ (pass|fail) ' | tr '\n' ' ')"
  printf '%s\n' "$out" | grep -E '^✖ ' | grep -v 'failing tests' | sed 's/ ([0-9.]*ms)$//' | sort -u | sed 's/^/  red: /'
  printf '%s\n' "$out" | grep -m3 -oE "AssertionError \[ERR_ASSERTION\]: .*|^\s+\+   '[^']+'" | sed 's/^ */  /'
}
pr18() {
  mkdir -p apps/web/src/features/admin/chat apps/web/src/features/chat
  printf 'export function AdminInbox() {\n  return null;\n}\n' > apps/web/src/features/admin/chat/AdminInbox.tsx
  printf 'export function ChatDrawer() {\n  return null;\n}\n' > apps/web/src/features/chat/ChatDrawer.tsx
}
unpr18() {
  rm -f -- apps/web/src/features/admin/chat/AdminInbox.tsx apps/web/src/features/chat/ChatDrawer.tsx
  rmdir -- apps/web/src/features/admin/chat apps/web/src/features/chat
}
restore() { git checkout -q -- "$map" "$spec"; }
clean() { local s; s="$(git status --porcelain)"; [ -z "$s" ] || { echo "  NOT CLEAN: $s"; exit 3; }; }

echo "== B-lint: an unused variable in index.js (job lint)"
printf '\nconst unused = 1;\n' >> "$map"
(cd packages/config && npx --no-install eslint allure/index.js --max-warnings 0 2>&1 | grep -E "error|warning" | head -2); echo "  eslint exit ${PIPESTATUS[0]}"
restore; clean

echo "== B-typecheck: featureFor(1) in index.test.js (job typecheck)"
printf '\nfeatureFor(1);\n' >> "$spec"
(npm run typecheck -w @poke-life/config 2>&1 | grep -E "error TS" | head -2); echo "  typecheck exit ${PIPESTATUS[0]}"
restore; clean

echo "== B-prettier: the new rows double-quoted (job lint, prettier --check)"
sed -i "s|  'apps/api/src/modules/chat/': 'Chat',|  \"apps/api/src/modules/chat/\": \"Chat\",|" "$map"
npx --no-install prettier --check "$map" 2>&1 | tail -1; echo "  prettier exit ${PIPESTATUS[0]}"
restore; clean

echo "== V5 value case: 'apps/web/src/features/chat/' -> 'chat'"
sed -i "s|  'apps/web/src/features/chat/': 'Chat',|  'apps/web/src/features/chat/': 'chat',|" "$map"
selftest; restore; clean

echo "== V6 'apps/api/src/modules/chat/' -> 'API platform'"
sed -i "s|  'apps/api/src/modules/chat/': 'Chat',|  'apps/api/src/modules/chat/': 'API platform',|" "$map"
selftest; restore; clean

echo "== V7 trailing slash dropped: 'apps/api/src/modules/chat/' -> 'apps/api/src/modules/chat'"
sed -i "s|  'apps/api/src/modules/chat/': 'Chat',|  'apps/api/src/modules/chat': 'Chat',|" "$map"
selftest; echo "  featureFor of a sibling module: $(node --input-type=module -e "import { featureFor } from './$map'; console.log(featureFor('apps/api/src/modules/chatbot/x.test.ts'))")"
restore; clean

echo "== V8 two-line edit in step: drop the admin/chat row and expect 'Menu and demo entry' on its row-test line; no PR 18 file yet"
grep -vF "  'apps/web/src/features/admin/chat/': 'Chat'," "$map" > "$map.tmp" && mv -- "$map.tmp" "$map"
sed -i "s|\['apps/web/src/features/admin/chat/AdminInbox.test.tsx', 'Chat'\]|['apps/web/src/features/admin/chat/AdminInbox.test.tsx', 'Menu and demo entry']|" "$spec"
git diff --stat | tail -1
selftest
echo "== V8' the same, once PR 18's admin/chat file exists"
pr18; selftest; unpr18
restore; clean

echo "== V9 (#76 N2 A3, not this PR's) catch-all and its pin both set to 'Web shell and i18n', admin/chat row dropped with its line in step, PR 18 files present"
grep -vF "  'apps/web/src/features/admin/chat/': 'Chat'," "$map" > "$map.tmp" && mv -- "$map.tmp" "$map"
sed -i "s|  'apps/web/src/features/admin/': 'Menu and demo entry',|  'apps/web/src/features/admin/': 'Web shell and i18n',|" "$map"
sed -i "s|\['apps/web/src/features/admin/page-without-a-row/Page.test.tsx', 'Menu and demo entry'\]|['apps/web/src/features/admin/page-without-a-row/Page.test.tsx', 'Web shell and i18n']|" "$spec"
sed -i "s|\['apps/web/src/features/admin/chat/AdminInbox.test.tsx', 'Chat'\]|['apps/web/src/features/admin/chat/AdminInbox.test.tsx', 'Web shell and i18n']|" "$spec"
git diff --stat | tail -1
pr18; selftest; unpr18
restore; clean
echo done
