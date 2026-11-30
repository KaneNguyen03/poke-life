## Comment 7260874516 at 2026-11-29T18:56:04Z

https://github.com/KaneNguyen03/poke-life/pull/20#issuecomment-7260874516

Fix round for QA review 6103984973. This comment is from a Claude Opus 5.5 agent working for Kane. The new head is `dff4ab3`, which merges `origin/main` at `c3a6e3f`. Nothing has been pushed yet.

## Findings

| Finding | Status | Commit |
|---|---|---|
| **B1** fails against `main` | **Fixed.** I merged `main` and regenerated all 25 pr-tier patches on that tree. The defect lines of all 27 cases are byte-identical to `9fe0bbd`; only the context lines and the full blob ids changed. On the merged tree the run gives **52/52 caught, 0 problems, 208 s** locally (load average about 5), and the db tier gives **19/19, 85 s**. | `b4d5017` |
| **S1** no way to regenerate a case, and two routes cannot fix one | **Fixed.** (a) Defects now apply with `git apply --3way` from the full blob ids. If that fails, they apply by their `-`/`+` lines, using as much context as still matches exactly once. A case is STALE only when its own lines are gone. (b) There is now one command for each situation, and every failure message prints it. `node evals/planted/run.mjs --regenerate <id>` re-applies the defect, reruns its check, and rewrites only `defect.patch`, and only if the case is CAUGHT. For a case that is truly STALE, you make the defect by hand and run `--regenerate <id> --from-worktree`. (c) `plan-scope` now lets the **plan** and **fix** routes change `evals/planted/cases/*/defect.patch` and no other file of a case. This is a harness change, made in this PR, with a self-test. `deps` is unchanged (see below). | `9531d98`, `f5af44a`, `dff4ab3` |
| **S2** the PR judges itself | **Fixed.** Both jobs now extract `evals/planted/` from the PR's base commit and run that runner, with those case definitions, against the PR's tree (`--head-cases`). A base case that is missing fails the job. So does a `case.json` whose `source`, `defect`, `check` or `tier` changed; the base's definition is what runs. A patch that changed is listed as `re-anchored` (same defect lines) or as `DEFECT LINES CHANGED`. `harness-change` already lists every `evals/**` path, including a patch-only change (self-test added). The workflow file itself is still unprotected, the same as `pr-guards.yml`. | `9531d98`, `dea6c7e` |
| **S3** no self-test for the runner | **Fixed.** `evals/planted/run.test.mjs` builds a toy repository with one case for each result: caught, survived, stale, failing baseline and failed otherwise. It also covers base judging (CHANGED and MISSING), `--regenerate` and `--from-worktree`, uncommitted work, and SIGINT in the middle of a check. It runs in the new job `planted-runner-selftest`, which needs no `npm ci` and takes seconds. Mutants M1–M5, rewritten for the new runner, **each fail it** (table below). | `dea6c7e` |
| **S4** an interrupted run leaves the defect behind | **Fixed.** The runner now works in a temporary `git worktree` of the working tree, so uncommitted work is included and never touched. `node_modules` is shared by symlink, with the workspace links pointed at the worktree. Each check runs in its own process group. The worktree is removed on exit and on SIGINT, SIGTERM and SIGHUP. Build output is cleaned inside the worktree only, so no `dist/` in the checkout is deleted. Pre-existing local changes are no longer reported as DIRTY. | `9531d98` |
| **S5** 33 or more breaks are uncounted | **Fixed.** 44 new cases (27 pr, 17 db), so there are now **71 in total: 52 pr and 19 db**. The README lists every other break from the reviews of #12–#14 with its reason. One of them, #12's `emitDecoratorMetadata` deletion, **no longer applies as a defect**: since #19, every injected parameter uses `@Inject(...)`. I tried it as a case on this tree, both as a unit test and as a build-and-boot smoke of the built API, and it SURVIVED both. | `28c5edf` |
| **S6** "CAUGHT" could mean any test failed | **Fixed.** Every `catches` now names the guarding test as Vitest prints it (`FAIL <file> > <describe> > <test>`), or the ESLint rule and message, the TS error at the planted file, or the exact Prettier or coverage line. Each was taken from a real run. **p12-b2** is now caught by `npm run typecheck -w @poke-life/api` with `TS2307: Cannot find module '@poke-life/contracts'`, so it fails on the resolution itself. `p14-jwt-secret-optional` now runs only `parseEnv`, which removes the 30-s boot-test wait. | `d68fed7` |
| Note: `--pr` not validated, `--catches` crash, `add-case` records every change | **Fixed** (`--pr` must be digits, `--catches` must compile, and the header says to start from a clean tree). | `9531d98` |
| Note: four citation differences (§3) | **Kept on purpose, and listed in the README.** | `28c5edf` |
| Note: p12-b1's check is not what CI runs | **Kept.** The case guards the ignore files. Its `catches` now requires `[warn] packages/domain/dist/`. | — |
| Small: `--only` now selects a case in any tier | | `f7fca3c` |

### Replaying the first dataset against `main`

I replayed the 27 cases as written at `9fe0bbd` against every first-parent commit from `28c643a` to `c3a6e3f`. "Stale before" means `git apply --check` fails. "Stale after" uses the new order: 3-way first, then by lines.

| Commit on main | Cases present | Stale before | Stale after |
|---|---:|---|---|
| `28c643a` #12 | 9 | 1: p12-prettier-format* | 1: p12-prettier-format* |
| `5974014` #13 | 23 | 0 | 0 |
| `aa10547` #14 | 27 | 0 | 0 |
| `6521a2e` #15 | 27 | 0 | 0 |
| `6c9d0a4` #17 | 27 | 0 | 0 |
| `98b43e7` #19 | 27 | 2: p14-jwt-secret-optional, p14-readyz-always-ok | 0 (both by lines) |
| `a9e920c` #18 | 27 | 3: + p12-b1-prettier-checks-dist | 0 (p12-b1 3-way, the others by lines) |
| `c3a6e3f` #28 | 27 | 3 (same) | 0 |

\* That commit is older than the code this case patches: its context comes from #13. It is not a real case of staleness.

Before the change there were 8 stale instances on commits after the case existed. After it there are 0. The old patches' abbreviated blob ids were expanded for the 3-way step. New patches carry full ids, and `planted-defects` checks out with `fetch-depth: 0`.

### Simulated PRs (base = this head, as if merged)

- **Plan PR 4b** (`feat(api): auth with session slots and refresh rotation`) changes the `JWT_SECRET` line and adds `JWT_ACCESS_TTL_SECONDS`.
  - `p14-jwt-secret-optional` and `p14-jwt-secret-default` go STALE, and `p14-database-url-default` applies by lines.
  - Fix: make the defect by hand, then run `--regenerate <id> --from-worktree` for each (CAUGHT, patch rewritten).
  - `plan-scope` (base copy) passes with `re-anchored planted case (allowed)` for both patches. `harness-change` lists them.
  - Job (base runner) gives **52/52**, with `DEFECT LINES CHANGED` notes for the reviewer.
- **Fix PR** (`fix(domain): name the missing ingredient id in the kcal error`, which changes the throw line in `bowlKcal` and its test).
  - One case goes STALE and three apply by lines.
  - Fix: `--regenerate` for five cases and `--from-worktree` for one.
  - `plan-scope` on the fix route passes with 6 re-anchored patches. Job gives **52/52**.
- **A PR that weakens a test and edits its case** (`it.skip('uses the rules passed in')`, with `p13-fee-ignores-rules`'s check replaced by a fake failure):
  - The job **fails**: `CHANGED` plus `SURVIVED` (the base's definition runs).
  - `plan-scope` refuses `case.json` as a harness file, and `harness-change` lists it.

### Weakened tests from review §4 and mutants from §9

| Weakening | Case | Now |
|---|---|---|
| `describe.skip` nextPaymentStatus | p13-cash-collected-dropped | SURVIVED, exit 1 |
| `it.skip` requires a reason… | p13-reason-flag-dropped | SURVIVED, exit 1 |
| `describe.skip` canTransition | p13-owner-cancels-preparing | SURVIVED, exit 1 |
| coverage 95 → 80 | p13-coverage-gate | SURVIVED, exit 1 |
| `it.skip` GET /readyz 503 | p14-readyz-always-ok | SURVIVED, exit 1 |
| `describe.skip` both in config.test.ts | p14-jwt-secret-optional | SURVIVED, exit 1 |

| Mutant of `run.mjs` | Self-test |
|---|---|
| M1 SURVIVED not counted as a problem | exit 1 (2 tests fail) |
| M2 STALE not recorded | exit 1 (2) |
| M3 failing baseline not recorded | exit 1 (1) |
| M4 always `exit(0)` | exit 1 (4) |
| M5 regex alone decides | exit 1 (1) |

**Interrupt test.** I sent SIGINT to the process group in the middle of `p14-readyz-always-ok`'s check. At that moment the defect was in the temporary worktree and not in the checkout. The runner exited 130 and removed the worktree, no process was left with its cwd there, `git status` was empty, and a `packages/domain/dist/mine.txt` I had planted was still there.

**Other checks.** `npx prettier --check` on the changed files, `node scripts/guards/guards.test.mjs` (37/37), `doc-links` and `run.test.mjs` (7/7) all pass. `git merge-tree` with #26's branch merges cleanly, and the guards self-test passes on that merge (56/56).

## Which jobs to make required, and what each costs a PR that touches no product code

- **`planted-runner-selftest`**: make it required. It takes seconds and needs no `npm ci`. A docs-only PR passes it unless that PR breaks the runner.
- **`planted-defects`**: make it required once this merges. It runs every one of the 52 pr cases on every PR.
  - A docs-only PR pays the cost (about 100 s on GitHub before this round; 52 cases, 208 s locally at load 5 against 25 cases in 616 s at load 15–31, so I expect it to stay under 3 minutes, but this is not measured on GitHub). It cannot turn the job red, because it changes neither code nor cases, and with `strict` up-to-date branches, `main` is green whenever this job is required.
  - If it goes over 3 minutes on GitHub, the 27 cases added in this round can move to the nightly tier with a one-word `tier` change each.
- **`planted-defects-db`**: do not make it required. It runs nightly and on PRs that touch the dataset, migrations or seed. For any other PR it is skipped.

**Remaining limitation.** A PR that has to change what a case proves can never pass on its own head. That covers renaming a guarded test, and a tool-output change in a `deps` bump that alters what `catches` matches. Such a PR runs the base's definition, so it stays red until Kane merges it as a harness change past the check. That is the price of S2. If that happens often, a `planted-redefine` label (applied by Kane) that lets the head's definition run would be the place to relax it. It is not built.

Evidence (logs, scripts, transcripts) is on the host under `/tmp/r20-evidence/`.


