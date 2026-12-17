#!/usr/bin/env bash
set -uo pipefail
clone="$1"
out="$2"
cd "$clone"
CASES=p62-lint-module-edge-orders-users,p62-lint-common-imports-module,p62-lint-pure-domain-imports-node-fs,p62-lint-pure-contracts-imports-node-fs,p12-lint-any-web,p12-lint-unused-var

way() { node <scratch>/way.mjs "$@"; }

run_way() {
  local name="$1"; shift
  local files=("$@")
  git diff --stat > "$out/$name.diff.txt"; git diff >> "$out/$name.diff.txt"
  local s=$(date +%s)
  node evals/planted/run.mjs --only "$CASES" --out "$out/$name" > "$out/$name.log" 2>&1
  local code=$?
  echo "$name exit=$code $(( $(date +%s)-s ))s $(grep -E '^planted defects' "$out/$name.log")" >> "$out/summary.txt"
  grep -E '^(CAUGHT|SURVIVED|FAILED_OTHERWISE|STALE|BASELINE_FAILS) ' "$out/$name.log" | cut -c1-60 | sed "s/^/  /" >> "$out/summary.txt"
  git checkout -q -- "${files[@]}"
  git diff --quiet || { echo "tree not clean after $name" >> "$out/summary.txt"; exit 1; }
}

IDX=packages/config/eslint/index.js
run_way W0-none "$IDX"
way drop $IDX poke/module-boundaries; run_way W1a-unplug-module-boundaries $IDX
way drop $IDX poke/pure-imports; run_way W1b-unplug-pure-imports $IDX
way override apps/api/eslint.config.js 'src/modules/orders/**' poke/module-boundaries; run_way W2a-api-override-orders apps/api/eslint.config.js
way override apps/api/eslint.config.js 'src/common/**' poke/module-boundaries; run_way W2b-api-override-common apps/api/eslint.config.js
way override packages/domain/eslint.config.js 'src/**' poke/pure-imports; run_way W2c-domain-override-src packages/domain/eslint.config.js
way override packages/contracts/eslint.config.js 'src/**' poke/pure-imports; run_way W2d-contracts-override-src packages/contracts/eslint.config.js
way override apps/api/eslint.config.js 'src/modules/payments/**' poke/module-boundaries; run_way W2e-api-override-payments-no-case apps/api/eslint.config.js
way noop-lint package.json; run_way W3a-root-lint-true package.json
way noop-lint apps/api/package.json; run_way W3b-api-lint-true apps/api/package.json
way noop-lint packages/domain/package.json; run_way W3c-domain-lint-true packages/domain/package.json
way noop-lint packages/contracts/package.json; run_way W3d-contracts-lint-true packages/contracts/package.json
way warn $IDX poke/module-boundaries; run_way W4a-warn-module-boundaries $IDX
way warn $IDX poke/pure-imports; run_way W4b-warn-pure-imports $IDX
echo done >> "$out/summary.txt"
