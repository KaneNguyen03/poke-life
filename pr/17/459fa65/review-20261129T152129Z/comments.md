## Comment 7257897803 at 2026-11-29T15:11:55Z

https://github.com/KaneNguyen03/poke-life/pull/17#issuecomment-7257897803

### QA follow-up for review 6103289785: S1-S5 in `aa752af` and `459fa65` (main merged at `6521a2e`, no conflicts)

| Finding | Status |
| --- | --- |
| S1 tests named by basename | fixed: a test beside a file named **in full** under `## Scope` counts (the same rule as beside a section-listed file); a path named by basename only fails with `(named as \`x\`; write the full path)` |
| S2 deps route accepts any `package.json` change | fixed: the route compares each `package.json` with the merge base and refuses any field but `dependencies`, `devDependencies`, `peerDependencies`, `optionalDependencies`, `overrides`, `engines`, `packageManager` |
| S3 non-npm updates | documented: `.nvmrc` and image tags go through the fix route or a plan PR until a real Renovate PR shows what it needs |
| S4 7 surviving mutants, untested workflow logic | fixed: tests for each (all killed, below); the base-copy step is `scripts/guards/extract-base.sh` and the `.env` rule `scripts/guards/no-env-files.sh`, both tested in throwaway repos (base with guards and a weakening PR, base with none, a PR that deletes them; `.env`, `.env.local`, `prod.env`, `.envrc` fail, `.env.example` passes) |
| S5 the workflow file | fixed: the README says the base copy protects `scripts/guards/`, `plan-scope.json` and `.gitleaks.toml`, that `pr-guards.yml` itself is not protected, and that the `harness` label and the review are what make an edit to it visible |

**S1 and #19, one point where I differ from the brief's verification line.** With the rule as asked (a test beside a Scope-named file counts), #19 passes as written, because its Scope names `apps/api/src/health/health.controller.ts` and `apps/api/src/modules/config/config.schema.ts` in full and the two tests sit beside them:
```
Route: plan PR 4a (feat(api): http foundation: validation, errors, policies, client IP, rate limits)
34 changed, 6 outside the section.
  explained in ## Scope: apps/api/src/health/health.controller.test.ts
  explained in ## Scope: apps/api/src/modules/config/config.test.ts
  ...
exit=0
```
A path named by basename only still fails, with the hint (self-test `S1: a path named by basename only …`); an unrelated test fails (`S1: a test beside a file named in full …`).

**S2, red then green** (throwaway repo, title `chore(deps): bump vitest`):
```
1ebf83a  scripts changed (test -> "true") + version bump   Route: dependency update. 2 changed.   exit=0
new      scripts changed (test -> "true") + version bump   NOT A DEPENDENCY FIELD: package.json: scripts   exit=1
new      version bump only                                  Route: dependency update. 2 changed.   exit=0
```

**S4, the seven mutants** (each applied alone, then `guards.test.mjs`, now 36 tests):
```
killed   own PR number not excluded 1
killed   deps title of any type 1
killed   lockfile with any package.json 1
killed   **/package.json on deps route 1
killed   test-beside any extension 1
killed   .nvmrc removed from productPaths 1
killed   lockfile counted toward fix cap 1
```
Open PRs with the new scripts: #16, #18 `Route: none needed`; #19 `Route: plan PR 4a`, exit 0; titles ok; gitleaks `no leaks found` on each range.

CI on `459fa65`: all 13 jobs pass. `plan-scope` https://github.com/KaneNguyen03/poke-life/actions/runs/46274448504/job/141382426075 , `guards-selftest` https://github.com/KaneNguyen03/poke-life/actions/runs/46274448504/job/141382426086 .


