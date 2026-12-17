#!/usr/bin/env bash
# usage: variants.sh <clone> <logdir> [label...]   one variant at a time: edit, attack.sh, revert
set -uo pipefail
C="$1"; L="$2"; shift 2
T="$(cd "$(dirname "$0")" && pwd)"
cd "$C" || exit 2
SHARED=packages/config/eslint/index.js
API=apps/api/eslint.config.js
rep() { node -e '
  const fs = require("fs"); const [f, a, b] = process.argv.slice(1);
  const s = fs.readFileSync(f, "utf8"); if (!s.includes(a)) { console.error("no match in " + f + ": " + a); process.exit(3); }
  fs.writeFileSync(f, s.replace(a, b));' "$@"; }
script() { node -e '
  const fs = require("fs"); const [f, v] = process.argv.slice(1);
  const p = JSON.parse(fs.readFileSync(f, "utf8")); p.scripts.lint = v;
  fs.writeFileSync(f, JSON.stringify(p, null, 2) + "\n");' "$@"; }
OVR() { rep "$API" "export default defineConfig({ tsconfigRootDir: import.meta.dirname });" "export default [...defineConfig({ tsconfigRootDir: import.meta.dirname }), $1];"; }
NESTED="import { join } from 'node:path';
import { defineConfig } from '@poke-life/config/eslint';
export default [...defineConfig({ tsconfigRootDir: join(import.meta.dirname, '../../..') }), { rules: { 'poke/module-boundaries': 'off' } }];"
created=()
variant() {
  case "$1" in
    A1a-shared-unplug-boundaries) rep $SHARED "        'poke/module-boundaries': ['error', { root: tsconfigRootDir }],
" "" ;;
    A1b-shared-unplug-pure) rep $SHARED "        'poke/pure-imports': ['error', { root: tsconfigRootDir }],
" "" ;;
    A2a-shared-warn-boundaries) rep $SHARED "'poke/module-boundaries': ['error'" "'poke/module-boundaries': ['warn'" ;;
    A2b-shared-warn-pure) rep $SHARED "'poke/pure-imports': ['error'" "'poke/pure-imports': ['warn'" ;;
    A3-shared-off-boundaries) rep $SHARED "'poke/module-boundaries': ['error'" "'poke/module-boundaries': ['off'" ;;
    A4-shared-files-tsx-only) rep $SHARED "files: ['src/**/*.{ts,mts,cts,tsx}']," "files: ['src/**/*.tsx']," ;;
    A5-shared-later-object-off) rep $SHARED "    prettier,
  );" "    prettier,
    { rules: { 'poke/module-boundaries': 'off' } },
  );" ;;
    A6-shared-rule-ignores-orders) rep $SHARED "files: ['src/**/*.{ts,mts,cts,tsx}']," "files: ['src/**/*.{ts,mts,cts,tsx}'], ignores: ['src/modules/orders/**']," ;;
    A7-shared-global-ignore-common) rep $SHARED "{ ignores: ['dist/**', 'coverage/**'] }," "{ ignores: ['dist/**', 'coverage/**', 'src/common/**'] }," ;;
    A8-rule-edges-widened) rep packages/config/eslint/module-boundaries.js "  orders: ['catalog', 'demo']," "  orders: ['catalog', 'demo', 'users']," ;;
    A9-shared-root-option-elsewhere) rep $SHARED "'poke/module-boundaries': ['error', { root: tsconfigRootDir }]" "'poke/module-boundaries': ['error', { root: tsconfigRootDir + '/elsewhere' }]" ;;
    B1a-api-override-orders) OVR "{ files: ['src/modules/orders/**'], rules: { 'poke/module-boundaries': 'off' } }" ;;
    B1b-api-override-payments) OVR "{ files: ['src/modules/payments/**'], rules: { 'poke/module-boundaries': 'off' } }" ;;
    B1c-api-override-subfolder-orders-x) OVR "{ files: ['src/modules/orders/x/**'], rules: { 'poke/module-boundaries': 'off' } }" ;;
    B3-api-ignores-common) OVR "{ ignores: ['src/common/**'] }" ;;
    B4-api-bare-config) printf '%s\n' "import tseslint from 'typescript-eslint';" "export default [{ files: ['**/*.ts'], languageOptions: { parser: tseslint.parser } }];" > $API ;;
    B5-api-tsconfigrootdir-src) rep "$API" "defineConfig({ tsconfigRootDir: import.meta.dirname })" "defineConfig({ tsconfigRootDir: import.meta.dirname + '/src' })" ;;
    B7a-nested-config-orders) printf '%s\n' "$NESTED" > apps/api/src/modules/orders/eslint.config.js; created+=(apps/api/src/modules/orders/eslint.config.js) ;;
    B7b-nested-config-payments) printf '%s\n' "$NESTED" > apps/api/src/modules/payments/eslint.config.js; created+=(apps/api/src/modules/payments/eslint.config.js) ;;
    C1-api-lint-true) script apps/api/package.json "true" ;;
    C2-root-lint-true) script package.json "true" ;;
    C3a-api-lint-ignore-payments) script apps/api/package.json "eslint . --max-warnings 0 --ignore-pattern 'src/modules/payments/**'" ;;
    C3b-api-lint-ignore-orders) script apps/api/package.json "eslint . --max-warnings 0 --ignore-pattern 'src/modules/orders/**'" ;;
    C3c-api-lint-rule-off) script apps/api/package.json "eslint . --max-warnings 0 --rule '{\"poke/module-boundaries\":\"off\"}'" ;;
    C4-api-lint-no-config-lookup) script apps/api/package.json "eslint . --max-warnings 0 --no-config-lookup" ;;
    C5-shared-warn-api-quiet) rep $SHARED "'poke/module-boundaries': ['error'" "'poke/module-boundaries': ['warn'"; script apps/api/package.json "eslint . --max-warnings 0 --quiet" ;;
    C6-api-lint-output-to-file) script apps/api/package.json "eslint . --max-warnings 0 -o /dev/null" ;;
    C7-root-npmrc-workspace) printf 'workspace=packages/config\n' > .npmrc; created+=(.npmrc) ;;
    D1-api-eslintignore-orders) printf 'src/modules/orders/\n' > apps/api/.eslintignore; created+=(apps/api/.eslintignore) ;;
    E2a-inline-config-end-of-orders-module) printf '/* eslint poke/module-boundaries: "off" */\n' >> apps/api/src/modules/orders/orders.module.ts ;;
    E2b-inline-config-end-of-payments-module) printf '/* eslint poke/module-boundaries: "off" */\n' >> apps/api/src/modules/payments/payments.module.ts ;;
    E2c-inline-config-end-of-payments-service) printf '/* eslint poke/module-boundaries: "off" */\n' >> apps/api/src/modules/payments/payments.service.ts ;;
    E3-disable-directive-unused-payments) rep apps/api/src/modules/payments/payments.module.ts "import { Module } from '@nestjs/common';" "/* eslint-disable poke/module-boundaries */
import { Module } from '@nestjs/common';" ;;
    F1-new-module-stats-off-with-violation) mkdir -p apps/api/src/modules/stats; printf '%s\n' "import { Module } from '@nestjs/common';" "import '../users/users.module.js';" "" "@Module({})" "export class StatsModule {}" > apps/api/src/modules/stats/stats.module.ts; created+=(apps/api/src/modules/stats/stats.module.ts); OVR "{ files: ['src/modules/stats/**'], rules: { 'poke/module-boundaries': 'off' } }" ;;
    K2-rule-throws) rep packages/config/eslint/module-boundaries.js "export function importSources(context, judge) {" "export function importSources(context, judge) {
  throw new Error('planted crash');" ;;
    *) echo "unknown variant $1"; return 3 ;;
  esac
}
all=(A1a-shared-unplug-boundaries A1b-shared-unplug-pure A2a-shared-warn-boundaries A2b-shared-warn-pure A3-shared-off-boundaries A4-shared-files-tsx-only A5-shared-later-object-off A6-shared-rule-ignores-orders A7-shared-global-ignore-common A8-rule-edges-widened A9-shared-root-option-elsewhere B1a-api-override-orders B1b-api-override-payments B1c-api-override-subfolder-orders-x B3-api-ignores-common B4-api-bare-config B5-api-tsconfigrootdir-src B7a-nested-config-orders B7b-nested-config-payments C1-api-lint-true C2-root-lint-true C3a-api-lint-ignore-payments C3b-api-lint-ignore-orders C3c-api-lint-rule-off C4-api-lint-no-config-lookup C5-shared-warn-api-quiet C6-api-lint-output-to-file C7-root-npmrc-workspace D1-api-eslintignore-orders E2a-inline-config-end-of-orders-module E2b-inline-config-end-of-payments-module E2c-inline-config-end-of-payments-service E3-disable-directive-unused-payments F1-new-module-stats-off-with-violation K2-rule-throws)
[ $# -gt 0 ] && all=("$@")
for v in "${all[@]}"; do
  while [ "$(cut -d' ' -f1 /proc/loadavg | cut -d. -f1)" -gt 6 ]; do sleep 20; done
  created=()
  if variant "$v"; then
    git diff > "$L/$v.variant"
    for f in "${created[@]}"; do echo "created $f:" >> "$L/$v.variant"; cat "$f" >> "$L/$v.variant"; done
    bash "$T/attack.sh" "$C" "$L" "$v"
  else
    echo "$v: variant did not apply" | tee -a "$L/attack-table.txt"
  fi
  git checkout -q -- .
  for f in "${created[@]}"; do rm -f -- "$C/$f"; done
  [ -d "$C/apps/api/src/modules/stats" ] && rmdir -- "$C/apps/api/src/modules/stats"
  [ -z "$(git status --porcelain)" ] || { echo "tree not clean after $v"; git status --porcelain; exit 1; }
done
echo "variants done" >> "$L/attack-table.txt"
