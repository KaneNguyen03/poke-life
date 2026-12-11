#!/usr/bin/env bash
# Runs e2e/header.spec.ts against (a) 7a32646's apps/web/src and (b) four layout mutants of Header.tsx.
# Each case: change, build the web app, run the spec, record, restore. Waits for load <= 6 before each run.
set -u
S=$1; C=$S/clone; L=$S/logs/spec-breaks; mkdir -p "$L"
wait_load() { until awk '{exit !($1 <= 6)}' /proc/loadavg; do sleep 20; done; }
run_case() {
  local name=$1
  wait_load
  { echo "load at start: $(cut -d' ' -f1-3 /proc/loadavg)"; echo "== $name"; git -C "$C" diff --stat; echo '$ npm run build -w @poke-life/web'; (cd "$C" && npm run build -w @poke-life/web >/dev/null 2>&1; echo "build exit=$?");
    echo '$ npx playwright test e2e/header.spec.ts'; (cd "$C" && npx playwright test e2e/header.spec.ts 2>&1 | sed 's/\x1b\[[0-9;]*m//g' | grep -vE '^\s*$' | grep -E 'passed|failed|✓|✘|Expected|Received|^\s*[-+] |signedOut|signedIn|"[0-9]+"|Tự|Đơn|Giỏ|Poke|Build|Orders|Cart|Error' | head -40; echo "exit=${PIPESTATUS[0]}"); } > "$L/$name.txt" 2>&1
  echo "$name: $(grep -E '^exit=' "$L/$name.txt" | tail -1) $(grep -E '[0-9]+ (passed|failed)' "$L/$name.txt" | tail -1)"
}
restore() { git -C "$C" checkout -q HEAD -- apps/web/src; git -C "$C" status --short; }

git -C "$C" checkout -q 7a32646907bb86c478812f76cfde3883a30c7913 -- apps/web/src
run_case A-web-src-at-7a32646; restore

H=$C/apps/web/src/app/Header.tsx
sed -i 's/@max-\[17\.75rem\]:static/@max-[10rem]:static/' "$H"; run_case M38-en-cart-breakpoint-10rem; restore
sed -i 's/ \[:root:lang(vi)_&\]:@max-\[22\.25rem\]:static//' "$H"; run_case M39-vi-cart-rule-removed; restore
sed -i 's/<nav className="flex flex-auto flex-wrap items-center/<nav className="flex flex-auto items-center/' "$H"; run_case M40-nav-nowrap; restore
sed -i 's/lg:gap-3 lg:py-3\.5">/lg:gap-3 lg:py-3.5 xl:flex-nowrap">/' "$H"; run_case M41-xl-flex-nowrap; restore
wait_load
(cd "$C" && npm run build -w @poke-life/web >/dev/null 2>&1; echo "rebuilt head web: exit=$?")
git -C "$C" status --short; echo "clean check done"
