# plan-scope.mjs run as for plan PRs 14, 15, 16 and 18: a clone of this head, one dummy line in each file the section would touch, and a body whose ## Scope names the paths exactly as the section writes them (--base this head, --head the dummy commit)

## PR 14: feat(admin): orders board
changed: apps/web/src/features/admin/orders/OrdersBoard.tsx apps/web/src/features/admin/orders/OrdersBoard.test.tsx apps/web/src/shared/ui/classes.ts apps/web/src/shared/ui/classes.test.ts apps/web/src/app/routes.tsx apps/web/src/shared/i18n/locales/en.json apps/web/src/shared/i18n/locales/vi.json e2e/kitchen.spec.ts apps/web/src/features/admin/layout/AdminLayout.tsx apps/web/src/features/admin/layout/AdminLayout.test.tsx apps/web/src/features/orders/OrdersPage.tsx apps/web/src/features/orders/OrdersPage.test.tsx apps/web/src/features/orders/OrderPage.tsx apps/web/src/features/orders/OrderPage.test.tsx apps/web/src/features/orders/OrderPlacedPage.tsx apps/web/src/features/orders/OrderPlacedPage.test.tsx apps/web/src/features/orders/SignInFirst.test.tsx apps/web/src/features/checkout/PayPage.test.tsx
Route: plan PR 14 (feat(admin): orders board)
18 changed, 10 outside the section.
  explained in ## Scope: apps/web/src/features/admin/layout/AdminLayout.test.tsx
  explained in ## Scope: apps/web/src/features/admin/layout/AdminLayout.tsx
  explained in ## Scope: apps/web/src/features/checkout/PayPage.test.tsx
  explained in ## Scope: apps/web/src/features/orders/OrderPage.test.tsx
  explained in ## Scope: apps/web/src/features/orders/OrderPage.tsx
  explained in ## Scope: apps/web/src/features/orders/OrderPlacedPage.test.tsx
  explained in ## Scope: apps/web/src/features/orders/OrderPlacedPage.tsx
  explained in ## Scope: apps/web/src/features/orders/OrdersPage.test.tsx
  explained in ## Scope: apps/web/src/features/orders/OrdersPage.tsx
  explained in ## Scope: apps/web/src/features/orders/SignInFirst.test.tsx
exit 0

## PR 15: feat(admin): catalog management
changed: apps/web/src/features/admin/catalog/CatalogPage.tsx apps/web/src/features/admin/catalog/CatalogPage.test.tsx apps/web/src/app/routes.tsx apps/web/src/shared/i18n/locales/vi.json apps/web/src/features/menu/MenuPage.tsx apps/web/src/features/menu/MenuPage.test.tsx apps/web/src/features/admin/layout/AdminLayout.tsx apps/web/src/features/admin/layout/AdminLayout.test.tsx
Route: plan PR 15 (feat(admin): catalog management)
8 changed, 4 outside the section.
  explained in ## Scope: apps/web/src/features/admin/layout/AdminLayout.test.tsx
  explained in ## Scope: apps/web/src/features/admin/layout/AdminLayout.tsx
  explained in ## Scope: apps/web/src/features/menu/MenuPage.test.tsx
  explained in ## Scope: apps/web/src/features/menu/MenuPage.tsx
exit 0

## PR 16: feat(admin): statistics
changed: apps/api/src/modules/stats/stats.controller.ts packages/contracts/src/stats.ts apps/web/src/features/admin/stats/StatsPage.tsx apps/api/test/stats/stats.int.test.ts apps/api/prisma/seed.ts apps/web/src/app/routes.tsx apps/web/src/app/routes.test.tsx apps/web/src/features/admin/layout/AdminLayout.tsx apps/web/src/features/admin/layout/AdminLayout.test.tsx
Route: plan PR 16 (feat(admin): statistics)
9 changed, 4 outside the section.
  explained in ## Scope: apps/web/src/app/routes.test.tsx
  explained in ## Scope: apps/web/src/app/routes.tsx
  explained in ## Scope: apps/web/src/features/admin/layout/AdminLayout.test.tsx
  explained in ## Scope: apps/web/src/features/admin/layout/AdminLayout.tsx
exit 0

## PR 18: feat(chat): customer drawer and admin inbox
changed: apps/web/src/features/chat/ChatDrawer.tsx apps/web/src/features/admin/chat/Inbox.tsx apps/web/src/app/Shell.tsx apps/web/src/app/Shell.test.tsx apps/web/src/app/routes.tsx apps/web/src/features/admin/layout/AdminLayout.tsx apps/web/src/features/admin/layout/AdminLayout.test.tsx apps/web/src/shared/i18n/locales/en.json e2e/chat.spec.ts
Route: plan PR 18 (feat(chat): customer drawer and admin inbox)
9 changed, 5 outside the section.
  explained in ## Scope: apps/web/src/app/Shell.test.tsx
  explained in ## Scope: apps/web/src/app/Shell.tsx
  explained in ## Scope: apps/web/src/app/routes.tsx
  explained in ## Scope: apps/web/src/features/admin/layout/AdminLayout.test.tsx
  explained in ## Scope: apps/web/src/features/admin/layout/AdminLayout.tsx
exit 0

