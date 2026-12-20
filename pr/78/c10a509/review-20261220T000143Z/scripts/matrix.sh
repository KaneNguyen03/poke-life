#!/usr/bin/env bash
set -uo pipefail
clone="$1"
cd "$clone" || exit 1
map=packages/config/allure/index.js
spec=packages/config/allure/index.test.js
created=()

selftest() {
  local out
  out="$(cd packages/config && node --test allure/index.test.js 2>&1)"
  local code=$?
  echo "  exit $code; $(printf '%s\n' "$out" | grep -E '^ℹ (pass|fail) ' | tr '\n' ' ')"
  printf '%s\n' "$out" | grep -E '^✖ ' | sed 's/ ([0-9.]*ms)$//' | sort -u | sed 's/^/  red: /'
  printf '%s\n' "$out" | grep -E "^\s+(apps|e2e|packages)/[^ ]+ *$|^\s+\+ actual|^\s+- expected|^\s+[+-]   '|^\s+[+-] +\{|^\s+[+-] +(file|label):|^\s+[+-] +'" | head -12 | sed 's/^/    /'
}

pr18() {
  mkdir -p apps/web/src/features/admin/chat apps/web/src/features/chat
  printf 'export function AdminInbox() {\n  return null;\n}\n' > apps/web/src/features/admin/chat/AdminInbox.tsx
  printf 'export function ChatDrawer() {\n  return null;\n}\n' > apps/web/src/features/chat/ChatDrawer.tsx
  cat > e2e/zz-chat.spec.ts <<'EOF'
import { test } from '@playwright/test';

test.describe('chat', { annotation: { type: 'allure.label.feature', description: 'Chat' } }, () => {
  test('placeholder', () => {});
});
EOF
  created+=(apps/web/src/features/admin/chat/AdminInbox.tsx apps/web/src/features/chat/ChatDrawer.tsx e2e/zz-chat.spec.ts)
}

unpr18() {
  rm -f -- apps/web/src/features/admin/chat/AdminInbox.tsx apps/web/src/features/chat/ChatDrawer.tsx e2e/zz-chat.spec.ts
  rmdir -- apps/web/src/features/admin/chat apps/web/src/features/chat
}

restore() { git checkout -q -- "$map" "$spec"; }

check_clean() {
  local s
  s="$(git status --porcelain)"
  [ -z "$s" ] || { echo "  NOT CLEAN: $s"; exit 3; }
}

echo "== H0 head, as is"
selftest; check_clean

echo "== M1 main's map, head's self-test (the four new row-test lines against main's map)"
git show origin/main:"$map" > "$map"
selftest; restore; check_clean

echo "== M2 main's map and main's self-test, plus PR 18-shaped files (admin/chat/AdminInbox.tsx, features/chat/ChatDrawer.tsx, e2e/zz-chat.spec.ts label Chat)"
git show origin/main:"$map" > "$map"; git show origin/main:"$spec" > "$spec"; pr18
selftest; unpr18; restore; check_clean

echo "== M3 main's map and head's self-test, plus PR 18-shaped files"
git show origin/main:"$map" > "$map"; pr18
selftest; unpr18; restore; check_clean

echo "== H1 head, plus PR 18-shaped files"
pr18
selftest; unpr18; check_clean

echo "== H2 head, plus a new admin page with no row: apps/web/src/features/admin/users/UsersPage.tsx"
mkdir -p apps/web/src/features/admin/users
printf 'export function UsersPage() {\n  return null;\n}\n' > apps/web/src/features/admin/users/UsersPage.tsx
selftest
rm -f -- apps/web/src/features/admin/users/UsersPage.tsx; rmdir -- apps/web/src/features/admin/users; check_clean

echo "== H3 head, plus an e2e label that is not a FEATURES value: 'Chats'"
cat > e2e/zz-chat.spec.ts <<'EOF'
import { test } from '@playwright/test';

test.describe('chat', { annotation: { type: 'allure.label.feature', description: 'Chats' } }, () => {
  test('placeholder', () => {});
});
EOF
selftest; rm -f -- e2e/zz-chat.spec.ts; check_clean

for row in "apps/api/src/modules/chat/" "apps/api/test/chat/" "apps/web/src/features/chat/" "apps/web/src/features/admin/chat/"; do
  echo "== D delete the row '$row' alone"
  grep -vF "  '$row': 'Chat'," "$map" > "$map.tmp" && mv -- "$map.tmp" "$map"
  echo "  rows now: $(grep -c "': 'Chat'," "$map")"
  selftest; restore; check_clean
done

echo "== D' delete the row 'apps/web/src/features/admin/chat/' alone, plus PR 18-shaped files"
grep -vF "  'apps/web/src/features/admin/chat/': 'Chat'," "$map" > "$map.tmp" && mv -- "$map.tmp" "$map"; pr18
selftest; unpr18; restore; check_clean

echo "== V1 'apps/web/src/features/admin/chat/' set to 'Web shell and i18n'"
sed -i "s|  'apps/web/src/features/admin/chat/': 'Chat',|  'apps/web/src/features/admin/chat/': 'Web shell and i18n',|" "$map"
git diff --stat -- "$map" | tail -1
selftest; restore; check_clean

echo "== V2 every 'Chat' value renamed 'Chats' (rows and row test), plus PR 18-shaped files with the label Chat"
sed -i "s|': 'Chat',|': 'Chats',|" "$map"; sed -i "s|', 'Chat'\],|', 'Chats'],|" "$spec"; pr18
git diff --stat | tail -1
selftest; unpr18; restore; check_clean

echo "== V3 prefix typo: 'apps/web/src/features/admin/chat/' -> 'apps/web/src/features/admin/chats/', plus PR 18-shaped files"
sed -i "s|  'apps/web/src/features/admin/chat/': 'Chat',|  'apps/web/src/features/admin/chats/': 'Chat',|" "$map"; pr18
selftest; unpr18; restore; check_clean

echo "== V4 the four rows moved to the end of the map (order must not matter)"
grep -vF "': 'Chat'," "$map" > "$map.tmp"
python3 - "$map.tmp" <<'EOF'
import sys
p = sys.argv[1]
t = open(p).read()
rows = "".join(f"  '{r}': 'Chat',\n" for r in ["apps/api/src/modules/chat/", "apps/api/test/chat/", "apps/web/src/features/chat/", "apps/web/src/features/admin/chat/"])
t = t.replace("  'packages/domain/': 'Domain rules',\n};", "  'packages/domain/': 'Domain rules',\n" + rows + "};", 1)
open(p, "w").write(t)
EOF
mv -- "$map.tmp" "$map"
git diff --stat -- "$map" | tail -1
selftest; restore; check_clean

echo "== F features.mjs Chat"
node scripts/qa/allure/features.mjs "$map" Chat; echo "  head: exit $?"
git show origin/main:"$map" > ../qa/main-index.js
node scripts/qa/allure/features.mjs ../qa/main-index.js Chat; echo "  main: exit $?"
check_clean
echo "done"
