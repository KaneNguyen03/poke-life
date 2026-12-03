#!/usr/bin/env bash
set -uo pipefail
C=/tmp/tmp.3lPTC7n9tG/clone
L=/tmp/tmp.3lPTC7n9tG/logs/cross-check
mkdir -p "$L"
cd "$C" || exit 1
O=apps/api/src/modules/orders
run() { # name file perl-sub test-name-filter
  local name=$1 file=$2 sub=$3 filter=$4
  perl -0pi -e "$sub" "$file"
  { echo "# $name: PR's own suite was green with this change (mutation run); now my probe:"; git diff -- "$file"
    echo "\$ (cd apps/api && npx vitest run --project int test/qa/qa-probe.int.test.ts -t '$filter')"
    (cd apps/api && npx vitest run --project int test/qa/qa-probe.int.test.ts -t "$filter") 2>&1 | sed 's/\x1b\[[0-9;]*m//g'
    echo "exit=${PIPESTATUS[0]}"; } > "$L/$name.log" 2>&1
  git checkout -- "$file"
  echo "$name: $(grep -E '^exit=' "$L/$name.log") | $(grep -m1 -E 'AssertionError|expected' "$L/$name.log" | cut -c1-220)"
}
#run k03a-hash-ignores-address $O/order-placement.ts 's/const hash = requestHash\(body\);/const hash = requestHash({ ...body, address: undefined });/' 'one top-level field changed'
run k16-event-outside-transaction $O/orders.service.ts 's/await tx\.orderEvent\.create\(\{\n        data: \{\n          id: randomUUIDv7\(\),\n          orderId: event\.orderId,/await this.prisma.orderEvent.create({\n        data: {\n          id: randomUUIDv7(),\n          orderId: event.orderId,/' 'fails at COMMIT'
git status --short
