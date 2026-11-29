# Review 6102935975 on #17

- Reviewed commit: `49facf5fdad282d4d6a07967a70cef83f5f00a19`
- Submitted: 2026-11-29T12:47:37Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/17#pullrequestreview-6102935975

Independent QA review by a Claude Opus 5.5 agent working for Kane. Reviewed commit `49facf5`. The head did not move while I worked. Everything below was run in a fresh clone (`/tmp`, now deleted), Node 26.13.1, gitleaks 8.30.1. Planted secrets stayed local.

## Summary

The workflow is safe: no `pull_request_target`, least-privilege tokens, the title and body reach scripts only through `env:`, and the gitleaks checksum matches the official `checksums.txt`. It is also fast (every job took 4 to 10 s in run 46262584055). The PR's own verification reproduces exactly. #14, #15 and #16 at their current heads pass every new job.

The problem is that `plan-scope` can be bypassed with one body line, and the job's own error message suggests that line. Four smaller defects make the checks looser or stricter than the PR says they are.

## Reproduced

- `node scripts/guards/guards.test.mjs`: 15/15, 0.11 s.
- `plan-scope --pr 14` (head `8575a12`): `Plan PR 3 … 31 changed, 2 outside the section. explained in ## Scope: apps/api/tsconfig.json, apps/api/vitest.config.ts`, exit 0. Real #13 body, `--base 28c643a --head 5974014`: `Plan PR 2 … 10 changed, 0 outside`, exit 0. #15 and #16: `Not a plan PR, and it changes no product path.`, exit 0.
- `pr-title`: the titles of #13 to #17 pass. `"Quan merge main"` gives exit 1.
- Secret scan with `.gitleaks.toml`, over a range of local commits planted on top of `49facf5`:

  | Plant | Result |
  | --- | --- |
  | GitHub PAT in `a.test.ts` | exit 1, `github-pat` |
  | generic key in `a.ts` | exit 1, `generic-api-key` |
  | generic key in `a.test.ts` | exit 0 (relaxed, as designed) |
  | **key added in one commit, removed in the next (net diff 0 files)** | **exit 1, found** |
  | generic key in `contest.ts` | exit 1 (the test-file regex is not over-broad) |
  | generic key in `apps/web/src/foo.test.tsx` | exit 1 |
  | tracked `apps/api/.env`, `.env.local`, `apps/web/.env.production` | the `.env` step fails |

  Open PRs `origin/main..prN` for N = 14, 15, 16, 17: exit 0 each.

## Blocker

**B1. `Plan: PR 1` (or `Plan: PR 0`) lets any product change pass `plan-scope` with nothing explained.** `scripts/guards/plan-scope.mjs:35` accepts a `Plan: PR <id>` line for any section, including the merged sections 0 and 1. Section 1 allows `apps/api/**`, `apps/web/**`, `packages/{config,contracts,domain}/**`, `package.json` and `.github/workflows/ci.yml` (`docs/process/plan-scope.json:20`), and section 0 allows `docs/**`. Input: title `feat(web): checkout page`, body `Plan: PR 1`, files `apps/web/src/features/checkout/Pay.tsx`, `apps/api/src/main.ts`, `packages/domain/src/bowl.ts`, `.github/workflows/ci.yml`, `package.json`. Output: `Plan PR 1 … 5 changed, 0 outside the section.`, PASS. The same line also passes inside an HTML comment (`<!--\nPlan: PR 1\n-->`), where it does not show in the rendered body.

  A builder will reach this honestly. Take a small fix to `apps/api/src/main.ts` between plan PRs. It fails with "add a body line `Plan: PR <id>`" (`plan-scope.mjs:60`), and section 1 is the only section that lists `main.ts`. So the PR's claim that "a product change mapped to no section fails" holds only until the author adds one line. After that, the check passes product changes outside the plan with no explanation in `## Scope`, which is the failure the job is meant to prevent.

  Possible fixes: do not let `Plan:` claim a merged section or one whose title does not match. Or give fixes between plan PRs their own route: unmapped product paths pass only when each one is named in `## Scope`. Either way, add a self-test case for it.

## Should fix

**S1. File names with non-ASCII characters bypass `plan-scope` and `harness-change`, and fail honest PRs.** `lib.mjs:29` runs `git diff --name-only` with the default `core.quotePath`, so git prints `"docs/screenshots/th\341\273\261c-\304\221\306\241n.png"`, quoted and escaped, and no glob matches it. I committed `apps/api/src/modules/auth/xác-thực.ts`, `.claude/hooks/bảo-vệ.mjs` and a rename to `scripts/guards/tiêu-đề.mjs`. `plan-scope` with an unmapped title printed `Not a plan PR, and it changes no product path.` (exit 0). `harness-change` listed only `lib.mjs` and the old `pr-title.mjs` path, not the two new files. In the other direction, an honest PR 22 that adds `docs/screenshots/thực-đơn.png` fails `NOT EXPLAINED`. File names with Vietnamese characters are a realistic input for this project. Fix: `git -c core.quotePath=false diff -z …`. A path with spaces is never quoted, but `explained()` cannot name it (`` `[^`\s]+` ``, `plan-scope.mjs:44`), so such a path can never be explained.

**S2. The PR's own scripts decide whether the PR gets the `harness` label.** `harness-change` runs the head's `scripts/guards/harness-change.mjs` (`pr-guards.yml:114-118`). I set `HARNESS = []` and weakened `plan-scope.mjs` in the same commit. Output: `No harness files changed.`, so no label and no list. The job is not required, so a PR can also delete it from the workflow and nothing goes red. A rename does not dodge the check, because `--no-renames` lists the old path. But the cue for "a weakened check passing review unnoticed" can be turned off by the PR it is meant to flag. Fix: compute the list with the base commit's copy (`git show $BASE_SHA:scripts/guards/harness-change.mjs`). Or move the label to a `pull_request_target` job that checks out nothing and reads the file list from the API. Then back it with CODEOWNERS or a ruleset on the harness paths.

**S3. No written route for PRs outside the plan, and Renovate dependency PRs will fail.** `renovate.json` groups minor and patch updates, which edit `apps/*/package.json` and `packages/*/package.json`, all product paths. Input: title `chore(deps): update minor and patch updates`, files `apps/api/package.json`, `apps/web/package.json`, `package-lock.json`. Output: FAIL, "not mapped to a section". Renovate rewrites its PR bodies, so a hand-added `Plan:` line will not survive a rebase. The working routes are `exempt[number]` (a harness PR for each Renovate PR) or `Plan: PR 1` (B1). Lockfile maintenance and root-only changes pass. `docs/process/ci-guards.md` says nothing about Renovate or fixes between plan PRs. Renovate's schedule is "before 6am on monday", and 2026-11-29 is a Sunday. I could not check whether the Renovate app is installed. Decide the route and write it down before `plan-scope` becomes required.

**S4. The self-test misses most single-line weakenings: 14 of 20 survived.** Each mutation was applied alone, then `guards.test.mjs` was run:
  - **Survived:**
    - globs not anchored at the end (`lib.mjs` `^${re}$` → `^${re}`, so `apps/api/Dockerfile` matches `Dockerfile.evil`)
    - `*` crosses directories
    - `explained()` prefix match without the `/`
    - `Plan:` matched mid-line
    - `--no-renames` dropped
    - three-dot diff → two-dot
    - the 100-character title limit removed
    - the title regex made case-insensitive
    - `!` dropped from the title regex
    - `.gitleaks.toml`, `plan-scope.json` or `scripts/guards/**` removed from `HARNESS` (three mutations)
    - `## Scope` ended at `###`
    - case-insensitive title match
  - **Caught:**
    - a one-level directory explains
    - `## Scope` is the whole body
    - an unmapped product change passes
    - `always` ignored
    - `exempt` ignored
    - aliases dropped

  `changedFiles` and the CLI path are not tested at all. "Real #13 and #14" are hand-copied fixtures, and the #14 fixture is from `32ff4b5`, not its head. The map test compares titles only, so a "May touch" list can drift from the plan without failing (see S5).

**S5. The data allows test files outside the section that the plan does not list.** `@api-tests` adds `apps/api/src/**/*.test.ts` (`plan-scope.json:8`), so PR 6 (catalog) passes when it edits `apps/api/src/modules/auth/auth.service.test.ts`. Section 19 adds `packages/domain/src/*.test.ts` (`:100`), so the AI PR passes when it edits `packages/domain/src/bowl.test.ts`. Weakening another module's tests without anyone noticing is the failure `ci-guards.md` cites (#13's first head). The plan lists `apps/api/test/**` and `packages/domain/src/{solver,repair}.ts` only.

**S6. A broken link that turns #15's new `docs-links` job red.** `docs/process/ci-guards.md:6` links `guardrails.md`, which exists only on #16. I merged `49facf5` with #15 locally, then ran `node scripts/guards/doc-links.mjs`. Output: `docs/process/ci-guards.md: guardrails.md (no such file)` and `not reachable from docs/README.md`, exit 1. Once #17 merges, #15's next run fails on #17's file. Merge order, or a one-line fix in either PR, resolves it.

## Plan versus data, section by section

I wrote each section's paths from `docs/v2-plan.md` before comparing. Sections 2, 3, 4a, 4b, 6, 7, 8, 13, 21a, 21b and 22 match, apart from the `@api-tests` extra in S5.
- **Data allows, plan does not:**
  - Section 0 has no "May touch" in the plan; `docs/**` is invented (and see B1).
  - `always: package-lock.json` applies to every section. The plan names the lockfile only in PR 1. A lockfile-only change can repoint a dependency's tarball.
  - `@routes` = `apps/web/src/app/**`, the whole app shell, for 9b, 10, 11, 12, 14 and 15. For 14 and 15 the plan says "admin routes".
  - `@locales` includes `apps/web/src/shared/i18n/**`, which is i18n code as well as locale files.
  - `@e2e` adds `playwright.config.ts` to 12, 13, 14, 18 and 20. Only PR 11 lists it.
  - "The Prisma schema and a new migration" → `apps/api/prisma/**` for 5, 17 and 19. That includes editing existing migrations and the seed. The plan gives the seed to 5 and 16, not to 17 or 19.
  - The S5 test files.
- **Plan allows, data refuses:**
  - 9a `packages/contracts/**` (exports only) is narrowed to `src/index.ts` and `package.json`. That is defensible but stricter than the plan.
  - Section 1's file list is complete; it is merged.

## Bypass attempts on `plan-scope` (beyond B1 and S1)

- **Pass, and should not:**
  - `## Scope` naming `` `apps/web` `` or `` `apps/api` `` explains the whole app. It is documented, but it is one backtick pair with no reason checked.
  - A Scope list with no reason passes.
- **Pass, correctly:**
  - a rename inside the section
  - a CRLF body
  - a trailing space in the title
- **Fail, correctly:**
  - an unmapped product change
  - plan title of section 2 plus `Plan: PR 1` (the title wins)
  - `` `apps/**` `` and `` `./apps` `` in Scope
  - a deleted file outside the section (honest, but it needs a Scope line)
- **Edited body:** the `edited` trigger re-runs the check, and concurrency cancels the stale run. Correct.
- **Title matching two sections:** cannot happen; all 26 titles are distinct.
- **Honest inputs that fail:**
  - `## scope` and `## Scope:` headings
  - paths with spaces
  - non-ASCII paths (S1)

## Notes

- Actions are pinned by tag (`@v5`), not by SHA. The gitleaks binary is pinned and verified.
- `harness-change`:
  - It fails red, contrary to "never fails", when the token cannot write: a fork, or a Dependabot event.
  - It never removes the label.
  - `gh label create --force` rewrites the label on every run.
  - It calls the script twice.
- `secret-scan`:
  - `(^|/)e2e/` relaxes nested `e2e/` directories anywhere (`packages/x/e2e/real.ts` passed). Non-test helpers under `e2e/` and `apps/api/test/` are relaxed too. The PR body says "only in test files"; `ci-guards.md` states the wider truth.
  - `apps/web` `*.test.tsx` is not relaxed.
  - `.envrc` and `prod.env` are not caught.
  - `gitleaks:allow` suppresses even a provider token (built in to gitleaks anyway).
  - #14 at `8575a12` passes even with the default rules, so the relaxation is not currently needed.
- `pr-title`:
  - GitHub's revert button title `Revert "feat(api): …"` fails.
  - `draft` and `tmp` in a real subject fail.
- There is no `merge_group` trigger, which matters if a merge queue is ever enabled.

## Verdict

**Fail** for this head. The workflow, the secret scan and the compatibility with open PRs are sound. But B1 means `plan-scope` passes any out-of-plan product change once the author adds the one line the error message asks for, so it is not yet fit to become a required check. Fix B1, decide and document the route for Renovate and fixes between plan PRs (S3), and apply the `quotePath` fix (S1). Then this is a pass. S2 and S4 to S6 can follow before the checks are made required.

