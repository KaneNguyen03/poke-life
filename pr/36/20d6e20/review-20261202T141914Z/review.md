# Review 6152593894 on #36

- Reviewed commit: `20d6e2062e4add61cc07eaf67136598975556004`
- Submitted: 2026-12-02T14:19:14Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/36#pullrequestreview-6152593894

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit 20d6e2062e4add61cc07eaf67136598975556004, run in a fresh clone on codebox (`scripts/qa/scratch.sh`; merged with `main` 8d4f069, and the merged tree is identical to the head's, `ac62ea1`).

**Pass with conditions.** Every check passes on this head, including the plan's live scenario with two tabs: 24 of 24 checks, compared exactly with `GET /products` and the database. PR 9a's session invariants hold on the new client paths, the guard decides only after `restore()`, and the admin page ships as its own lazy chunk. Nothing blocks the merge. I found one small user-visible defect: the menu disappears after a failed background refetch (S1). Eleven of 34 logic mutants survive: the "Open admin view" click path, `MenuPage`, the layout's own redirect, the token-out-of-storage rule on `startDemo` and the lazy chunk have no test (S2 to S5).

## What I ran

| Check | Command | Result |
|---|---|---|
| Install | `npm ci` | exit 0, `found 0 vulnerabilities` |
| Lint | `npm run lint` | exit 0 |
| Typecheck | `npm run typecheck` | exit 0 |
| Unit | `npm test` | exit 0: web 41, contracts 11, domain 191, api 58 |
| Build | `npm run build` | exit 0; `dist/assets/AdminLayout-B3eP6_iK.js 1.10 kB` is its own chunk |
| Lint after build | `npm run lint` | exit 0 |
| Integration | `npm run db:reset && npm run test:int -w @poke-life/api` | exit 0, 151 passed |
| CI on this head | `gh pr checks 36` | 20 of 20 green, and every run's `head_sha` is `20d6e20` |
| Scope | `node scripts/guards/plan-scope.mjs --pr 36` | exit 0; the 5 paths outside 9b are each named under `## Scope`, and the reasons hold |
| Merge result | `git merge-tree --write-tree origin/main HEAD` | `ac62ea1`, equal to `HEAD^{tree}` |
| Secrets | `gitleaks git . --log-opts="origin/main..HEAD"` | no leaks; no `gitleaks:allow` in the diff; fixtures use `access-guest-1` and `access-customer-1` (not JWTs) |
| Lockfile | `npm install --package-lock-only` | no change; it adds only `@tanstack/react-query` and `@tanstack/query-core` 5.108.4 (MIT) |
| Audit | `npm audit --omit=dev`, `npm audit` | 0 vulnerabilities in both |
| Comments | `git diff origin/main...HEAD -- . ':!package-lock.json' \| grep -E '^\+' \| grep -E '//\|/\*\|#'` | 0 of 735 added lines; no JSX comments, no lint suppressions |
| Admin code out of the main bundle | `grep -c` in `dist/assets` | `admin-layout` and `admin-user`: 0 in `index-*.js`, 1 in `AdminLayout-*.js`; the main bundle has only the `import()` |

### Live scenario: plan 9b, one browser context, two tabs (`context.newPage()`)

`npm run db:reset`, `npm run dev` on this checkout's ports (API 21562, web 22562), headless Chromium 159.0.8154.6 (`chrome-headless-shell` 1255) driven by `playwright-core` 1.65.1. The script lives outside the repository.

| Pass condition (plan 9b and the brief) | Expected | Actual | Result |
|---|---|---|---|
| Bowls and sides on `/` | 6 under "Signature bowls", 4 under "Sides" | 6 and 4; the 10 slugs equal `GET /products` | pass |
| Each card in `en`: name, kcal and ₫ equal `GET /products` | `843 kcal`, `159,000 ₫` with U+00A0 | 0 mismatches over 10 cards | pass |
| `vi` shows every `nameVi` | 10 `nameVi`, `159.000 ₫` | 0 mismatches over 10 cards | pass |
| "Try the demo" | the header shows a guest under `@sandbox.invalid` | `Demo guest guest-8d30f4307e1afb64@sandbox.invalid` | pass |
| "Open admin view": the new tab shows the admin layout with the sandbox admin | `/admin`, the admin of the guest's own sandbox | `Demo admin admin-8d30f4307e1afb64@sandbox.invalid`; psql: same `sandbox_id` as the guest, role `ADMIN` | pass |
| After both tabs reload | tab 1 is the same guest on `/` ("Customer view"); tab 2 is the same admin on `/admin` ("Admin view") | both unchanged | pass |
| Cookies | `poke_rt_customer` and `poke_rt_admin`, httpOnly, Lax, `Path=/api/v1/auth` | both, as expected | pass |
| No access token in `localStorage`, `sessionStorage`, IndexedDB or `document.cookie` | 0 hits for each of the 4 access tokens captured from responses, and no JWT shape | 0 hits; the only storage key is `poke-locale`; `document.cookie` is empty; there is no IndexedDB | pass |
| Every `/auth` call carries `X-Poke-Slot` and `X-Requested-With: poke-web` | slot `customer` in tab 1, `admin` in tab 2 | as expected | pass |
| `GET /products` | no `Authorization`, no cookie | as expected | pass |
| `POST /demo/sandboxes` and `admin-session` | 201, then 204 with the bearer | 201, then 204 with the bearer | pass |
| Admin chunk | not loaded by the menu tab | `AdminLayout` loaded only by the admin tab | pass |

### Guard (written from §6.2, §6.5 and §7.1 before I read the tests)

| Case | Expected | Actual |
|---|---|---|
| Anonymous visitor on `/admin` and `/admin/` | `/admin/login` | `/admin/login` |
| Real customer (`customer@dev.poke`) on `/admin`, by page load and by client-side navigation | `/admin/login` | `/admin/login` in both |
| Sandbox guest with no admin cookie on `/admin` | `/admin/login` | `/admin/login` |
| Real admin (`admin@dev.poke`), then a reload | stays on `/admin` | stays |
| Sandbox admin, then a reload | stays on `/admin` (only possible if the guard waits for `restore()`) | stays (A14); the admin tab's refreshes were `admin` 200, `admin` 200 |
| `/admin/login` | no loop | the same 2 main-frame events as 9a's `/login` (load plus React Router's `replaceState`), no other path |
| Unknown `/admin/*` path | (see N3) | "Page not found", no guard |

### Breaks: each CI job the PR touches can fail

| # | Change | Command | Exit | Caught by |
|---|---|---|---|---|
| J1 | unused variable in `MenuPage.tsx` | `npm run lint` | 1 | `'unusedQa' is assigned a value but never used` |
| J2 | extra spaces in `MenuPage.tsx` | `npm run lint` | 1 | prettier `[warn] apps/web/src/features/menu/MenuPage.tsx` |
| J3 | `const inVietnamese: number` in `ProductCard.tsx` | `npm run typecheck` | 2 | `TS2322` |
| J4 | `844 kcal` in `format.test.ts` | `npm test -w @poke-life/web` | 1 | `× ends kcal with a no-break space and kcal` |
| J5 | lazy import of a missing module in `routes.tsx` | `npm run build -w @poke-life/web` | 1 | `✗ Build failed` |

### Mutants (one at a time, reverted after each; the tree was clean after every revert)

The brief's items are M01, M02, M06, M08, M09, M12, M22, M23, M25 and M30. For "the admin-session call missing its slot or CSRF header", see N4: the call never had either header, so I broke its bearer and its credentials instead (M17, M18).

| # | Change | Command | Exit | Result |
|---|---|---|---|---|
| M01 | guard: `void admin.restore()` (decides before `restore()`) | web unit | 1 | killed: `× keeps an admin-slot ADMIN on /admin…` |
| M02 | guard admits any signed-in user | web unit | 1 | killed: `× sends an admin-slot user whose role is not ADMIN…` |
| M03 | guard reads the customer slot | web unit | 1 | killed |
| M04 | guard redirects to `/login` | web unit | 1 | killed |
| M05 | `AdminLayout` returns `null` instead of `<Navigate>` | web unit | 0 | **survived** |
| M06 | "Open admin view" for `sandboxId !== undefined` (a real customer) | web unit | 1 | killed: `× offers neither button to a real account…` |
| M07 | "Try the demo" while the session is unknown | web unit | 1 | killed |
| M08 | `window.open` before the 204 | web unit | 0 | **survived** |
| M09 | popup fallback never shown | web unit | 0 | **survived** |
| M10 | admin-session through `clientFor('admin')` | web unit | 0 | **survived** |
| M11 | `DEMO_FULL` loses its own text | web unit | 0 | **survived** |
| M12 | `startDemo` writes the access token to `sessionStorage` | web unit | 0 | **survived** |
| M13 | `startDemo` writes it to `localStorage` | web unit | 0 | survived, but vacuous: Node 26 has no `localStorage` without `--localstorage-file`, so the write is a no-op in tests |
| M14 | `startDemo` does not post the hand-off | web unit | 1 | killed |
| M15 | `startDemo` also posts on `poke-refresh:admin` | web unit | 1 | killed: `× hands the demo session … never to an admin tab` |
| M16 | `startDemo` with `credentials: 'same-origin'` | web unit | 1 | killed |
| M17 | admin-session without the bearer | web unit | 1 | killed |
| M18 | admin-session with `credentials: 'same-origin'` | web unit | 1 | killed |
| M19 | admin-session 401 not retried after a refresh | web unit | 1 | killed |
| M20 | `publicGet` with `credentials: 'include'` | web unit | 1 | killed |
| M21 | `publicGet` through the bearer path | web unit | 1 | killed |
| M22 | formatter uses a plain space instead of U+00A0 | web unit | 1 | killed |
| M23 | formatter drops ₫ | web unit | 1 | killed |
| M24 | formatter ignores the locale | web unit | 1 | killed |
| M25 | `MenuPage` filters out unavailable products | web unit | 0 | **survived** |
| M26 | `ProductCard` returns `null` when unavailable | web unit | 1 | killed |
| M27 | `ProductCard` shows `nameEn` in `vi` | web unit | 1 | killed |
| M28 | the sides section lists bowls (sides lost) | web unit | 0 | **survived** |
| M29 | the menu is fetched with `customer.request` (an anonymous visitor gets the error) | web unit | 0 | **survived** |
| M30 | `sandboxId: z.uuid().nullable().optional()` | contracts unit | 1 | killed: `× rejects a user without the sandboxId key` |
| M31 | `sandboxId: z.uuid().nullish()` | contracts unit | 1 | killed |
| M32 | `sandboxId: z.uuid().nullable().default(null)` | contracts unit | 1 | killed |
| M33 | `AdminLayout` imported statically in `routes.tsx` | web lint, typecheck, unit, build | 0 | **survived**; the build then emits only `index-*.js` |
| M34 | `AdminLayout` reads `useSession(clientFor('customer'))` | web unit | 0 | **survived** (a reloaded admin tab would bounce to `/admin/login`) |

"web unit" is `npm test -w @poke-life/web` and "contracts unit" is `npm test -w @poke-life/contracts`, the per-workspace part of CI's `unit` job. Results: 22 of 33 counted mutants killed and 11 survived, excluding the vacuous M13. No test reads its expected value from the code under test.

## Blockers

None.

## Should fix

**S1. A failed background refetch replaces a loaded menu with "Something went wrong".** `apps/web/src/features/menu/MenuPage.tsx:51` renders the menu only while `products.isSuccess`, and `apps/web/src/app/routes.tsx:9` keeps TanStack's defaults (refetch on focus and on reconnect, `staleTime` 0, 3 retries). In v5, a refetch that fails keeps the cached `data` but sets `status` to `error`, so the 10 cards go away. The trigger is ordinary: coming back from the admin tab that "Open admin view" opened fires a focus refetch. It fails only while the API answers 5xx, for example during a deploy or rollback restart (PR 21a) or a tunnel blip. Reproduced live, with `/products` answering 503 after the first load:

```text
1. menu loaded: {"cards":10,"alert":[],"productCalls":1}
3. 9.5 s later (retries done): {"cards":0,"alert":["Something went wrong. Try again."],"productCalls":5}
4. API back, no focus event yet: {"cards":0,"alert":["Something went wrong. Try again."],"productCalls":5}
5. next focus with the API back: {"cards":10,"alert":[],"productCalls":6}
```

The same happens with `@tanstack/query-core` 5.108.4 alone: `success/fetching isSuccess=true data=2 -> error/idle isSuccess=false isError=true data=2`. Fix: render the menu whenever `products.data` is defined, and show the error only when there is no data. The text says "Try again." but the page offers no retry control, and on a first-load failure "Loading the menu…" shows for about 7 s before the error appears. PR 10 will copy this pattern for the ingredients, so fix it here, with a test.

**S2. Nothing tests the "Open admin view" click, which includes departure 6.** `DemoPanel.test.tsx` renders static markup only, so `openAdminView` and the fallback (`apps/web/src/features/demo/DemoPanel.tsx:53-56`, `:72-83`) never run in a test. These mutants survive:

- M08: `window.open` before the 204. The plan says "calls `admin-session`, then opens `/admin`". If the tab opens first, its `restore()` can refresh before `poke_rt_admin` is set and land on `/admin/login`.
- M09: the fallback is never shown.
- M10: the call goes through the admin-slot client.
- M11: `DEMO_FULL` falls back to the generic text.

The code is right today. In real Chromium with the popup blocker on, a 204 held for 6.5 s makes `window.open` return `null`, and the fallback appears; its link (`href="/admin"`, `target="_blank"`) opens the admin view for `Demo admin admin-74d16a4985752495@sandbox.invalid`. With `window.open` stubbed to `null`, the result is the same. Fix, with no new dependency: move the action into a function that takes the client and an `open` function, and test it:

- `open` is called only after `openDemoAdminSession()` resolves;
- `open` is never called after a rejection;
- a `null` result sets the blocked state;
- the call goes through the customer client.

Also test the error-code-to-text map.

**S3. `MenuPage` and the layout's own redirect render in no test.**

- `MenuPage` (`apps/web/src/features/menu/MenuPage.tsx:22-24`, `:40`): M25 (hide unavailable), M28 (lose the sides) and M29 (fetch with the signed-in client, so anonymous visitors get the error) all survive.
- The route tests drive `createMemoryRouter` and read `router.state`, so `AdminLayout` never mounts. M05 and M34 (`apps/web/src/features/admin/layout/AdminLayout.tsx:25-26`) survive. After the first load, that `<Navigate>` is the only thing that takes a tab off admin pages, for example after Sign out or an expired sandbox, because the parent loader does not re-run between `/admin` children (PRs 14 to 16).

Fix: export the query options (`queryFn` calls `publicGet`) and the `Menu` list, and test them with a fixture holding an unavailable side. Render `AdminLayout` (or the router through `RouterProvider`) with a fake admin client that goes from `ADMIN` to `signed-out`.

**S4. No test keeps the access token out of storage on the new `startDemo` path.** M12 adds `sessionStorage.setItem('poke-at', accessToken)` to `startDemo` (`apps/web/src/shared/api/client.ts:239-249`), and every test passes. Design §6.2 says "the web keeps the access token in memory only". Node 26 gives the test environment a working `sessionStorage` but no `localStorage` (M13 is vacuous). So assert after `startDemo`, `openDemoAdminSession`, `login` and a refresh that `sessionStorage.length` is 0, with a `localStorage` stub installed for the test. Live check A16 passes, so today's code is right.

**S5. Nothing keeps the admin layout a lazy chunk.** M33 imports `AdminLayout` statically in `routes.tsx`, and lint, typecheck, unit and build all pass while the separate chunk disappears. Design §7.1 says "Admin routes are lazy chunks", and PRs 14 to 16 add admin pages. Fix: an ESLint `no-restricted-imports` pattern for `**/features/admin/**` from outside `features/admin` in `apps/web/eslint.config.js` (the rule ignores `import()`). That file is outside 9b, so either name it under `## Scope` here, or do it in PR 14, the first PR that adds an admin page.

## Notes

**N1. Departure 4, a real admin in the same browser. The switch is immediate, not "at most 15 minutes".** I signed in as `admin@dev.poke` on `/admin` in one tab, then ran "Try the demo" and "Open admin view" from a second tab in the same context. Without a reload or a click, the real-admin tab changed from `Dev Admin admin@dev.poke` to `Demo admin admin-a70991c55f8486d5@sandbox.invalid`. A reload keeps it on the demo admin. The cause: the new tab's `restore()` rotates the new cookie and posts the session on `poke-refresh:admin` (`client.ts:136-140`), and every open admin-slot tab adopts it (`client.ts:116-120`). The author's PR answers say the open tab keeps its admin until its token expires; that is not what happens.

The real admin's family stays valid on the server and is no longer in any browser: psql shows 2 live families for `admin@dev.poke` after the run. This is what §6.5 implies ("sets the `poke_rt_admin` cookie"), with one admin slot per browser (§6.2). The UI neither warns nor guards. Real harm is low:

- privilege only goes down (the sandbox admin sees its own sandbox and the seed sandbox, and catalog writes return 403);
- no data is exposed;
- Kane must sign in again, and unsaved work in PR 15's catalog editor would be lost.

Record the decision in §6.5 when convenient. One option: the panel restores the admin slot first and asks before replacing an admin whose `sandboxId` is null.

**N2. Departure 5, `startDemo` racing a sign-in: reproduced in both orders.**

- Natural timing, 2 runs. Tab A clicked "Try the demo" while tab B signed in as `customer@dev.poke`. The sign-in landed last; both tabs and a fresh tab showed `Dev Customer`, before and after reloads. The demo vanished without a message, and its sandbox stayed. psql shows 6 sandboxes, which counts against the 5-per-hour limit and the 500 cap.
- Demo response held 1.5 s. Tab B showed `Signed in as Dev Customer`, then about 1.5 s later both tabs flipped to `Demo guest guest-32fccb81f357db49@sandbox.invalid`, with no message. A reload keeps the guest.

The cookie and the tabs always agreed; I saw no split state. With registration off on the public deploy, the realistic case is two "Try the demo" clicks in two tabs: the last sandbox wins and the other is orphaned. This is the same class as 9a's QA Note 3; taking the slot's Web Lock in `login`, `register`, `logout` and `startDemo` would close it.

**N3. Unknown `/admin/*` paths skip the guard.** An anonymous visitor on `/admin/orders` or `/admin/anything/deeper` gets the shell's "Page not found" under the "Admin view" badge. No admin data or layout is shown. Only `/admin` and `/admin/` reach the guard, because the `admin` route has only an index child (`apps/web/src/app/routes.tsx:26-36`) and the top-level `*` takes the rest. So the PR body's "Everything under `/admin` except `/admin/login` is one lazy route" is not exact. PRs 14 to 16 get the guard as long as they add children under `admin`. A `{ path: '*', element: <NotFoundPage /> }` child under `admin` would send every `/admin/*` path except `/admin/login` through the guard.

**N4. Brief check 3: `admin-session` sends neither `X-Poke-Slot` nor `X-Requested-With`, and that is correct.** §6.2 puts the slot header on `/auth/login`, `/auth/refresh` and `/auth/logout`, and CSRF on the two routes that read the cookie. `POST /demo/sandboxes/current/admin-session` is authorised by the customer's bearer token, reads no cookie, and its handler reads neither header (`apps/api/src/modules/demo/demo.controller.ts:41-50`). Every `/auth` call in the live run carried both headers, with the right slot per tab. `credentials: 'include'` appears only on the auth routes, `startDemo` and `admin-session`; `publicGet` uses `omit` and sends no token. The per-slot lock and hand-off are unchanged, and M14 to M21 pin the new paths. 9a's invariants hold (departure 3).

**N5. The departures I checked and accept:**

1. TanStack Query is design §7.1's choice for server state, and the menu is its first use. It is pinned at 5.108.4 (published 2026-11-23); the lockfile adds only it and `query-core`, and audit is clean.
2. The `QueryClientProvider` wraps `Shell` in `routes.tsx`. `/login` and `/admin/login` produce the same navigation events, and sign-in on `/login` and `/admin/login` works.
3. The `vi` label renders as "VI" and shows every `nameVi`; an `aria-label="Tiếng Việt"` would help screen readers.
4. One page: the API's default limit is 50 (`packages/contracts/src/catalog.ts:31`), and the seed has 10. Revisit when PR 15 lets an admin add products, because more than 50 would be cut off silently.
5. 776 lines: 351 tests, 34 locale lines, 391 code and config.
6. No comments were added.

## Not verified

- Firefox and WebKit popup behaviour: only Chromium is installed on this host. The fallback was checked in Chromium with the popup blocker on and with `window.open` returning `null`.
- Cross-origin cookies in production (web and API on separate hostnames). In development, Vite proxies `/api`, so `credentials: 'include'` on `startDemo` and `admin-session` is pinned only by unit tests (M16, M18).
- 9a's 16-minute expiry smoke test with the demo tabs; I did not repeat it.
- Evidence (logs, screenshots, the mutation logs and the scripts) is kept on codebox in `/tmp/tmp.W79Kga0bpN/logs`. Per this review's brief, nothing was pushed to `qa-logs`.

Verdict: pass with conditions

