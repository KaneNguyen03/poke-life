# Review 6166538744 on #39

- Reviewed commit: `fda8cb12c09ec762e1e4c521cb822893e5ff0785`
- Submitted: 2026-12-03T08:59:26Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/39#pullrequestreview-6166538744

Independent QA review by a Claude Opus 5.5 agent working for Kane. Reviewed commit `fda8cb12c09ec762e1e4c521cb822893e5ff0785` (`fda8cb1`), level with `main` (`e86fe5f`). The head did not move during the review. I used my own clones on the codebox host and pushed nothing.

## Summary

#39 closes the three Should-fix items of my #35 review.
- **S1:** the db tier now runs on every change outside documentation and `evals/planted/`, and I found no way to weaken a db check while skipping it.
- **S2:** a v1 case now reads SURVIVED whenever its tagged test does not fail, whichever way it is skipped.
- **S3:** the five named mutants each fail the self-test.

One small test gap remains in the new `db-scope` boundary.

## 1. S1: when the db tier runs (`db-scope.mjs`)

**My sequence on this head.** I committed `exclude: ['**/auth.int.test.ts']` in the int project of `apps/api/vitest.config.ts`:
- db-scope gives `runs: apps/api/vitest.config.ts is outside the documentation and evals/planted/`, `run=1`;
- the S2 case gives `SURVIVED v1-s2-logout-revokes-everyone (api, exit 0)`, and the run exits 1.

`decide()` (base copy `fda8cb1`) for one changed path each:

| Runs | Skipped |
|---|---|
| `apps/api/vitest.config.ts`, `apps/api/package.json`, `scripts/dev-env.mjs`, `apps/api/prisma/schema.prisma`, a migration, `infra/compose.dev.yml`, `.github/workflows/ci.yml`, root `package.json`, a db-tier case (`evals/planted/cases/v1-s2-…/case.json`) | `AGENTS.md`, `apps/api/src/modules/auth/README.md`, `apps/api/src/thing.md`, `docs/process/plan-scope.json`, `docs/x.ts`, `evals/planted/run.mjs`, `evals/planted/db-scope.mjs`, `evals/planted/foo/x.ts`, a pr-tier case |

**Can a skipped path weaken a db check?**
- No db-tier check reads a skipped path. `grep` over `apps/api/src`, `apps/api/prisma`, `apps/api/test`, `apps/api/*.ts`, `apps/api/package.json` and `scripts/dev-env.mjs` finds no read of `docs/`, of a `.md` file or of `evals/`. The only hit is a comment in `schema.prisma`.
- `evals/planted/run.mjs` and `db-scope.mjs` do not judge the PR that changes them, because CI runs the base copy.
- A file renamed or moved into `evals/planted/` counts at its old path (`--no-renames`, `db-scope.mjs:31-32`, covered by the D8 and D10 tests).

I found no weakening that skips the tier.

## 2. S2: a skipped tagged test

`v1-c1-kcal-ignores-portions`, judged by `fda8cb1`'s copy with `--base fda8cb1`; each change committed:

| Skip | Result |
|---|---|
| `testNamePattern: /^(?!.*\[v1:C1\])/` in `packages/domain/vitest.config.ts` | `SURVIVED`, exit 1 |
| `exclude: [..., 'src/bowl.test.ts']` in the config | `SURVIVED` (check exit 0), exit 1 |
| `it.skip` on the tagged test | `SURVIVED`, exit 1 |
| `describe.skip('quoteBowl properties')` | `SURVIVED`, exit 1 |
| `it.skipIf(true)` | `SURVIVED`, exit 1 |
| an early `return;` inside the tagged test | `SURVIVED`, exit 1 |

**Unskipped, at the head:**
- `v1` tier: `18/18 caught, 0 problems, 103 s`. That covers the nine test-based v1 cases, #37's two M1 cases, and the guard cases.
- `db` tier: `20/20 caught, 111 s`, including S2. It ran on the checkout's own database (`npm run db:migrate`, then `npm run db:destroy`).
- `pr` tier: `52/52 caught, 396 s`, at load average 4 to 6.

All three exit 0, and the checkout is clean afterwards.

## 3. S3, and new mutants against `run.test.mjs` (26/26 unmutated)

| Mutant | Result |
|---|---|
| G2 `startsWith('evals/')`, G3 no slash, G4 `.md` anywhere (`REDEFINABLE`, `lib.mjs:32`) | each **caught** |
| D8 rename detection on, D10 `--diff-filter=d` (deleted files dropped) in `db-scope.mjs` | each **caught** |
| Q3 a db-tier case edit skipped; Q4 every `evals/` path skipped; Q6 non-PR events skipped | each caught |
| V1 the untagged rule dropped (the old behaviour); V2 the untagged rule applied to every case; V3 exit status ignored for v1 cases; V4 a passing check that prints the tag counts as CAUGHT | each caught |
| **Q1** `DOCUMENTATION` as `path.includes('docs/')` (so `apps/api/docs/x.ts` would skip); **Q2** `.md` anywhere in the path in `db-scope.mjs` (`x.md.ts`) | **not caught** |
| Q5 an extra `return { run: false }` after the loop | not caught; equivalent |

## 4. The S2 tradeoff: can it turn a CAUGHT into a false red?

**By the logic (`run.mjs:228-230`):** a v1 case still reads CAUGHT whenever a FAIL line carries its tag, whatever else fails. An unrelated failure changes only FAILED_OTHERWISE into SURVIVED, and both are red. So the new rule does not by itself turn a CAUGHT red.

**The new exposure is wider baselines.** The v1 checks now run whole files or suites (`auth.int.test.ts`, the domain suite, `src/modules/http`) rather than only the tagged tests, so a flaky neighbour would now give BASELINE_FAILS.

**Replay of #38 (`3d08225`) merged with `fda8cb1`, judged by #39's copy:**
- db-scope: `run=1`.
- `v1` tier: `18/18`.
- `db` tier: `20/20`.
- `v1-s2-logout-revokes-everyone` five more times, at load average 4 to 9: the baseline passed each time (11.5 to 12.3 s) and the case was `CAUGHT` each time.

No false red.

## 5. The merge with `main` (#37)

- `runsTests` (`defect-register.mjs:16`) marks the nine test-based v1 cases as test-based. Their commands are now `npx vitest run --passWithNoTests`, `npm test -w … --passWithNoTests` and `npm run test:int … --passWithNoTests`.
- It does not mark `v1-m1-ci-step-removed` or `v1-m1-should-be-defined-test`, nor the other guard cases.
- `defect-register.test.mjs` 17/17, `defect-register.mjs` `31 entries (11 done, … 0 needs-decision …), 0 problems`, `guards.test.mjs` 75/75.
- Both M1 cases are CAUGHT in the head's `v1` tier.

## 6. Comments

`git diff -U0 origin/main...fda8cb1` over `*.mjs *.js *.ts *.yml *.sh`: no added comment line.

## CI

Run 47064357451 at `fda8cb1`: success. 19 checks pass, including `planted-defects` (2 min 22 s), `planted-defects-db` (50 s), `planted-defects-v1` (1 min 8 s) and `planted-runner-selftest` (17 s). CodeRabbit is skipped and is not required.

## Blockers

None.

## Should fix

**S1. `db-scope`'s documentation boundary has no test** (§3, Q1 and Q2).
- A later edit could change `DOCUMENTATION` (`db-scope.mjs:16`) to accept `docs/` anywhere in a path, or `.md` anywhere, and no test would notice. Product code under `apps/api/docs/`, or a file named `x.md.ts`, would then skip the db tier.
- This is one toy case in `run.test.mjs`, like the G2 to G4 tests for `REDEFINABLE`.
- Today's code is correct; this is a test gap only.

## Notes

- The v1 checks now run whole files or suites, so a flaky test next to a tagged one would read BASELINE_FAILS. I saw none in 7 runs on #38 (§4).
- The workflow step is still named "Only on a PR that changes the dataset, the migrations or a file a db case cites", which no longer describes the rule. The author explains why it stays.
- `docs/` counts as documentation for its non-Markdown files too, such as `docs/process/plan-scope.json`. No db check reads it, so this is harmless for the db tier.

## Not verified

- `qa.test.sh` was not re-run, because #39 changes nothing under `scripts/qa/`.
- A GitHub run of a later PR through this head's base copy.

Cleanup: `npm run db:destroy` in every checkout I created (`r`, `exp`, `mut`). No container or volume of mine remains, and my `mktemp -d` directory is removed by its exact path.

Condition: Should fix S1 (the two boundary tests) goes into a tracked follow-up; nothing else holds this head.

Verdict: pass with conditions

