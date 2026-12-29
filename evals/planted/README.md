# Planted defects

Known-bad changes, each with the check that must catch it. CI applies each one, runs its check,
and passes only when every one is caught (`.github/workflows/planted-defects.yml`: job
`planted-defects` on every PR, `planted-defects-v1` beside it for the v1 defects of the register,
`planted-defects-db` for the cases that need Postgres, nightly and on every PR that changes a path
outside the documentation (Markdown and `docs/`) and this dataset, or a `db` case
(`node evals/planted/db-scope.mjs`, the base commit's copy when it has one); `planted-defects-e2e`
for the cases that only a browser test catches ("Tier `e2e`", below); `planted-runner-selftest`
tests the runner itself).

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
node evals/planted/run.mjs                      # tier pr, as CI runs it
node evals/planted/run.mjs --only p13-fee-25000 --out /tmp/planted
npm run db:migrate && node evals/planted/run.mjs --tier db   # this checkout's own database
node evals/planted/run.mjs --tier v1            # the v1 defects the register calls done
npm run db:reset && node evals/planted/run.mjs --tier e2e    # Chromium, this checkout's database and ports
node evals/planted/run.test.mjs                 # the runner's own test
node evals/planted/run.mjs --help
```

How many cases a tier has is the runner's to say, not this file's. The last line a run prints on
standard output is `planted defects (<tier>): <caught>/<cases> caught, <problems> problems, <seconds> s`;
any `problem:` lines follow it on standard error. `results.md` opens with the same line, and the job
that ran a tier appends it to its job summary. `planted-defects` and `planted-defects-v1` run their
tier on every pull request. `planted-defects-db` and `planted-defects-e2e` run theirs only when
their scope step says so, which it always does nightly and by hand; on a pull request whose scope
step skipped them, their summary holds no count (the `e2e` job's starts with its scope decision in
any case), so the `db` and `e2e` counts are in the last nightly run or a run of the runner by hand.

The runner never edits your checkout. Each run makes one directory with `mktemp` (`planted-run-*`
under `$TMPDIR`), puts a `git worktree` of your working tree in it (uncommitted changes to tracked
files included), shares `node_modules` by symlink, and removes the directory when it ends, also on
Ctrl-C. A run killed with `SIGKILL` leaves its directory behind; the next run removes it. The checks of
`db` cases get this checkout's `DATABASE_URL` (`scripts/dev-env.mjs`, as the npm scripts do), so the
`db` tier needs no export; an exported `DATABASE_URL` still wins, as CI's does. The checks of `e2e`
cases get its `DATABASE_URL`, `PORT`, `POKE_WEB_PORT` and `WEB_ORIGINS`, so the API, the web app and
Playwright in the worktree use this checkout's database and ports. Other checks get none, so tests
that derive their own values (`scripts/dev-env.test.mjs`) see a clean environment.

First every check runs once on the clean tree and must pass. Then for each case: apply the defect,
run `check.command`, reset. Results:

| Result             | Meaning                                                                                                                                                   |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CAUGHT`           | The command exits non-zero and its output matches `check.catches`                                                                                         |
| `SURVIVED`         | The command passes with the defect in place: a test was weakened or removed; for a v1 case, also no `FAIL` line with its tag                              |
| `FAILED_OTHERWISE` | It fails, but not with the named test or message (its log is printed)                                                                                     |
| `STALE`            | The defect's own lines are gone or no longer unique                                                                                                       |
| `BASELINE_FAILS`   | The case's check fails without the defect, so it proves nothing; for an `e2e` case, also when it runs other than one test                                 |
| `TIMED_OUT`        | The check ran past `--timeout` (default 240 s): its process group gets SIGINT, and SIGKILL 30 s later if it is still there; what it printed is not judged |
| `PORT_HELD`        | After an `e2e` check, this checkout's `PORT` or `POKE_WEB_PORT` is still taken: the run stops there and names the cases it did not judge                  |
| `MISSING`          | A case of the base commit is gone (CI)                                                                                                                    |
| `CHANGED`          | A PR that changes product code also changes a case's definition or its defect lines (CI)                                                                  |
| `NOT_REWRITTEN`    | `--regenerate` found the defect not CAUGHT, or not the case's defect lines; nothing was written                                                           |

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
(flags `im`) naming the test that must fail as Vitest prints it (`FAIL <file> > <describe> > <test>`)
or as `node --test` prints it (`✖ <test> (`), the ESLint rule and message, the TypeScript error at
the planted file, or the exact tool output,
never "some test failed"; optional `tier` (`db`, `v1`, `e2e`; absent means `pr`); optional `v1`, the id of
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

A case whose check is a test of the deploy, restore, backup or nightly-job script
(`infra/test/deploy.test.mjs`, `restore.test.mjs`, `backup.test.mjs` or `job.test.mjs`) is of tier
`pr`, job `deploy-script`, and runs
`node --test --test-reporter=spec --test-name-pattern="<title>" infra/test/<file>`, with `catches`
`^\s*✖ <title> \(`: the pattern holds the test's title as it is, any regular-expression character in
it other than `.` escaped (the titles of the 21 cases of #103 and #104 have none; `local-*` at
`infra/test/deploy.test.mjs:294` would need `local-\*`), and `catches` holds it with its
regular-expression characters escaped. Node reads the pattern as a regular expression and matches it
anywhere in a title, so a title that begins another test's title, as those at
`infra/test/deploy.test.mjs:408` and `:444` begin their twins' (each without its "also when…"
ending), would run both tests; a case for such a test anchors its pattern, `^<title>$`. Each of
these cases runs one test. Their tests need bash, and among them git, `setsid`, `flock`, `curl`,
`openssl`, `ps` (`infra/test/backup.test.mjs:133`) and the Docker CLI with Compose
(`compose config`), as the runners of `planted-defects` and `deploy-script` have; only the deploy
file's hang-up test, which no case runs, also needs `script`. A limit: the tests of
`p88-deploy-restore-second-signal` and `p88-deploy-restore-signals-not-ignored` (2,500 ms,
`infra/test/deploy.test.mjs:390`), of `p88-deploy-signal-after-ready` and
`p88-deploy-tunnel-start-in-terminal-group` (the stand-in's default 1,500 ms, `:43`) and of
`p91-restore-report-interruptible` (2,000 ms, `infra/test/restore.test.mjs:39`, less the 200 ms
between its two signals, `:395`) must send their signal while the stand-in pauses; a signal later
than that, once the script has ended, fails the clean run with `kill ESRCH`, and the case reads
`BASELINE_FAILS`. The check of `p91-sentry-follows-redirect` boots the API and must see the warning
within Vitest's 5,000 ms per-test timeout, which the API's `unit` project does not raise, and within
the test's 3,000 ms wait (`apps/api/src/modules/ops/ops.test.ts:91`); a machine slow enough to miss
them fails its clean run, and the case reads `BASELINE_FAILS`. #103's review ran the tests of
`p88-deploy-restore-second-signal` and `p88-deploy-signal-after-ready` 60 times each (30 with its
break, 30 without; 420 runs of #103's seven cases), at loads up to 12.5 on two cores, and never came
near it.

Two more limits of these cases. An unescaped `.` in a pattern matches any character, so a title that
holds one also selects a title that differs only there; no two titles of the four files do today. In
`p88-deploy-tunnel-start-in-terminal-group`, a signal after the pause but before the script ends is
ignored (`infra/deploy.sh:89`), so the patched run passes: a window of milliseconds, reasoned from
the script and never hit.

The runner knows four tiers (`TIERS` in `lib.mjs`). A case of any other tier stops every run,
whatever its `--tier` or `--only`, with exit 2 and the path of its `case.json`, and `run.test.mjs`
fails on one in the dataset: no job would run it. CI judges with the base commit's runner, so a new
tier lands in `TIERS` in one pull request and its first case in a later one.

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

## Tier `e2e`: breaks only a browser test catches

A case of tier `e2e` names one Playwright test by its full title. Its command builds the apps in
the run's worktree, with the defect in place, and runs that test alone:

```sh
node scripts/dev-env.mjs --sync && npm run build && npx --no-install playwright test e2e/<file>.spec.ts -g "<title>"
```

Its `catches` is the header Playwright prints above that test's failure
(`^\s+\d+\) \[chromium\] › e2e/<file>\.spec\.ts:\d+:\d+ › <describe> › <title>`). Its baseline must
pass and run exactly one test (the `passed`, `failed`, `flaky` and `skipped` counts Playwright
prints add up to 1), or the case is `BASELINE_FAILS`. The runner sets `CI`, so Playwright retries a
failed test once: the case is `CAUGHT` only when the test fails twice, and a test that passes on its
retry exits 0, so the case is `SURVIVED`. Run the tier after `npm run db:reset`, with no dev server
on this checkout's ports.

Job `planted-defects-e2e` runs on every pull request, nightly and by hand, and runs the tier when
its scope step says so (below). The required
`planted-defects` job runs tier `pr` only, so no `e2e` case adds to its time. Whether the new job is
required is a repository setting.

- **Its scope step**, after the checkout and Node (`.nvmrc`'s, as in `planted-defects-db`), runs
  `e2e-scope.mjs` (the base commit's copy when it has one) under `shell: bash`, so with `pipefail`,
  and writes its decision to the job summary. The step fails unless the script decided `run=0` or
  `run=1`, and when the base's `lib.mjs` cannot be read: the job is green only when the tier ran,
  or when the script said this pull request does not need it. On a pull request that changes no
  `e2e` case and no path the cases rest on, it says so, and the job passes without `npm ci` or a
  build. `run.test.mjs` runs the step's own text, with its shell, against scripts that fail.
- **The paths that count** are every path but those in `NOT_READ`: Markdown and `docs/`; `evals/`
  outside the `e2e` cases; `.claude/`, `.coderabbit.yaml`; `scripts/guards/`, `scripts/qa/`,
  `scripts/dev-env.test.mjs`; `.github/` but `workflows/planted-defects.yml`; `infra/` but
  `compose.dev.yml`; `.editorconfig`, `.prettierrc`, `.prettierignore`, `.gitleaks.toml`,
  `.gitleaksignore`, `renovate.json`, `wrangler.jsonc`. A change to one of those cannot break a case.
  The job reads the package files, `.nvmrc` and `.npmrc` (`npm ci`); `infra/compose.dev.yml`,
  `scripts/docker.sh`, `scripts/dev-env.mjs` and `apps/api/prisma/` (the database reset);
  `apps/`, `packages/`, `.env.example` and `.gitignore` (the build; Tailwind skips what Git
  ignores); `playwright.config.ts` and `e2e/` (the test); and the base commit's runner and cases.
  None of them reads a path in `NOT_READ`. A path that is new, or in no list, counts.
- **Then** it gets `npm ci`, Chromium (`npx playwright install --with-deps chromium`) and
  `npm run db:reset` as the `e2e` job of `ci.yml` does, and runs
  `node <base runner> --tier e2e --timeout 180`. While the base commit's runner has no `e2e` tier
  (the pull request that adds it, or one whose base predates it), the pull request's own runner runs
  the cases, with a warning.
- **Budgets.** Each check (each case, and each baseline) has 180 s. A check past it gets SIGINT,
  which Playwright answers by stopping its web servers (on SIGTERM it leaves them running), then
  SIGKILL 30 s later if it is still there; it is `TIMED_OUT` and its case is named. The runner
  refuses to start, and stops after an `e2e` check, while this checkout's `PORT` or `POKE_WEB_PORT`
  is taken (`PORT_HELD`), so a server a check left behind is never blamed on the next case. The job
  has 45 minutes (`timeout-minutes`): enough for every check, one per case and one baseline per
  command, at its budget plus the 30 s (six cases and three baselines, 31.5 minutes), with 13.5
  minutes left for its setup (the runner took 96 to 151 s, the job 156 to 744 s, on the heads of
  #100 and #101); a stuck job can hold a runner for all 45 minutes, 15 more than before. Raise it
  when the tier grows.
- **A limit of `p100-lang-set-after-first-paint`**
  ([#100's review, N1](https://github.com/KaneNguyen03/poke-life/pull/100#pullrequestreview-6502817214)):
  its test sees the bug only while React runs the page's passive effects in a task after the first
  commit. After a change that brings a sync-lane first render, or any synchronous re-render
  scheduled during the first commit, such as a `setState` in a `useLayoutEffect` or a ref callback,
  or a `flushSync`, React runs the pending passive effects in the commit's task: the bug paints no
  wrong frame, the test passes with the bug in, and the case reads `SURVIVED`. When this job is red
  on that case alone, look for such a change first.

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

A limit: a `catches` that names a test does not name its assertion, so a failure of that test in the
patched run alone (an `until` that ran out, a `kill ESRCH`) reads `CAUGHT`.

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
  `p88-deploy-traps-after-migration` goes `STALE` when the text of the pull line of
  `infra/deploy.sh` changes (a re-indent alone still applies): its one hunk holds that line as inner
  context.
- **`SURVIVED`, applied by its lines with 0 context lines:** the line the case removes has a twin
  (`infra/deploy.sh:54` and `:89`, `infra/restore.sh:94` and `:138`,
  `infra/systemd/poke-life-job.sh:42` and `:46`). Once the case's own line is edited or re-indented,
  the runner removes the twin, the named test passes, and the case is not `STALE`. The message names
  `--regenerate`, which does not refresh this case: it rewrites only a `CAUGHT` one.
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
  defect lines) is used and listed as `re-anchored`. A limit:
  `p88-deploy-restore-signals-not-ignored` and `p88-deploy-signal-after-ready` have the same defect
  lines, so a move of the first from `infra/deploy.sh:54` to `:89` is not `CHANGED`; it reads
  `SURVIVED`.
- **A PR that changes nothing but `evals/planted/` and Markdown** may redefine cases: change
  `case.json` and `defect.patch`.
  Each changed case runs with the PR's own definition, must still be `CAUGHT`, and is listed as
  `REDEFINED` in the log and under "Cases this change redefines" in the job summary; the `harness`
  label shows the PR to the reviewer. Such a PR cannot weaken a test, or anything a check reads, at
  the same time. Without `--base` nothing may be redefined. A deleted case is still `MISSING`.
- A case new in the PR runs with its own definition.

As with `pr-guards.yml`, the workflow file itself is not protected this way; a PR that edits it is
labelled `harness`.

## Cases

| Source                                                                                                                         | Cases                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Check                                        |
| ------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| #12, first review, "Can each CI job fail?"                                                                                     | unused variable, Prettier violation, `any` in the web app, type errors in the API and the web app, a missing CSS import, failing assertions in the domain and the API tests, a type error in `apps/api/src/main.ts` caught by the build                                                                                                                                                                                                                                                         | `lint`, `typecheck`, `build`, `unit`         |
| #12, first review, Blockers B1 and B2                                                                                          | `dist/` no longer ignored (lint after a build checks build output); contracts resolves only to `dist/` (the API does not typecheck)                                                                                                                                                                                                                                                                                                                                                             | `lint`, `typecheck`                          |
| #12, second review                                                                                                             | the web Vite config loses its `ssr` conditions (SF1); a Prettier violation in `.github/workflows/ci.yml`                                                                                                                                                                                                                                                                                                                                                                                        | `unit` (web), `lint`                         |
| #13, first review, Should fix 1                                                                                                | TOPPING max 5→6 and 5→4, SAUCE 2→3, CRUNCH 2→3, BASE 1→2                                                                                                                                                                                                                                                                                                                                                                                                                                        | `unit` (domain)                              |
| #13, first review, mutation run (23 killed)                                                                                    | PROTEIN max 3 and min 0, SAUCE min 0, CRUNCH min 1, fee 25,000, the `rules` fee ignored, kcal ignores portions, kcal off by one, price ignores portions, portion max +1, portion min 0, integer check removed, unavailable allowed, a duplicate counted twice, a flipped transition, owner cancels PREPARING, system's placing given to admin, the reason flag dropped, `initialOrderStatus` swapped, CASH_COLLECTED dropped, REFUNDED→VOIDED, CARD_DECLINED→VOIDED; and the 95 % coverage gate | `unit` (domain)                              |
| #13, second review                                                                                                             | CRUNCH max 2→1; `bowlKcal` sum starts at 1, skips an unknown id, counts it as 0, caps portions at 3; `quoteBowl` kcal 0, kcal of the first item only                                                                                                                                                                                                                                                                                                                                            | `unit` (domain)                              |
| #14, first review, mutation run                                                                                                | `JWT_SECRET` `.optional()` and `.default()`, a default `DATABASE_URL`, `/readyz` always ok                                                                                                                                                                                                                                                                                                                                                                                                      | `unit` (API)                                 |
| #14, first review, mutation run and SF1                                                                                        | the total CHECK dropped; recipe→ingredient Restrict→Cascade; `users_email_lowercase`, `products_kcal_only_for_sides`, `product_ingredients_portions_range`, `orders_subtotal_vnd_nonneg` dropped; `order_lines_quantity_range` widened; seed: salmon 181, an ingredient removed, re-hash on re-run, `create` instead of upsert, random ids, prod creates the dev accounts, plaintext prod admin, admin email not lower-cased                                                                    | `api` (tier `db`)                            |
| #14, second review                                                                                                             | quantity up to 200, `max_portions` from 0, email CHECK `OR LIKE '%.poke'`, total CHECK `>= subtotal`                                                                                                                                                                                                                                                                                                                                                                                            | `api` (tier `db`)                            |
| #21, first review, B1-B3, S2, S4, S6                                                                                           | v1 defects put back in v2: any order transition, payments back to PENDING, kcal ignores portions, a `JWT_SECRET` fallback, an unvalidated body, no schema passes, a no-op boot check and guard, the audit step made to pass always or commented out, a second Prisma client, `lint` reaching `--fix`, a second data store, a custom-bowl product kind or flag, a Customers table; logout revoking everyone (`db`)                                                                               | `unit`, `api`, `defect-register` (tier `v1`) |
| Decision 13 (2026-12-02), v1 M1                                                                                                | a v1-style spec whose only check is `expect(controller).toBeDefined()`                                                                                                                                                                                                                                                                                                                                                                                                                          | `guards-selftest` (tier `v1`)                |
| #37, first review, SF2                                                                                                         | the `guards-selftest` step that runs the M1 guard deleted                                                                                                                                                                                                                                                                                                                                                                                                                                       | `defect-register` (tier `v1`)                |
| #62, the three reviews: S1, S2 and N1                                                                                          | `npm run lint`, as the CI job runs it, refuses by rule id: `orders` importing `users`, and `src/common` importing a module (`poke/module-boundaries`); `node:fs` in `packages/domain`, and in `packages/contracts` (`poke/pure-imports`). A rule switched off for a case's file, folder or workspace leaves that case uncaught; what no case sees is in `docs/architecture.md`                                                                                                                  | `lint`                                       |
| #65, review N2                                                                                                                 | one case plants a forbidden import in each of #65's ten module folders of `apps/api` and in `src/common`; `npm run lint` must refuse all eleven, so a rule switched off for any one of them leaves it uncaught; a folder added later needs its own case (above)                                                                                                                                                                                                                                 | `lint`                                       |
| #72, review S1                                                                                                                 | a forbidden import planted in `stats`, `chat`, `ai` and `ops`, the module folders added after #65                                                                                                                                                                                                                                                                                                                                                                                               | `lint`                                       |
| #85 and #87, the reviews of the suggestions panel                                                                              | a card's ingredient row (nine breaks of its portions, items, order and language), an item the page does not know drawn on a card, an answer not announced while the panel is closed, and the closed panel's status look, body layout and form                                                                                                                                                                                                                                                   | `unit` (web)                                 |
| #87, first review S1 and re-review X1, X2; #89, review S1                                                                      | the suggestions panel: `refetchOnMount: false` dropped (M6), the press guard released before the re-read (M13), the re-read removed (X1), the re-read skipped while the builder has no list (X2), an empty list counted as knowing every ingredient (#89 S1)                                                                                                                                                                                                                                    | `e2e` (tier `e2e`)                           |
| #88, the three reviews: S6, N4, N9, N12, N16 (T5, T7), N21                                                                     | `infra/deploy.sh`: the restore's `compose` in the terminal's process group, so a second signal stops it (S6); the wait's exit status not mapped to the signal that stopped compose (N12); the traps set after the migration (T7); the signals not ignored once the API is ready (T5); no lock (N4); a secret padded with spaces inside quotes searched untrimmed only (N21); `infra/compose.prod.yml` with no `ip_range` (N9)                                                                   | `deploy-script`                              |
| #100, a bug found after merge                                                                                                  | the page's `lang` set in a `useEffect`, so a cold load with Vietnamese chosen paints the builder's heading under `lang="en"`                                                                                                                                                                                                                                                                                                                                                                    | `e2e` (tier `e2e`)                           |
| #88, the three reviews, and #99's QA review S1: #99's mutants A2 (T4), A4 (N19), A6 (N12), A11 (N20), Q6, Q7 (S1) and Q10 (N4) | `infra/deploy.sh`: `restore_previous` no longer ignores further signals (T4); the tunnel start in the terminal's process group (N19); the migration's, the database start's and the pull's exit status not mapped to the signal that stopped compose (N12, S1); the `cannot resolve` refusal names no command (N20); `.gitignore` no longer ignores `infra/.current` (N4)                                                                                                                       | `deploy-script`                              |
| #91, the three reviews: r1 N3, N5, N6; r2 SF3, N3, N5                                                                          | `infra/restore.sh`: no session check before it writes (SF3), a scratch database left from an earlier run dropped without `--force` (N5), its last report open to an interrupt (N3); `infra/backup.sh`: no wait for the database (N5), an impossible date in a file name stops the backup (N6); `infra/systemd/poke-life-job.sh`: the cleanup waits for no database, a failed job sends no report (r1 N5); the API's error reports follow a redirect (r1 N3)                                     | `deploy-script`, `unit` (API)                |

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
