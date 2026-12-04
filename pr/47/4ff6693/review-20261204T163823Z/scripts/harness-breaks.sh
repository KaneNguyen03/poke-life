#!/usr/bin/env bash
# Plant a type error and a floating promise in e2e/ and in playwright.config.ts, one at a time;
# run the root script CI runs; record the exit code and the catching line; revert.
set -u
C=<scratch>/clone; L=<scratch>/logs/harness-breaks.txt; : > $L
run() { # id file sed-expr command...
  id=$1; file=$2; expr=$3; shift 3
  cp "$C/$file" <scratch>/orig.bak
  sed -i "$expr" "$C/$file"
  <scratch>/waitload.sh > /dev/null
  { echo "=== $id: $file"; (cd $C && git diff -U0 -- "$file" | grep '^[-+][^-+]'); echo "command: $*"; } >> $L
  out=$(cd $C && "$@" 2>&1); code=$?
  cp <scratch>/orig.bak "$C/$file"
  echo "$out" | grep -E 'error TS|no-floating-promises|problems?\b|✖' | head -4 >> $L
  echo "exit $code" >> $L
  echo "$id exit=$code $(echo "$out" | grep -E 'error TS|no-floating-promises' | head -1 | sed 's/^.*\(error TS[0-9]*\|no-floating-promises\).*$/\1/')"
}
run TE1 e2e/fixtures.ts 's/^export type PaymentMethod = .*/export type PaymentMethod = '"'"'cash'"'"' | '"'"'card'"'"';\nexport const planted: number = '"'"'not a number'"'"';/' npm run typecheck
run TE2 playwright.config.ts 's/^const inCi = Boolean(process.env.CI);/const inCi: number = Boolean(process.env.CI);/' npm run typecheck
run FP1 e2e/ordering.spec.ts "s/^      await page.goto('\/');\$/      page.goto('\/');/" npm run lint
run FP2 playwright.config.ts 's/^const allure = allureReporter();/const allure = allureReporter();\nPromise.resolve(allure);/' npm run lint
(cd $C && git status --short | sed 's/^/dirty: /')
