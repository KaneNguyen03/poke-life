# CI guards

The checks in `.github/workflows/pr-guards.yml`, each with the failure it prevents. They run on
every pull request (the self-test and the secret scan also on every push to `main`), each in
seconds. Every script has a self-test: `node scripts/guards/guards.test.mjs`.

**A PR is judged by the guards on its base branch, not by its own copy.** Each job extracts
`scripts/guards/`, `docs/process/plan-scope.json` and `.gitleaks.toml` from the PR's base commit
and runs that copy against the PR's changes. A PR that edits a guard therefore cannot weaken the
check on itself; its edits take effect for the PRs after it, and `guards-selftest` runs its own
copy's tests. Only when the base has no guards yet (the PR that introduced them) does the PR's
copy run, with a warning in the log.

| Job               | Fails when                                                                                                                                                                                                                                                                                                                             | Prevents                                                                                                                                                                                                                 |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `pr-title`        | The title is not `type(scope): subject` (scope optional; type one of build, chore, ci, docs, feat, fix, perf, refactor, revert, style, test), ends with a full stop, starts the subject with a capital, is longer than 100 characters, or says WIP. GitHub's `Revert "<title>"` is judged by the title inside                          | Titles like v1's "Quan merge main" and "Update README.md" (#2 to #10), which name neither the change nor the area, and which no route below can recognise                                                                |
| `plan-scope`      | A PR that changes product paths takes none of the routes below, or leaves its route                                                                                                                                                                                                                                                    | An out-of-plan or out-of-section change with no stated reason. #14 changed `apps/api/tsconfig.json` and `apps/api/vitest.config.ts`, outside plan PR 3's list, and explained both; this makes that explanation mandatory |
| `secret-scan`     | gitleaks finds a secret in a commit the PR adds, or a `.env` file is tracked                                                                                                                                                                                                                                                           | What v1's frontend did: a tracked `.env`, changed in 10 commits (inventory §6). GitHub push protection is on but covers provider token formats only                                                                      |
| `harness-change`  | Never fails on its own. Labels the PR `harness` and lists the files in the job summary when it changes `.claude/`, `.github/`, `scripts/guards/`, `scripts/qa/`, `evals/`, `.gitleaks.toml`, `renovate.json`, `docs/process/plan-scope.json`, `docs/process/guardrails.md`, `docs/quality/v1-defects.json`, `AGENTS.md` or `CLAUDE.md` | A weakened check passing review unnoticed. #13's first head had tests that read their limits from the code under test; a reviewer found it only by mutating the code                                                     |
| `guards-selftest` | The guard scripts' own tests fail, or `docs/process/plan-scope.json` disagrees with the plan's PR table                                                                                                                                                                                                                                | A guard edit that passes everything, and a map that drifts from the plan                                                                                                                                                 |

## Routes for a product change

"Product paths" are `apps/`, `packages/`, `infra/`, `e2e/`, `scripts/docker.sh`,
`playwright.config.ts`, `.env.example`, the root `package.json`, `package-lock.json` and `.nvmrc`.
A PR that changes none of them (documents, the harness) needs no route. Every other PR takes
exactly one route, and `plan-scope` prints which one at the top of its log (`Route: ...`), so the
reviewer sees at a glance how the PR was judged.

| Route    | The PR declares                                                                                                                             | It may touch                                                                                                                                                                                                                                                                                            | Example                                        |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| **plan** | A title that is exactly the title of a plan PR in `docs/v2-plan.md` that has not merged yet (looked up in the merged PRs of the repository) | Its section's "May touch" paths; a test file beside a listed file (`x.test.ts`, `x.int.test.ts` next to `x.ts`); `package-lock.json` when a listed `package.json` changes. Anything else only when the body's `## Scope` names it, or a directory of at least two levels that contains it, in backticks | `feat(api): catalog`                           |
| **deps** | A title `chore(deps): ...`, `fix(deps): ...` or `build(deps): ...` (Renovate's titles)                                                      | Only `package.json`, `apps/*/package.json`, `packages/*/package.json` and `package-lock.json`                                                                                                                                                                                                           | `chore(deps): update minor and patch updates`  |
| **fix**  | A title `fix(<scope>): ...` that is not a plan title, and a `## Scope` that names every changed file exactly, in backticks                  | At most 10 files (the lockfile not counted), none of them a harness file                                                                                                                                                                                                                                | `fix(api): listen on 127.0.0.1 in development` |

A title that is a merged plan PR's title is refused: the section was used, and a follow-up is a
fix. A body line cannot map a PR to a section. HTML comments in the body are ignored, so a hidden
`## Scope` names nothing. `exempt` in `plan-scope.json` takes a PR number and a reason; it is empty.

## The plan as data

`docs/process/plan-scope.json` holds every plan section's "May touch" list as globs (`**` crosses
directories, `*` does not). `aliases` names paths the plan gives only in words ("routes", "locale
files"); PR 9a decides where they live and updates the alias in its own PR. When a plan section
changes, change its entry in the same PR; the self-test fails when a title differs from the
plan's table.

Known looseness, kept because the plan is no more precise: `@routes` is the whole
`apps/web/src/app/**` for every web section (the plan says "routes", and "admin routes" for 14 and
15), and `@locales` includes `apps/web/src/shared/i18n/**`.

## Running a guard locally

```sh
node scripts/guards/pr-title.mjs --title "feat(api): catalog"
node scripts/guards/plan-scope.mjs --pr 14          # a GitHub PR, against origin/main
node scripts/guards/plan-scope.mjs --title "fix(api): ..." --body-file body.md   # this checkout
node scripts/guards/harness-change.mjs
gitleaks git . -c .gitleaks.toml --log-opts="origin/main..HEAD"
```

## Allow-lists

`.gitleaks.toml` relaxes only gitleaks' generic, entropy-based rule, and only in `*.test.ts`,
`*.int.test.ts`, `apps/api/test/`, a top-level `e2e/` and `.env.example`, where fixture values live
by design (#14's `config.test.ts` holds a fake `JWT_SECRET`). A provider token there still fails. A
line can be marked `gitleaks:allow` after review; the reviewer looks for that marker in the diff.
