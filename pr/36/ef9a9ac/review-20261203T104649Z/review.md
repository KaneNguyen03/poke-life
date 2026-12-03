# Review 6168242884 on #36

- Reviewed commit: `ef9a9ac072972545f18bcecaddf4f51662a2dd08`
- Submitted: 2026-12-03T10:46:49Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/36#pullrequestreview-6168242884

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit ef9a9ac072972545f18bcecaddf4f51662a2dd08, run in a fresh clone on codebox (`scripts/qa/scratch.sh`; the head already contains `main` e86fe5f, and the merged tree equals the head's tree, `5ac6c15`).

**Pass.** All five Should-fix items from my review of `20d6e20` are fixed, each pinned by a test that fails without the fix:
- S1 is also fixed live: a 503 on refocus now keeps all 10 cards.
- N3 is fixed: unknown `/admin` paths now go through the guard.

Every check and the plan's two-tab live scenario pass on this head. No new comments were added, and `apps/web/eslint.config.js` is named under `## Scope`. Five new mutants survive, in the glue between the now-tested pieces; the live runs show that code working. Those are Notes, not conditions.

## What I ran

| Check | Command | Result |
|---|---|---|
| Install | `npm ci` | exit 0, `found 0 vulnerabilities` |
| Lint, typecheck | `npm run lint`, `npm run typecheck` | exit 0, exit 0 |
| Unit | `npm test` | exit 0: web 60 (was 41), contracts 11, domain 191, api 58 |
| Build, then lint again | `npm run build && npm run lint` | exit 0; `dist/assets/AdminLayout-COSn8DDx.js 1.10 kB` is its own chunk; `admin-layout` and `admin-user` appear 0 times in `index-*.js` |
| Integration | `npm run db:reset && npm run test:int -w @poke-life/api` | exit 0, 151 passed |
| CI on this head | `gh pr checks 36`, and the `unit` and `build` job logs of run 47066951449 | every check green except `qa-review`, which is not set; CI shows web 60 tests and the same `AdminLayout-COSn8DDx.js` chunk |
| Scope | `node scripts/guards/plan-scope.mjs --pr 36` | exit 0; 6 paths outside 9b, each explained in `## Scope`, including `apps/web/eslint.config.js` |
| Merge result | `git merge-tree --write-tree origin/main HEAD` | `5ac6c15`, equal to `HEAD^{tree}` |
| Secrets | `gitleaks git . --log-opts="origin/main..HEAD"` | no leaks; no `gitleaks:allow` |
| Lockfile, audit | `npm install --package-lock-only`; `npm audit --omit=dev`; `npm audit` | no change; 0 vulnerabilities in both audits |
| Comments | `git diff origin/main...HEAD -- . ':!package-lock.json' \| grep -E '^\+' \| grep -nE '//\|/\*\|#'` | 2 matches in 1,150 added lines, both globs (`'src/**/*.{ts,tsx}'`, `'src/features/admin/**'` in `eslint.config.js:5-6`); no comments, suppressions or `TODO`s |

## Round-one findings

| Finding | My failing sequence on this head | Result |
|---|---|---|
| S1 failed refetch hides the menu | Live: load `/`, make `/products` answer 503, fire a refocus, wait 9.5 s | `{"cards":10,"alert":[],"productCalls":5}`: four failed attempts, the menu stays. With the API back and the next refocus: `{"cards":10,...,"productCalls":6}`. Mutant S1a (`products.isSuccess` again) is killed by `× keeps the loaded menu when a background refetch fails`. **Fixed.** |
| S2 the "Open admin view" click | M08 (`window.open` before the 204), M09a (`null` not reported), M09b (no fallback link), M10 (admin-slot client), M11 (`DEMO_FULL` text) | all 5 killed. **Fixed**; the remaining glue is N1. |
| S3 `MenuPage` and the layout's redirect | M05, M25, M28, M29a, M34 | all 5 killed. **Fixed**; one structural variant survives (N2). |
| S4 token out of storage on `startDemo` | M12 (`sessionStorage`), M13 (`localStorage`, no longer vacuous: the test stubs it), M13c (`document.cookie`) | all 3 killed by `× keeps the demo access tokens out of localStorage, sessionStorage and document.cookie`. **Fixed.** |
| S5 admin lazy chunk | see the table below | every static form fails lint; `import()` stays green. **Fixed.** |
| N3 unknown `/admin` paths | live, below; mutant N3a (drop the `*` child) is killed by `× guards an unknown /admin path too` | **Fixed.** |

### S5: what fails when `AdminLayout` stops being a lazy import

Each change was made alone and reverted. The command is `npm run lint -w @poke-life/web && npm run typecheck -w @poke-life/web && npm test -w @poke-life/web && npm run build -w @poke-life/web`.

| # | Static form | Exit | Caught by |
|---|---|---|---|
| L1 | named import `{ AdminHomePage, adminGuard, AdminLayout }` in `routes.tsx` | 1 | lint: `'../features/admin/layout/AdminLayout.js' import is restricted from being used by a pattern` |
| L2 | `import * as adminModule` (round-one M33) | 1 | same rule |
| L3 | side-effect `import '../features/admin/layout/AdminLayout.js'` | 1 | same rule |
| L4 | re-export from a new `app/admin-entry.ts`, imported by `routes.tsx` | 1 | same rule, at `admin-entry.ts:1` |
| L5 | `export * from './admin/layout/AdminLayout.js'` in a new `features/index.ts` barrel | 1 | same rule, at the barrel |
| L6 | a barrel inside the ignored `features/admin/index.ts`, imported statically by `routes.tsx` | 1 | same rule: `'../features/admin/index.js'` |
| L7 | sibling-relative `../admin/layout/AdminLayout.js` from `features/menu/MenuPage.tsx` (CodeRabbit's case) | 1 | same rule |
| L8 | control: the existing `import()` | 0 | stays green, as it must |

The base config (`packages/config/eslint`) defines no `no-restricted-imports`, so the new block replaces nothing.

### N3 live: unknown `/admin/...` paths

Each visitor loaded `/admin/no-such-page`, `/admin/orders/123` and `/admin/login/extra`.

| Visitor | Lands on | Admin layout | Admin text |
|---|---|---|---|
| anonymous | `/admin/login` ("Admin sign-in") | 0 | none |
| real customer (`customer@dev.poke`) | `/admin/login` | 0 | none |
| sandbox guest with no admin cookie | `/admin/login` | 0 | none |
| real admin (`admin@dev.poke`) | stays on the path, "Page not found" inside the admin layout | 1 | its own name and email |

This is what §6.2 and §6.5 ask for: the slot follows the route, and only an `ADMIN` in the admin slot sees the layout. While the guard loads, the only thing shown is the `HydrateFallback` loading text.

### Live scenario again: plan 9b, one context, two tabs

`npm run db:reset`, `npm run dev` (API 21643, web 22643), headless Chromium 159.0.8154.6, `playwright-core` 1.65.1. The script is the same one I used in round one, kept outside the repository. Part A passed 24 of 24 checks:
- 6 bowls and 4 sides equal `GET /products` (name, kcal, ₫ with U+00A0), and `vi` shows every `nameVi`.
- "Try the demo", then "Open admin view": the new tab is on `/admin` with `Demo admin admin-213db3e1b1913401@sandbox.invalid`.
- After both reloads, tab 1 is the same guest on `/` and tab 2 the same admin on `/admin`.
- `poke_rt_customer` and `poke_rt_admin` are httpOnly, Lax, `Path=/api/v1/auth`.
- There are 0 hits for the 4 access tokens captured from responses in `localStorage`, `sessionStorage`, IndexedDB and `document.cookie`.
- Every `/auth` call carries the right `X-Poke-Slot` and `X-Requested-With: poke-web`.
- `GET /products` sends no token and no cookie, and the menu tab never loads `AdminLayout`.

The guard part passed 5 of 5:
- anonymous visitors, a real customer and a client-side navigation all land on `/admin/login`;
- a real admin survives a reload;
- `/admin/login` produces the same navigation events as `/login`.

Popups:
- Full Chromium with its popup blocker on: a fast 204 opens the tab.
- A 204 held 6.5 s makes `window.open` return `null`, the fallback shows, and its link (`href="/admin"`, `target="_blank"`) opens the admin view for the sandbox admin.
- With `window.open` stubbed to `null`, the result is the same.

### Mutants that survive

| # | Change | Command | Exit |
|---|---|---|---|
| W1 | `DemoPanel`'s `run` drops the action's outcome (`await action()` instead of `setOutcome(await action())`), so the fallback link never appears in the page | web unit | 0 |
| W2 | the button runs the other action | web unit | 0 |
| W3 | the `catch` sets `NO_OUTCOME`, so no error text appears | web unit | 0 |
| W4 | `disabled={false}`: the button stays enabled while busy, and a double click makes two sandboxes | web unit | 0 |
| M29b | `MenuPage` bypasses `menuQuery` and calls `customer.request('/products', …)`, so anonymous visitors get the error text | web unit | 0 |

"web unit" is `npm test -w @poke-life/web`.

## Blockers

None.

## Should fix

None.

## Notes

**N1. The click itself is still not exercised (W1 to W4).** The tests now pin the rules S2 named:
- the admin-session call before `window.open`;
- the customer slot;
- `null` → blocked;
- the fallback markup;
- the error texts.

`DemoPanel` still renders only statically, so the about 10 lines connecting `onAct` → `run` → `setOutcome` → `DemoActions` (`apps/web/src/features/demo/DemoPanel.tsx:49-77`) are covered by the live scenario alone. Live parts H and I show that code works today. A test that renders `DemoPanel` with a captured `onAct`, or a small exported `runDemoAction(action, setOutcome)` tested directly, would pin it. Not a condition.

**N2. `menuQuery` is tested, but nothing forces `MenuPage` to use it (M29b).** A later PR that inlines the query with the signed-in client would hide the menu from anonymous visitors, and only a live run would notice (`apps/web/src/features/menu/MenuPage.tsx:45`). Fix: have the render test leave the cache empty and let the page's own `queryFn` run against the mocked client (`refetchOnMount: true`).

**N3. Already accepted on the PR:** the immediate admin-slot switch now has its Tradeoffs line, and the `startDemo` race is left as a Note like #32's QA Note 3. The PR is 1,192 changed lines, 713 of them tests.

## Not verified

- Firefox and Safari popup behaviour: only Chromium is on this host.
- Cross-origin cookies in production: in development, Vite proxies `/api`.
- 9a's 16-minute expiry smoke test.
- Per the brief, nothing was pushed to `qa-logs`. The evidence (logs, screenshots, mutation logs, scripts) is in `/tmp/tmp.4TihviYbVG/logs` on codebox.

Verdict: pass

