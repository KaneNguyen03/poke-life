# CI guards

The checks in `.github/workflows/pr-guards.yml`, each with the failure it prevents. They run on
every pull request (the self-test and the secret scan also on every push to `main`), each in
seconds. Every script has a self-test: `node scripts/guards/guards.test.mjs`.

**What a PR cannot change about how it is judged, and what it can.** Each job runs
`scripts/guards/extract-base.sh`, which writes `scripts/guards/`, `docs/process/plan-scope.json`
and `.gitleaks.toml` **as they are on the PR's base commit** to a temporary directory, and runs
that copy against the PR's changes. A PR that edits or deletes those files is still judged by the
base's copy; its edits apply to the PRs after it, and `guards-selftest` runs its own copy's tests.
Only when the base has no guards yet (the PR that introduced them) does the PR's copy run, with a
warning. **The workflow file, `.github/workflows/pr-guards.yml`, is not protected this way**: on a
`pull_request` event GitHub runs the PR's version of it, so a PR can change which copy runs or drop
a job. What makes such an edit visible is the `harness` label that `harness-change` puts on it (from
the base's list) and the review; a mechanical stop would need a ruleset or required code-owner
review on `.github/**`, a repository setting that is Kane's call.

| Job               | Fails when                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Prevents                                                                                                                                                                                                                 |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `pr-title`        | The title is not `type(scope): subject` (scope optional; type one of build, chore, ci, docs, feat, fix, perf, refactor, revert, style, test), ends with a full stop, starts the subject with a capital, is longer than 100 characters, or says WIP. GitHub's `Revert "<title>"` is judged by the title inside                                                                                                                                                                                                  | Titles like v1's "Quan merge main" and "Update README.md" (#2 to #10), which name neither the change nor the area, and which no route below can recognise                                                                |
| `plan-scope`      | A PR that changes product paths takes none of the routes below, or leaves its route                                                                                                                                                                                                                                                                                                                                                                                                                            | An out-of-plan or out-of-section change with no stated reason. #14 changed `apps/api/tsconfig.json` and `apps/api/vitest.config.ts`, outside plan PR 3's list, and explained both; this makes that explanation mandatory |
| `secret-scan`     | gitleaks finds a secret in a commit the PR adds, or a `.env` file is tracked                                                                                                                                                                                                                                                                                                                                                                                                                                   | What v1's frontend did: a tracked `.env`, changed in 10 commits (inventory §6). GitHub push protection is on but covers provider token formats only                                                                      |
| `harness-change`  | Never fails on its own. Labels the PR `harness` and lists the files in the job summary when it changes `.claude/`, `.github/`, `scripts/guards/`, `scripts/qa/`, `scripts/dev-env.mjs`, `evals/`, `packages/config/`, `**/eslint.config.{js,mjs,cjs,ts,mts,cts}`, `.coderabbit.yaml`, `.prettierignore`, `.gitleaks.toml`, `.gitleaksignore`, `.npmrc`, `**/.npmrc`, `renovate.json`, `docs/process/plan-scope.json`, `docs/process/guardrails.md`, `docs/quality/v1-defects.json`, `AGENTS.md` or `CLAUDE.md` | A weakened check passing review unnoticed. #13's first head had tests that read their limits from the code under test; a reviewer found it only by mutating the code                                                     |
| `guards-selftest` | The guard scripts' own tests fail, or `docs/process/plan-scope.json` disagrees with the plan's PR table; then, with the base's copy, `no-exists-only-tests.mjs` finds a test file under `apps/`, `packages/` or `e2e/` whose every `expect` is an "exists" check                                                                                                                                                                                                                                               | A guard edit that passes everything, and a map that drifts from the plan; v1's 21 spec files that asserted only `should be defined` (M1)                                                                                 |

## Routes for a product change

"Product paths" are `apps/`, `packages/`, `infra/`, `e2e/`, `scripts/docker.sh`,
`playwright.config.ts`, `wrangler.jsonc` (every merge deploys the web with it), `.env.example`, the root `package.json`, `package-lock.json` and `.nvmrc`, less every harness path (`harness-change`, above) but a `package.json` the **deps** route judges: a harness path is never a product path.
A PR that changes none of them (documents, the harness) needs no route. Every other PR takes
exactly one route, and `plan-scope` prints which one at the top of its log (`Route: ...`), so the
reviewer sees at a glance how the PR was judged.

| Route    | The PR declares                                                                                                                             | It may touch                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Example                                        |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| **plan** | A title that is exactly the title of a plan PR in `docs/v2-plan.md` that has not merged yet (looked up in the merged PRs of the repository) | Its section's "May touch" paths; a test file beside a listed file (`x.test.ts`, `x.int.test.ts` next to `x.ts`); `package-lock.json` when a listed `package.json` changes; the `always` paths of `plan-scope.json` (a new planted case `evals/planted/cases/v1-*` that closes a v1 defect, and the regenerated `docs/quality/v1-defects.md`). Anything else only when the body's `## Scope` names it, or a directory of at least two levels that contains it, in backticks | `feat(api): catalog`                           |
| **deps** | A title `chore(deps): ...`, `fix(deps): ...` or `build(deps): ...` (Renovate's titles)                                                      | Only `package.json`, `apps/*/package.json`, `packages/*/package.json` and `package-lock.json`                                                                                                                                                                                                                                                                                                                                                                              | `chore(deps): update minor and patch updates`  |
| **fix**  | A title `fix(<scope>): ...` that is not a plan title, and a `## Scope` that names every changed file exactly, in backticks                  | At most 10 files (the lockfile not counted), none of them a harness file but the planted case the fix adds for its bug: a new folder under `evals/planted/cases/` whose `case.json` and `defect.patch` are both added and both named                                                                                                                                                                                                                                       | `fix(api): listen on 127.0.0.1 in development` |

**The lint configuration and CodeRabbit's instructions are harness files** (`packages/config/**`,
every `eslint.config` file ESLint loads, at any depth, and `.coderabbit.yaml`; gap 4 of `docs/architecture.md`), so
a weakened lint rule or review instruction is labelled like any other check. What that does to each PR:

- **Labelled `harness`:** every PR that changes either, among them each dependency update of
  `packages/config/package.json` (ESLint and its plugins, typescript-eslint).
- **deps:** `packages/config/package.json` stays a product path, so the deps route judges its
  fields and entries as before, and the fix route refuses it as a harness file. Beside it, the deps
  route also takes the harness files under `packages/config/` (a plugin's major with the config
  edit it needs). A new lint dependency is not a version update: it goes in an open plan PR that
  names the `package.json` under `## Scope`, or in a PR that an `exempt` entry names, merged first.
- **fix:** refuses them beside a product file, as every harness file.
- **plan:** unchanged. Rows `1` and `4a` of `plan-scope.json` name `eslint.config.mjs`,
  `packages/config/**` and `packages/config/eslint/**`; both have merged (#12, #19), and no open
  section names a lint configuration path. An open plan PR can still change one by naming it under `## Scope`.
- **none:** a PR that changes only lint configuration or `.coderabbit.yaml` (a `package.json`
  aside) and no product path needs no route, under any title: a lint fix like #57, a rule with its
  guard, a workspace's `eslint.config.js`.

On the **deps** route a `package.json` may change only in `dependencies`, `devDependencies`,
`peerDependencies`, `optionalDependencies`, `overrides`, `engines` and `packageManager`; a change to
`scripts` (which could turn a CI job into a no-op) or any other field fails. Each changed entry
must still be a registry version range (`1.2.3`, `^1.2.3`, `>=1 <2`): a URL, `github:`, `git+`,
`file:` or `npm:` alias, a nested override object, a dependency that was not there before, or a
`packageManager` other than `npm@` fails (`NOT A REGISTRY VERSION UPDATE`). Fields and entries are
compared with the merge base, so a change `main` made since does not count against the PR.
On **every** route, a changed `package-lock.json` fails unless it is `lockfileVersion` 3 with a
`packages` object, and every installed entry resolves to exactly the registry tarball of its own
name and version (`https://registry.npmjs.org/<name>/-/<base>-<version>.tgz`) with a `sha512`
integrity hash. The name is the entry's own key. An entry whose `name` field differs from its key
is an alias, and every alias is refused on every route: no lockfile here uses one, and an alias
declared in the same file it installs from proves nothing. An honest alias, if one is ever needed,
goes in an allowlist file under `scripts/guards/` in a harness pull request. A lockfile that is
deleted, empty, `null` or not JSON is refused. Exempt only: a bundled entry with no `resolved`, a workspace `link` to a folder of this
repository, and a workspace folder itself. A lockfile can point at another host, or at another
package's tarball, without any `package.json` change. No route accepts a change to an `.npmrc` (any
depth), the plan route with it under `## Scope` included: it can move npm to another registry.

**Why not lockfile-lint.** PR #26 ran `lockfile-lint` 4.14.1 (`-a npm -s -n -i`) and this rule on
the same hand-built fixtures (the results are in that PR's comments; the fixtures are not kept).
lockfile-lint missed another version's tarball of the same package, a missing integrity and a link
outside the repository; this rule then missed a `sha1` hash and an alias, both closed since. The
rule runs with plain Node in the `plan-scope` job; lockfile-lint would add an install there.

**Updates that are not npm packages** (`.nvmrc`, the `postgres` image in `infra/compose.dev.yml`)
have no route of their own: no such Renovate PR has been opened yet. Until one shows what it needs,
such an update goes through the **fix** route (a person writes its `## Scope`) or a plan PR.

A title that is a merged plan PR's title is refused: the section was used, and a follow-up is a
fix. A body line cannot map a PR to a section. HTML comments in the body are ignored, so a hidden
`## Scope` names nothing. `exempt` in `plan-scope.json` takes a PR number and a reason; it is empty.

**Re-anchoring a planted-defect case.** On the **plan** and **fix** routes a PR may also change
`evals/planted/cases/*/defect.patch` (only that file of an existing case) without naming it: when its change
moves the code under a case, it reruns `node evals/planted/run.mjs --regenerate <id>` and commits
the new patch. This rule judges the path only. What the patch may contain is the `planted-defects`
job's to judge: run from the base commit, it refuses a patch whose removed and added lines differ
from the base case's (`CHANGED`) in any PR that changes product code. `harness-change` still lists
the patch (`evals/planted/README.md`).

## The plan as data

`docs/process/plan-scope.json` holds every plan section's "May touch" list as globs (`**` crosses
directories, `*` does not). `aliases` names paths the plan gives only in words ("routes", "locale
files"); PR 9a decides where they live and updates the alias in its own PR. When a plan section
changes, change its entry in the same PR; the self-test fails when a title differs from the
plan's table. No check holds a section's `paths` to the plan's "May touch" list: a path too many or
too few can pass the self-test.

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

## The v1 defect register

`docs/quality/v1-defects.json` lists every defect of `docs/v1-inventory.md` §5;
`node scripts/guards/defect-register.mjs` derives each one's status and renders
`docs/quality/v1-defects.md` (workflow `defect-register`). A defect is **done** only when a planted
case with `"v1": "<id>"` puts it back in v2 and its check fails; the `planted-defects` job replays
those cases (tier `v1`, job `planted-defects-v1`) on every PR. Each case names its test by the tag `[v1:<id>]`, which the test
title carries (or `scripts/guards/v1-checks.mjs` prints). The status is never written in the JSON:

- **done**: a planted case with `"v1": "<id>"` puts the defect back and its check fails.
- **gone-by-design**: the design removed what the defect lived in (`design` quotes
  `docs/v2-design.md`), and a planted case proves it stays gone.
- **cut**: `decision` names a decision in `docs/decisions.md`.
- **needs-decision**: `needsDecision` asks Kane.
- **pending**: none of these yet. `plan` is the plan section that does the work, and either
  `verification` quotes that section's verification bullet (checked against `docs/v2-plan.md`) or
  `mustAdd` says what test that PR has to add.

**M1 (no "exists"-only test files).** Kane decided (decision 13) that M1 is proven gone by a guard
in CI, not by the unit job plus the coverage gate. `node scripts/guards/no-exists-only-tests.mjs`
reads every `*.test.*` and `*.spec.*` file under `apps/`, `packages/` and `e2e/` (every Vitest
project's `include`, the `node:test` files of `packages/config`, and the Playwright specs). It
refuses a file only when the file calls `expect(...)` (or `expect.soft`, `expect.poll`) at least
once and every such call ends in an "exists" check: `toBeDefined()`, `not.toBeUndefined()`,
`not.toBeNull()`, `toBeTruthy()` or `not.toBeFalsy()` on a bare name or property path, chai's
`to.exist` or `to.be.ok` on one, or no matcher at all. The matcher is found through `.not`,
`.resolves`, `.rejects` and chai's `to`, `be` and similar words. A file with no `expect(` is not
this guard's business (Testing Library queries, an assertion helper from another file,
`expectTypeOf`, `assertType`, `RuleTester`). Beside "exists"-only expects, a `node:assert` method
other than `ok`, a supertest `.expect(<status or header>)`, a Testing Library `getBy*`/`findBy*`
query, `expectTypeOf` or `assertType` counts as a real assertion. A refused file prints
`[v1:M1] FAIL <file>: <reason>`; finding no test file at all also fails (so a step without
`GUARDS_REPO` cannot pass on the extracted copy). It is text matching per file, not a parser: an
assertion inside a string or a trailing comment counts, one real test lets the file through, and
skipped tests are not read. It runs in `guards-selftest`, from the base's copy (the PR's own copy
when the base has none). Two planted cases prove it: `v1-m1-should-be-defined-test` puts a
v1-style spec back, and `v1-m1-ci-step-removed` deletes the step, which `v1-checks.mjs` refuses.

`node scripts/guards/v1-checks.mjs` holds the static checks no unit test can make (the CI audit
step, the M1 guard step in `guards-selftest`, one Prisma client, `lint` without `--fix`, one data
store, no custom-bowl product, no Customers table); a path it reads that does not exist fails. So:

- **Renaming or moving a tagged test** (any route): keep the tag in the title. Nothing else changes:
  a case's `catches` matches the tag, not the title's words (D5's also names its test file).
- **Who adds what**: a product PR (any route) may tag a test. A plan PR that adds a folder under
  `apps/api/src/modules/` brings that folder's planted lint case, as its section lists it (16, 17,
  19 and 21b; `evals/planted/README.md`, "Every module folder has a lint case"): the case alone in a
  harness PR is `STALE`, since the folder does not exist yet, and the plan PR without it fails
  `planted-runner-selftest`. A `v1-*` case comes from the plan PR that closes its defect (the next
  bullet), or from a harness PR after a fix PR tags its test (`docs/quality/v1-defects.md`). A bug
  found after merge gets its case in the fix PR that fixes it (`docs/quality/README.md`, "A fix
  adds the case for its bug"): the `fix` route allows a new folder under `evals/planted/cases/`
  when its `case.json` and `defect.patch` are both added and both named under `## Scope`, and
  prints each as `new planted case (added and named)`. A changed `case.json` of an existing case,
  and every other harness file, is still a `HARNESS FILE` there. Every other planted case comes
  from a harness PR, which changes no product path and needs no route.
- **Closing a defect** (its plan PR): tag the new test, add `evals/planted/cases/v1-<id>-<name>/`
  (`case.json` with `"v1"` and `"tier": "v1"`, and `defect.patch`; see `evals/planted/README.md`),
  then `node scripts/guards/defect-register.mjs --write`. The plan route allows those files without
  a `## Scope` line; `harness-change` still labels the PR, since a case is a new check.
- A skipped, `todo`, emptied or commented-out tagged test no longer fails with its defect back, so
  its case comes out `SURVIVED` and the job fails.

## Documentation links and agent instructions (`doc-links`)

`node scripts/guards/doc-links.mjs` (job `docs-links`) checks every relative link in every tracked
Markdown file and that the hub reaches every document under `docs/`. For the files that instruct
agents (the skills, `AGENTS.md`, `CLAUDE.md`) it also fails when they name a repository path or an
`npm run` script that does not exist (paths under `dist/` are build output and skipped). A skill
also fails when it holds a bare `$0`-`$9` or `$ARGUMENTS` (Claude Code replaces them with the
skill's argument; `${1}` survives), or deletes by a glob: `rm` with a recursive flag in any
spelling (`-r`, `-R`, `-rf`, `-fr`, `--recursive`) and a glob in its arguments, `find ... -delete`
or `find ... -exec rm`. Agents share `/tmp` on this host, and one glob there once removed about 300
folders of other agents; a skill makes and removes its scratch folders only through
`scripts/qa/scratch.sh`. It also checks that `git clone` appears only in code (shell blocks or inline
code), and that `compose ... down` appears only in code; prose about these commands, `/tmp` or
`mktemp` is not judged. Self-test:
`node scripts/guards/doc-links.test.mjs`.

## The architecture module table (`module-table`)

`node scripts/guards/module-table.mjs` (workflow `docs`, job `docs-links`) fails when the table
under "API module edges" in `docs/architecture.md` disagrees with the lint rule in
`packages/config/eslint/module-boundaries.js`. It loads the rule's own source with `EDGES`, `INFRA`
and `DOMAIN_USERS` exported, asks the rule about every pair of modules (and `src/common`, and
`@poke-life/domain`), and compares each row cell by cell, so an edge added to one and not the other,
or a change to how the rule decides, fails. `--print` prints the table to paste. It reads the rule,
not the ESLint config, so it does not notice the rule being unplugged from
`packages/config/eslint/index.js`; that edit is a harness change, the lint-config cases of
`module-boundaries.test.js` fail on it, and so do the planted `p62-lint-*` cases (`planted-defects`). It is not a second boundary
checker: it judges the document, not the code. Self-test: `node scripts/guards/module-table.test.mjs`.

The rule source is imported through a `data:` URL: its current `node:path` import works, but a
relative helper import would not resolve. A refactor that splits the rule into files must adapt
the guard and its fixtures too; regenerating the table alone cannot fix that failure.
