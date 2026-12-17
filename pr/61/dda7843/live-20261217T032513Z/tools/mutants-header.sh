#!/usr/bin/env bash
set -u
repo=<repo>
out=<scratch>/out
file=apps/web/src/app/Header.tsx
cd "$repo"
run() {
  local id=$1 expr=$2
  sed -i "$expr" "$file"
  if git diff --quiet -- "$file"; then
    echo "$id: mutation did not apply"
    return
  fi
  git diff -- "$file" > "$out/mutant-$id.diff"
  npm run build -w @poke-life/web > "$out/mutant-$id-build.log" 2>&1
  npx playwright test e2e/header.spec.ts > "$out/mutant-$id.log" 2>&1
  local code=$?
  git checkout -- "$file"
  echo "$id: playwright exit $code; $(grep -E '(passed|failed)' "$out/mutant-$id.log" | tr -s ' ' | tr '\n' ' '); $(grep -E '^\s+\+\s+"' "$out/mutant-$id.log" | sort -u | head -3 | tr -s ' ' | cut -c1-90 | tr '\n' ';')"
}
run B1-unfixed 's/<div className="flex min-w-0 basis-full flex-wrap items-center justify-between gap-3 border-t/<div className="flex basis-full flex-wrap items-center justify-between gap-3 border-t/'
run M41 's/pointer-events-none -mt-1 ml-10/pointer-events-none -mt-8 ml-10/'
run M38 's/@max-\[17\.75rem\]:static/@max-[10rem]:static/'
run M39 's/ \[:root:lang(vi)_&\]:@max-\[22\.25rem\]:static//'
run M40 's/flex flex-auto flex-wrap items-center/flex flex-auto items-center/'
git status --short -- "$file"
