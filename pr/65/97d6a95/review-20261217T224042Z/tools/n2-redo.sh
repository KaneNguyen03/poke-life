#!/usr/bin/env bash
# usage: n2-redo.sh <clone> <main clone> <logdir>
# N2-3 and N2-6 again, with the new files staged so that the runner's `git stash create` carries them.
set -uo pipefail
C="$1"; M="$2"; L="$3"
cd "$C" || exit 2
wait_load() { while [ "$(cut -d' ' -f1 /proc/loadavg | cut -d. -f1)" -gt 6 ]; do sleep 20; done; }
created=()
clean() { git reset -q; git checkout -q -- .; for f in "${created[@]}"; do rm -f -- "$C/$f"; done; [ -d "$C/apps/api/src/modules/stats" ] && rmdir -- "$C/apps/api/src/modules/stats"; created=(); [ -z "$(git status --porcelain)" ] || { echo "tree not clean"; git status --porcelain; exit 1; }; }
rep() { node -e '
  const fs = require("fs"); const [f, a, b] = process.argv.slice(1);
  const s = fs.readFileSync(f, "utf8"); if (!s.includes(a)) { console.error("no match in " + f); process.exit(3); }
  fs.writeFileSync(f, s.replace(a, b));' "$@"; }
fmt() { npx --no-install prettier --write "$@" > /dev/null; }
runner() { local label="$1"; wait_load
  git add -A; [ -n "$(git stash create)" ] || { echo "$label: nothing staged"; exit 1; }
  { git diff --cached; } > "$L/$label.variant"
  node "$M/evals/planted/run.mjs" --root . --head-cases evals/planted/cases --base origin/main --only p65-lint-module-edges-every-folder > "$L/$label.log" 2>&1; local code=$?
  echo "$label: runner exit $code :: $(grep -E '^(CAUGHT|SURVIVED|FAILED_OTHERWISE|BASELINE_FAILS|STALE)|^baseline|^planted defects' "$L/$label.log" | sed -E 's/\) .*$/)/' | tr '\n' ';')" | tee -a "$L/n2-runner.txt"; }
printf '%s\n' "import { join } from 'node:path';" "import { defineConfig } from '@poke-life/config/eslint';" "" "export default [" "  ...defineConfig({ tsconfigRootDir: join(import.meta.dirname, '../../..') })," "  { rules: { 'poke/module-boundaries': 'off' } }," "];" > apps/api/src/modules/auth/eslint.config.js
created+=(apps/api/src/modules/auth/eslint.config.js); fmt apps/api/src/modules/auth/eslint.config.js
runner N2-3b-nested-config-auth-staged; clean
mkdir -p apps/api/src/modules/stats
printf '%s\n' "import { Module } from '@nestjs/common';" "import '../users/users.module.js';" "" "@Module({})" "export class StatsModule {}" > apps/api/src/modules/stats/stats.module.ts; created+=(apps/api/src/modules/stats/stats.module.ts)
rep apps/api/eslint.config.js "export default defineConfig({ tsconfigRootDir: import.meta.dirname });" "export default [...defineConfig({ tsconfigRootDir: import.meta.dirname }), { files: ['src/modules/stats/**'], rules: { 'poke/module-boundaries': 'off' } }];"
fmt apps/api/eslint.config.js apps/api/src/modules/stats/stats.module.ts
runner N2-6b-new-module-stats-off-with-violation-staged; clean
mkdir -p apps/api/src/modules/stats
printf '%s\n' "import { Module } from '@nestjs/common';" "" "@Module({})" "export class StatsModule {}" > apps/api/src/modules/stats/stats.module.ts; created+=(apps/api/src/modules/stats/stats.module.ts); fmt apps/api/src/modules/stats/stats.module.ts
runner N2-6c-new-module-stats-clean-staged; clean
echo "n2 redo done" | tee -a "$L/n2-runner.txt"
