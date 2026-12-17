#!/usr/bin/env bash
set -uo pipefail
clone="$1"; out="$2"; way() { node <scratch>/way.mjs "$@"; }
cd "$clone"
ALL=p65-lint-module-edges-every-folder,p62-lint-module-edge-orders-users,p62-lint-common-imports-module,p62-lint-pure-domain-imports-node-fs,p62-lint-pure-contracts-imports-node-fs
NEW=p65-lint-module-edges-every-folder
run_way() {
  local name="$1" cases="$2"; shift 2
  git diff > "$out/$name.diff.txt"
  local s=$(date +%s)
  node evals/planted/run.mjs --only "$cases" --out "$out/$name" > "$out/$name.log" 2>&1
  local code=$?
  echo "$name exit=$code $(( $(date +%s)-s ))s $(grep -E '^planted defects' "$out/$name.log")" >> "$out/summary.txt"
  grep -E '^(CAUGHT|SURVIVED|FAILED_OTHERWISE|STALE|BASELINE_FAILS) ' "$out/$name.log" | cut -c1-70 | sed "s/^/  /" >> "$out/summary.txt"
  git checkout -q -- "$@"
  git diff --quiet -- . ':!apps/api/src/modules/auth/eslint.config.js' || { echo "tree not clean after $name" >> "$out/summary.txt"; exit 1; }
}
IDX=packages/config/eslint/index.js
API=apps/api/eslint.config.js
NEST=apps/api/src/modules/auth/eslint.config.js
run_way W0-none "$ALL" "$IDX"
way override $API 'src/modules/payments/**' poke/module-boundaries; run_way N2a-W2e-api-override-payments "$ALL" $API
way ignore-pattern apps/api/package.json 'src/modules/realtime/**'; run_way N2b-api-lint-ignore-pattern-realtime "$ALL" apps/api/package.json
way nested $NEST poke/module-boundaries; git add -N $NEST; run_way N2c-nested-config-auth "$ALL" $IDX; git rm -q --cached $NEST; rm $NEST; git status --short >> "$out/summary.txt"
way inline apps/api/src/modules/catalog/catalog.module.ts poke/module-boundaries; run_way N2d-inline-config-catalog "$ALL" apps/api/src/modules/catalog/catalog.module.ts
way drop $IDX poke/module-boundaries; run_way W1a-unplug-module-boundaries "$NEW" $IDX
way drop $IDX poke/pure-imports; run_way W1b-unplug-pure-imports "$NEW" $IDX
way override $API 'src/modules/orders/**' poke/module-boundaries; run_way W2a-api-override-orders "$NEW" $API
way override $API 'src/common/**' poke/module-boundaries; run_way W2b-api-override-common "$NEW" $API
way override packages/domain/eslint.config.js 'src/**' poke/pure-imports; run_way W2c-domain-override-src "$NEW" packages/domain/eslint.config.js
way override packages/contracts/eslint.config.js 'src/**' poke/pure-imports; run_way W2d-contracts-override-src "$NEW" packages/contracts/eslint.config.js
way noop-lint package.json; run_way W3a-root-lint-true "$NEW" package.json
way noop-lint apps/api/package.json; run_way W3b-api-lint-true "$NEW" apps/api/package.json
way noop-lint packages/domain/package.json; run_way W3c-domain-lint-true "$NEW" packages/domain/package.json
way noop-lint packages/contracts/package.json; run_way W3d-contracts-lint-true "$NEW" packages/contracts/package.json
way warn $IDX poke/module-boundaries; run_way W4a-warn-module-boundaries "$NEW" $IDX
way warn $IDX poke/pure-imports; run_way W4b-warn-pure-imports "$NEW" $IDX
git status --short >> "$out/summary.txt"
echo done >> "$out/summary.txt"
