# Review 6103289785 on #17

- Reviewed commit: `1ebf83a0a5c1bc84f231e3992c74dcf8fa53e230`
- Submitted: 2026-11-29T14:26:20Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/17#pullrequestreview-6103289785

Independent QA review by a Claude Opus 5.5 agent working for Kane. Reviewed commit `1ebf83a`. The head did not move while I worked. Everything below was run in a fresh clone (`/tmp`, now deleted) with Node 26.13.1 and gitleaks 8.30.1. Test secrets were planted only in local commits.

## Summary

My Blocker (B1) and S1, S2, S5 and S6 from the review of `49facf5` are closed. S3 and S4 are mostly closed. The new design is sound: a PR is judged by the base commit's guards, the plan route needs an open plan title, and the deps and fix routes cover work outside the plan. The workflow is still safe. `guards-selftest` passes 24/24, and CI run 46265839337 shows 5/5 guard jobs green, each in 6 to 12 s.

The fixes added two defects:
- An honest open PR, #19, fails `plan-scope`.
- The deps route lets a PR rewrite the npm scripts that CI runs.

## Previous findings, rerun on `1ebf83a`

| # | Input from my first review | Now |
| --- | --- | --- |
| B1 | title `feat(web): checkout page`, body `Plan: PR 1` | FAIL: "takes none of the routes". The same inside `<!-- -->`: FAIL on the fix route, "NOT NAMED". Title of merged PR 1: FAIL, "has already merged". **Closed** |
| S1 | commit of `apps/api/src/modules/auth/xác-thực.ts` and `.claude/hooks/bảo-vệ.mjs` | `plan-scope` exit 1 and lists both. `harness-change` lists `.claude/hooks/bảo-vệ.mjs`. PR 22 with `docs/screenshots/thực đơn.png` passes. **Closed** |
| S2 | the PR empties `HARNESS` and makes `plan-scope.mjs` always exit 0 | Simulated below: the base copy judges. **Closed for scripts and data.** The workflow file remains (S5 below) |
| S3 | Renovate `chore(deps): update minor and patch updates`, workspace `package.json` files plus the lockfile | PASS, `Route: dependency update. 3 changed.` **Closed for npm.** Other Renovate managers are still open (S3 below) |
| S4 | my 14 surviving mutants | I did not rerun the author's script. Fresh mutants are under S4 below |
| S5 | PR 6 edits `auth.service.test.ts`; PR 19 edits `bowl.test.ts` | Both FAIL, "NOT EXPLAINED". **Closed** |
| S6 | `ci-guards.md` → `guardrails.md` | The file moved to `scripts/guards/README.md`, which links nothing outside the PR. **Closed** |

Notes from the first review, also closed:
- `.envrc`, `apps/api/prod.env`, `.env.local` and `apps/api/.env` are now caught.
- A generic key in `packages/x/e2e/real.ts` is now reported; only a top-level `e2e/` is relaxed.
- A key added in one commit and removed in the next is still found (exit 1).
- A GitHub PAT in a test file is still found.

## Running the base copy

I simulated it locally: `EXTRACT_GUARDS` taken from the workflow, base = `1ebf83a` as if merged, and PR commits on top. `GUARDS_OFFLINE=1` skipped the merged-title lookup.

- **A. The PR weakens `plan-scope` to always exit 0, empties `HARNESS`, and adds `apps/api/src/evil/x.ts`.**
  - The PR's own copy: exit 0.
  - The base copy: "takes none of the routes", exit 1.
  - `harness-change` (base copy) lists `harness-change.mjs` and `plan-scope.mjs`.
  - `guards-selftest` (PR copy): exit 1.
- **B. The PR deletes `scripts/guards/` and `plan-scope.json`, and adds a product file.**
  - The base copy still runs: `plan-scope` exit 1.
  - `harness-change` lists all 7 files.
  - `guards-selftest` exit 1, so a required check goes red.
- **C. The first PR after the merge, an honest fix route.** "Guards from the base commit", `Route: fix between plan PRs`, exit 0.
- **D. Base = `aa10547` (current `main`, no guards).** The warning appears and the PR's copy runs, exit 0. This is the path that ran for #17 in CI (`##[warning]The base commit has no guards`).

## Blocker

None.

## Should fix

**S1. #19 at `2e346d1` fails `plan-scope` once this merges, though it names every outside file.** `node scripts/guards/plan-scope.mjs --title "<#19 title>" --body-file <#19 body> --base origin/main --head pr19` prints:

```
Route: plan PR 4a … 34 changed, 6 outside the section.
  NOT EXPLAINED: apps/api/src/health/health.controller.test.ts
  NOT EXPLAINED: apps/api/src/modules/config/config.test.ts
```

The run exits 1. #19's Scope says `` `apps/api/src/health/health.controller.ts`, `health.controller.test.ts` `` and `` `…/config/config.schema.ts`, `config.test.ts` ``. That names the tests by basename, next to the full path of the file they test. The guard needs either the full path (`plan-scope.mjs:137-138`, `explainedByPlan`) or a section-listed sibling (`inSection`). A test beside a file named in `## Scope` does not count. With the two full paths substituted in the body, #19 passes (exit 0).

Many future plan PRs will touch a file outside their section together with its test, so they will hit the same failure. This PR's own new rule says tests travel with their file. Fix it in either place: let a test beside a Scope-named file count as named (one line, plus a test), or ask #19 to spell out the two paths. Do one or the other before `plan-scope` becomes required. #19 was opened at 13:07, before the author's evidence comment at 13:19, which does not list it.

**S2. The deps route accepts any change to any `package.json`, including the scripts CI runs.** Title `chore(deps): bump vitest`, file `package.json`: PASS, with nothing to name. `DEPS_PATHS` (`plan-scope.mjs:29-34`) checks file names, not content. A change of `"test": "npm run test --workspaces --if-present"` to `"test": "true"` turns the `unit` job into a no-op. The same goes for `lint`, or a workspace `package.json`'s `test`. No `package.json` is in `HARNESS`, so no label is set either. Before this PR, the root `package.json` was not a product path at all, so this is narrower than it was, but the new route vouches for the change. Fix: on the deps route, fail when anything other than the dependency fields, `overrides`, `engines` or `packageManager` changes (compare the parsed JSON of base and head). Or treat a change to `scripts` as a harness change.

**S3. Renovate PRs that are not npm PRs have no route.**
- `chore(deps): update node.js to v27` changes `.nvmrc`: FAIL, "NOT A PACKAGE FILE".
- `chore(deps): update postgres docker tag to v18` changes `infra/compose.dev.yml` (`image: postgres:17` is on `main` now): FAIL.

`config:recommended` enables both managers, and postgres 18 is released, so the second PR comes on the first scheduled run. A Renovate PR cannot take the fix route, because it cannot write the `## Scope` section the route needs. That leaves `exempt`, which takes a harness PR for each bot PR. The README calls the deps route "Renovate's titles" without this limit. Either allow `.nvmrc` and image tags in the deps route, or disable those managers in `renovate.json`, or document that someone has to handle these PRs by hand.

**S4. The self-test still misses 7 of 17 fresh mutants.** Each mutant was applied alone, then `guards.test.mjs` was run.
- **Survived:**
  - the PR's own number no longer excluded from the merged titles
  - a deps title of any type (`^\w+\(deps\)`)
  - the lockfile allowed alongside any `package.json`, listed or not
  - `**/package.json` on the deps route
  - the test-beside rule widened to any extension
  - `.nvmrc` removed from `productPaths`
  - the lockfile counted toward the fix route's cap
- **Caught:**
  - merged titles ignored
  - HTML comments not stripped
  - fix cap off by one
  - fix route harness check dropped
  - fix route accepting `feat(`
  - fix names allowed to be directories
  - revert accepting anything
  - `renovate.json` removed from `HARNESS`
  - `.claude/**` removed from `HARNESS`
  - title match made case-insensitive

Nothing tests the workflow logic: `EXTRACT_GUARDS` (base copy versus HEAD) and the `.env` regex.

**S5. The README says a PR "cannot weaken the check on itself", but it can through the workflow file.** On `pull_request`, the workflow comes from the PR. A PR that edits `pr-guards.yml` can point `EXTRACT_GUARDS` at `HEAD` or drop the label step, and no check notices. The base-copy design closes this for scripts and data only. Reword the claim, and if Kane wants a mechanical stop, add a CODEOWNERS file or ruleset review on `.github/**` and `scripts/guards/**` (a settings change, his call).

## Notes

- **Borrowing a title:** an unrelated change titled `feat(api): demo sandboxes` takes section 5's paths (PASS). After it merges, the real PR 5 is refused as "already merged". This is inherent to identifying a PR by its title. Two open PRs with the same plan title both pass.
- **`gh` failing or rate-limited:** with `GH_TOKEN=bogus` the run ends in an uncaught stack trace, `HTTP 401: Bad credentials`, exit 1. This fails closed, which is right, but it fails every PR, even one with no product paths, because the lookup runs before the product check. A clearer message would help. The repo is public; if it ever becomes private, the job has no `pull-requests: read` permission, so check that the lookup still works.
- **A typo in a plan title** fails with a clear message naming the routes (`feat(api): demo sandbox`). A typo that starts with `fix(` lands on the fix route and asks for every file to be named, which is also clear.
- **Fix route:**
  - 10 named files pass, 11 fail, a named directory fails, and a harness file fails, so every limit holds.
  - There is no cap on lines, so a whole new module in 10 files passes as a "fix".
  - `package-lock.json` is neither counted nor named.
  - `fix: x` with no scope is accepted.
- **Plan rule bullet:** the new "Rules for every PR" text matches what the sections already assumed. Sections with directory globs already contained their tests; PR 1 lists the lockfile; #13 and #14 changed it next to a listed `package.json`. It widens only to tests beside the few file-level globs (for example `packages/contracts/src/errors.test.ts` for 4a), and the lockfile no longer passes alone (R4: PR 6 with a lockfile-only change fails). But it is an edit to Kane's plan made inside a CI PR, and `docs/v2-plan.md` is not a harness file, so plan edits are never labelled. Kane should sign off on the wording.
- **Files that no route watches:** `.prettierignore`, `.prettierrc` and `.gitignore` are neither product nor harness, so a PR can change them with no route.
- Actions are pinned by tag; the gitleaks checksum still matches the official release.
- There is still no `merge_group` trigger.

## Open PRs at current heads, judged by this head's guards

| PR | pr-title | plan-scope | secret-scan | harness-change |
| --- | --- | --- | --- | --- |
| #16 `e10207a` | ok | none needed, exit 0 | no leaks, no `.env` | 6 files, labelled |
| #18 `4d4e8a4` | ok | none needed, exit 0 | no leaks | 7 files, labelled |
| #19 `2e346d1` | ok | **exit 1** (S1) | no leaks | none |

## Workflow safety

Still sound:
- The triggers are `pull_request` and `push` to `main` only.
- The default permission is `contents: read`. `harness-change` adds `pull-requests: write` and `issues: write`.
- The PR title and body reach scripts only through `env:`.
- `eval "$EXTRACT_GUARDS"` interpolates only `github.event.before`, which is a SHA or empty.
- The label step warns instead of failing when the token is read-only.

## The proposed required list

- **`pr-title`:** plan titles, Renovate's `chore(deps):`/`fix(deps):` titles and GitHub's `Revert "…"` titles pass. The open PRs pass.
- **`plan-scope`:** #19 goes red (S1). Renovate npm PRs and lockfile maintenance pass. GitHub Actions bumps pass, because they change no product path. Renovate `.nvmrc` and Docker-image PRs stay red with no route (S3). When `gh` fails, every PR goes red until someone re-runs the job. An `edited` event re-runs the job and cancels the stale run.
- **`secret-scan`:** fine for humans and bots. It also runs on push to `main`.
- **`guards-selftest`:** it runs the PR's own copy, so a PR that breaks a guard or the map goes red.
- **`harness-change`:** leaving it optional is right, since it never fails on its own.

## Verdict

**Pass with conditions.** Merge `1ebf83a`. There are two conditions before `plan-scope` becomes required. First, resolve S1, either in a follow-up to the guard or by #19 naming the two test paths in full. Second, decide S2 and S3: check `package.json` content on the deps route, and give Renovate's non-npm PRs a route or turn those managers off. `pr-title`, `secret-scan` and `guards-selftest` can be required at once. S4 and S5 can follow.

