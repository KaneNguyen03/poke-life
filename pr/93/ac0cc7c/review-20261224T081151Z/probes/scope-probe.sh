#!/usr/bin/env bash
cd <scratch>/clone || exit 1
BASE=$(git rev-parse HEAD)
T='feat(web): the Poke Life mark in the header, its favicon and the README lockup'
: > <scratch>/out/empty-body.md
git switch -q -c qa-21c-scope-probe
touchf() { mkdir -p "$(dirname "$1")"; printf '\n// probe\n' >> "$1"; }
one_of_each() { for f in apps/web/src/shared/ui/Icon.tsx apps/web/src/shared/ui/Icon.test.tsx apps/web/src/app/Header.tsx apps/web/src/app/Header.test.tsx apps/web/src/app/theme.test.ts apps/web/index.html apps/web/public/apple-touch-icon.png e2e/header.spec.ts docs/design/logo/lockup-dark.png README.md; do touchf "$f"; done; }
case_run() {
  local name="$1"; shift
  git reset -q --hard "$BASE"; "$@"
  git add -A && git -c user.name=qa -c user.email=qa@invalid commit -q -m probe
  node scripts/guards/plan-scope.mjs --title "$T" --body-file <scratch>/out/empty-body.md --base "$BASE" --head HEAD > <scratch>/out/s.txt 2>&1
  echo "[$name] exit $? :: $(grep -E 'Route|changed|NOT EXPLAINED' <scratch>/out/s.txt | tr '\n' ' ')"
}
case_run "S1 one listed file of each kind (10)" one_of_each
case_run "S2 + apps/web/src/app/theme.css" bash -c "$(declare -f touchf one_of_each); one_of_each; touchf apps/web/src/app/theme.css"
git reset -q --hard "$BASE"; git switch -q --detach "$BASE"; git branch -q -D qa-21c-scope-probe
echo "back at $(git rev-parse HEAD)"; git status --short | head -3
