#!/usr/bin/env bash
cd <scratch>/clone || exit 1
BASE=$(git rev-parse HEAD)
T='feat(web): the Poke Life mark in the header, its favicon and the README lockup'
: > <scratch>/out/empty-body.md
git switch -q -c qa-21c-scope-probe
touchf() { mkdir -p "$(dirname "$1")"; printf '\n// probe\n' >> "$1"; }
one_of_each() {
  for f in apps/web/src/shared/ui/Icon.tsx apps/web/src/shared/ui/Icon.test.tsx apps/web/src/app/Header.tsx apps/web/src/app/Header.test.tsx apps/web/src/app/theme.test.ts apps/web/index.html apps/web/public/favicon-16.png e2e/header.spec.ts docs/design/logo/mark.svg README.md; do touchf "$f"; done
}
all_listed() {
  node -e 'for (const p of require("./docs/process/plan-scope.json").sections["21c"].paths) console.log(p)' | while read -r f; do touchf "$f"; done
}
case_run() {
  local name="$1"; shift
  git reset -q --hard "$BASE"
  "$@"
  git add -A && git -c user.name=qa -c user.email=qa@invalid commit -q -m probe
  node scripts/guards/plan-scope.mjs --title "$T" --body-file <scratch>/out/empty-body.md --base "$BASE" --head HEAD > <scratch>/out/s.txt 2>&1
  echo "[$name] exit $? :: $(grep -E 'Route|changed|NOT EXPLAINED|Error|error' <scratch>/out/s.txt | tr '\n' ' ')"
}
case_run "S1 one file of each kind listed" one_of_each
case_run "S2 all 22 listed paths" all_listed
case_run "S3 + apps/web/src/app/theme.css" bash -c "$(declare -f touchf one_of_each); one_of_each; touchf apps/web/src/app/theme.css"
case_run "S4 + apps/api/src/main.ts" bash -c "$(declare -f touchf one_of_each); one_of_each; touchf apps/api/src/main.ts"
case_run "S5 + apps/web/public/favicon.ico" bash -c "$(declare -f touchf one_of_each); one_of_each; touchf apps/web/public/favicon.ico"
case_run "S6 + apps/web/public/favicon.svg" bash -c "$(declare -f touchf one_of_each); one_of_each; touchf apps/web/public/favicon.svg"
case_run "S7 + apps/web/src/shared/ui/ProductPhoto.tsx" bash -c "$(declare -f touchf one_of_each); one_of_each; touchf apps/web/src/shared/ui/ProductPhoto.tsx"
case_run "S8 + apps/web/public/site.webmanifest" bash -c "$(declare -f touchf one_of_each); one_of_each; touchf apps/web/public/site.webmanifest"
git reset -q --hard "$BASE"; git switch -q --detach "$BASE"; git branch -q -D qa-21c-scope-probe
echo "back at $(git rev-parse HEAD) ($( [ "$(git rev-parse HEAD)" = "$BASE" ] && echo same ))"; git status --short | head -3
