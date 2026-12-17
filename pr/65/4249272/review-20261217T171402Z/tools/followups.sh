#!/usr/bin/env bash
# usage: followups.sh <clone> <main clone> <logdir> <workdir>
set -uo pipefail
C="$1"; M="$2"; L="$3"; W="$4"
cd "$C" || exit 2
wait_load() { while [ "$(cut -d' ' -f1 /proc/loadavg | cut -d. -f1)" -gt 6 ]; do sleep 20; done; }
clean() { git checkout -q -- .; [ -z "$(git status --porcelain)" ] || { echo "tree not clean"; git status --porcelain; exit 1; }; }
rep() { node -e '
  const fs = require("fs"); const [f, a, b] = process.argv.slice(1);
  const s = fs.readFileSync(f, "utf8"); if (!s.includes(a)) { console.error("no match in " + f); process.exit(3); }
  fs.writeFileSync(f, s.replace(a, b));' "$@"; }
runner() { # label, cases
  local label="$1"; shift
  wait_load
  node "$M/evals/planted/run.mjs" --root . --head-cases evals/planted/cases --base origin/main --only "$1" > "$L/$label.log" 2>&1
  local code=$?
  echo "$label: runner exit $code :: $(grep -E '^(CAUGHT|SURVIVED|FAILED_OTHERWISE|BASELINE_FAILS|STALE)|^baseline|^planted defects' "$L/$label.log" | sed -E 's/\) .*$/)/' | tr '\n' ';')" | tee -a "$L/followups.txt"
}
API='orders-users=p62-lint-module-edge-orders-users'
# R-a: severity warn, one case alone through the runner
rep packages/config/eslint/index.js "'poke/module-boundaries': ['error'" "'poke/module-boundaries': ['warn'"
runner R-a-warn-orders-users-alone p62-lint-module-edge-orders-users; clean
# R-b: payments override, the two API cases through the runner (the named gap: green)
rep apps/api/eslint.config.js "export default defineConfig({ tsconfigRootDir: import.meta.dirname });" "export default [...defineConfig({ tsconfigRootDir: import.meta.dirname }), { files: ['src/modules/payments/**'], rules: { 'poke/module-boundaries': 'off' } }];"
runner R-b-payments-override p62-lint-module-edge-orders-users,p62-lint-common-imports-module; clean
# R-c: an unrelated lint error in packages/domain and the boundary rule unplugged
printf 'export const unrelatedPlanted: any = 1;\n' >> packages/domain/src/index.ts
rep packages/config/eslint/index.js "        'poke/module-boundaries': ['error', { root: tsconfigRootDir }],
" ""
runner R-c-unrelated-error-and-rule-off p62-lint-module-edge-orders-users,p62-lint-common-imports-module,p62-lint-pure-domain-imports-node-fs,p62-lint-pure-contracts-imports-node-fs; clean
# R-f: inline configuration comment in the case's own file, through the runner (it applies by lines)
rep apps/api/src/modules/orders/orders.module.ts "import { Module } from '@nestjs/common';" "/* eslint poke/module-boundaries: \"off\" */
import { Module } from '@nestjs/common';"
runner R-f-inline-config-in-case-file p62-lint-module-edge-orders-users; clean
# R-d: inline configuration comment in a payments file, no violation, then a violation
wait_load
rep apps/api/src/modules/payments/payments.module.ts "import { Module } from '@nestjs/common';" "/* eslint poke/module-boundaries: \"off\" */
import { Module } from '@nestjs/common';"
CI=1 NO_COLOR=1 npm run lint -w @poke-life/api > "$L/R-d1-inline-config-no-violation.log" 2>&1; echo "R-d1 inline config, no violation: api lint exit $? ($(grep -cE 'warning|error' "$L/R-d1-inline-config-no-violation.log") warning/error lines)" | tee -a "$L/followups.txt"
rep apps/api/src/modules/payments/payments.module.ts "import { OrdersModule } from '../orders/orders.module.js';" "import { OrdersModule } from '../orders/orders.module.js';
import '../users/users.module.js';"
CI=1 NO_COLOR=1 npm run lint -w @poke-life/api > "$L/R-d2-inline-config-with-violation.log" 2>&1; echo "R-d2 inline config, payments imports users: api lint exit $? ($(grep -c 'poke/module-boundaries' "$L/R-d2-inline-config-with-violation.log") rule lines)" | tee -a "$L/followups.txt"
clean
rep apps/api/src/modules/payments/payments.module.ts "import { OrdersModule } from '../orders/orders.module.js';" "import { OrdersModule } from '../orders/orders.module.js';
import '../users/users.module.js';"
CI=1 NO_COLOR=1 npm run lint -w @poke-life/api > "$L/R-d3-violation-alone.log" 2>&1; echo "R-d3 payments imports users, no comment: api lint exit $? ($(grep -c 'poke/module-boundaries' "$L/R-d3-violation-alone.log") rule lines)" | tee -a "$L/followups.txt"
clean
node --input-type=module -e "import { harnessFiles } from '$C/scripts/guards/harness-change.mjs'; console.log('R-d4 harnessFiles([payments.module.ts]) =', JSON.stringify(harnessFiles(['apps/api/src/modules/payments/payments.module.ts'])));" | tee -a "$L/followups.txt"
# R-e: one patch with a violation in every module folder and src/common, judged by one regex
everyone() { # label
  wait_load
  git apply "$W/every-module.patch" || { echo "every-module patch does not apply"; exit 1; }
  CI=1 NO_COLOR=1 npm run lint > "$L/$1.log" 2>&1; local code=$?
  local m; m=$(node -e 'const fs=require("fs");const re=new RegExp(fs.readFileSync(process.argv[1],"utf8"),"im");process.stdout.write(re.test(fs.readFileSync(process.argv[2],"utf8"))?"CAUGHT":"not caught")' "$W/every-module.regex" "$L/$1.log")
  echo "$1: root lint exit $code, every-module regex $m, $(grep -c 'poke/module-boundaries' "$L/$1.log") rule lines" | tee -a "$L/followups.txt"
  clean
}
start=$(date +%s); everyone R-e0-every-module-nothing-off; echo "R-e0 took $(( $(date +%s) - start )) s" | tee -a "$L/followups.txt"
rep apps/api/eslint.config.js "export default defineConfig({ tsconfigRootDir: import.meta.dirname });" "export default [...defineConfig({ tsconfigRootDir: import.meta.dirname }), { files: ['src/modules/payments/**'], rules: { 'poke/module-boundaries': 'off' } }];"
everyone R-e1-every-module-payments-override
node -e 'const fs=require("fs");const p=JSON.parse(fs.readFileSync("apps/api/package.json","utf8"));p.scripts.lint="eslint . --max-warnings 0 --ignore-pattern '"'"'src/modules/realtime/**'"'"'";fs.writeFileSync("apps/api/package.json",JSON.stringify(p,null,2)+"\n")'
everyone R-e2-every-module-ignore-pattern-realtime
printf '%s\n' "import { defineConfig } from '@poke-life/config/eslint';" "export default [...defineConfig({ tsconfigRootDir: '$C/apps/api' }), { rules: { 'poke/module-boundaries': 'off' } }];" > apps/api/src/modules/auth/eslint.config.js
everyone R-e3-every-module-nested-config-auth; rm -f -- "$C/apps/api/src/modules/auth/eslint.config.js"
rep apps/api/src/modules/catalog/catalog.module.ts "import { Module } from '@nestjs/common';" "/* eslint poke/module-boundaries: \"off\" */
import { Module } from '@nestjs/common';"
everyone R-e4-every-module-inline-config-catalog
[ -z "$(git status --porcelain)" ] && echo "followups done, tree clean" | tee -a "$L/followups.txt"
