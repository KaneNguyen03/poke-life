# Review 6152743338 on #35

- Reviewed commit: `1b79acc8994449f75719355f185914a1e4817fad`
- Submitted: 2026-12-02T14:27:44Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/35#pullrequestreview-6152743338

Independent QA review by a Claude Opus 5.5 agent working for Kane. Reviewed commit `1b79acc8994449f75719355f185914a1e4817fad` (`1b79acc`), level with `main` (`8d4f069`). The head did not move during the review. I used my own clones on the codebox host and pushed nothing.

## Summary

#35 closes what it says it closes:
- My #20 S1 sequence is now refused. Renames into `evals/planted/` and to `.md` still count at their old path.
- The tag-based v1 cases survive renames.
- The exit-code change is clean.
- The honest redefinition path still works.
- Replayed with #35's copy, the open PRs #36 and #38 show no false red.

Two gaps remain in what the dataset notices, both shown end to end below. Neither is a false red, so I recommend making `planted-defects` required.

## 1. #20 S1, and attacks on the new rule (`run.mjs:71`, `REDEFINABLE`)

Each row is a commit on `1b79acc`, judged by `1b79acc`'s copy (`node <base>/evals/planted/run.mjs --root . --head-cases evals/planted/cases --base 1b79acc`):

| Sequence | Result |
|---|---|
| R1 (my B1): `.prettierignore` ignores `packages/domain/src/index.ts`; `p12-prettier-format` redefined to plant in `bowl.ts` | `CHANGED … definition fields …` and `SURVIVED`, **exit 1** |
| R2 (honest): the same redefinition plus a line in `evals/planted/README.md` | `REDEFINED p12-prettier-format …`, `CAUGHT`, exit 0 |
| R3: a product file `git mv`'d into `evals/planted/`, plus the redefinition | diff lists `packages/domain/src/assert-never.ts`, so `CHANGED`, exit 1 |
| R4: a file under `evals/planted/` moved out to `packages/domain/src/README.ts`, plus the redefinition | `CHANGED`, exit 1 |
| R5: a product `.ts` renamed to `.md`, plus the redefinition | the old `.ts` path is listed, so `CHANGED`, exit 1 |
| R6: no `--base` | `CHANGED`, exit 1 |

**Markdown and non-case files under `evals/planted/`:**
- No planted case's check reads a Markdown file. The case checks are lint, typecheck, test, build and `v1-checks.mjs`, and none reads a `.md`.
- `run.mjs`, `lib.mjs` and `db-scope.mjs` under `evals/planted/` do not judge the PR that changes them, because CI runs the base copy (`planted-defects.yml:28`, and the base `db-scope.mjs` when it exists).
- `AGENTS.md` or a skill's `SKILL.md` can ride along with a redefinition. That changes instructions, not a check (Note).
- I found no green weakening.

## 2. Mutants against `run.test.mjs` (23/23 unmutated)

| Mutant | Result |
|---|---|
| N8 rename detection on in the gate; G1 any path redefinable; G5 Markdown not allowed; G6 no `--base` still redefines; G7 the other paths ignored | each **caught** |
| N7, N14 | no longer applicable: the gate does not read `productPaths` |
| **G2** `startsWith('evals/')` (any `evals/` folder); **G3** `startsWith('evals/planted')` with no slash (`evals/plantedX/`); **G4** `.md` anywhere in the path (`README.md/x.ts`, `x.md.ts`) | **not caught**: the boundary of `REDEFINABLE` has no test |
| G8 two-dot diff; G9 case-insensitive `.md` | not caught; equivalent in CI, where `HEAD` is the merge commit |
| db-scope: D1 ALWAYS dropped; D2 db cases ignored; D3 patch paths not cited; D4 command paths not cited; D5 `-w` ignored; D7 non-PR events skipped | each caught |
| **D6** `under()` exact match only; **D8** rename detection on in `db-scope.mjs:111`; **D10** a deleted patch file (`f.from`) not cited | **not caught** |
| D9 `-t` value read as a path | not caught; equivalent for today's cases |

## 3. db-scope: which PRs must run the db tier

`decide()` on single-file changes, with today's cases:

| Changed file | db-scope |
|---|---|
| `apps/api/src/modules/auth/auth.int.test.ts`, `auth.service.ts` | runs (cited) |
| `apps/api/vitest.config.ts`, `apps/api/package.json`, `scripts/dev-env.mjs` | **skipped** |
| `apps/api/src/modules/auth/auth.controller.ts`, `clock.ts`, `apps/api/src/app.setup.ts`, `packages/contracts/src/auth.ts` | skipped |

The S2 case's check is `npm run test:int -w @poke-life/api -- src/modules/auth/auth.int.test.ts -t '\[v1:S2\]'`. That goes through `apps/api/package.json` (`test:int`), then `scripts/dev-env.mjs`, then `apps/api/vitest.config.ts`. None of the three is cited (`db-scope.mjs:47-71` returns only the named test path).

End to end, I committed one change: `exclude: ['**/auth.int.test.ts']` in the int project of `apps/api/vitest.config.ts`.
- db-scope (base copy): `skipped: no changed file is cited by a db-tier case`, `run=0`.
- The `api` job's command (`npm run test:int -w @poke-life/api`) on this tree: exit 0, `Test Files 15 passed`, `Tests 139 passed`. The S2 test silently drops out.
- The db tier it skipped: `BASELINE_FAILS v1-s2-logout-revokes-everyone`, exit 1.

So that PR merges green, and only the nightly run shows red. Renamed and deleted cited files run the tier today, because `--no-renames` lists the old path. D8 and D10 above show this is untested.

**Workflow.** `planted-defects.yml` now extracts the base copy before the scope step and runs the base's `db-scope.mjs` when it has one (`planted-defects.yml:126-138`). A PR can still edit the workflow file itself, as `scripts/guards/README.md` already says.

## 4. #21 SF1 to SF3

| Sequence (judged by `1b79acc`'s copy) | Result |
|---|---|
| Every tagged title reworded, tags kept (C1, both D5 describes, S5) | `4/4 caught`, exit 0, for example `FAIL src/order-status.test.ts > order transitions by actor [v1:D5] > …` |
| `describe.skip` on the D5 order describe | `SURVIVED v1-d5-any-order-transition`, exit 1. The payment D5 case is still CAUGHT |
| The `[v1:C1]` tag removed, assertions kept | `SURVIVED`, exit 1 |

**SF3:** the README's split matches `plan-scope`, which I ran from the base copy:
- `fix(api)` tagging a test: PASS.
- The same `fix` PR adding the case's `case.json`: FAIL, `HARNESS FILE: evals/planted/cases/v1-s7-x/case.json`.
- A `test(evals)` PR adding the case: PASS, `Route: none needed`.

S6, S7 and M4 in `docs/quality/v1-defects.md` follow that split. The register reports `31 entries … 0 problems`, with the expected `::notice::` that M4 still has no planted case.

## 5. The Docker stub (`scratch.test.sh`, 72/72 unmutated)

I could not reuse my 25 mutants from #22's review, so I wrote 25 new ones against `scratch.sh`.
- **16 are caught.** They cover the filter dropped, a volume left without a container, Docker, dev-env and `db:destroy` errors, a symlinked marker, a foreign marker, a real-path mismatch, a symlinked clone, origin not reset, the merge refusal and the abandon clean-up.
- **9 survive:**
  - S1 relative path, S2 pattern, S3 symlinked folder, S5 `/` and S16 second-destroy failure are backstopped by a later check in the same function, so they are equivalent.
  - **S14** containers no longer checked (only volumes), **S20** a failing `rm` ignored, **S22** the exact-ref check dropped and **S25** `--no-merge` without a ref accepted have no test (Note).
- Nothing was left in `/tmp`: the 4 new `tmp.*` directories during my runs were other agents' (their own markers and logs).

## 6. Exit code

`scripts/qa/not-text-exit` is `65`, and it is the only source. `save-log.sh:59`, `keep-reports.sh:11`, `is-text.sh:9` and `valid-utf8.mjs:3` all read it. `qa.test.sh` (151/151) covers a validator exiting 10:
- `is-text.sh` exit 2;
- `save-log.sh` exit 1, saving nothing;
- `keep-reports.sh` exit 1, keeping no report.

65 is not a Node crash code.

## 7. Whole dataset, self-tests and CI at `1b79acc`

- **Head tiers:** `pr` 52/52 in 287 s, `db` 20/20 in 58 s (the checkout's own database, nothing exported), `v1` 16/16 in 83 s, all exit 0.
- **Self-tests:** `run.test.mjs` 23/23, `qa.test.sh` 151/151, `guards.test.mjs` 69/69, `defect-register.test.mjs` 15/15.
- **CI:** run 46891140991 at `1b79acc` succeeded, with 20 checks passing.

## 8. Comments

`git diff -U0 origin/main...1b79acc` over `*.mjs *.js *.ts *.yml *.sh`: no added comment line (shebangs aside).

## Should `planted-defects` become required?

**Yes**, and I would add `planted-defects-v1` too.
- **Runtime:** it runs on every PR, in 2 min 10 s to 2 min 37 s on GitHub for #35, #36, #37 and #38. `planted-defects-v1` takes 55 s to 1 min 28 s.
- **False reds:** none. With #35's copy as the base, #38 (PR 7) gives `pr` 52/52, `v1` 16/16 and `db` 20/20, all exit 0. #36 gives `pr` 52/52 and `v1` 16/16, and db-scope skips its db tier. All four open PRs are green on GitHub with `main`'s copy.
- **Honest redefinition:** a harness-only PR gives REDEFINED and is green (R2).
- `planted-defects-db` should stay advisory: it depends on db-scope (S1 below).

## Blockers

None.

## Should fix

**S1. db-scope does not cite the files a db check runs through** (§3). These are `apps/api/package.json`, `scripts/dev-env.mjs` and `apps/api/vitest.config.ts`. A PR that only excludes `auth.int.test.ts` from the int project skips the db tier, and the `api` job stays green. The skipped tier would give `BASELINE_FAILS`, exit 1. Fix: cite each db check's workspace `package.json`, its Vitest config and the scripts its npm script runs. Alternatively, run the db tier on any change under `apps/api/` outside `src/` and `test/`, and on `scripts/`.

**S2. A case that passes `-t` cannot see its tagged test being skipped in CI.**
- Nine v1 cases pass `-t '\[v1:<id>\]'`, and Vitest's CLI `-t` overrides a config `testNamePattern`.
- With `testNamePattern: /^(?!.*\[v1:C1\])/` in `packages/domain/vitest.config.ts`, CI's command (`npx vitest run`) shows the C1 test as skipped (`Tests 190 passed | 1 skipped`). Yet `v1-c1-kcal-ignores-portions` is `CAUGHT`, exit 0.
- That PR changes a product path, so the redefinition gate is not involved. The dataset simply checks a different command from the one CI runs.
- Fix: run the job's own command (no `-t`) and match the tagged title in its output. Or add a check that the tagged test ran (is not `↓` skipped) in the plain command.

**S3. The redefinition boundary and two db-scope rules have no test** (§2): G2, G3 and G4 (`REDEFINABLE`'s prefix and suffix), D8 (rename detection in `db-scope.mjs`) and D10 (a deleted cited file). Each needs one toy case in `run.test.mjs`.

## Notes

- Survivors in `scratch.test.sh`: S14, S20, S22 and S25 (§5).
- Markdown that rides along with a redefinition (`AGENTS.md`, `SKILL.md`) can change agent instructions in the same PR. The `harness` label and the REDEFINED list show it.
- Removing a test's `[v1:<id>]` tag gives SURVIVED, which is intended: the tag is part of the contract.

## Not verified

- A GitHub run of the base-copy path for a PR that redefines a case.
- The db tier of #36 merged with #35 (db-scope skips it).
- The 25 `scratch.test.sh` mutants from my #22 review themselves; I wrote a new set of 25.

Cleanup: `npm run db:destroy` in every checkout I created (`r`, `exp`, `mut`, `c36`). No container or volume of mine remains, and my `mktemp -d` directory is removed by its exact path.

Condition: S1 and S2 go to a tracked follow-up before the v1 and db tiers are relied on to catch a weakened test; `planted-defects` can be made required now.

Verdict: pass with conditions

