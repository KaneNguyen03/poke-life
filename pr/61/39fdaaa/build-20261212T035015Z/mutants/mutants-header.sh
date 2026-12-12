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
  echo "$id: playwright exit $code; $(grep -cE '^\s+\+\s+"' "$out/mutant-$id.log") problem lines; $(grep -E '^\s+\+\s+"' "$out/mutant-$id.log" | sort -u | head -3 | tr -s ' ' | tr '\n' ';')"
}
run M38 's/@max-\[17\.75rem\]:static/@max-[10rem]:static/'
run M39 's/ \[:root:lang(vi)_&\]:@max-\[22\.25rem\]:static//'
run M40 's/flex flex-auto flex-wrap items-center/flex flex-auto items-center/'
git status --short -- "$file"
