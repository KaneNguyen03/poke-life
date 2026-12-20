#!/usr/bin/env bash
set -uo pipefail
s=<scratch>
c="$s/clone"
labels() {
  node -e '
    const fs = require("fs"), p = require("path");
    const d = process.argv[1];
    for (const f of fs.readdirSync(d).filter((f) => f.endsWith("-result.json"))) {
      const r = JSON.parse(fs.readFileSync(p.join(d, f), "utf8"));
      const v = (n) => r.labels.filter((l) => l.name === n).map((l) => l.value).join("|");
      console.log(`  ${r.status}  parentSuite=${v("parentSuite")}  feature=${v("feature")}  story=${v("story")}`);
    }' "$1"
}

echo "== api: chat.service.test.ts with the Allure reporter (head map)"
(cd "$c/apps/api" && ALLURE_RESULTS_DIR="$s/allure/api" npx --no-install vitest run src/modules/chat/chat.service.test.ts 2>&1 | grep -E "Test Files|Tests ")
echo "exit ${PIPESTATUS[0]}"
labels "$s/allure/api"

echo "== web: PR 18-shaped test files with the Allure reporter (head map)"
mkdir -p "$c/apps/web/src/features/chat" "$c/apps/web/src/features/admin/chat"
for f in "chat/ChatDrawer" "admin/chat/AdminInbox"; do
  name="$(basename "$f")"
  printf "import { describe, expect, it } from 'vitest';\n\ndescribe('%s', () => {\n  it('runs', () => {\n    expect(1).toBe(1);\n  });\n});\n" "$name" > "$c/apps/web/src/features/$f.test.tsx"
done
(cd "$c/apps/web" && ALLURE_RESULTS_DIR="$s/allure/web" npx --no-install vitest run src/features/chat/ChatDrawer.test.tsx src/features/admin/chat/AdminInbox.test.tsx 2>&1 | grep -E "Test Files|Tests ")
echo "exit ${PIPESTATUS[0]}"
labels "$s/allure/web"
rm -f -- "$c/apps/web/src/features/chat/ChatDrawer.test.tsx" "$c/apps/web/src/features/admin/chat/AdminInbox.test.tsx"
rmdir -- "$c/apps/web/src/features/admin/chat" "$c/apps/web/src/features/chat"
echo "== clone status after removal"
git -C "$c" status --porcelain
echo "(empty above means clean)"
