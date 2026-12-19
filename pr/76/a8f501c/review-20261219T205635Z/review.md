# Review 6426307048 on #76

- Reviewed commit: `a8f501c6ffd13ea09246eb64bc75a33a934c4c92`
- Submitted: 2026-12-19T20:56:35Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/76#pullrequestreview-6426307048

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit a8f501c6ffd13ea09246eb64bc75a33a934c4c92, run in a scratch clone on codebox (the head merged with `main` c99d447, the same tree as the head).

**Verdict: pass with conditions.** The six rows file every moved test under the feature it belongs to, nothing else moves, and every run is green. But a later pull request can get past both new checks without turning them red: the e2e check misses a label set through Allure's runtime API (S1), and the admin check stops working if someone deletes the `admin/` catch-all row, which no test pins (S2).

Logs (redacted): [qa-logs `pr/76/a8f501c/review-20261219T205401Z`](https://github.com/KaneNguyen03/poke-life/tree/cedcad62bcbfa11f78f0812192c33e4ce315a17d/pr/76/a8f501c/review-20261219T205401Z). The head is still `a8f501c` at the end of the review, and the agent guard refused none of my commands.

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Install | `npm ci` (scratch clone) | exit 0 |
| Map self-test | `node --test allure/index.test.js` (in `packages/config`) | 10 tests, 10 pass, exit 0 |
| Config workspace | `npm test -w @poke-life/config` | 99 of 99, exit 0 |
| Lint | `npm run lint` | exit 0, "All matched files use Prettier code style!" |
| Typecheck | `npm run typecheck -w @poke-life/config` | exit 0 |
| Guards self-test | `node scripts/guards/guards.test.mjs` | 90/90, exit 0 |
| Doc links | `node scripts/guards/doc-links.mjs`, `module-table.mjs` | exit 0, exit 0 |
| No exists-only tests | `node scripts/guards/no-exists-only-tests.mjs` | 105 checked, 0 refused |
| Scope | `plan-scope.mjs --pr 76`, and `--title … --body-file` | "Route: none needed (no product path changed).", exit 0 |
| Title | `pr-title.mjs --title "fix(allure): file each admin page's tests under its own feature"` | ok, exit 0 |
| Harness | `harness-change.mjs` | the 2 files, exit 0; the PR has the label `harness` |
| `--feature` check | `node scripts/qa/allure/features.mjs <map> "Admin statistics"` | `main`'s map exit 1, the head's exit 0 |
| `featureFor`, every test file | `tools/feature-table.mjs` (117 files) | 8 move, all admin or stats; table below |
| Real Allure labels, no upload | `ALLURE_RESULTS_DIR=<scratch> vitest run src/features/admin src/app/routes.test.tsx` (web) | 8 files, 66 tests pass; labels below |
| Playwright label probe, no upload | browserless spec with `allure-playwright` (`tools/playwright-probe.*`) | see S1 and N2 |
| Merge | `git merge-tree --write-tree origin/main HEAD` | `ad7b533…`, equal to the head's tree |
| Secrets | `gitleaks git . --log-opts="origin/main..HEAD"` | 1 commit, no leaks; no `.env` tracked |
| Comments | `git diff origin/main...HEAD \| grep -E '^\+.*(//\|/\*\|#)'` | no line |
| Body | 32 lines, `## Why`, `## What changed`, `## Scope`, `## Tradeoffs`, `## Blast Radius`, `## Verification` in order | ok |

**CI on `a8f501c`**, every job passed (`gh pr checks 76`): CI (api, audit, build, e2e, lint, migrate-diff, typecheck, unit), pr-guards (guards-selftest, harness-change, plan-scope, pr-title, secret-scan), planted-defects (planted-defects, planted-defects-db, planted-defects-v1, planted-runner-selftest, review-scorer-selftest), docs (docs-links), qa-scripts, defect-register, agent-guard. The unit job's log shows the three map tests, each `✔`, inside `@poke-life/config`'s 99 of 99.

### Every test file's feature, before and after

117 tracked test files. `featureFor` with `main`'s map against the head's map (`05-feature-table.txt`). No row was removed or given a new value, and six rows were added.

| File | `main` | Head |
| --- | --- | --- |
| `apps/web/src/features/admin/layout/AdminLayout.test.tsx` | Menu and demo entry | Auth and session slots |
| `apps/web/src/features/admin/orders/OrdersBoard.test.tsx`, `board-live.test.ts` | Menu and demo entry | Orders |
| `apps/web/src/features/admin/catalog/CatalogPage.test.tsx`, `catalog-admin.test.ts` | Menu and demo entry | Catalog |
| `apps/web/src/features/admin/stats/StatsPage.test.tsx`, `stats.test.ts` | Menu and demo entry | Admin statistics |
| `apps/api/test/stats/stats.int.test.ts` (7 cases) | API platform | Admin statistics |

The other 109 files keep their feature. `apps/api/src/modules/stats/` holds no test yet, so its row moves nothing today. A real Vitest run with the reporter (no upload, `08-web-admin-allure-labels.txt`) gives the same labels: 19 Catalog, 5 Auth and session slots, 24 Orders and 10 Admin statistics results from `features/admin/`.

Each `e2e/*.spec.ts` and the label it declares, all `FEATURES` values at the head: `admin-orders`, `orders`, `tracking` declare Orders; `header` declares Web shell and i18n; `ordering` declares Checkout and payment; `stats` declares Admin statistics, which was not a value on `main`. `catalog` declares none (the body names it as a limit and the PR does not edit it).

### The admin layout and home: which feature

`AdminLayout.test.tsx` has five tests. Three are about the admin slot's session: the admin slot's name and email, whoever the customer slot holds (`:66`); the redirect to `/admin/login` once the admin slot signs out (`:96`); and the redirect when the slot's user is not an ADMIN (`:105`). The other two are about the shell: the navigation links (`:74`) and the email that wraps on a narrow phone (`:90`). The admin home (`AdminHomePage`) has no test of its own. Its one behaviour, rendering `SessionCheck`, is tested in `features/auth/SessionCheck.test.tsx`, which is already under Auth and session slots. A reader looking for "the admin view throws me out when my admin session ends" looks under **Auth and session slots**, where the sign-in page, the slot client and `SessionCheck` already are. Menu and demo entry was the plan PR (9b), not a feature, and Web shell and i18n would fit only the two shell tests. I agree with the author's choice; see N1 for the two remaining splits.

### What `allure-run.sh` will do now (read, not run)

- `--feature "Admin statistics"` is accepted: `scripts/qa/allure-run.sh:45` runs `features.mjs` on the head's map, which exits 0 (exit 1 on `main`). The recording is written by `scripts/qa/allure/video.mjs:31-32` with the label `feature: Admin statistics` and `historyId` `poke-life-live-scenario-recording-Admin statistics`: a new history, since the run after report 7 refused it.
- The dashboard's **e2e results are not uploaded by `allure-run.sh` at all**: its suites are `api web domain contracts integration` (`:178`), and no Playwright run is part of it. Only the recording reaches the report under Admin statistics (N2).
- History: Allure keys a case's history on `historyId` = md5(`fullName`) plus the parameters (`allure-js-commons` `sdk/reporter/utils.js:33`), and allure-vitest's `fullName` is `<path>#<describes> <title>` (`allure-vitest/dist/utils.js:28`). The feature label is not part of the key, so the 8 moved files keep their history and trend and appear under their new feature. Only the per-feature totals change once, between report 7 and the next report.

### Breaks and mutations (`06-red/summary.txt`)

I made each change in the clone, ran the map self-test, reverted, and confirmed the tree was clean each time.

| # | Change | Exit | Caught by |
| --- | --- | --- | --- |
| R0 | `main`'s map under the head's tests | 1 | all three: every row, e2e labels (`e2e/stats.spec.ts: Admin statistics`), admin not menu |
| R1 | the new feature renamed `Admin stats` | 1 | every row, e2e labels: killed |
| R2 | new spec declaring `Admin users` | 1 | e2e labels: killed |
| R3 | new spec, `description` before `type` | 1 | "declares a feature label in a form this test cannot read": killed |
| R4 | new spec in a subfolder `e2e/admin/` declaring `Admin users` | 1 | e2e labels: killed |
| R5 | annotation type `@allure.label.feature` (allure-playwright reads it) | 1 | unreadable form: killed |
| R6 | label in the test title metadata `@allure.label.feature:Admin_users` | 1 | unreadable form: killed |
| R7 | new spec, `await feature('Admin users')` from `allure-js-commons` | **0** | **survived** (S1) |
| R8 | new spec, `allure.label('feature', 'Admin users')` | **0** | **survived** (S1) |
| R9 | label annotation declared in `e2e/fixtures.ts` | **0** | **survived** (S1) |
| R10 | new admin page `admin/users/` with a test, no row | 1 | admin not menu: killed |
| R11 | new test directly under `admin/`, no row | 1 | admin not menu: killed |
| R12 | admin layout row deleted | 1 | every row, admin not menu: killed |
| R13 | admin `stats/` row set to Orders | 1 | every row: killed |
| R14 | API `stats/` row set to Orders | 1 | every row: killed |
| R15 | the `admin/` catch-all row deleted | **0** | **survived** (S2) |
| R16 | R15, then a new `admin/users/` page with no row (files under Web shell and i18n) | **0** | **survived** (S2) |
| R17 | catch-all set to Web shell and i18n, then a new `admin/chat/` page (plan PR 18's path) with no row | **0** | **survived** (S2) |

## Blockers

None.

## Should fix

**S1. The e2e label check does not see a label set through Allure's runtime API, or one declared outside a `*.spec.ts`.** `packages/config/allure/index.test.js:74` reads only `*.spec.ts`, and `:80`/`:84` count only the text `allure.label.feature`. A spec that calls `feature('Admin users')` or `label('feature', 'Admin users')` from `allure-js-commons` (a dependency of allure-playwright, resolvable from `e2e/`) contains neither, so the check passes it (R7, R8: 10/10, exit 0). A label annotation placed in `e2e/fixtures.ts` is not read either (R9, exit 0). That runtime form really sets the label: a browserless Playwright run with the repository's `allure-playwright` records `declares its feature through the runtime API | feature=["Admin users"]` (`09-playwright-runtime-label-probe.txt`). The body (`## What changed`) says "a label written in a form the check cannot read fails rather than being skipped", and that is not true for these forms. Plan PR 18 touches `e2e/**`. If it declares its inbox label this way, the check stays green and `--feature` is refused at upload, the failure report 7 found. **Fix:** read every `.ts` file under `e2e/`, not only specs, and fail when one imports `allure-js-commons` (or names `allure` in any form other than the annotation the regex reads). Add R7 and R9 as the red runs.

**S2. The admin check depends on a catch-all row that no test pins.** `packages/config/allure/index.js:24` (`'apps/web/src/features/admin/': 'Menu and demo entry'`) now maps no file, and nothing tests it: the row test's only admin path moved to Auth (`index.test.js:47`). Deleting the row leaves all 10 tests green (R15). After that, a new admin page with no row files under **Web shell and i18n**, and the check, which only forbids Menu and demo entry (`index.test.js:103`), passes it (R16). The same happens if the row is given any other feature (R17, on plan PR 18's `admin/chat/`). The body (`## What changed`, last item) keeps the row on purpose so that "a new admin page without its own row lands there, which fails the second check". But a row that files admin under the menu looks like the very mis-filing #76 fixes, so a tidy-up will likely delete it. **Fix:** make the check independent of that row. Require each file under `apps/web/src/features/admin/` to match a `FEATURES` key longer than `apps/web/src/features/admin/` (a page row). Or pin the catch-all in the row test with a path under `admin/` that no page row covers. Add R15 as the red run.

## Notes

**N1. The layout's feature is right; two splits remain, neither this PR's to fix.** (a) The body says "only its navigation links are shell", but the narrow-phone email test (`apps/web/src/features/admin/layout/AdminLayout.test.tsx:90`) is shell too: three session tests, two shell tests. (b) The body justifies the row with `adminGuard`, but `adminGuard`'s own tests are in `apps/web/src/app/routes.test.tsx:69` (`the admin route guard`, 5 results, plus `the admin catalog route`, 1). That file stays under Menu and demo entry (real labels in `08-web-admin-allure-labels.txt`), so the `/admin/login` redirect now reads under two features. The map works per file and `apps/web/src/app/` is outside this PR's brief. A later PR that touches `routes.test.tsx` could move the admin describes beside the layout.

**N2. The body's catalog limit and the e2e labels' reach.** `## Tradeoffs` says `e2e/catalog.spec.ts`'s "Playwright results file under `Other`". In fact `allure-run.sh` runs no Playwright suite (`scripts/qa/allure-run.sh:178`), so no e2e result reaches a report it uploads. And a Playwright result with no declared label carries no feature at all (the probe: `declares no feature | feature=[]`), not `Other`: `featureFor`'s fallback applies only to Vitest results through `addLabels`. Today a spec's label matters only as the `--feature` of its recording, which `features.mjs` checks at run time. This needs a correction to the body, not code.

**CodeRabbit** reviewed this head after the author asked it to. Its summary comment (updated 20:42 UTC, after the request at 20:38) says "No actionable comments were generated in the recent review", merge risk minimal, so there is no finding to class. Its one remark, that `features.mjs` reads a row only when it sits on one line, does not touch this PR: the six rows are one line each and `features.mjs` accepts the map (exit 0). The author's verification comment, posted at 20:37, says CodeRabbit skipped the PR; that is no longer true.

## Not verified

- No Allure upload (forbidden here), and `allure-run.sh` was not run, `--selftest` included, because it uploads. Item 3 comes from reading the script and the Allure source.
- The labels of `apps/api/test/stats/stats.int.test.ts` come from `featureFor`, not from a real run, which would need the database. The web admin labels come from a real local run.
- I did not run the full `npm test`, `npm run typecheck`, `npm run build` or `test:int` locally: the host is shared, with two cores and load 7 to 10, and the PR changes only the map and its self-test. CI's unit, typecheck, build, api and e2e jobs passed on `a8f501c`.

## The verdict record

```json
{
  "verdict": "pass with conditions",
  "commit": "a8f501c6ffd13ea09246eb64bc75a33a934c4c92",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "the e2e label check passes a label set by allure-js-commons feature()/label() or declared in e2e/fixtures.ts (R7-R9 exit 0)",
      "evidence": [
        { "file": "packages/config/allure/index.test.js", "line": 74 },
        { "link": "https://github.com/KaneNguyen03/poke-life/blob/cedcad62bcbfa11f78f0812192c33e4ce315a17d/pr/76/a8f501c/review-20261219T205401Z/06-red/summary.txt" }
      ]
    },
    {
      "id": "S2",
      "severity": "should-fix",
      "title": "no test pins the admin/ catch-all row; deleted or re-valued, a new admin page files under Web shell and i18n with every check green (R15-R17)",
      "evidence": [
        { "file": "packages/config/allure/index.js", "line": 24 },
        { "link": "https://github.com/KaneNguyen03/poke-life/blob/cedcad62bcbfa11f78f0812192c33e4ce315a17d/pr/76/a8f501c/review-20261219T205401Z/06-red/summary.txt" }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "the layout belongs under Auth and session slots; the narrow-phone test is shell too, and adminGuard's own tests stay under Menu and demo entry in routes.test.tsx",
      "evidence": [{ "file": "apps/web/src/app/routes.test.tsx", "line": 69 }]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "the body says catalog.spec's Playwright results file under Other; allure-run.sh uploads no Playwright result, and an unlabelled one has no feature",
      "evidence": [{ "file": "scripts/qa/allure-run.sh", "line": 178 }]
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "two harness files, labelled harness; plan-scope says Route: none needed; no allure-run.sh, e2e/, apps/ or other feature's row touched; nothing removed or re-valued in the map"
    },
    "tests_added": {
      "result": "pass",
      "reason": "six rows in the row test and two new checks; all three fail on main's map (R0); R7-R9 and R15-R17 survive (S1, S2)"
    },
    "failing_first": {
      "result": "pass",
      "reason": "the author's red-main-map.txt shows the three tests failing on main's map, exit 1, and 10/10 after; reproduced as R0"
    },
    "no_comments": {
      "result": "pass",
      "reason": "the grep of added lines prints nothing"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks on origin/main..HEAD: 1 commit, no leaks; no .env tracked; no private address, port or path in the diff, the body or the comment"
    },
    "live_scenario": {
      "result": "n/a",
      "reason": "no plan live scenario; the featureFor table of all 117 test files on main and the head, and a real local Allure run of the admin web tests, stand in"
    }
  }
}
```

Verdict: pass with conditions

