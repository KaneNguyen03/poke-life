#!/usr/bin/env bash
# usage: case-mutants.sh <clone> <main clone> <logdir>
set -uo pipefail
C="$1"; M="$2"; L="$3"
cd "$C" || exit 2
wait_load() { while [ "$(cut -d' ' -f1 /proc/loadavg | cut -d. -f1)" -gt 6 ]; do sleep 20; done; }
clean() { git checkout -q -- .; [ -z "$(git status --porcelain)" ] || { echo "tree not clean"; git status --porcelain; exit 1; }; }
rep() { node -e '
  const fs = require("fs"); const [f, a, b] = process.argv.slice(1);
  const s = fs.readFileSync(f, "utf8"); if (!s.includes(a)) { console.error("no match in " + f); process.exit(3); }
  fs.writeFileSync(f, s.replace(a, b));' "$@"; }
OU=evals/planted/cases/p62-lint-module-edge-orders-users/case.json
runner() { local label="$1"; shift; wait_load
  node "$M/evals/planted/run.mjs" --root . --head-cases evals/planted/cases --base origin/main "$@" > "$L/$label.log" 2>&1; local code=$?
  echo "$label: runner exit $code :: $(grep -E '^(CAUGHT|SURVIVED|FAILED_OTHERWISE|BASELINE_FAILS|STALE)|^baseline|^planted defects|^no cases' "$L/$label.log" | sed -E 's/\) .*$/)/' | tr '\n' ';')" | tee -a "$L/case-mutants.txt"; }
# R-b2: the payments override, formatted by Prettier: the named gap, all green
rep apps/api/eslint.config.js "export default defineConfig({ tsconfigRootDir: import.meta.dirname });" "export default [...defineConfig({ tsconfigRootDir: import.meta.dirname }), { files: ['src/modules/payments/**'], rules: { 'poke/module-boundaries': 'off' } }];"
npx --no-install prettier --write apps/api/eslint.config.js > /dev/null
runner R-b2-payments-override-formatted --only p62-lint-module-edge-orders-users,p62-lint-common-imports-module; clean
# CM1: catches without "error\s+", under a warning
rep "$OU" 'error\\s+Module' 'Module'
rep packages/config/eslint/index.js "'poke/module-boundaries': ['error'" "'poke/module-boundaries': ['warn'"
runner CM1-catches-without-error-under-warn --only p62-lint-module-edge-orders-users; clean
# CM4: command narrowed to the API workspace's lint, root lint replaced by true
node -e 'const fs=require("fs");const f=process.argv[1];const c=JSON.parse(fs.readFileSync(f,"utf8"));c.check.command="npm run lint -w @poke-life/api";fs.writeFileSync(f,JSON.stringify(c,null,2)+"\n")' "$OU"
node -e 'const fs=require("fs");const p=JSON.parse(fs.readFileSync("package.json","utf8"));p.scripts.lint="true";fs.writeFileSync("package.json",JSON.stringify(p,null,2)+"\n")'
runner CM4-workspace-command-root-lint-true --only p62-lint-module-edge-orders-users; clean
# CM3: tier changed: the pr tier no longer selects the case
node -e 'const fs=require("fs");const f=process.argv[1];const c=JSON.parse(fs.readFileSync(f,"utf8"));c.tier="v1";fs.writeFileSync(f,JSON.stringify(c,null,2)+"\n")' "$OU"
runner CM3-tier-v1-selected-by-pr --tier pr --only p62-lint-module-edge-orders-users
node -e 'const fs=require("fs");const f=process.argv[1];const c=JSON.parse(fs.readFileSync(f,"utf8"));c.tier="nightly";fs.writeFileSync(f,JSON.stringify(c,null,2)+"\n")' "$OU"
for t in pr v1 db; do runner "CM3b-tier-nightly-selected-by-$t" --tier "$t" --only p62-lint-module-edge-orders-users; done
for g in scripts/guards/guards.test.mjs scripts/guards/defect-register.test.mjs scripts/guards/defect-register.mjs scripts/guards/doc-links.mjs evals/planted/run.test.mjs; do
  node "$g" > "$L/CM3c-$(basename "$g").log" 2>&1; echo "CM3c tier nightly, $g: exit $?" | tee -a "$L/case-mutants.txt"; done
clean
echo "case mutants done" | tee -a "$L/case-mutants.txt"
