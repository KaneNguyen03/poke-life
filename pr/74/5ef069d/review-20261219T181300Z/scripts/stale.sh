#!/usr/bin/env bash
# stale.sh: item 4, the two claims of scripts/guards/README.md:175-178 about a module folder's case
set -u
c=<scratch>/clone
cd "$c" || exit 9
echo "### at $(git rev-parse --short HEAD); folder stats exists: $([ -d apps/api/src/modules/stats ] && echo yes || echo no)"
D=apps/api/src/modules/stats
K=evals/planted/cases/p72-lint-module-edge-stats
echo "## A. a stats case alone (no folder), whose defect.patch only adds a new file under the folder"
mkdir -p "$D" && printf "import '../orders/orders.module.js';\n" > "$D/qa-edge.ts"
git add -N "$D/qa-edge.ts"
mkdir -p "$K"
git diff --full-index --no-color HEAD -- "$D" > "$K/defect.patch"
git reset -q -- "$D/qa-edge.ts"; rm -f -- "$D/qa-edge.ts"; rmdir -- "$D"
cat > "$K/case.json" <<'JSON'
{
  "id": "p72-lint-module-edge-stats",
  "source": { "pr": 72, "review": "https://github.com/KaneNguyen03/poke-life/pull/72#pullrequestreview-6424021515", "finding": "QA probe of #74" },
  "defect": "A stats file imports the orders module",
  "check": { "job": "lint", "command": "cd apps/api && npx --no-install eslint --max-warnings 0 src/modules", "catches": "error\\s+Module \"stats\" may not import module \"orders\" \\(design §6\\.6\\)\\s+poke/module-boundaries" }
}
JSON
head -8 "$K/defect.patch"
out=$(node evals/planted/run.mjs --only p72-lint-module-edge-stats 2>&1); st=$?
echo "$out" > <scratch>/logs/run-stale-A.log
echo "-- run: exit $st | $(echo "$out" | grep -E '^(CAUGHT|SURVIVED|STALE|FAILED_OTHERWISE|BASELINE_FAILS)|caught,' | cut -c1-200 | tr '\n' '|')"
rm -rf -- "$c/$K"
echo "-- cleaned: [$(git status --porcelain --untracked-files=all | tr '\n' ' ')]"
echo "## B. the folder without its case: the planted self-test"
mkdir -p "$D" && printf "export const statsModule = 1;\n" > "$D/stats.module.ts"
out=$(node evals/planted/run.test.mjs 2>&1); st=$?
echo "$out" > <scratch>/logs/run-stale-B.log
echo "-- self-test: exit $st | $(echo "$out" | grep -E '^FAIL|passed' | cut -c1-200 | tr '\n' '|')"
echo "$out" | grep -E -A3 '^FAIL' | grep -i -E 'stats' | head -3
rm -f -- "$D/stats.module.ts"; rmdir -- "$D"
echo "-- cleaned: [$(git status --porcelain --untracked-files=all | tr '\n' ' ')]"
