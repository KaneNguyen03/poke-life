# Review 6170569615 on #41

- Reviewed commit: `926f605c243d57bfe4f9651e3568c5be539e0018`
- Submitted: 2026-12-03T13:19:26Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/41#pullrequestreview-6170569615

Independent QA review by a Claude Opus 5.5 agent working for Kane. Reviewed commit: `926f605c243d57bfe4f9651e3568c5be539e0018`, which contains `main` `5503afd`. The head did not move while I worked.

Method: a fresh clone of the head and a clone of `main` at `5503afd`, each with its own database from `npm run dev:env`, destroyed afterwards with `npm run db:destroy`. Nothing was uploaded anywhere, and no server or credential was involved.

## Summary

Fit to merge with conditions.
- **Off by default holds.** With `ALLURE_RESULTS_DIR` unset, tests, integration tests and builds match `main`. The build output is byte-identical.
- **On, the labels are complete.** All 471 cases carry exactly one `feature` and one `story`.
- **The lockfile is clean.** It adds only registry packages with integrity, and audit and the lockfile checks pass.
- **No internal detail** is in the diff or the PR text.

Three Should-fix items, all on the reporter's "on" path:
- **SF1:** a relative results directory writes report files into the checkout.
- **SF2:** wrong `feature` labels when Vitest is run with `--root`.
- **SF3:** six mutants pass the tests, plus one type comment `checkJs` does not need.

None of them changes CI or `npm test`.

## 1. Off by default: same as `main`

| | `main` `5503afd` | `926f605` |
| --- | --- | --- |
| `npm test` | exit 0, 27 s; Vitest 11 + 191 + 58 + 60 | exit 0, 26 s; the same 11 + 191 + 58 + 60 |
| `packages/config` node:test | 14 | 18 (the 4 new Allure tests) |
| `npm run test:int` (after `db:reset`) | 151 tests in 16 files, 43 s | 151 in 16 files, 44 s |
| `npm run build` | exit 0 | exit 0; every file in `apps/web/dist`, `apps/api/dist` and `packages/*/dist` is byte-identical |
| `allure-results` anywhere / `git status` | none / clean | none / clean |

Apart from timings, the test output lines are identical. `npm run lint` and `npm run typecheck` pass on the head, and so does every check on `926f605`, including `planted-defects`, `planted-defects-db`, `planted-defects-v1`, `audit` and `plan-scope`.

## 2. On: labels from the map

`ALLURE_RESULTS_DIR=<scratch>` with `npm test` and then `npm run test:int` writes **471 results**, all `passed`: 320 unit plus 151 integration cases, one per test. Every result has exactly one `feature` and one `story`, and nothing lands in the repository.

| Feature | Cases | Example test files |
| --- | ---: | --- |
| Orders | 157 | domain `order-status`, `payment-status` |
| Catalog | 108 | `test/catalog/*`, domain `bowl` |
| API platform | 56 | `http/*`, `openapi`, `config`, `health` |
| Auth and session slots | 46 | |
| Database and seed | 35 | |
| Menu and demo entry | 28 | |
| Demo sandboxes | 22 | |
| Contracts | 12 | |
| Web shell and i18n | 6 | |
| Domain rules | 1 | `assert-never` |

All 46 test files map to a named feature, none to the `Other` default. An unmatched path returns `Other` without crashing (`index.test.js:15`). Two prefixes, `apps/api/test/orders/` and `apps/api/src/modules/orders/`, match no file yet, which is harmless. The domain and contracts tests land where Kane would look: bowl rules under Catalog, order and payment state machines under Orders, contracts under Contracts.

## 3. Lockfile and dependency

- The root `package.json` changes only one line: devDependency `allure-vitest` `3.15.0`, pinned.
- `package-lock.json` adds exactly six packages and removes or changes no other entry:
  - `allure-vitest` 3.15.0
  - `allure-js-commons` 3.15.0
  - `md5` 2.3.0
  - `charenc` 0.0.2
  - `crypt` 0.0.2
  - `is-buffer` 1.1.6

  Each is a `registry.npmjs.org` tarball with a `sha512-` integrity, `dev: true`, and no install script.
- `lockfileProblems` (#26 and #33) reports 0 problems. `plan-scope.mjs --base origin/main` says "Route: fix between plan PRs. 11 changed", exit 0.
- `npm audit --omit=dev --audit-level=high` (as CI) and a full `npm audit` both find 0 vulnerabilities.

## 4. `apps/web/vite.config.ts` and the planted defects

- The web build output and lint are unchanged.
- The one planted case that patches this file, `p12-sf1-web-tests-resolve-dist`, no longer applies with a plain `git apply` on the head (`patch failed: apps/web/vite.config.ts:29`). It does on `main`.
- The runner first tries `git apply --3way`, which applies it cleanly with no conflicts. CI's log shows it `CAUGHT` with no "applied by its lines" note, so **no case fell back to applying by lines because of this PR**.
- Three cases do apply by lines in CI: `p12-build-missing-css`, `v1-m1-ci-step-removed` and `v1-m5-lint-fix-chain`. They already do on `main`, and none touches a file this PR changes.

## Should fix

**SF1. A relative `ALLURE_RESULTS_DIR` writes report files inside the checkout, and they are not git-ignored.** The reporter passes the value straight to Allure (`packages/config/allure/index.js:78-82`). `npm test` runs each workspace with that workspace as the working directory. `.gitignore` has no `allure-results`. With `ALLURE_RESULTS_DIR=allure-results npm test`:
```
./apps/web/allure-results            60 files
./apps/api/allure-results            58 files
./packages/contracts/allure-results  11 files
./packages/domain/allure-results    191 files
git status:  ?? apps/api/allure-results/  ?? apps/web/allure-results/  ?? packages/contracts/allure-results/  ?? packages/domain/allure-results/
```
One `git add -A` by an agent would commit report content into the repository, which this PR must never do. It also scatters one run's results over four folders.

Fix: resolve a relative value against the repository root (`repoRoot` is already exported), or refuse anything but an absolute path. In either case, add `allure-results/` to `.gitignore`.

**SF2. Run with `--root`, every web case gets the wrong feature.** `addLabels` joins Allure's `parentSuite` onto Vitest's `config.root` (`index.js:60`, `:97-99`). But Allure 3.15.0 computes `parentSuite` relative to `process.cwd()`. Under `npm test` the two are the same, so the labels above are right. From the repository root, `ALLURE_RESULTS_DIR=<scratch> npx vitest run --root apps/web` labels all 60 web cases "Web shell and i18n":
```
13 Web shell and i18n  apps/web/src/shared/api/client.test.ts      (should be Auth and session slots)
12 Web shell and i18n  apps/web/src/features/demo/DemoPanel.test.tsx (should be Menu and demo entry)
 5 Web shell and i18n  apps/web/src/features/auth/session.test.tsx  (should be Auth and session slots)
```
The path becomes `apps/web/apps/web/src/…`, which only the `apps/web/` prefix matches. The CodeRabbit comment on this PR predicted it.

My mutant A11 (`this.state.root = process.cwd()`) passes the tests and gives the right base for both ways of running. Use the working directory, and add a test with `--root`.

**SF3. Six of my 12 mutants pass the tests, and one comment is outside the keep list.** Each mutant changed `packages/config/allure/index.js` alone and ran `node --test eslint/*.test.js allure/*.test.js`:

| # | Mutation | Result |
| --- | --- | --- |
| A1 | reporter on without the variable | caught |
| A2 | label key `features` | caught |
| A3 | the `packages/domain/src/bowl` prefix dropped (bowl tests silently become Domain rules) | **missed** |
| A4 | crash on an unmatched path | caught |
| A5 | `resultsDir: join(resultsDir, '..')`, results written outside the given directory | **missed** |
| A6 | labels added again, replacing given ones | caught |
| A7 | story keeps the file extension | caught |
| A8 | first matching prefix instead of the longest (passes only because of key order) | **missed** |
| A9 | the config's own reporters dropped when on | caught |
| A10 | the reporter's no-directory check removed | **missed** |
| A11 | root from `process.cwd()` | missed, see SF2 |
| A12 | `apps/web/` default mapped to `Other` | **missed** |

Nothing tests the reporter class itself (results directory, its own refusal), or most map rows. The map decides how Kane reads the report. Suggested tests:
- a reporter-level test that runs a tiny suite and checks the files land in the given directory, with the expected labels;
- a table test of one real test path per map row;
- a longest-prefix test whose keys are not ordered most-specific first.

**Comments.** The JSDoc in `packages/config/allure/index.js` passes the keep list, with one exception:
- **On the list:** the prose on exported `featureFor`, `addLabels` and `allureReporters` (`:37`, `:49-54`, `:67-72`) documents the package's public API (`"./allure"` export). The type tags on lines 6, 37, 45, 56 and 95 and the `@override` on line 94 are code: removing any one fails `tsc -p packages/config` (`TS7053`, `TS7006` or `TS4119`, since `checkJs`, `strict` and `noImplicitOverride` are on).
- **Not on the list:** **`index.js:85`**, `/** @param {{ labels: … }[] }} result */` on the inline `beforeTestResultStop` listener. It documents no public API, and the type checker does not need it: removing it leaves `tsc` at exit 0. Remove it.

`index.d.ts`, `index.test.js` and the config changes add no other comment.

## Notes

- **CLI reporters replace the Allure reporter.** With the variable set, CI's unit command line (`--reporter=verbose --reporter=junit …`) replaces the config's reporters. The domain suite then wrote 0 results, with exit 0. CI never sets the variable, so this is for the harness PR: run through `npm test` / `npm run test:int`, or add the reporter on the command line too, and fail on an empty results directory.
- **No secret or internal detail.** The diff, PR body, comments, review comments and commit messages hold no server address, port, `~/.config/allure` path or credential. The only URLs are GitHub, npm registry and Allure source links. `gitleaks dir` over that text finds nothing.
- **Config load cost.** `allure-vitest` is imported on every config load even when off; the PR notes this. Run times above show no cost worth noting.

Verdict: pass with conditions

