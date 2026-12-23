#!/usr/bin/env bash
C=<scratch>/clone; B=<scratch>/bin/run-step
$B planted-selftest node evals/planted/run.test.mjs
$B planted-ai-case node evals/planted/run.mjs --only p72-lint-module-edge-ai
cat > $C/apps/api/eslint.config.js <<'JS'
import { defineConfig } from '@poke-life/config/eslint';

export default [
  ...defineConfig({ tsconfigRootDir: import.meta.dirname }),
  { files: ['src/modules/ai/**'], rules: { 'poke/module-boundaries': 'off' } },
];
JS
(cd $C && git diff -- apps/api/eslint.config.js) > <scratch>/logs/planted-rule-off.diff
$B planted-ai-case-rule-off node evals/planted/run.mjs --only p72-lint-module-edge-ai
(cd $C && git checkout -- apps/api/eslint.config.js && git status --porcelain)
