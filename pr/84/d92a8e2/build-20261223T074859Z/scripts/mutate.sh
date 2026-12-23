#!/usr/bin/env bash
set -u
W="$1"
OUT="$2"
MAP=packages/config/allure/index.js
TEST=packages/config/allure/index.test.js
E2E=e2e/zz-ai-suggest.spec.ts
PANEL=apps/web/src/features/ai-suggest/SuggestionsPanel.tsx
ADMIN=apps/web/src/features/admin/ai/AiPage.tsx
cd "$W" || exit 2

restore() {
  git show "HEAD:$MAP" > "$MAP"
  git show "HEAD:$TEST" > "$TEST"
  rm -f "$E2E" "$PANEL" "$ADMIN"
  rmdir apps/web/src/features/ai-suggest apps/web/src/features/admin/ai 2>/dev/null
  true
}

e2e_file() {
  printf "import { test } from './fixtures';\n\ntest.describe(\n  'ai suggestions',\n  { annotation: { type: 'allure.label.feature', description: '%s' } },\n  () => {},\n);\n" "$1" > "$E2E"
}

panel_file() {
  mkdir -p apps/web/src/features/ai-suggest
  printf 'export const SuggestionsPanel = () => null;\n' > "$PANEL"
}

run() {
  local id="$1" what="$2"
  (cd packages/config && node --test allure/index.test.js) > "$OUT/run-$id.txt" 2>&1
  local code=$?
  {
    echo "== $id: $what"
    echo "exit $code"
    grep -E '^ℹ (pass|fail)|^✖ [a-z]|AssertionError|^\s+actual:|^\s+expected:|^\+\s+'"'" "$OUT/run-$id.txt" | grep -v '^✖ failing tests' | sort -u
    echo
  } >> "$OUT/05-mutations.txt"
  restore
}

: > "$OUT/05-mutations.txt"
restore

git show origin/main:"$MAP" > "$MAP"
run M0 "main's map, this head's test"

sed -i "\#^  'apps/api/src/modules/ai/': 'AI suggestions',\$#d" "$MAP"
run D1 "row apps/api/src/modules/ai/ deleted"

sed -i "\#^  'apps/api/test/ai/': 'AI suggestions',\$#d" "$MAP"
run D2 "row apps/api/test/ai/ deleted"

sed -i "\#^  'apps/web/src/features/ai-suggest/': 'AI suggestions',\$#d" "$MAP"
run D3 "row apps/web/src/features/ai-suggest/ deleted"

sed -i "s#^  'apps/web/src/features/ai-suggest/': 'AI suggestions',\$#  'apps/web/src/features/ai-suggest/': 'Web shell and i18n',#" "$MAP"
run V1 "row apps/web/src/features/ai-suggest/ set to Web shell and i18n"

sed -i "s#^  'apps/api/src/modules/ai/': 'AI suggestions',\$#  'apps/api/src/modules/ai/': 'API platform',#" "$MAP"
run V2 "row apps/api/src/modules/ai/ set to API platform"

sed -i "\#^  'packages/domain/': 'Domain rules',\$#a\\  'packages/domain/src/solver': 'AI suggestions',\\n  'packages/domain/src/repair': 'AI suggestions'," "$MAP"
run V3 "solver and repair rows added under AI suggestions"

e2e_file 'AI suggestions'
panel_file
run H1 "PR 20-shaped files on this head: e2e label AI suggestions, a file under ai-suggest/"

e2e_file 'AI suggestions'
panel_file
git show origin/main:"$MAP" > "$MAP"
git show origin/main:"$TEST" > "$TEST"
run H2 "the same PR 20-shaped files on main's map and main's test"

e2e_file 'AI suggestion'
run H3 "e2e label AI suggestion (not a value) on this head"

mkdir -p apps/web/src/features/admin/ai
printf 'export const AiPage = () => null;\n' > "$ADMIN"
run H4 "an admin page with no row, admin/ai/AiPage.tsx, on this head"

restore
git status --porcelain >> "$OUT/05-mutations.txt"
echo "status above (empty means clean)" >> "$OUT/05-mutations.txt"
