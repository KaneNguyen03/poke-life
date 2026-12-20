# Planted defects

Known-bad changes, each with the check that must catch it. CI applies each one, runs its check,
and passes only when every one is caught (`.github/workflows/planted-defects.yml`: job
`planted-defects` on every PR, `planted-defects-v1` beside it for the v1 defects of the register,
`planted-defects-db` for the cases that need Postgres, nightly and on every PR that changes a path
outside the documentation (Markdown and `docs/`) and this dataset, or a `db` case
(`node evals/planted/db-scope.mjs`, the base commit's copy when it has one); `planted-runner-selftest` tests the
runner itself).

**Why.** The checks that found real defects in #12, #13 and #14 were reviewers breaking the code on
purpose, by hand, and the breaks were thrown away. Nothing re-ran them. #13's first head had tests
that read their limits from the code under test, so five limit mutations passed every test until a
reviewer tried them. This dataset keeps those breaks and replays them on every PR: a later PR that
weakens a test so that one of them slips through goes red.

**Every case comes from a real review, a decision of Kane's, or a bug found after merge.** There is
no synthetic case. The review skill adds the breaks each review makes and each break CI caught
(`add-case.mjs`), and the pull request that fixes a bug found after merge adds the case that puts
it back, so the set grows from real findings, not guesses.

## Run

```sh
npm ci
node evals/planted/run.mjs                      # tier pr, as CI runs it (57 cases)
node evals/planted/run.mjs --only p13-fee-25000 --out /tmp/planted
npm run db:migrate && node evals/planted/run.mjs --tier db   # this checkout's own database
node evals/planted/run.mjs --tier v1            # the v1 defects the register calls done (19 cases)
node evals/planted/run.test.mjs                 # the runner's own test (under a minute)
node evals/planted/run.mjs --help
```

The runner never edits your checkout. Each run makes one directory with `mktemp` (`planted-run-*`
under `$TMPDIR`), puts a `git worktree` of your working tree in it (uncommitted changes to tracked
files included), shares `node_modules` by symlink, and removes the directory when it ends, also on
Ctrl-C. A run killed with `SIGKILL` leaves its directory behind; the next run removes it. The checks of
`db` cases get this checkout's `DATABASE_URL` (`scripts/dev-env.mjs`, as the npm scripts do), so the
`db` tier needs no export; an exported `DATABASE_URL` still wins, as CI's does. Other checks get
none, so tests that derive their own values (`scripts/dev-env.test.mjs`) see a clean environment.

First every check runs once on the clean tree and must pass. Then for each case: apply the defect,
run `check.command`, reset. Results:

| Result             | Meaning                                                                                                                      |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------- |
| `CAUGHT`           | The command exits non-zero and its output matches `check.catches`                                                            |
| `SURVIVED`         | The command passes with the defect in place: a test was weakened or removed; for a v1 case, also no `FAIL` line with its tag |
| `FAILED_OTHERWISE` | It fails, but not with the named test or message (its log is printed)                                                        |
| `STALE`            | The defect's own lines are gone or no longer unique                                                                          |
| `BASELINE_FAILS`   | The case's check fails without the defect, so it proves nothing                                                              |
| `MISSING`          | A case of the base commit is gone (CI)                                                                                       |
| `CHANGED`          | A PR that changes product code also changes a case's definition or its defect lines (CI)                                     |
| `NOT_REWRITTEN`    | `--regenerate` found the defect not CAUGHT, or not the case's defect lines; nothing was written                              |

Exit 0 only when every case is `CAUGHT` and there is no other problem.

## A case

```
evals/planted/cases/<id>/case.json      what the case is
evals/planted/cases/<id>/defect.patch   the defect, and where it applies
```

`case.json` fields: `id`; `source` `{pr, review, finding}` (the review that made the break, or,
for a case that a review asked for and a later PR makes, the review that asked for it: a `p72-*`
module-folder case carries #72 S1, and its id starts with `p72`), or `{pr, escaped}` for a bug
found after merge, where `pr` is the pull request that fixes it and `escaped` says where the bug
was found;
`defect` (what the change does, in words); `check` `{job, command, catches}`, where `job` is the CI
job that guards it, `command` runs from the repository root, and `catches` is a regular expression
(flags `im`) naming the test that must fail as Vitest prints it (`FAIL <file> > <describe> > <test>`),
the ESLint rule and message, the TypeScript error at the planted file, or the exact tool output,
never "some test failed"; optional `tier` (`db`, `v1`; absent means `pr`); optional `v1`, the id of
the v1 defect (`docs/v1-inventory.md` §5) the case proves gone, which makes that defect done in the
v1 defect register (`scripts/guards/README.md`). A v1 case's id starts with `v1-<id>-`, it runs in
tier `v1` (or `db`), and its `catches` names the tag `\[v1:<id>\]` and none of the title's words,
so a test renamed or moved with its tag kept is still `CAUGHT`. Where one tag covers tests a case
must not count, the case adds the test file and excludes those titles: the D5 cases name
`order-status.test.ts` or `payment-status.test.ts` and exclude the fixture count and the terminal
statuses test. `node scripts/guards/defect-register.test.mjs` checks each case against renamed titles.
A v1 case's command runs its tests as CI does, without `-t`, because a `-t` on the command line
overrides the config's `testNamePattern` and would run a test CI skips. It passes
`--passWithNoTests`. A v1 case whose output has no `FAIL` line with its tag is `SURVIVED`, also when
another test failed: its tagged test was skipped, excluded or passed.

`defect.patch` is a `git diff --full-index` of the defect. Its **defect lines** are, per file, the
lines it removes and the lines it adds, compared with all whitespace removed and in any order. A
file the base patch names that no longer exists may be replaced by a file of the same name (the
code was moved); while the original exists, another path is another defect. They
are what the defect is; the rest of the patch (context, line numbers, blob ids) is only where it
applies. It applies in this order:

1. `git apply --3way`: the patch's full `index <blob>..<blob>` ids let git merge the defect into code
   that changed around it since (`fetch-depth: 0` in CI keeps those blobs).
2. By its lines: each hunk's removed lines with as much of its context as still matches exactly once,
   first exactly, then ignoring whitespace (the added lines then take the file's indentation). A
   line that is no longer unique is never guessed. A pure addition needs a context line to anchor it.

Only when both fail is the case `STALE`. The run says which way a case applied and with how many
context lines. Replayed against every first-parent commit of `main` from `28c643a` to `c3a6e3f`, the
27 cases as first written (`9fe0bbd`) were stale 8 times under plain `git apply` (3 cases on each of
the last two commits, 2 on `98b43e7`) and never with this order. The one other miss,
`p12-prettier-format` on `28c643a`, is a commit older than the code the case patches.

## Adding a case

Make the break in your checkout, then run `node evals/planted/add-case.mjs` (`--help` lists the
flags). It saves the case only when its run is `CAUGHT`. Where the case goes:

- A break a review made, or one CI caught: once the reviewed PR has merged, a small harness PR
  from that day's `main`, with `--review` and `--finding`.
- A new module folder's lint case: the plan PR that adds the folder (next section).
- A `v1-*` case: the plan PR that closes its defect (`scripts/guards/README.md`, "Who adds what").
- **A bug found after merge**, which no review found: the pull request that fixes it, with
  `--pr <that pull request> --escaped "<where the bug was found>"` (no `--review`, no
  `--finding`). Put the bug back on the fixed tree; `--catches` names the fix's new test, which
  must fail. Name the case's `case.json` and `defect.patch` under `## Scope`: only then does the
  `fix` route of `plan-scope` take them. The case is new, so CI runs it with its own definition,
  and it must be `CAUGHT`. The case's two files count toward the fix route's 10, so a fix of 9 or
  10 other files cannot carry it: split the fix, or give the reason for no case in its body. When a
  QA review let the bug through, a review case follows in a harness PR (`docs/quality/README.md`,
  "A fix adds the case for its bug").

## Every module folder has a lint case

`run.test.mjs` (job `planted-runner-selftest`) lists the folders under `apps/api/src/modules/` and
fails when one has no case that covers it. A case covers a folder when it is of tier `pr` (the
tier the required `planted-defects` job runs), its `check.job` is `lint`, its `defect.patch` adds a
line under the folder, and its `catches`, compiled as the runner compiles it, does not match a
made-up lint output with a `Module "<other>" may not import module "<m>"` line of
`poke/module-boundaries` for every other folder and a `src/common may not import a module` line,
but matches once the folder's own lines are added. So with the rule switched off for a whole module
folder, that case is uncaught unless its `catches` matches some other line lint prints: the test
judges it against those made-up lines only, and leaves whether the defect makes lint print the
folder's line to `planted-defects`.
`p65-lint-module-edges-every-folder` covers the ten folders of #65; the plan PR that adds a folder
(`stats` in 16, later `chat` in 17, `ai` in 19 and `ops` in 21b) adds a case for it, as its section
lists it, and a case new in a PR runs with its own definition. The folders come from the file
system, not from the lint config: the config is what switches a rule off, so a folder it leaves
out is the one to find, and the job runs without `npm ci`, so ESLint is not there to load it. The
test is this PR's copy, as `guards-selftest` is, so a PR that edits it is labelled `harness`.

## When your PR breaks a case

The failure message prints the command. Commit only the rewritten `defect.patch`: the `plan` and
`fix` routes of `plan-scope` allow `evals/planted/cases/*/defect.patch` by its path, and the
`planted-defects` job refuses one whose defect lines differ from the base's, so the patch can move
the defect but never change it. `harness-change` lists it for the reviewer.

- **Applied by its lines, or `FAILED_OTHERWISE` after your change moved the code:**
  `node evals/planted/run.mjs --regenerate <id>` re-applies the defect to your tree, reruns its
  check, and rewrites `defect.patch` when the case is `CAUGHT`. The new patch has the same defect
  lines by construction.
- **`STALE` because a defect line is no longer unique, or its file moved:** make the defect by hand
  in your checkout, then `node evals/planted/run.mjs --regenerate <id> --from-worktree`. It writes the
  patch only when the case is `CAUGHT` and your change has the case's defect lines.
- **What the case is must change** (the guarding test was renamed, so `catches` changes; or your
  change rewrites a defect line itself, so the defect lines change): first land a PR that changes
  nothing but `evals/planted/` and Markdown and redefines the case (below), then your product PR.

## Who judges a PR

CI extracts `evals/planted/` from the PR's **base commit** (or, when the base predates the dataset,
from the tip of the base branch) and runs that runner against the PR's tree:
`node <base>/evals/planted/run.mjs --root . --head-cases evals/planted/cases --base <base sha>`, as
`scripts/guards/extract-base.sh` does for the guards.

- **A PR that changes anything outside `evals/planted/` and Markdown files** is judged by the
  base's definition of every case. This covers product code and every file a check reads or runs:
  `.prettierignore`, `.gitignore`, `scripts/dev-env.mjs`, the workflows, `plan-scope.json`. A
  product file moved into `evals/planted/` still counts at its old path. A deleted case is
  `MISSING`. A changed `case.json`, or a `defect.patch` with other defect lines (an empty one
  included), is `CHANGED`, and the base's case and patch run instead. A re-anchored patch (same
  defect lines) is used and listed as `re-anchored`.
- **A PR that changes nothing but `evals/planted/` and Markdown** may redefine cases: change
  `case.json` and `defect.patch`.
  Each changed case runs with the PR's own definition, must still be `CAUGHT`, and is listed as
  `REDEFINED` in the log and under "Cases this change redefines" in the job summary; the `harness`
  label shows the PR to the reviewer. Such a PR cannot weaken a test, or anything a check reads, at
  the same time. Without `--base` nothing may be redefined. A deleted case is still `MISSING`.
- A case new in the PR runs with its own definition.

As with `pr-guards.yml`, the workflow file itself is not protected this way; a PR that edits it is
labelled `harness`.

## Cases (2026-12-17): 57 in `pr`, 21 in `db`, 19 in `v1`

| Source                                      | Cases                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Check                                        |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| #12, first review, "Can each CI job fail?"  | unused variable, Prettier violation, `any` in the web app, type errors in the API and the web app, a missing CSS import, failing assertions in the domain and the API tests, a type error in `apps/api/src/main.ts` caught by the build                                                                                                                                                                                                                                                         | `lint`, `typecheck`, `build`, `unit`         |
| #12, first review, Blockers B1 and B2       | `dist/` no longer ignored (lint after a build checks build output); contracts resolves only to `dist/` (the API does not typecheck)                                                                                                                                                                                                                                                                                                                                                             | `lint`, `typecheck`                          |
| #12, second review                          | the web Vite config loses its `ssr` conditions (SF1); a Prettier violation in `.github/workflows/ci.yml`                                                                                                                                                                                                                                                                                                                                                                                        | `unit` (web), `lint`                         |
| #13, first review, Should fix 1             | TOPPING max 5→6 and 5→4, SAUCE 2→3, CRUNCH 2→3, BASE 1→2                                                                                                                                                                                                                                                                                                                                                                                                                                        | `unit` (domain)                              |
| #13, first review, mutation run (23 killed) | PROTEIN max 3 and min 0, SAUCE min 0, CRUNCH min 1, fee 25,000, the `rules` fee ignored, kcal ignores portions, kcal off by one, price ignores portions, portion max +1, portion min 0, integer check removed, unavailable allowed, a duplicate counted twice, a flipped transition, owner cancels PREPARING, system's placing given to admin, the reason flag dropped, `initialOrderStatus` swapped, CASH_COLLECTED dropped, REFUNDED→VOIDED, CARD_DECLINED→VOIDED; and the 95 % coverage gate | `unit` (domain)                              |
| #13, second review                          | CRUNCH max 2→1; `bowlKcal` sum starts at 1, skips an unknown id, counts it as 0, caps portions at 3; `quoteBowl` kcal 0, kcal of the first item only                                                                                                                                                                                                                                                                                                                                            | `unit` (domain)                              |
| #14, first review, mutation run             | `JWT_SECRET` `.optional()` and `.default()`, a default `DATABASE_URL`, `/readyz` always ok                                                                                                                                                                                                                                                                                                                                                                                                      | `unit` (API)                                 |
| #14, first review, mutation run and SF1     | the total CHECK dropped; recipe→ingredient Restrict→Cascade; `users_email_lowercase`, `products_kcal_only_for_sides`, `product_ingredients_portions_range`, `orders_subtotal_vnd_nonneg` dropped; `order_lines_quantity_range` widened; seed: salmon 181, an ingredient removed, re-hash on re-run, `create` instead of upsert, random ids, prod creates the dev accounts, plaintext prod admin, admin email not lower-cased                                                                    | `api` (tier `db`)                            |
| #14, second review                          | quantity up to 200, `max_portions` from 0, email CHECK `OR LIKE '%.poke'`, total CHECK `>= subtotal`                                                                                                                                                                                                                                                                                                                                                                                            | `api` (tier `db`)                            |
| #21, first review, B1-B3, S2, S4, S6        | v1 defects put back in v2: any order transition, payments back to PENDING, kcal ignores portions, a `JWT_SECRET` fallback, an unvalidated body, no schema passes, a no-op boot check and guard, the audit step made to pass always or commented out, a second Prisma client, `lint` reaching `--fix`, a second data store, a custom-bowl product kind or flag, a Customers table; logout revoking everyone (`db`)                                                                               | `unit`, `api`, `defect-register` (tier `v1`) |
| Decision 13 (2026-12-02), v1 M1             | a v1-style spec whose only check is `expect(controller).toBeDefined()`                                                                                                                                                                                                                                                                                                                                                                                                                          | `guards-selftest` (tier `v1`)                |
| #37, first review, SF2                      | the `guards-selftest` step that runs the M1 guard deleted                                                                                                                                                                                                                                                                                                                                                                                                                                       | `defect-register` (tier `v1`)                |
| #62, the three reviews: S1, S2 and N1       | `npm run lint`, as the CI job runs it, refuses by rule id: `orders` importing `users`, and `src/common` importing a module (`poke/module-boundaries`); `node:fs` in `packages/domain`, and in `packages/contracts` (`poke/pure-imports`). A rule switched off for a case's file, folder or workspace leaves that case uncaught; what no case sees is in `docs/architecture.md`                                                                                                                  | `lint`                                       |
| #65, review N2                              | one case plants a forbidden import in each of #65's ten module folders of `apps/api` and in `src/common`; `npm run lint` must refuse all eleven, so a rule switched off for any one of them leaves it uncaught; a folder added later needs its own case (above)                                                                                                                                                                                                                                 | `lint`                                       |

## Breaks that are not cases, and why

Every break the reviews of #12, #13 and #14 made is a case above or listed here.

| Review     | Break                                                                                                                                                                                                                                       | Why not a case                                                                                                                                                                                                        |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| #12 first  | `lodash@4.17.20` added (audit)                                                                                                                                                                                                              | Needs the network and a lockfile change                                                                                                                                                                               |
| #12 second | `emitDecoratorMetadata` deleted from `apps/api/tsconfig.json`                                                                                                                                                                               | No longer a defect: since #19 every injected constructor parameter names its token with `@Inject(...)`. Tried as a case on this tree: the unit tests and a build-and-boot smoke of the built API both pass (SURVIVED) |
| #12 second | Prettier violation in `apps/api/src/main.ts`                                                                                                                                                                                                | The same check as `p12-prettier-format` (one Prettier run from the root)                                                                                                                                              |
| #12 second | The build job's smoke test: the API throws at boot, `/healthz` returns an extra field, `packages/contracts/dist` deleted                                                                                                                    | Each needs a full build and a booted API, over the PR budget; candidates for a nightly `build` tier                                                                                                                   |
| #13 first  | The 23rd killed mutation                                                                                                                                                                                                                    | The review names 22 of its 23 killed mutations; the last cannot be reconstructed                                                                                                                                      |
| #13 second | `bowlKcal` dedupes repeated ids                                                                                                                                                                                                             | Survived (review Note 1): no test pins it, so it cannot be CAUGHT. It becomes a case when a test does                                                                                                                 |
| #14 first  | `migrate-diff` breaks: order→user NoAction→Cascade, order_line_ingredients→ingredient Restrict→Cascade, order_lines→product Restrict→SetNull, payments→order Cascade→Restrict, a dropped index, a `schema.prisma` field without a migration | Each needs `prisma migrate diff` against an empty database: a `db`-tier candidate, not yet written                                                                                                                    |
| #14 first  | Seed figures other than the plan's four, the `/readyz` 1-s timeout                                                                                                                                                                          | Survived the review: no test pins them                                                                                                                                                                                |
| #14 second | A later migration drops a CHECK, adds an undeclared one, or re-adds one weakened under the same name                                                                                                                                        | Each needs a second migration file; the same test (`the migrated database has exactly the CHECKs the design names`) is guarded by the CHECK cases above                                                               |
| #14 second | `createTestSchema` does not drop its schema on a failed migration, or rethrows the raw error                                                                                                                                                | Mutations of the test helper, not of product code; its own test (`test-schema.int.test.ts`) guards it                                                                                                                 |
| #14 second | `useTestSchema`'s `afterAll` does not drop; `errorFormat` removed                                                                                                                                                                           | Survived (the second is harmless, per the review)                                                                                                                                                                     |

Differences from the review text, kept on purpose: `p12-type-error-api` puts the type error in
`app.setup.ts` (the review says "the api controller"); `p13-kcal-ignores-portions` patches
`bowlKcal`, which exists since #13's second head; `p14-check-quantity-range-widened` widens the
CHECK to 0..20 (the review dropped it); `p12-b1` removes `dist/` from the root ignore files, which
gives the review's symptom by a different mechanism (B1's cause was per-workspace Prettier).
