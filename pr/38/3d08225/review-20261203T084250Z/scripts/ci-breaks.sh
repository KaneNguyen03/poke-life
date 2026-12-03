#!/usr/bin/env bash
set -uo pipefail
C=/tmp/tmp.3lPTC7n9tG/clone
L=/tmp/tmp.3lPTC7n9tG/logs/ci-breaks
mkdir -p "$L"
cd "$C" || exit 1
O=apps/api/src/modules/orders
brk() { # name file perl-substitution command...
  local name=$1 file=$2 sub=$3; shift 3
  perl -0pi -e "$sub" "$file"
  { echo "# $name"; git diff -- "$file"; echo "\$ $*"; "$@"; echo "exit=$?"; } > "$L/$name.log" 2>&1
  git checkout -- "$file"
  echo "$name: $(grep -E '^exit=' "$L/$name.log" | tail -1) | $(grep -m1 -E 'error|Error|FAIL|×|AssertionError' "$L/$name.log" | sed 's/\x1b\[[0-9;]*m//g' | cut -c1-140)"
}
brk lint-unused-variable $O/orders.service.ts 's/(const notFound = )/const qaUnused = 1;\n$1/' npm run lint -w @poke-life/api
brk typecheck-type-error $O/order-pricing.ts 's/(export const CUSTOM_BOWL_NAMES)/const qaWrong: number = "x";\nexport { qaWrong };\n$1/' npm run typecheck -w @poke-life/api
brk unit-failing-assertion $O/order-pricing.test.ts 's/145_000/145_001/' npm test -w @poke-life/api
brk build-broken-import $O/orders.module.ts "s/'.\/orders.service.js'/'.\/orders.service.missing.js'/" npm run build -w @poke-life/api
git status --short
