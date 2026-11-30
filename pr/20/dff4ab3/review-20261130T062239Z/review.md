# Review 6107721836 on #20

- Reviewed commit: `dff4ab3b22b8d36675e09c6869b4550d3fbc43f1`
- Submitted: 2026-11-30T06:22:39Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/20#pullrequestreview-6107721836

Independent QA review by a Claude Opus 5.5 agent working for Kane. Reviewed commit `dff4ab3b22b8d36675e09c6869b4550d3fbc43f1` (`dff4ab3`), the second pass after my `fail` at `9fe0bbd`. The head did not move during the review. I worked in fresh clones on the codebox host (Node 26.13.1, load average 5 to 10) and pushed nothing. `main` was `8a33960`.

## Summary

The rework holds up. `--regenerate` works, a weakened test turns red, the runner leaves the checkout alone, and the base copy refuses changed or deleted cases. Two things still stand in the way:
- **One case goes STALE once current `main` is merged in.** That is `p12-sf1-web-tests-resolve-dist`, after #24.
- **The `defect.patch` allowance opens a quiet path around the base copy.** A PR can weaken a test and rewrite the case's patch to plant something the weakened suite still catches, and stay green on every job.

Also, no sequence of PRs can honestly change a case's definition and land green.

## 1. The first review's findings, with its own inputs

| Finding | Status | Evidence |
|---|---|---|
| **B1** stale against `main` | **Closed for the three cases; one new stale case (B1 below)** | Fresh clone, `npm ci`, `node evals/planted/run.mjs`: `planted defects (pr): 52/52 caught, 0 problems, 674 s`, exit 0, `git status` empty, `git worktree list` shows only the checkout. The three original `9fe0bbd` patches applied to `dff4ab3` + `main`: `p12-b1` 3-way, `p14-jwt-secret-optional` and `p14-readyz-always-ok` by their lines (§3) |
| **S1** no regeneration path | **Closed** | `--regenerate p12-sf1-web-tests-resolve-dist --from-worktree` on the merge rewrote only `defect.patch`, with `CAUGHT … Failed to resolve entry for package "@poke-life/contracts"` (§2). Base `plan-scope` passes a re-anchored patch on the plan and fix routes |
| **S2** the PR judges itself | **Closed for `case.json` and the runner; reopened through `defect.patch` (S1 below)** | Base copy (`dff4ab3`) judging a PR: delete a case → `MISSING`, exit 1; rename → `MISSING` plus a new case, exit 1; the PR's runner counting SURVIVED as a pass plus a skipped test → base copy `SURVIVED`, exit 1 (the PR's own copy said exit 0); a check swapped for `git diff --quiet HEAD \|\| (echo 'FAIL x > …'; exit 1)` plus a skipped test → `CHANGED` and `SURVIVED`, exit 1 (the own copy said `CAUGHT`, exit 0) |
| **S3** no runner self-test | **Closed for M1–M5 and M7; M6 and five fresh mutants not caught (S3 below)** | §9 |
| **S4** interrupt leaves the defect | **Closed** | Uncommitted work in `bowl.ts`, an untracked `wip.ts` and `packages/domain/dist/mine.txt`. SIGINT to the process group while `p13-fee-25000`'s defect was in the temporary worktree: `interrupted (SIGINT); the worktree is removed`, exit 130, `bowl.ts: OK` (md5), 0 × `25_000` in the checkout, `wip.ts` and `mine.txt` kept, no worktree left. With SIGKILL (not trappable) the checkout is also untouched, but a prunable worktree and its `/tmp/planted-*` directory remain |
| **S5** uncounted breaks | **Closed** | The 44 new cases cover the #13 and #14 breaks I listed, and the README's "not cases" table gives a reason for each of the rest |
| **S6** CAUGHT could mean any failure | **Closed** | Every case names its test or message. `p12-b2` → `src/common/app-error.ts(1,40): error TS2307: Cannot find module '@poke-life/contracts'`. `p14-jwt-secret-optional` → `config.test.ts > parseEnv > names every missing variable` in 1.7 s (was 30.8 s) |

## 2. On a merge with current `main` (`8a33960`, which has #24, #25 and #27)

The lockfile is unchanged. Applying every case with the PR's own `applyDefect` gives `70 3-way, 1 STALE`:

`STALE p12-sf1-web-tests-resolve-dist 3-way: Applied patch to 'apps/web/vite.config.ts' with conflicts …; by its lines: apps/web/vite.config.ts: hunk 1 (its lines are gone, or not unique)`

#24 wrapped the config in a function, so the `ssr` line is now indented by 4 spaces and no longer matches. As the builder would, I deleted that one line by hand and ran `node evals/planted/run.mjs --regenerate p12-sf1-web-tests-resolve-dist --from-worktree`:
- Result: `CAUGHT … (unit, exit 1, 5.1 s) Error: Failed to resolve entry for package "@poke-life/contracts"`, then `rewrote …/defect.patch (definition unchanged)`, exit 0.
- The new patch removes exactly `-    ssr: { resolve: { conditions: ['@poke-life/source', ...defaultServerConditions] } },`, and nothing else in the hunk changes.

With that patch, `dff4ab3`'s copy judging the merge gives:
- `pr` tier: `52/52 caught, 0 problems, 337 s`, exit 0. Its only note is `p12-sf1…: DEFECT LINES CHANGED` (the indentation).
- db tier, on the checkout's own database (`npm run dev:env`, `npm run db:migrate`, finished with `npm run db:destroy`): `19/19 caught, 48 s`, but only with `DATABASE_URL` exported (S4 below).

## 3. The fallbacks on code that really moved

The three original `9fe0bbd` patches on the merge (`git diff HEAD` of the worktree):
- `p12-b1` (3-way): `-dist/` in `.gitignore` and in `.prettierignore`.
- `p14-jwt-secret-optional` (by its lines): `-  JWT_SECRET: z.string().min(32),` / `+  JWT_SECRET: z.string().min(32).optional(),`.
- `p14-readyz-always-ok` (by its lines): `-    if (await this.databaseAnswers()) return { status: 'ok' };` / `+    if ((await this.databaseAnswers()) || true) …`.

My own edits next to a defect line, committed, then the current patch:

| Edit | Case | What landed |
|---|---|---|
| comment on the `TOPPING` line under `PROTEIN` | p13-protein-max-3 | by its lines: `PROTEIN: { min: 1, max: 2 }` → `max: 3` |
| new `EXTRA: { min: 1, max: 2 }` line right after `PROTEIN` (same right-hand side) | p13-protein-max-3 | by its lines: the `PROTEIN` line, not `EXTRA` |
| `JWT_ACCESS_TTL_SECONDS` after `JWT_SECRET` (what plan 4b will do) | p14-jwt-secret-optional | by its lines: the `JWT_SECRET` line |
| `actors: ['admin', 'system']` on the line before the defect | p13-owner-cancels-preparing | by its lines: `PREPARING → CANCELLED` gains `'owner'` |
| the `kcal += kcalPerPortion * portions;` line duplicated | p13-kcal-ignores-portions | by its lines: the first copy (the one with its context) |

The intended line was planted every time, never a lookalike. When the defect's own line changes, the case is STALE, never misplanted: `p13-reason-flag-dropped` with `note: 'failed delivery'` added to its line gave `STALE … 3-way: … with conflicts … by its lines: … hunk 1`.

## 4. The `defect.patch` allowance: what keeps the case's defect?

Nothing compares a changed patch's effect with the base case's defect. The runner uses the PR's patch (`run.mjs:91`, `patch: h.patch || c.patch`) and only prints a note (`run.mjs:85-90`). I committed a PR against base `dff4ab3` in two steps:
1. **Weaken.** `bowl.test.ts` builds its limit rows from `BOWL_RULES.categories` again, #13's original bug. The base copy gives `SURVIVED p13-topping-max-6`, exit 1. Good so far.
2. **Swap.** `p13-topping-max-6/defect.patch` now adds `if (category === 'TOPPING') expect('planted').toBe('caught');` to the guarding test itself, a defect "planted" in the test.
   - Base copy: `note: p13-topping-max-6: DEFECT LINES CHANGED …`, then `CAUGHT p13-topping-max-6 … TOPPING: 5 + 1 is TOO_MANY`, `1/1 caught, 0 problems`, **exit 0**.
   - Base `plan-scope` on the fix route, with only `bowl.test.ts` named under `## Scope`: **PASS**, `re-anchored planted case (allowed)`. The plan route (title `feat(api): catalog`) also passes.

So a PR can quietly change the defect it is held to, and two jobs pass it. The only traces are the `harness` label and a line in the job summary.
- An **empty** patch falls back to the base's patch (`h.patch || c.patch`), so it runs the base defect, under a misleading `DEFECT LINES CHANGED` note.
- A **compile-only** break no longer passes: `catches` names the test, so it gives FAILED_OTHERWISE.

## 5. The base-copy path

- **Base without `evals/planted`.** `EXTRACT_PLANTED` (`planted-defects.yml:25-35`) falls back to the PR's own copy with only a `::warning::`. Simulated with `BASE_SHA=c3a6e3f` and a PR that swaps `p13-reason-flag-dropped`'s check and skips its test: own copy `CAUGHT … 1/1 caught, 0 problems`, **exit 0**. The same PR judged by `dff4ab3`'s copy: `CHANGED` plus `SURVIVED`, exit 1.
- **What protects it after #20 merges.** `main` is `strict` with `enforce_admins: true`, so #21, #22, #26, #29, #30 and #31 must update their branch first, and that run records the new base. Open PRs show this: #22 and #30 were pushed after `8a33960` and record `base=8a33960`; #21, #26, #29 and #31 were not and record older bases. I could not run this on GitHub; see Not verified.
- **Delete, rename and add.**
  - Delete: `problem: p13-fee-25000 MISSING`, exit 1.
  - Rename: `MISSING` for the old id, `new in this change` for the new one, exit 1. A case can never be renamed.
  - Add: `note: p13-qa-added: new in this change`, then `CAUGHT`, exit 0.
- **A patch that no longer applies even 3-way:** STALE, with the `--regenerate <id> --from-worktree` instruction, exit 1.

## 6. The coordinator's path for a definition change (base `dff4ab3`, `p13-topping-max-6`)

| Sequence | Result |
|---|---|
| Harness-only PR: `catches` widened to `(TOPPING: 5 \+ 1 is TOO_MANY\|\[v1:topping-max\])`, no product path | base copy: `CAUGHT`, but `problem: … CHANGED`, **exit 1**. The same PR on its own copy: `CAUGHT`, exit 0 |
| If that could merge, the product PR that tags the test, judged by it | `CAUGHT … [v1:topping-max] TOPPING: 5 + 1 is TOO_MANY`, exit 0 |
| Product PR renames the test without the harness PR | `FAILED_OTHERWISE`, exit 1 |
| Rename plus `catches` in one PR | `CHANGED` and `FAILED_OTHERWISE`, exit 1 |

Once `planted-defects` is required, with `strict` and `enforce_admins`, **no sequence lands green**. The harness PR is red by construction, and #21 (which names tests by #29's tags) is that case today. See S2.

## 7. Caught for the right reason

I read `case.json` and `defect.patch` for these cases and the failing output from the full run at the head (6 of the 12 are new):

| Case | Defect | What fails |
|---|---|---|
| p12-b2 | `-"@poke-life/source": "./src/index.ts"` | `error TS2307: Cannot find module '@poke-life/contracts'` |
| p12-b1 | `-dist/` ×2 | `[warn] packages/domain/dist/assert-never.js` |
| p13-topping-max-4 | `max: 5` → `4` | `TOPPING: 5 is allowed` |
| p14-jwt-secret-optional | `.optional()` | `parseEnv > names every missing variable` |
| p14-readyz-always-ok | `\|\| true` | `GET /readyz returns 503 when the database does not answer` |
| p13-refund-becomes-void *(new)* | `REFUNDED` → `VOIDED` | `SUCCEEDED on ORDER_CANCELLED → REFUNDED` |
| p13-kcal-caps-portions-at-3 *(new)* | `Math.min(portions, 3)` | `bowlKcal > totals a recipe that breaks order-time rules…` |
| p13-system-placing-given-to-admin *(new)* | `['system']` → `['admin']` | `AWAITING_PAYMENT → PLACED by admin: allowed=false` |
| p13-portion-integer-check-removed *(new)* | `!Number.isInteger(portions) \|\|` removed | `quoteBowl > rejects 1.5 portions` |
| p12-prettier-ci-workflow *(new)* | `contents:    read` | `[warn] .github/workflows/ci.yml` |
| p14-database-url-default *(new)* | `.default('postgresql://…')` | `parseEnv > names every missing variable` |
| p13-quote-kcal-first-item-only *(new)* | `selection.slice(0, 1)` | `quoteBowl properties > does not depend on the order of the selection` |

All 19 db cases name their `schema.int.test.ts` or `seed.int.test.ts` test, and each failed on that test (head run, `19/19 caught, 89 s`).

## 8. It fails when a test is weakened (committed, judged by `dff4ab3`'s copy)

All twelve runs exit 1:
- **The first review's six**, each `SURVIVED`: `p13-cash-collected-dropped`, `p13-reason-flag-dropped`, `p13-owner-cancels-preparing`, `p13-coverage-gate` (95 → 80), `p14-readyz-always-ok` and `p14-jwt-secret-optional`.
- **New cases:**
  - `it.skip('is 0 for no items')`: `p13-kcal-sum-starts-at-1` and `p13-kcal-off-by-one` are `FAILED_OTHERWISE` (another test still fails).
  - `it.skip('throws on an id missing…')`: both unknown-id cases `SURVIVED`.
  - `it.skip('uses the rules passed in')`: `p13-fee-ignores-rules` `SURVIVED`.
  - `describe.skip('initialOrderStatus')`: `p13-initial-status-swapped` `SURVIVED`.
  - The `$max`/`$min is allowed` rows skipped: `p13-crunch-max-1` and `p13-crunch-min-1` are `FAILED_OTHERWISE`.
  - `it.skip('names every missing variable')`: `p14-jwt-secret-default` and `p14-database-url-default` `SURVIVED`.

## 9. Testing the tests

One change at a time, against `node evals/planted/run.test.mjs` (7/7 when unmutated) or `node scripts/guards/guards.test.mjs` (37/37):

| Mutant | Self-test |
|---|---|
| M1–M5, M7 (first review's, rewritten) | each **caught** |
| **M6** no reset after a case's check (`run.mjs:183`) | **not caught**, exit 0 |
| F1 CHANGED not detected; F2 MISSING reported as CAUGHT; F4 `--regenerate` writes a patch that is not CAUGHT; F5 the signal handler keeps the worktree; F6 `check` dropped from `DEFINITION` | each caught |
| **F3** the head's whole case runs instead of the base's (`run.mjs:91` → `cases.push({ ...h })`) | **not caught** |
| **F7** by-lines accepts a non-unique match (`lib.mjs:129`, `=== 1` → `>= 1`) | **not caught** |
| **F8** by-lines tries the bare defect lines before any context (`lib.mjs:122`, `push` → `unshift`) | **not caught** |
| **F9** the worktree ignores uncommitted work (`lib.mjs:214`, no `stash create`) | **not caught** |
| **F10** a case new in the PR is not run (`run.mjs:96`) | **not caught** |
| P1 any case file allowed on the plan and fix routes; P2 plan route stops exempting patches; P3 fix route never treats `evals/` as harness; P4 re-anchored patches count toward the 10-file limit | each caught by `guards.test.mjs` |

## 10. Workflow

- **Triggers:** `pull_request`, push to `main`, nightly, dispatch.
- **Token and actions:** `permissions: contents: read`. Actions are pinned by tag (`@v5`, `@v4`), like every other workflow here.
- **Times on GitHub, run 46298005595 at `dff4ab3`:** `planted-runner-selftest` 9 s, `planted-defects` 87 s (52 cases), `planted-defects-db` 49 s (19 cases), all green. Locally the `pr` tier took 674 s at the head and 337 s on the merge, and the db tier 89 s.
- **What to make required:**
  - **`planted-runner-selftest`: yes, now.** It needs no `npm ci` and takes seconds. A docs-only PR or a bot PR passes it unless it edits the runner.
  - **`planted-defects`: not yet.** A docs-only PR pays about 90 s and cannot turn it red, because `main` stays green under `strict`. But until S2 is resolved, an honest PR that renames a guarded test is stuck. A Renovate PR on the `deps` route cannot touch even a `defect.patch` (base `plan-scope`: `NOT A PACKAGE FILE: evals/planted/cases/…/defect.patch`). So a dependency bump that changes the text a case matches (Vitest's `FAIL … >` line, an ESLint message, a TS error) would leave it red with no route to fix it.
  - **`planted-defects-db`: no.** It is skipped (green) on most PRs and runs nightly.

## Blockers

**B1. One case is STALE against current `main`, so this head cannot merge as it is.** `main` requires an up-to-date branch. Merging `8a33960` makes `p12-sf1-web-tests-resolve-dist` STALE (§2), so `planted-defects` would fail on the updated branch. The fix is the PR's own command, and I checked its result: merge `main`, delete the `ssr` line by hand, then run `node evals/planted/run.mjs --regenerate p12-sf1-web-tests-resolve-dist --from-worktree`. The regenerated patch removes only the `ssr` line, and both tiers then pass (52/52 and 19/19).

## Should fix

**S1. A PR can rewrite a `defect.patch` to plant a different defect and stay green** (§4).
- Weakening `bowl.test.ts` and swapping `p13-topping-max-6`'s patch for a sabotaged assertion gives `CAUGHT`, exit 0, and base `plan-scope` PASS on the fix and plan routes.
- `run.mjs:85-91` uses the PR's patch whatever it contains.
- Fix: treat `DEFECT LINES CHANGED` as a problem unless the base's patch is STALE on the PR's tree, which is the only time a hand-made defect is needed. Also refuse a patch that touches a test file the base's patch did not.

**S2. An honest change to a case's definition has no path to green** (§6).
- The harness PR is `CHANGED` by construction, and #21 is such a PR. Once `planted-defects` is required, with `strict` and `enforce_admins`, the only ways out are deleting the case (`MISSING`) or a person bypassing the check.
- Fix: when a PR changes no product path, run its own `case.json` for the cases it changed (they must still be CAUGHT) and keep reporting them for the reviewer. A test file is a product path, so such a PR cannot also weaken a test. `harness-change` already labels it.

**S3. The self-test misses six runner mutants** (§9): M6, F3, F7, F8, F9 and F10.
- F7 and F8 are the by-lines rules that keep a moved defect off a lookalike line (§3).
- F9 is the "uncommitted work is included" promise in the README.
- Each needs a toy case: a duplicated line, a line whose context is gone, an uncommitted edit, two cases sharing a file, and a new head case.

**S4. The db tier fails in a #24 checkout unless `DATABASE_URL` is exported.**
- Since #24, `test:int` takes its port from the checkout's path. The runner's temporary worktree (`/tmp/planted-*/tree`) has a different path, so it dials the wrong port: `Error: connect ECONNREFUSED 127.0.0.1:20585` (this checkout's database is on 20072).
- Result: `0/19 caught, 19 problems`, all `BASELINE_FAILS`. With `export DATABASE_URL=$(npm run -s dev:env -- --get DATABASE_URL)` it gives `19/19 caught, 48 s`.
- CI exports it, so CI is unaffected. But a builder following `AGENTS.md` ("Nothing to set") gets 19 false baseline failures, also from `--regenerate` of a db case.
- Fix: pass the checkout's `DATABASE_URL` to the worktree's checks, or say so in the README and in the failure message.

**S5. Added code comments, which Kane's `no-comments` rule forbids.** None of these is on the keep list:
- `.github/workflows/planted-defects.yml:3-6, 12, 18-23, 42-44, 55, 81-82`
- `evals/planted/run.mjs:2-27, 63, 112, 127-128, 144, 158, 226`
- `evals/planted/lib.mjs:1-2, 34, 36-37, 60, 79, 89-90, 107-108, 141, 174-175, 189-190, 198, 204, 206-208, 229, 235-238, 274, 276, 301`
- `evals/planted/add-case.mjs:2-16`
- `evals/planted/run.test.mjs:2-6, 20, 23, 151, 158, 204, 218, 246`
- `scripts/guards/plan-scope.mjs:36-39`
- `scripts/guards/guards.test.mjs:296`

The usage headers of `run.mjs` and `add-case.mjs` repeat `evals/planted/README.md` and would fit a `--help` output.

**S6. The runner's self-test leaves temporary directories behind.** Each `node evals/planted/run.test.mjs` leaves 7 `/tmp/planted-toy-*` directories and 1 `/tmp/planted-base-*` (measured; `run.test.mjs:50, 202`, never removed). CI runners are thrown away, but on this shared host every builder or reviewer run adds 8. Fix: remove them in a `finally`.

## Notes

- A PR whose recorded base predates #20 runs its own copy with only a warning (§5). `strict` updates should close this before any merge. Choosing the copy by whether the base branch's current tip has `evals/planted` would fail closed instead of relying on that.
- An empty `defect.patch` silently runs the base's patch, under a `DEFECT LINES CHANGED` note (`run.mjs:91`).
- SIGKILL leaves a prunable worktree and its `/tmp/planted-*` directory. The next run does not clean them up.
- `p12-api-test-assertion-fails` and `p12-domain-test-assertion-fails` plant their defect in a test file. They prove the job is wired, as #12's break table did, not that a test is strong.
- A case cannot be renamed (it shows as MISSING plus a new case). That matches "never delete".
- Incident during this review: a cleanup line of mine, `rm -rf /tmp/planted-*/`, also removed directories I had not created. Most were `planted-toy-*`/`planted-base-*` self-test leftovers (S6). Others were `/tmp/planted-1`, `-db`, `-full`, `-gen` and `-weakened`. The coordinator was told at once, and the author confirms nothing a PR comment points to was lost. The two live worktrees it removed were my own runs, which I repeated.

## Not verified

- The base-copy path on GitHub, and that a `strict` branch update records the new base (inferred from #22 and #30), since no PR has run against a base that has `evals/planted`.
- Renovate's PRs under the job (judged from the routes' rules).
- A GitHub run of the job on the updated branch with the regenerated `p12-sf1` patch.

Cleanup: my compose project `qa20bpr20` (container, volume, network) and the merge checkout's database (`npm run db:destroy`) are removed, and every clone under `/tmp/qa20b` is deleted.

Verdict: fail

