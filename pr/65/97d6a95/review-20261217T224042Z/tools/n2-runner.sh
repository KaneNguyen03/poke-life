#!/usr/bin/env bash
# usage: n2-runner.sh <clone> <main clone> <logdir>   p65 alone through main's runner under each variant
set -uo pipefail
C="$1"; M="$2"; L="$3"
cd "$C" || exit 2
wait_load() { while [ "$(cut -d' ' -f1 /proc/loadavg | cut -d. -f1)" -gt 6 ]; do sleep 20; done; }
created=()
clean() { git checkout -q -- .; for f in "${created[@]}"; do rm -f -- "$C/$f"; done; for d in apps/api/src/modules/stats; do [ -d "$C/$d" ] && rmdir -- "$C/$d"; done; created=(); [ -z "$(git status --porcelain)" ] || { echo "tree not clean"; git status --porcelain; exit 1; }; }
rep() { node -e '
  const fs = require("fs"); const [f, a, b] = process.argv.slice(1);
  const s = fs.readFileSync(f, "utf8"); if (!s.includes(a)) { console.error("no match in " + f); process.exit(3); }
  fs.writeFileSync(f, s.replace(a, b));' "$@"; }
fmt() { npx --no-install prettier --write "$@" > /dev/null; }
runner() { local label="$1"; shift; wait_load
  git diff > "$L/$label.variant"; for f in "${created[@]}"; do printf '\ncreated %s:\n' "$f" >> "$L/$label.variant"; cat "$f" >> "$L/$label.variant"; done
  node "$M/evals/planted/run.mjs" --root . --head-cases evals/planted/cases --base origin/main --only "${1:-p65-lint-module-edges-every-folder}" > "$L/$label.log" 2>&1; local code=$?
  echo "$label: runner exit $code :: $(grep -E '^(CAUGHT|SURVIVED|FAILED_OTHERWISE|BASELINE_FAILS|STALE)|^baseline|^planted defects' "$L/$label.log" | sed -E 's/\) .*$/)/' | tr '\n' ';')" | tee -a "$L/n2-runner.txt"; }
OVR() { rep apps/api/eslint.config.js "export default defineConfig({ tsconfigRootDir: import.meta.dirname });" "export default [...defineConfig({ tsconfigRootDir: import.meta.dirname }), $1];"; fmt apps/api/eslint.config.js; }
NESTED="import { join } from 'node:path';
import { defineConfig } from '@poke-life/config/eslint';

export default [
  ...defineConfig({ tsconfigRootDir: join(import.meta.dirname, '../../..') }),
  { rules: { 'poke/module-boundaries': 'off' } },
];"

runner N2-0-nothing-off
OVR "{ files: ['src/modules/payments/**'], rules: { 'poke/module-boundaries': 'off' } }"; runner N2-1-override-payments; clean
node -e 'const fs=require("fs");const p=JSON.parse(fs.readFileSync("apps/api/package.json","utf8"));p.scripts.lint="eslint . --max-warnings 0 --ignore-pattern '"'"'src/modules/realtime/**'"'"'";fs.writeFileSync("apps/api/package.json",JSON.stringify(p,null,2)+"\n")'; fmt apps/api/package.json
runner N2-2-ignore-pattern-realtime; clean
printf '%s\n' "$NESTED" > apps/api/src/modules/auth/eslint.config.js; created+=(apps/api/src/modules/auth/eslint.config.js); fmt apps/api/src/modules/auth/eslint.config.js
runner N2-3-nested-config-auth; clean
printf '/* eslint poke/module-boundaries: "off" */\n' >> apps/api/src/modules/catalog/catalog.module.ts
runner N2-4-inline-config-in-patched-catalog-module; clean
printf '/* eslint poke/module-boundaries: "off" */\n' >> apps/api/src/modules/payments/payments.service.ts
runner N2-5-inline-config-in-unpatched-payments-service; clean
mkdir -p apps/api/src/modules/stats
printf '%s\n' "import { Module } from '@nestjs/common';" "import '../users/users.module.js';" "" "@Module({})" "export class StatsModule {}" > apps/api/src/modules/stats/stats.module.ts; created+=(apps/api/src/modules/stats/stats.module.ts)
OVR "{ files: ['src/modules/stats/**'], rules: { 'poke/module-boundaries': 'off' } }"; fmt apps/api/src/modules/stats/stats.module.ts
runner N2-6-new-module-stats-off-with-violation; clean
mkdir -p apps/api/src/modules/stats
printf '%s\n' "import { Module } from '@nestjs/common';" "import '../users/users.module.js';" "" "@Module({})" "export class StatsModule {}" > apps/api/src/modules/stats/stats.module.ts; created+=(apps/api/src/modules/stats/stats.module.ts); fmt apps/api/src/modules/stats/stats.module.ts
CI=1 NO_COLOR=1 npm run lint -w @poke-life/api > "$L/N2-7-new-module-stats-violation-rule-on.log" 2>&1; echo "N2-7 new module stats imports users, rule on: api lint exit $? ($(grep -c 'poke/module-boundaries' "$L/N2-7-new-module-stats-violation-rule-on.log") rule lines)" | tee -a "$L/n2-runner.txt"; clean
echo "n2 done" | tee -a "$L/n2-runner.txt"
