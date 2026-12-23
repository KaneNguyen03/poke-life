#!/usr/bin/env bash
set -uo pipefail
S=<scratch>
C=$S/clone
MAP=packages/config/allure/index.js
TEST=packages/config/allure/index.test.js
E2E=e2e/zz-ai-suggest.spec.ts
PANEL=apps/web/src/features/ai-suggest/SuggestionsPanel.tsx
ADMIN=apps/web/src/features/admin/ai/AiPage.tsx
cd "$C" || exit 1
selftest() { (cd packages/config && node --test --test-skip-pattern='a real run writes' allure/index.test.js 2>&1); }
reset() {
  git checkout -q -- "$MAP" "$TEST" packages/domain/src
  rm -f -- "$C/$E2E" "$C/$PANEL" "$C/$ADMIN" "$C/apps/api/src/modules/ai/solver.test.ts"
  rmdir -- "$C/apps/web/src/features/ai-suggest" "$C/apps/web/src/features/admin/ai" 2>/dev/null
  [ -z "$(git status --porcelain)" ] || { echo "TREE NOT CLEAN"; git status --porcelain; exit 9; }
}
e2e_file() {
  cat > "$C/$E2E" <<EOS
import { test } from '@playwright/test';
test(
  'suggest bowls',
  { annotation: { type: 'allure.label.feature', description: '$1' } },
  async () => {},
);
EOS
}
panel_file() { mkdir -p "$C/apps/web/src/features/ai-suggest"; echo 'export const SuggestionsPanel = () => null;' > "$C/$PANEL"; }
run() {
  local id="$1" what="$2"
  local out; out="$(selftest)"; local code=$?
  local failed; failed="$(printf '%s\n' "$out" | grep -E '^✖' | grep -v 'failing tests' | sed 's/ ([0-9.]*ms)//' | sort -u | paste -sd '|' -)"
  local detail; detail="$(printf '%s\n' "$out" | grep -E "^\s+(message|\+ actual|- expected|actual|expected|'|\+|-) " | head -6 | sed 's/^ *//' | paste -sd ' ' -)"
  printf '%s\t%s\texit %s\t%s\t%s\n' "$id" "$what" "$code" "${failed:-all pass}" "$detail"
  printf '%s\n' "===== $id: $what (exit $code)" "$out" >> "$S/logs/04-breaks-full.txt"
  reset
}
: > "$S/logs/04-breaks-full.txt"
reset
run H0 "head, unchanged"
git show origin/main:$MAP > $MAP; run M0 "main's map, head's test (failing first)"
git show origin/main:$MAP > $MAP; git show origin/main:$TEST > $TEST; e2e_file 'AI suggestions'; panel_file; run H2 "main's map+test, PR 20-shaped e2e label 'AI suggestions' + ai-suggest/SuggestionsPanel.tsx"
e2e_file 'AI suggestions'; panel_file; run H1 "head, same PR 20-shaped files"
e2e_file 'AI suggestion'; panel_file; run H3 "head, e2e label 'AI suggestion'"
e2e_file 'AI Suggestions'; panel_file; run H3b "head, e2e label 'AI Suggestions'"
mkdir -p apps/web/src/features/admin/ai; echo 'export const AiPage = () => null;' > $ADMIN; run H4 "head, admin page with no row apps/web/src/features/admin/ai/AiPage.tsx"
sed -i "\#^  'apps/api/src/modules/ai/': 'AI suggestions',#d" $MAP; run D1 "row apps/api/src/modules/ai/ deleted"
sed -i "\#^  'apps/api/test/ai/': 'AI suggestions',#d" $MAP; run D2 "row apps/api/test/ai/ deleted"
sed -i "\#^  'apps/web/src/features/ai-suggest/': 'AI suggestions',#d" $MAP; run D3 "row apps/web/src/features/ai-suggest/ deleted"
sed -i "s#^  'apps/web/src/features/ai-suggest/': 'AI suggestions',#  'apps/web/src/features/ai-suggest/': 'Web shell and i18n',#" $MAP; run V1 "ai-suggest row value -> Web shell and i18n"
sed -i "s#^  'apps/api/test/ai/': 'AI suggestions',#  'apps/api/test/ai/': 'AI suggestion',#" $MAP; run V2 "apps/api/test/ai/ row value typo 'AI suggestion'"
sed -i "s#^  'apps/api/src/modules/ai/': 'AI suggestions',#  'apps/api/src/modules/ai/': 'API platform',#" $MAP; run V3 "modules/ai row value -> API platform"
sed -i "s#^  'packages/domain/': 'Domain rules',#  'packages/domain/': 'Domain rules',\n  'packages/domain/src/solver': 'AI suggestions',#" $MAP; run P1 "row packages/domain/src/solver -> AI suggestions"
sed -i "s#^  'packages/domain/': 'Domain rules',#  'packages/domain/': 'Domain rules',\n  'packages/domain/src/repair': 'AI suggestions',#" $MAP; run P2 "row packages/domain/src/repair -> AI suggestions"
sed -i "s#^  'packages/domain/': 'Domain rules',#  'packages/domain/': 'Domain rules',\n  'packages/domain/src/solver.test.ts': 'Catalog',#" $MAP; run P3 "row packages/domain/src/solver.test.ts -> Catalog"
sed -i "s#^  'packages/domain/': 'Domain rules',#  'packages/domain/': 'Domain rules',\n  'packages/domain/src/repair.test.ts': 'Other',#" $MAP; run P4 "row packages/domain/src/repair.test.ts -> Other"
git mv -k packages/domain/src/solver.test.ts apps/api/src/modules/ai/solver.test.ts >/dev/null 2>&1 || mv packages/domain/src/solver.test.ts apps/api/src/modules/ai/solver.test.ts; out="$(selftest)"; code=$?; printf 'F1\tsolver.test.ts file moved to apps/api/src/modules/ai/ (map unchanged)\texit %s\t%s\n' "$code" "$(printf '%s\n' "$out" | grep -E '^✖' | sed 's/ ([0-9.]*ms)//' | sort -u | paste -sd '|' -)"; printf '%s\n' "===== F1 (exit $code)" "$out" >> "$S/logs/04-breaks-full.txt"; git reset -q -- packages/domain/src/solver.test.ts apps/api/src/modules/ai/solver.test.ts; git checkout -q -- packages/domain/src; rm -f -- "$C/apps/api/src/modules/ai/solver.test.ts"; reset
sed -i "s#^  'apps/web/src/features/ai-suggest/': 'AI suggestions',#  'apps/web/src/features/ai-suggest': 'AI suggestions',#" $MAP; run E1 "ai-suggest row trailing slash dropped (equivalent today)"
python3 - "$MAP" <<'PY'
import sys
p=sys.argv[1]; s=open(p).read()
rows=["  'apps/api/src/modules/ai/': 'AI suggestions',\n","  'apps/api/test/ai/': 'AI suggestions',\n","  'apps/web/src/features/ai-suggest/': 'AI suggestions',\n"]
for r in rows: s=s.replace(r,'')
s=s.replace("export const FEATURES = {\n","export const FEATURES = {\n"+''.join(rows),1)
open(p,'w').write(s)
PY
run E2 "the three new rows moved to the top of the map (order, equivalent)"
reset
echo "tree clean: $(git status --porcelain | wc -l) changes"
