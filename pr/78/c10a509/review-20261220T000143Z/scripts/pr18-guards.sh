#!/usr/bin/env bash
set -uo pipefail
s=<scratch>
c="$s/clone"
g="$s/guards/scripts/guards"
cd "$c" || exit 1
export GUARDS_REPO="$c"
head=c10a509b57b6b632b071eb0dc0c41d804b132509
[ "$(git rev-parse HEAD)" = "$head" ] || { echo "not at head"; exit 1; }
gc() { git -c user.name=qa -c user.email=qa@invalid -c commit.gpgsign=false "$@"; }
title='feat(chat): customer drawer and admin inbox'

mkdir -p apps/web/src/features/chat apps/web/src/features/admin/chat
printf 'export function ChatDrawer() {\n  return null;\n}\n' > apps/web/src/features/chat/ChatDrawer.tsx
printf 'export function AdminInbox() {\n  return null;\n}\n' > apps/web/src/features/admin/chat/AdminInbox.tsx
printf "import { test } from '@playwright/test';\n\ntest.describe('chat', { annotation: { type: 'allure.label.feature', description: 'Chat' } }, () => {\n  test('placeholder', () => {});\n});\n" > e2e/chat.spec.ts
git add apps/web/src/features/chat/ChatDrawer.tsx apps/web/src/features/admin/chat/AdminInbox.tsx e2e/chat.spec.ts
gc commit -q -m "qa: PR 18-shaped files only" ; t1=$(git rev-parse HEAD)
printf '## Why\n\nPlan PR 18.\n\n## Scope\n\nOnly the plan paths.\n' > "$s/qa/body-pr18.md"
echo "== T1 PR 18 paths only (on top of #78's head)"
node "$g/plan-scope.mjs" --title "$title" --body-file "$s/qa/body-pr18.md" --base "$head" --head "$t1"; echo "plan-scope exit $?"
node "$g/harness-change.mjs" --base "$head" --head "$t1"; echo "harness-change exit $?"
(cd packages/config && node --test allure/index.test.js 2>&1 | grep -E '^ℹ (pass|fail) ' | tr '\n' ' '); echo

echo "== T2 PR 18 also edits the map, not named under ## Scope"
sed -i "s|  'apps/web/src/features/admin/': 'Menu and demo entry',|  'apps/web/src/features/admin/': 'Web shell and i18n',|" packages/config/allure/index.js
git add packages/config/allure/index.js
gc commit -q -m "qa: and the map" ; t2=$(git rev-parse HEAD)
node "$g/plan-scope.mjs" --title "$title" --body-file "$s/qa/body-pr18.md" --base "$head" --head "$t2"; echo "plan-scope exit $?"
node "$g/harness-change.mjs" --base "$head" --head "$t2"; echo "harness-change exit $?"

echo "== T3 the same, the map named under ## Scope with a reason"
printf '## Why\n\nPlan PR 18.\n\n## Scope\n\n`packages/config/allure/index.js`: the admin pages file under the shell.\n' > "$s/qa/body-pr18-named.md"
node "$g/plan-scope.mjs" --title "$title" --body-file "$s/qa/body-pr18-named.md" --base "$head" --head "$t2"; echo "plan-scope exit $?"
node "$g/harness-change.mjs" --base "$head" --head "$t2"; echo "harness-change exit $?"

git checkout -q --detach "$head"
rm -f -- apps/web/src/features/chat/ChatDrawer.tsx apps/web/src/features/admin/chat/AdminInbox.tsx e2e/chat.spec.ts
rmdir -- apps/web/src/features/chat apps/web/src/features/admin/chat 2>/dev/null
echo "== back at $(git rev-parse HEAD); status:"; git status --porcelain; echo "(empty means clean)"
