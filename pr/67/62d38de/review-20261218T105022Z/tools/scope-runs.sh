#!/usr/bin/env bash
# Runs plan-scope.mjs as plan PRs 14, 15, 18 and 21a would meet it, on synthetic commits in a scratch clone.
# usage: scope-runs.sh <clone> <base-sha>
set -u
clone="$1"; base="$2"
cd "$clone" || exit 2
g() { git -c user.name=qa -c user.email=qa@invalid "$@"; }
web=apps/web/src
body() { printf '## Why\n\nx\n\n## Scope\n\n'; for p in "$@"; do printf -- '- `%s`: reason\n' "$p"; done; printf '\n## Verification\n\nx\n'; }

mk() { # name, files...
  local name="$1"; shift
  g checkout -q --detach "$base"
  for f in "$@"; do mkdir -p "$(dirname "$f")"; printf '\n' >> "$f"; done
  g add -A && g commit -q -m "synthetic $name" && git rev-parse HEAD
}

run() { # label, title, head, bodyfile
  echo "### $1"
  GUARDS_OFFLINE=1 node scripts/guards/plan-scope.mjs --title "$2" --body-file "$4" --base "$base" --head "$3"
  echo "exit=$?"
  echo
}

t=$(mktemp -d)
h14=$(mk 14 "$web/features/admin/orders/OrdersBoard.tsx" "$web/shared/ui/classes.ts" "$web/shared/ui/classes.test.ts" "$web/features/orders/OrderPage.tsx" "$web/features/orders/OrdersPage.tsx")
body "$web/features/orders/OrderPage.tsx" "$web/features/orders/OrdersPage.tsx" > "$t/b14"
body "features/orders/OrdersPage.tsx" "features/orders/OrderPage.tsx" > "$t/b14-plan-words"
body > "$t/empty"
run "14, pages named in full (head's plan-scope.json)" "feat(admin): orders board" "$h14" "$t/b14"
run "14, pages named as the plan writes them (features/orders/...)" "feat(admin): orders board" "$h14" "$t/b14-plan-words"
run "14, nothing named" "feat(admin): orders board" "$h14" "$t/empty"
g checkout -q --detach "$base"
git show "origin/main:docs/process/plan-scope.json" > docs/process/plan-scope.json
run "14, pages named in full, with main's plan-scope.json (no classes.ts line)" "feat(admin): orders board" "$h14" "$t/b14"
git checkout -q -- docs/process/plan-scope.json

h15=$(mk 15 "$web/features/admin/catalog/CatalogPage.tsx" "$web/features/menu/MenuPage.tsx" "$web/features/menu/MenuPage.test.tsx")
body "$web/features/menu/MenuPage.tsx" > "$t/b15"
body "MenuPage.tsx" "MenuPage.test.tsx" > "$t/b15-plan-words"
run "15, MenuPage.tsx named in full (its test beside it)" "feat(admin): catalog management" "$h15" "$t/b15"
run "15, named as the plan writes them (basenames)" "feat(admin): catalog management" "$h15" "$t/b15-plan-words"

h18=$(mk 18 "$web/features/chat/ChatDrawer.tsx" "$web/features/orders/OrderPage.tsx" "$web/features/orders/OrderPage.test.tsx" "$web/features/orders/OrderPlacedPage.tsx" "$web/features/orders/OrderPlacedPage.test.tsx")
body "$web/features/orders/OrderPage.tsx" "$web/features/orders/OrderPlacedPage.tsx" > "$t/b18"
body "features/orders/OrderPage.tsx" "features/orders/OrderPlacedPage.tsx" > "$t/b18-plan-words"
run "18, pages named in full (tests beside them)" "feat(chat): customer drawer and admin inbox" "$h18" "$t/b18"
run "18, named as the plan writes them (features/orders/...)" "feat(chat): customer drawer and admin inbox" "$h18" "$t/b18-plan-words"

h21=$(mk 21a wrangler.jsonc apps/web/public/_headers)
body apps/web/public/_headers > "$t/b21"
run "21a, _headers named" "chore(deploy): release image, production compose with tunnel, deploy with rollback" "$h21" "$t/b21"
run "21a, nothing named" "chore(deploy): release image, production compose with tunnel, deploy with rollback" "$h21" "$t/empty"

g checkout -q --detach "$base"
rm -r -- "$t"
git status --short | head -3
echo "clone back at $(git rev-parse HEAD)"
