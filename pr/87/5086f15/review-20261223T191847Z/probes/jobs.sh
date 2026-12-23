#!/usr/bin/env bash
# One break per CI job the PR touches; each in the clone, reverted after. Output: logs/45-job-breaks.txt
set -u
C=<scratch>/clone
OUT=<scratch>/logs/45-job-breaks.txt
P=apps/web/src/features/ai-suggest/SuggestPanel.tsx
E=e2e/ai-suggest.spec.ts
cd "$C" || exit 1
unset $(env | grep -o '^ANTHROPIC_[A-Za-z0-9_]*')
: > "$OUT"
run() { # name, file, python-replacement old, new, command...
  local name="$1" file="$2" old="$3" new="$4"; shift 4
  python3 -I -c "import sys; p,o,n=sys.argv[1:4]; s=open(p).read(); assert s.count(o)==1, o; open(p,'w').write(s.replace(o,n))" "$file" "$old" "$new" || { echo "$name: edit failed" >> "$OUT"; return; }
  "$@" > <scratch>/logs/45-$name.log 2>&1
  local code=$?
  git checkout -- "$file"
  { echo "## $name: \$ $*  -> exit $code"; grep -E "error|Error|✖|unused|TS[0-9]+" <scratch>/logs/45-$name.log | head -3; } >> "$OUT"
}
run lint-web "$P" "const KCAL_STEP = 25;" "const KCAL_STEP = 25;
const unusedBreak = 1;" npm run lint -w @poke-life/web
run typecheck-web "$P" "const ingredients = catalog.data ?? [];" "const ingredients: number = catalog.data ?? [];" npm run typecheck -w @poke-life/web
run build-web "$P" "import { ingredientsQuery } from '../bowl-builder/BowlBuilderPage.js';" "import { ingredientsQuery } from '../bowl-builder/NoSuchPage.js';" npm run build -w @poke-life/web
run lint-e2e "$E" "const SUGGEST = '/api/v1/ai/bowl-suggestions';" "const SUGGEST = '/api/v1/ai/bowl-suggestions';
const unusedBreak = 1;" npx eslint --config e2e/eslint.config.mjs --max-warnings 0 e2e
run typecheck-e2e "$E" "const isSuggest = (url: URL) => url.pathname === SUGGEST;" "const isSuggest = (url: URL): number => url.pathname === SUGGEST;" npx tsc -p e2e/tsconfig.json
git status --short >> "$OUT"
cat "$OUT"
