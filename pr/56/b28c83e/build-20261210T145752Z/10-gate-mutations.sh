#!/usr/bin/env bash
set -u
repo=.
theme=apps/web/src/app/theme.css
cd "$repo"
run() {
  local name=$1
  echo "== $name"
  git diff -U0 -- "$theme" | grep '^[-+] '
  (cd apps/web && npx vitest run src/app/theme.test.ts 2>&1 | grep -E '×|Tests ' | head -6)
  (cd apps/web && npx vitest run src/app/theme.test.ts >/dev/null 2>&1)
  echo "exit $?"
  git checkout -- "$theme"
}
sed -i '0,/--color-muted: #6b5a4e;/s//--color-muted: #8c7b6f;/' "$theme"
run 'light --color-muted set to #8c7b6f'
sed -i "0,/    color: var(--color-ink);/s||&\n    background-image: url('https://example.com/paper.png');|" "$theme"
run 'lower-case url( to a remote address'
sed -i '0,/    color: var(--color-ink);/s||&\n    BACKGROUND-IMAGE: URL( "HTTPS://EXAMPLE.COM/PAPER.PNG" );|' "$theme"
run 'upper-case URL( to a remote address'
sed -i '/--color-focus: #8cb8ff;/d' "$theme"
run 'dark --color-focus removed'
echo "== tree after the mutations"
git status --short -- "$theme"
