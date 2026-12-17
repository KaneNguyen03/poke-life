#!/usr/bin/env bash
# Header e2e mutants: apply, rebuild the web app the e2e serves, run the header spec, revert.
set -u
cd <scratch>/clone || exit 1
out=<scratch>/logs/mutants
H=apps/web/src/app/Header.tsx
run() {
  local id="$1" file="$2" from="$3" to="$4"
  git diff --quiet || { echo "$id: tree not clean, stop"; exit 1; }
  FROM="$from" TO="$to" perl -0pi -e 's/\Q$ENV{FROM}\E/$ENV{TO}/' "$file"
  if git diff --quiet; then echo "$id NOT-APPLIED" | tee -a "$out/summary-e2e.txt"; return; fi
  git diff > "$out/$id.diff"
  npm run build -w @poke-life/web > "$out/$id.build.log" 2>&1 || { echo "$id build failed" | tee -a "$out/summary-e2e.txt"; git checkout -- "$file"; return; }
  npx playwright test e2e/header.spec.ts > "$out/$id.log" 2>&1
  local rc=$?
  local what
  what=$(grep -E '^\s+[-+] +"|[0-9]+ (passed|failed)' "$out/$id.log" | head -8 | sed 's/^ *//' | tr '\n' ';' | cut -c1-420)
  echo "$id exit=$rc | $what" | tee -a "$out/summary-e2e.txt"
  git checkout -- "$file"
}
: > "$out/summary-e2e.txt"
run M44-no-min-w-0-d0ce95f-header $H '<div className="flex min-w-0 basis-full flex-wrap' '<div className="flex basis-full flex-wrap'
run M41-badge-over-wordmark $H 'pointer-events-none -mt-1 ml-10' 'pointer-events-none -mt-8 ml-10'
run M38-en-cart-breakpoint $H '@max-[17.75rem]:static' '@max-[10rem]:static'
run M39-vi-cart-rule-removed $H ' [:root:lang(vi)_&]:@max-[22.25rem]:static' ''
run M40-nav-no-wrap $H '<nav className="flex flex-auto flex-wrap items-center' '<nav className="flex flex-auto items-center'
run M43-nav-no-wrap-clipped $H '<nav className="flex flex-auto flex-wrap items-center' '<nav className="flex flex-auto overflow-hidden items-center'
run M45-badge-up-2px $H 'pointer-events-none -mt-1 ml-10' 'pointer-events-none -mt-1.5 ml-10'
npm run build -w @poke-life/web > "$out/clean-rebuild.log" 2>&1
echo "clean rebuild exit=$?" | tee -a "$out/summary-e2e.txt"
git status --short
