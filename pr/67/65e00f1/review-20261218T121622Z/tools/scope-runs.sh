#!/usr/bin/env bash
# plan-scope.mjs as plan PRs 14, 15, 16, 18 and 21a meet it at this head: synthetic commits in a scratch
# clone, and a body whose ## Scope is the section's own Scope sentence, pasted as written.
# usage: scope-runs.sh <clone> <base-sha>
set -u
clone="$1"; base="$2"
cd "$clone" || exit 2
g() { git -c user.name=qa -c user.email=qa@invalid "$@"; }
web=apps/web/src
t=$(mktemp -d)

# The section's sentence that tells the body what to name, read from the plan at this head.
sentence() { # section heading prefix, a phrase in the bullet
  awk -v h="$1" -v p="$2" 'index($0,h)==1{on=1;next} on&&/^## PR /{on=0} on&&index($0,p){print}' docs/v2-plan.md
}
mkbody() { printf '## Why\n\nx\n\n## Scope\n\n%s\n\n## Verification\n\nx\n' "$1" > "$2"; }

mk() { # name, files...
  local name="$1"; shift
  g checkout -q --detach "$base"
  for f in "$@"; do mkdir -p "$(dirname "$f")"; printf '\n' >> "$f"; done
  g add -A && g commit -q -m "synthetic $name" && git rev-parse HEAD
}
run() { # label, title, head, bodyfile
  echo "### $1"
  GUARDS_OFFLINE=1 node scripts/guards/plan-scope.mjs --title "$2" --body-file "$4" --base "$base" --head "$3"
  echo "exit=$?"; echo
}

s14=$(sentence "## PR 14 " "These changes are outside 14's paths"); mkbody "$s14" "$t/b14"
h14=$(mk 14 "$web/features/admin/orders/OrdersBoard.tsx" "$web/shared/ui/classes.ts" "$web/shared/ui/classes.test.ts" \
  "$web/app/routes.tsx" "$web/shared/i18n/locales/en.json" "$web/shared/i18n/locales/vi.json" e2e/orders.spec.ts \
  "$web/features/admin/layout/AdminLayout.tsx" "$web/features/admin/layout/AdminLayout.test.tsx" \
  "$web/features/orders/OrdersPage.tsx" "$web/features/orders/OrdersPage.test.tsx" \
  "$web/features/orders/OrderPage.tsx" "$web/features/orders/OrderPage.test.tsx" \
  "$web/features/orders/OrderPlacedPage.tsx" "$web/features/orders/OrderPlacedPage.test.tsx" \
  "$web/features/orders/SignInFirst.test.tsx" "$web/features/checkout/PayPage.test.tsx")
run "14, Scope = 14's sentence" "feat(admin): orders board" "$h14" "$t/b14"

s15=$(sentence "## PR 15 " "Its body names"); mkbody "$s15" "$t/b15"
h15=$(mk 15 "$web/features/admin/catalog/CatalogPage.tsx" "$web/features/admin/catalog/CatalogPage.test.tsx" \
  "$web/app/routes.tsx" "$web/shared/i18n/locales/vi.json" \
  "$web/features/menu/MenuPage.tsx" "$web/features/menu/MenuPage.test.tsx" \
  "$web/features/admin/layout/AdminLayout.tsx" "$web/features/admin/layout/AdminLayout.test.tsx")
run "15, Scope = 15's hero bullet" "feat(admin): catalog management" "$h15" "$t/b15"

s16=$(sentence "## PR 16 " "The dashboard page"); mkbody "$s16" "$t/b16"
h16=$(mk 16 apps/api/src/modules/stats/stats.controller.ts packages/contracts/src/stats.ts \
  "$web/features/admin/stats/StatsPage.tsx" apps/api/test/stats/stats.int.test.ts apps/api/prisma/seed.ts "$web/shared/i18n/locales/en.json" "$web/shared/i18n/locales/vi.json" \
  "$web/app/routes.tsx" "$web/app/routes.test.tsx" \
  "$web/features/admin/layout/AdminLayout.tsx" "$web/features/admin/layout/AdminLayout.test.tsx")
run "16, Scope = 16's dashboard bullet" "feat(admin): statistics" "$h16" "$t/b16"

s18=$(sentence "## PR 18 " "Where they mount"); mkbody "$s18" "$t/b18"
h18=$(mk 18 "$web/features/chat/ChatDrawer.tsx" "$web/features/admin/chat/InboxPage.tsx" \
  "$web/app/Shell.tsx" "$web/app/Shell.test.tsx" "$web/app/routes.tsx" \
  "$web/features/admin/layout/AdminLayout.tsx" "$web/features/admin/layout/AdminLayout.test.tsx" \
  "$web/shared/i18n/locales/en.json" e2e/chat.spec.ts)
run "18, Scope = 18's 'Where they mount' bullet" "feat(chat): customer drawer and admin inbox" "$h18" "$t/b18"

s21=$(sentence "## PR 21a " "The body names \`apps/web/public/_headers\`"); mkbody "$s21" "$t/b21"
h21=$(mk 21a wrangler.jsonc package.json apps/web/public/_headers)
run "21a, Scope = 21a's headers bullet" "chore(deploy): release image, production compose with tunnel, deploy with rollback" "$h21" "$t/b21"

g checkout -q --detach "$base"
rm -r -- "$t"
echo "clone back at $(git rev-parse HEAD); $(git status --short | wc -l) changed"
