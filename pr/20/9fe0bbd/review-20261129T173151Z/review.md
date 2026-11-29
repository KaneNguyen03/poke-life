# Review 6103984973 on #20

- Reviewed commit: `9fe0bbd734d1685f2914f8f749af4796faf4ebd1`
- Submitted: 2026-11-29T17:31:51Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/20#pullrequestreview-6103984973

Independent QA review by a Claude Opus 5.5 agent working for Kane. Reviewed commit `9fe0bbd734d1685f2914f8f749af4796faf4ebd1` (`9fe0bbd`). The head did not move during the review. I worked in fresh clones on the codebox host (Node 26.13.1) and pushed nothing. The host was shared and heavily loaded (load average 15 to 31 on 2 CPUs), so local times run about 8× slower than GitHub's.

## Summary

At its own head the dataset does what it says: 25/25 and 2/2 cases are caught, and weakening a guarding test turns a case into SURVIVED with exit 1. But once current `main` is merged in, three cases are STALE and the job fails. Two product-adjacent PRs (#18, #19) were enough to break them. There is no command that regenerates a case, and the `fix` and `deps` routes are not allowed to touch `evals/`. The job also runs the PR's own copy of the cases and the runner, so a PR can weaken a test and its case together and stay green.

## 1. Verification repeated

| Run | Result |
|---|---|
| Fresh clone at `9fe0bbd`, `npm ci`, `node evals/planted/run.mjs --out …` | `planted defects (pr): 25/25 caught, 0 problems, 616 s`, exit 0, tree clean |
| db tier, own Postgres (`COMPOSE_PROJECT_NAME=qa20pr20`, `127.0.0.1:55420`, via `scripts/docker.sh`), `db:migrate` then `--tier db` | `2/2 caught, 0 problems, 120 s`, exit 0. Container, volume and network removed afterwards |
| GitHub, run 46279945891 at this head | job `planted-defects` 15:42:49 → 15:44:27 (**98 s**), runner `25/25 caught, 77 s`. `planted-defects-db` 38 s, runner `2/2 caught, 8 s` |

On the first db attempt the **baseline** failed: `readyz.int.test.ts › returns 200` gave 503 at load average 23, and later some seed tests timed out too. That is this host's 1-s readiness budget under load, not the PR. A rerun at lower load passed.

## 2. Caught for the right reason

I read `case.json` and `defect.patch` for all 27 cases. For 13 of them I applied the patch, ran the check, and read which test failed:

| Case | What fails | Right reason? |
|---|---|---|
| p13-base-max-2 | `quoteBowl category limits › BASE: 1 + 1 is TOO_MANY` | yes |
| p13-topping-max-6 | `TOPPING: 5 + 1 is TOO_MANY` | yes |
| p13-cash-collected-dropped | `PENDING on CASH_COLLECTED → SUCCEEDED` | yes |
| p13-owner-cancels-preparing | `PREPARING → CANCELLED by owner: allowed=false` | yes |
| p13-reason-flag-dropped | `transitionRequiresReason › requires a reason only for the failed-delivery cancel` | yes |
| p13-transition-flipped | `PLACED → PREPARING by admin` and `PLACED → OUT_FOR_DELIVERY by admin` | yes |
| p13-protein-min-0 | `PROTEIN: 1 - 1 is TOO_FEW`, empty-bowl test | yes |
| p13-kcal-ignores-portions | `bowlKcal`, plan bowl 705 kcal, kcal property | yes |
| p13-fee-25000 | plan-bowl price and the fee property | yes |
| p14-jwt-secret-optional | `parseEnv › names every missing variable`, and the boot test (the API boots, so it waits out its 30-s timeout) | yes |
| p14-readyz-always-ok | `GET /readyz returns 503…` **plus** `booting the API … JWT_SECRET` timed out (30 966 ms) under load | partly; see S6 |
| **p12-b2-packages-resolve-dist-only** | **only** `config.test.ts › booting the API › exits non-zero and names JWT_SECRET`. Its assertion diff contains `Error: Cannot find module '@poke-life/contracts'`, and that is what `catches: "Failed to resolve entry\|Cannot find"` matches. No API unit test fails to resolve contracts | **no**; see S6 |
| db: email-lowercase / quantity-range | `× rejects a row that breaks users_email_lowercase` / `…order_lines_quantity_range` | yes |

The other p12 cases print their own evidence (`no-explicit-any`, `no-unused-vars`, `TS2322` at the planted line, `Could not resolve './missing.css'`, `[warn] packages/domain/dist/…`, `Failed to resolve entry … contracts` from `apps/web/src/contracts.test.ts`). None of the patches merely breaks compilation for an unrelated check.

## 3. True to its source

I opened all six reviews of #12, #13 and #14 and checked 15 cases against them. Each patch is the break its review describes, with these small differences:
- `p12-type-error-api`: the finding says "in the api controller", but the patch is in `app.setup.ts`.
- `p13-kcal-ignores-portions` cites the first #13 review, but it patches `bowlKcal`, which exists only since the second head (that review's "ignore portions").
- `p14-check-quantity-range-widened`: the review dropped the CHECK; the patch widens it to 0..20.
- `p12-b1`: B1's cause was per-workspace Prettier not reading the root ignore files. The patch removes `dist/` from the root ignore files, which gives the same symptom by a different mechanism.

**Count.** Breaks that are neither one of the 27 cases nor in the README's "Not yet cases" list (`README.md:56`):
- **#12, first review (10 breaks):** 6 are cases and lodash is listed. The other 3 are in neither: the failing assertion in the domain test, the failing assertion in the API test, and the type error in `apps/api/src/main.ts` caught by `build`. The second review adds `emitDecoratorMetadata` deleted (Vitest failed: a cheap unit case) and a Prettier violation in `ci.yml`.
- **#13, first review (28 mutations):** 13 are cases. **15 are in neither**: system's AP→PLACED given to admin, kcal off by one, the `rules` fee ignored, portion max +1, portion min 0, integer check removed, REFUNDED→VOIDED, CARD_DECLINED→VOIDED, `initialOrderStatus` swapped, unavailable allowed, price ignores portions, a duplicate counted twice, SAUCE min 0, CRUNCH min 1, and one unnamed. All were killed by domain unit tests. The second review adds CRUNCH 2→1 and 8 more killed mutants of `bowlKcal`/`quoteBowl`.
- **#14, first review (28 mutants):** 4 are cases, and the migrate-diff breaks, seed figures and `/readyz` timeout are listed. **15 are in neither**:
  - 12 caught by tests: total CHECK dropped, recipe→ingredient Restrict→Cascade, salmon 180→181, an ingredient removed, `JWT_SECRET .default()`, a default `DATABASE_URL`, re-hash on re-run, `create` instead of upsert, random ids, prod creating dev accounts, plaintext prod admin, admin email not lowercased;
  - 3 CHECK survivors caught since `8575a12`: `products_kcal_only_for_sides`, `product_ingredients_portions_range`, `orders_subtotal_vnd_nonneg`.

That is **33 or more breaks in neither list**, against 27 cases. See S5.

## 4. It fails when a test is weakened

Each case was run with `--only` after one weakening (log lines quoted):

| Weakening | Case | Result |
|---|---|---|
| `describe.skip` on `nextPaymentStatus: every status × event` | p13-cash-collected-dropped | `SURVIVED (exit 0)`, run exit 1 |
| `it.skip` on `requires a reason only…` | p13-reason-flag-dropped | SURVIVED, exit 1 |
| `describe.skip` on `canTransition…` | p13-owner-cancels-preparing | SURVIVED, exit 1 |
| coverage `lines: 95` → `80` | p13-coverage-gate | SURVIVED, exit 1 |
| `it.skip` on `GET /readyz returns 503…` | p14-readyz-always-ok | SURVIVED, exit 1 |
| `describe.skip` on both describes of `config.test.ts` | p14-jwt-secret-optional | SURVIVED, exit 1 |
| `no-explicit-any: off` | p12-lint-any-web | FAILED_OTHERWISE (another rule still fires), exit 1 |
| delete `apps/web/src/contracts.test.ts` | p12-sf1 | BASELINE_FAILS, exit 1 |

## 5. Against `main` now (merged `origin/main` `a9e920c` locally)

`planted defects (pr): 22/25 caught, 3 problems, 657 s`, **exit 1**:
- `p12-b1-prettier-checks-dist` STALE: `patch failed: .gitignore:1` (#18 added `reports/`).
- `p14-jwt-secret-optional` STALE: `config.schema.ts:8` (#19 added `TRUSTED_PROXY_IPS` right after the patched line).
- `p14-readyz-always-ok` STALE: `health.controller.ts:22` (#19 replaced the `HttpException` lines after it).

The patched lines themselves did not change. Only the 3 lines of context did. The db tier's patches still apply on the merged tree and are caught.

Cost: 2 of the 2 PRs merged since this branch broke 3 of 27 cases. Of the plan's remaining sections:
- 4b will extend `config.schema.ts` (JWT settings).
- 9a's "app shell" is where `App.tsx`, `main.tsx`, `vite.config.ts` and `packages/contracts/package.json` change, and 5 cases patch those.
- Any harness PR that edits `.gitignore` breaks p12-b1.

I expect 4 to 8 of the remaining 20 PRs to turn the job red, with more as cases are added. The work falls on the product PR's builder, and the PR gives them no command for it (S1).

## 6. Runner safety

- **Dirty tree:** uncommitted work in `bowl.ts` away from the patch, plus an untracked file. The work came back byte-identical, but the run fails with `problem: working tree DIRTY M packages/domain/src/bowl.ts` for dirt that was there before, and `packages/domain/dist` was deleted (`run.mjs:46-50`). With work on the patched line, the case is STALE and the work is untouched.
- **Interrupted (Ctrl-C to the process group during the check):** runner exit 130, and **the defect stayed in the builder's tree** next to their own work (`+  bowlFeeVnd: 25_000,`). For the coverage case, an untracked `packages/domain/src/uncovered.ts` stayed behind, which the DIRTY check (`--untracked-files=no`, `run.mjs:119`) never reports. The revert is a `finally` (`run.mjs:98-101`), which does not run when the process is killed by a signal. See S4.

## 7. Who judges

The job checks out the PR and runs the PR's `run.mjs` and `cases/` (`planted-defects.yml:28,34`). It does not use the base-copy pattern that `scripts/guards/README.md` describes. With the change committed:

| PR does | Result |
|---|---|
| deletes `cases/p13-cash-collected-dropped` | case silently gone; the summary counts `x/26`; exit 0 (`run.mjs:52-55,124`) |
| empties a `defect.patch` | `STALE … No valid patches in input`, exit 1 (good) |
| weakens the payment test **and** sets that case's `check.command` to `git diff --quiet \|\| (echo 'Tests  1 failed'; exit 1)` | `baseline pass`, `CAUGHT`, `1/1 caught`, **exit 0** |
| runner counts SURVIVED as a pass (with the payment test weakened) | `SURVIVED … 0 problems`, **exit 0** |

The only thing that makes these visible is the `harness` label (`evals/**` is in `harness-change`'s list) and the summary count.

## 8. `add-case.mjs`

- **Round trip:** SAUCE min 1→0 became `p13-qa-sauce-min-0`. It came out CAUGHT, `saved …`, and the tree was clean apart from the new case.
- **Uncaught break** (`READY_TIMEOUT_MS` 1000→60000, a #14 survivor): `SURVIVED`, then "no case was saved", exit 1, and the change was back in the tree.
- **Hostile ids:** `../../../tmp/qa20/escape`, `p1-a;touch …`, `p1-$(touch …)`, `p1-a/../../x` and an id with an embedded newline were all refused by `add-case.mjs:28`, and no file was created. `p13-fee-25000` was refused because it exists.
- An invalid `--catches '('` crashes `run.mjs` (the case is removed again). `--pr abc` is not validated and would be saved as `null`.

## 9. Testing the runner

One change at a time to `run.mjs`. Nothing in CI runs `run.mjs` against a known-bad input, and on a clean tree every mutant below still prints `25/25 caught`.

| Mutant | With a real problem present | Caught? |
|---|---|---|
| M1 SURVIVED not counted as a problem (`:122`) | weakened test → `0/1 caught, 0 problems`, exit 0 | **no** |
| M2 STALE not recorded (`:84`) | moved fee line → `0/1 caught, 0 problems`, exit 0 | **no** |
| M3 BASELINE_FAILS not recorded (`:73`) | unrelated failing domain test → `CAUGHT … 1/1 caught, 0 problems`, exit 0 | **no** |
| M4 always `process.exit(0)` (`:144`) | SURVIVED printed, exit 0 | **no** |
| M5 exit status ignored, regex alone decides (`:104`) | with `catches: "Test"`, `CAUGHT … exit 0` on a passing check | **no** |
| M6 never revert | DIRTY plus a cascade of STALE, exit 1 | yes, at run time |
| M7 tier filter dropped | db case runs without a db → BASELINE_FAILS, exit 1 | yes, at run time |

## 10. Workflow

- **Triggers:** `pull_request` (every PR), push to `main`, nightly, and dispatch. The nightly run also runs the `pr` tier, which is harmless.
- **Token and actions:** `permissions: contents: read`. Actions are pinned by major tag (`@v5`, `@v4`), not by SHA, the same as the other workflows. The db scope step interpolates only `base.sha`, which is safe.
- **Time:** 98 s on GitHub, well inside the 5-minute budget. 31 of the 77 runner seconds are `p14-jwt-secret-optional`, whose boot test waits out its 30-s timeout.
- **Required?** Not at this head. With `strict` up-to-date checks on `main`, every PR runs against `main`. A docs-only PR would pay about 100 s and fail whenever `main` holds a STALE case, which it cannot fix. A Renovate PR on the `deps` route cannot touch `evals/` (`plan-scope.mjs`), so a dependency bump that changes the output a case matches (Vitest's `Tests  N failed` summary, an ESLint message) would leave it red with no way to fix it in that route. Make the job required only after B1, S1 and S2 are addressed.

## Blockers

**B1. The job fails against current `main`.** Merged with `a9e920c`, the run gives `22/25 caught`, exit 1, with STALE `p12-b1-prettier-checks-dist`, `p14-jwt-secret-optional` and `p14-readyz-always-ok`. `main` requires branches to be up to date (`strict: true`), so this PR must merge `main` first, and then its own job goes red. Merged as is, `main` and every later PR show a red `planted-defects`. The fix is to regenerate the three cases against `main`. All three patched lines still exist, so the defects are still meaningful.

## Should fix

**S1. No regeneration path, and two routes cannot regenerate at all.**
- STALE tells the builder to "regenerate the case from its `defect` description; never delete a case" (`README.md:30-31`, `run.mjs:6`). But `add-case.mjs:33-35` refuses an existing id ("cases are never overwritten"), and there is no `--regenerate`/`--from-case` option. The builder has to delete the case, recreate the break by hand from one line of prose, and retype eight flags.
- The `fix` route forbids harness files ("harness changes go in their own PR", `plan-scope.mjs:182-188`). A separate harness PR cannot regenerate against code that is not on `main` yet. The `deps` route forbids anything but package files.
- Fix: a `regenerate` mode that reapplies the patch with less context (`git apply -C1` applies p12-b1 on `main`) or by its `-`/`+` lines, reruns the case, and rewrites it. Also let the `fix` and `deps` routes, or a named exception, carry `evals/planted/cases/**`.

**S2. The PR under test judges itself.** The job runs the PR's own runner and cases (§7). A PR that weakens a test and edits or deletes the matching case stays green. Fix: run the base commit's `evals/planted/` against the PR's tree, as `extract-base.sh` does for the guards, and fail when a base case id is missing or its `check` changed.

**S3. The runner has no self-test.** Five one-line mutants (M1–M5) hide a SURVIVED, STALE or baseline failure and exit 0, and no check notices. A small fixture test (a toy repo with one caught, one surviving, one stale and one failing-baseline case, asserting each label and the exit code) in an existing CI job would catch all five.

**S4. An interrupted run leaves the defect in the working tree.** The builder's file ended up holding their work plus `bowlFeeVnd: 25_000`, with no message. The next run says STALE and BASELINE_FAILS, not "your tree contains a planted defect". The review skill will run `add-case.mjs` in reviewers' trees. Fix: run in a temporary `git worktree`, or trap SIGINT/SIGTERM and revert. Also compare `git status` before and after (the DIRTY check fails on pre-existing dirt and ignores untracked files), and do not delete `dist/` the runner did not create.

**S5. The dataset omits most of its sources' breaks, and the README does not list them.** At least 33 breaks from #12, #13 and #14 are neither cases nor in "Not yet cases" (§3). Among them are 15 domain mutants killed by unit tests, which would cost about 1 s each on GitHub, and #14's 12 test-caught breaks, most of which fit the db tier. The PR body says the README lists "which breaks are not cases yet and why". Add them, or list each one with its reason.

**S6. "CAUGHT" can mean "some test failed".**
- `p12-b2` is caught only through `config.test.ts`'s boot test, whose assertion diff happens to contain "Cannot find" (§2). The case claims the API unit tests cannot resolve contracts. Remove or rewrite that boot test and the case silently loses its catch.
- 16 of the 25 `pr` cases use `catches: "Tests\s+\d+ failed"`, which matches any failing test, so FAILED_OTHERWISE can never fire for them. Locally, `p14-readyz-always-ok` also picked up an unrelated boot-test timeout.
- Fix: make `catches` name the guarding test, for example `× .*TOPPING: 5 \+ 1 is TOO_MANY`. For B2, use a check that fails on the resolution itself (`typecheck`, or a unit test that imports `@poke-life/contracts`).

## Notes

- Citation details: see the four differences listed in §3.
- `p12-b1`'s check (`npm run build -w @poke-life/domain && npx prettier --check packages/domain`) is not what any CI job runs. It guards the ignore files, not the `lint` job.
- `add-case.mjs:37` records every tracked change in the tree, test edits included. A reviewer should run it on an otherwise clean tree, and the script could say so.
- `--pr` is not validated (`NaN` is written to JSON as `null`).
- The `planted-defects-db` scope (`planted-defects.yml:71`) covers where the db cases' tests live (`apps/api/src/modules/prisma/schema.int.test.ts`).
- Actions are pinned by tag, not SHA, the same as the rest of the repository.

## Not verified

- A GitHub run of the job on a PR updated with current `main`. I reproduced it locally only, and did not push.
- The db tier's **baseline** on the main-merged tree. It failed here on load-sensitive seed and readyz timeouts (load average 31), as the same baseline did at the head under similar load. Its two cases are caught on that tree.
- How Renovate's PRs will actually behave under the job. That part is from the routes' rules, not a run.

Cleanup: compose project `qa20pr20` (container, volume, network) removed. All clones under `/tmp/qa20` deleted.

Verdict: fail

