#!/usr/bin/env bash
set -u
repo=<repo>
cd "$repo"
run() {
  local id=$1 file=$2 expr=$3 tests=$4
  sed -i "$expr" "$file"
  if git diff --quiet -- "$file"; then
    echo "$id: mutation did not apply"
    return
  fi
  npx vitest run --root apps/web $tests > <scratch>/out/mutant-$id.log 2>&1
  local code=$?
  git checkout -- "$file"
  echo "$id ($(basename "$file")): vitest exit $code; $(grep -E 'Tests ' <scratch>/out/mutant-$id.log | tr -s ' ')"
}
S=apps/web/src/shared/ui/Stepper.tsx
B=apps/web/src/features/bowl-builder/BowlBuilderPage.tsx
H=apps/web/src/app/Header.tsx
run U1 $S 's/disabled={count <= 1}/disabled={count < 1}/' src/shared/ui/Stepper.test.tsx
run U2 $S 's/disabled={count >= max}/disabled={count > max}/' src/shared/ui/Stepper.test.tsx
run U3 $B 's/portions >= ingredient.maxPortions ?/portions > ingredient.maxPortions ?/' src/features/bowl-builder
run U4 $B "s/const DIETS = \['vegan', 'vegetarian'/const DIETS = ['vegetarian', 'vegan'/" src/features/bowl-builder
run U5 $H 's/<span className="sr-only">/<span>/' src/app/Header.test.tsx
run U6 $H 's/<span aria-hidden="true">{session.user.name}<\/span>/<span aria-hidden="true">{session.user.name}<\/span>{session.user.email}/' src/app/Header.test.tsx
git status --short
