# Review 6385853248 on #62

- Reviewed commit: `e64ecaef193e65c566975bf02b801ff1ad68fe9b`
- Submitted: 2026-12-17T05:51:51Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/62#pullrequestreview-6385853248

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit e64ecaef193e65c566975bf02b801ff1ad68fe9b, run in a fresh scratch clone of that head merged with `main` 6b7598c (the merge is the head's own tree, `4c1aa2a`), on the shared build host.

**Pass with conditions.** The ten requirements are met, every new check goes red on its break, and nothing `main` refused for its content now passes without the `harness` label. Two problems should be fixed, because a later PR will hit them. The enforced-table row this PR adds promises more than any check enforces, and CodeRabbit's new instructions now rely on that row (S1). A lint dependency added between plan PRs has no route, and the guard's own message sends its author to a route that now refuses it (S2).

Logs: [qa-logs `pr/62/e64ecae/review-20261217T052517Z`](https://github.com/KaneNguyen03/poke-life/tree/269b39d6cf23085fbdcd79f8dbd8366053506434/pr/62/e64ecae/review-20261217T052517Z). CodeRabbit's review of this head (6384594057) is judged under item 6.

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Install | `npm ci` | 0 |
| Lint (runs the new step too) | `npm run lint` | 0 |
| Typecheck | `npm run typecheck` | 0 |
| Unit | `npm test` | 0 |
| Guards self-test | `node scripts/guards/guards.test.mjs` | 0, 81 ok |
| Module-table self-test, guard | `node scripts/guards/module-table.test.mjs`, `node scripts/guards/module-table.mjs` | 0 (11/11), 0 (15 rows) |
| Docs links | `doc-links.test.mjs`, `doc-links.mjs --list` | 0, 0 |
| New CI step | `npx --no-install prettier --check --ignore-path=/dev/null .coderabbit.yaml` | 0 |
| no-exists-only (`main`'s copy) | `GUARDS_REPO=<clone> node <main>/no-exists-only-tests.mjs` | 0, 88 checked |
| QA scripts | `bash scripts/qa/qa.test.sh` (load 3.3 at start) | 0, 319/319 |
| Title, scope (`main`'s copies, #62's title and body) | `pr-title.mjs`; `plan-scope.mjs --title … --body-file …` | 0; 0, `Route: none needed` (the head's copy also prints that) |
| Label (`main`'s copy) | `harness-change.mjs --base origin/main` | lists 10 files, not `.coderabbit.yaml` (the head's lists it) |
| Secrets | `gitleaks git . --redact -c .gitleaks.toml --log-opts=origin/main..HEAD` | 0, 14 commits, no leaks |
| Merge result | `git merge-tree --write-tree origin/main HEAD` | `4c1aa2a`, the head's tree |
| CI on `e64ecae` | `gh pr checks 62`, job logs | all 21 jobs pass. The lint log runs the new step ("All matched files use Prettier code style!"). plan-scope prints `Route: none needed`. guards-selftest shows the 6 new tests ok. qa-scripts passes 319/319 with the 4 N4 lines. docs-links passes 11/11 with the S7 and N3 tests |

Not rerun: `npm run build` (CI's `build` passed on `e64ecae`), `test:int` (no API change) and `npm audit` (no dependency change).

## 2. The decision, attacked

I built my own table first (`10-route-table.txt`): 24 file sets × 5 titles, with and without `## Scope`, under `main`'s guard and the head's, plus the label from each one's `harness-change`. In summary:

| PR shape | `main` 6b7598c | head e64ecae |
| --- | --- | --- |
| `packages/config/eslint/index.js` alone (same for `tsconfig.base.json`, `allure/index.js`, a new file) | fix + Scope: pass, **no label**; any other title refused | `none`: pass, `harness`, under any title |
| a rule and its guard (`module-boundaries.js` + `module-table.mjs`) | refused on every route but plan | `none`: pass, `harness` (the intended exception) |
| `.coderabbit.yaml` alone | `none`: pass, no label | `none`: pass, `harness` |
| `packages/config/package.json` version bump + lockfile, deps title | deps pass | deps pass, `harness` |
| same, `scripts` changed | deps refused; **fix + Scope: pass, no label** | deps refused; fix refused (`HARNESS FILE`) |
| same, a new dependency | deps refused; fix + Scope: pass | deps refused; fix refused, so plan or `exempt` only (S2) |
| same, deleted, or renamed to `packages/config/pkg.json` | deps refused; fix + Scope: pass | deps refused; fix refused |
| a `package.json` one level deeper (`packages/config/eslint/package.json`) | deps refused (not a package file); fix + Scope: pass | `none`: pass, `harness` |
| `packages/config/.npmrc` | refused on every route (`NPMRC`), `harness` | same |
| lockfile alone | deps pass; fix pass | same |
| `apps/api/eslint.config.js` moved to `packages/config/eslint/api.js` | fix + Scope: pass | fix refused; plan only, or two PRs |
| a `packages/config/` file beside an `apps/` file, or `.coderabbit.yaml` beside one | fix + Scope: pass | fix refused (`HARNESS FILE`) |
| a plugin bump with its config edit (`package.json` + `index.js` + lock) | deps refused; fix + Scope: pass | deps refused; fix refused (S2) |
| a plan PR touching `packages/config/`, not named / named | refused / pass | same, plus `harness` |

**Paths on both lists on `main`.** Only `.npmrc` and `**/.npmrc` are on both. A file named exactly `.npmrc` is refused before any route on both heads, unchanged. But `**/.npmrc` compiles to `^.*\.npmrc$` (`lib.mjs` `globToRegExp`), so any product file whose name ends in `.npmrc` now leaves the product list. `apps/api/src/x.npmrc`, for example, needed a route on `main` and needs none on the head, though it is still labelled (N5, harmless). Is anything `main` judged now judged by nothing? No. Every case that left the routes carries the label, and the deps route still judges every field of `packages/config/package.json`.

**The author's eleven cases** (`34-author-cases.txt`, both guards) give exactly the author's verdicts:

- A1 passes the deps route on both.
- A2, A3 and B1 are refused on deps on both.
- B2 passes the fix route on `main` and is refused on the head (`HARNESS FILE`).
- B3 gets no route on both.
- C passes the fix route on `main` and is refused on the head.
- D1 is refused on the plan route on both; D2 passes it on both.
- E1 is refused on fix on `main` (`HARNESS FILE`) and passes with no route on the head.
- E2 gets no route on `main` and passes with no route on the head.

**The cheapest way to weaken a lint rule.**

- **No route and no label:** `scripts/dev-env.mjs`. It is on neither list on either head, and CI's `npm ci` runs it as the root `postinstall`; the lint log shows `> node scripts/dev-env.mjs --sync` before `npm run lint`. A one-file PR can make it rewrite `packages/config/eslint/*` in every later CI checkout. This was already true on `main` (N9).
- **With a fix route and no label:** a workspace's own `eslint.config.js` (S1).
- **Under `packages/config/` itself:** every change is now labelled (`20-label-probe.log`).

**Is the rule sound? A second opinion.** Yes, in its direction. Before this PR, the fix route let a `scripts` change to `packages/config/package.json` or a weakened rule through unlabelled, needing only the file's name under `## Scope`. Now every such change carries `harness`, the fix route refuses the lint config, and the deps route still judges `packages/config/package.json` field by field. The P1 to P5 mutants show the subtraction and the exception are each pinned.

It costs three things:

1. It trades more than the "one intended exception". Every PR that changes only `packages/config/**` loses the fix route's checks: each file named under `## Scope`, at most 10 files, and a `fix(...)` title. Any title now passes. #57 is the one change in the replay.
2. A `packages/config/package.json` change that is not a pure version bump has no route between plan PRs (S2). Examples: a new ESLint plugin, or a plugin major that needs its config edit, as `reactHooks.configs.flat['recommended-latest']` at `packages/config/eslint/index.js:43` will one day.
3. A PR that mixes the lint config, or `.coderabbit.yaml`, with product files must be split in two.

What I would do instead is keep the rule and make its exception two-sided. On the deps route, accept the `packages/config/**` files that come with a `packages/config/package.json` change; the PR is labelled anyway. Then name the `exempt` entry as the way to add a lint dependency between plan PRs. The other choice is to require harness-only PRs to name their files under `## Scope`. That gives back the one check the fix route did for them.

## 3. The label

With the head's `harness-change.mjs`, each new path is listed on its own, run through the CLI on a throwaway commit (`20-label-probe.log`). A commit that changes only `.coderabbit.yaml` is listed as `.coderabbit.yaml`. One that changes only `packages/config/eslint/index.js` is listed as that file. `main`'s copy prints "No harness files changed." for both.

CI runs the base's copy, so #62 itself was labelled by `main`'s list: ten files, without `.coderabbit.yaml`. The label is right anyway. The new behaviour first runs on the first PR whose CI starts after the merge. A PR whose CI ran before the merge keeps the old label until its next push. Today no open PR (#63, #61, #23, #16) touches either new path, so nothing changes label or verdict at the merge.

## 4. The CI step

I ran the step exactly as `ci.yml:28` has it (`21-ci-step.log`):

- On the head's file: exit 0.
- On `.coderabbit.yaml` as it was at `2e7e9d5`: exit 2 ("All mapping items must start at the same column (53:1)").
- The same file named in a `.prettierignore` or a `.gitignore`: the step still exits 2, while lint's `prettier --check .` exits 0.

The author is right about #55 N13. Lint's Prettier already read the file: `prettier --check .` exits 2 on `2e7e9d5`'s file when no ignore file names it. The step adds two things: an ignore file can no longer hide the file, and both ignore files are on neither list; and the failure gets a step of its own.

What the step does not see:

- A misspelt key, a value of the wrong type, a misspelt top-level key and a duplicate key all exit 0.
- CodeRabbit's published schema (draft 2020-12, 95,309 bytes, checked with the ajv 8 already in `node_modules`) refuses all of these except the duplicate key (`22-schema.log`).
- CodeRabbit's configuration page says a file that "fails to parse or has a wrong value type" is dropped for that review, so a wrong type costs as much as a parse error. Unknown v2 keys are only listed as unrecognized.
- `.coderabbit.yml` is read the same way, but `.coderabbit.yaml` wins when both exist, so `HARNESS` needs only the one name.

`auto_pause_after_reviewed_commits` checks out against the reference: an integer, minimum 0, default 5, "Set to 0 to disable". The head's file and `main`'s both validate against the schema.

## 5. The instructions

I ran lint on probe files in my clone and removed them afterwards (`23`, `24`, `25`).

- **`apps/api/src/**`, the forms it now names:** `createRequire` in a `.ts` file, `module.require` in a `.cts`, `vi.mock` and `vi.importActual` in a test, `declare module '../../orders/…'`, a `.js` file, and a symlink inside `src/`. Each draws 0 `poke/module-boundaries` reports, so lint lets them through. The control, a plain `catalog → orders` import, is refused (`crossing`).
- **The forms the modules and src instructions dropped:** health importing orders (`outside`), a `.mts` file, an `@poke-life/api/...` path, a template-literal `import()` (each `crossing`), and orders re-exporting catalog (`reexport`). All are refused, and each has a RuleTester case (gaps 1, 2, 3, 15 and 17).
- **`packages/domain`:** `fetch`, `setTimeout`, `process.env`, `Date.now`, `Math.random`, `module.require` in a `.cts`, a test that imports `zod`, and a symlink all draw 0 `poke/pure-imports` reports. The controls, `zod` and `node:fs` in a source file, are refused (`outside`).
- **Prisma.** The two migrations on `main` hold 49 Prisma headers of five forms:
  - init: 12 `AddForeignKey`, 7 `CreateEnum`, 12 `CreateIndex`, 10 `CreateTable`;
  - sandboxes: 2 `AddForeignKey`, 2 `AlterTable`, 3 `CreateIndex`, 1 `CreateTable`.

  These are exactly the five that `.coderabbit.yaml:52` names. Init also holds one hand-written line (`migration.sql:250`), which the wording still flags (N11).
- **`AGENTS.md:91-92`** covers only Prisma's headers. That is narrower than "a line a generator writes into a file it generates is not the author's comment", so it does not say more.

## 6. CodeRabbit's own reading

Its review is on this head: 6384594057, at `e64ecae`, after the coordinator's request. Its five pre-merge checks passed, the debt check among them. Inline comments: none. Its two findings:

- **Minor, the label is the only gate once the routes step aside.** Its facts are true: `pr-guards.yml:156` only warns when the label write fails. On `main`, the same PR needed a fix route that only asks for each file's name, also without a label. So this is a narrowing, not a new hole. It would bite only on a read-only token, such as a fork PR (N3).
- **Trivial, a successful save does not prove the summary was scanned.** True. My CR3 case put a `\^@` in a coverage `pct`. `summary.md` came out as not text, and `save-log.sh` left it out ("not text (NUL bytes): summary.md") and exited 0. `archive-ci-run.sh` then printed the summary, so the log shows a summary the archive does not hold.

  I found no token that gets through this way. My CR2 case spelt a token with JSON `\u` escapes; gitleaks decoded them in the kept `coverage-summary.json`, the save exited 3, and nothing was printed. Every value in the summary comes from a file the save keeps and scans, and `main` printed the summary before any save at all (N4).

## 7. S7, N3, N7 and N4

Each was broken on its own, with the check's own command (`28-mutants.txt`, `29-mutants-which-test.txt`):

- H1 fails only "src/common allowed every module in the rule only fails on its row".
- B5 fails only the `#54 N7` test.

| Mutant (mine unless named) | Result |
| --- | --- |
| H1 (author): the `src/common` edge cell fixed to `none` | killed by the S7 test alone |
| MT1: the edge column left out of `compare()` | killed (5 self-tests fail) |
| MT2: the `src/common` cell probed from a module file | killed |
| MT3: the root not passed | killed by the N3 test alone |
| MT4 / MT5: root `…/apps/api/src` / `/repo` | killed (8 tests fail, and the guard exits 1) |
| MT6: the root under an option key the rule does not read | killed by the N3 test |
| B5 (author): the 13c heading's title alone | killed by the N7 test alone |
| N7a / N7b / N7c: the heading's number changed / the heading deleted / demoted to `###` | killed |
| N7f: the check compares the number only, run with B5 | survives, so the title comparison alone catches B5 |
| N4-a (author): `cat summary.md` before the save | killed |
| N4-b / c / d / e: to stderr before the save / in an EXIT trap / only on failure / `save \|\| true` | all killed by the author's N4 lines |

The N7 check on `main`'s plan finds 29 headings and no disagreement, as the author says. An honest edit can trip it in three ways, all with a clear message (N7):

- a note after a heading's title;
- a second table whose rows start `| <id> | \`…\``, which also trips the existing table test;
- sections in a different order from the table.

## 8. The archive script

When the save refuses (run 504), nothing of the summary is printed. When it accepts (run 505), `# CI run 505` is printed after it. I reproduced both in a reduced copy of `qa.test.sh` (`26-n4-only.sh.txt`, 24/24), and the full `qa.test.sh` passes 319/319.

This PR's own runs were archived by `test-logs` from the default branch, so with `main`'s copy. In the archive log of CI run 49964075947, `# CI run 49964075947` is printed at 03:02:36 and `saved: ci/2026-12-17/ci-49964075947-1-e64ecae` follows at 03:02:41. That is `main`'s order, as expected. The new order runs only after the merge, and the head's `qa-scripts` job shows the four N4 lines passing.

## 9. Mutants

28 in all, each run alone with the command CI runs, and the clone was clean after each run.

| Mutant | What it changes | Result |
| --- | --- | --- |
| P1 | the harness list not subtracted (`main`'s rule) | killed by "a lint rule and its guard … need no route" |
| P2 | the exception widened to every file | killed (same test) |
| P3 | the exception widened to a `package.json` at any depth | **survives** (N6) |
| P4 | the exception removed | killed by "packages/config/package.json stays a product path" |
| P5 | the exception narrowed to the root `package.json` | killed (same test) |
| P6 / P7 | `packages/config/**` / `.coderabbit.yaml` dropped from `HARNESS` | killed by the gap 4 test |
| P8 / P9 | `packages/config/**` narrowed to `packages/config/*` / `packages/config/eslint/**` | killed |
| P10 | `main`'s whole `HARNESS` list (the author's red) | killed by 3 tests |
| C1 | the parse step ends `\|\| true` | **survives** (S3) |
| C2 | `continue-on-error: true` on the step | killed by `defect-register.test.mjs` |
| C3 | `--ignore-path=/dev/null` dropped | **survives** (S3) |
| C4 | the step checks another file | **survives** (S3) |
| MT1 to MT6 | see item 7 | killed |

## 10. Replay

I ran `main`'s `plan-scope` and the head's over the last fifteen merged PRs, with the title, body and files of each from GitHub. Package fields and the lockfile were read from each PR's own base and head (`30-replay.md`).

| PR | `main` | head | |
| --- | --- | --- | --- |
| #60 | none, pass, harness | none, pass, harness | same |
| #59 | plan, pass | plan, pass | same |
| #58 | none, pass, harness | none, pass, harness | same |
| #57 | **fix, pass, no label** | **none, pass, harness** | differs: all 7 files are `packages/config/eslint/**` or docs. The decision intends this |
| #56 | plan, pass | plan, pass | same |
| #53 | none, pass, harness | none, pass, harness | same |
| #55 | none, pass, harness | none, pass, harness | same (`.coderabbit.yaml` is now one of its harness files) |
| #54 | none, pass, harness | none, pass, harness | same |
| #52 | plan, pass | plan, pass | same |
| #51 | none, pass, harness | none, pass, harness | same |
| #50 | plan, pass | plan, pass | same |
| #49 | none, pass, harness | none, pass, harness | same |
| #47 | plan, pass, harness | plan, pass, harness | same (`packages/config/allure/*` now harness too) |
| #48 | none, pass, harness | none, pass, harness | same |
| #45 | none, pass, harness | none, pass, harness | same |

One difference in fifteen, and the decision intends it.

## 11. The author's departures

- **The schema check is left out.**
  - The reason is true. The only validator for draft 2020-12 is ajv 8.20.0, which arrives only through `prisma → @prisma/dev → @prisma/streams-local` (`npm ls ajv`); ESLint's ajv is 6. The schema is 95,309 bytes.
  - It is safe, because it is named as debt.
  - It costs this: a wrong value type drops the whole file for a review, the same as a parse error, and the step passes it (N2).
- **The second half of #57 N3 is dropped.**
  - The reason is not true. 48 of the 50 RuleTester cases in `module-boundaries.test.js` call the rule with no `root` (N1).
  - It is safe today. Every lint config passes `root` (`packages/config/eslint/index.js:39-40`), and so does the guard (`module-table.mjs:29`), which MT3 and MT6 pin.
  - It costs nothing yet, but the rule's own cases exercise the fallback, not the path lint takes.
- **"health needs only prisma" taken out.**
  - True: no such rule is written. Design §6.6 has no health row, and `docs/architecture.md:74` lets code outside `modules/` import `src/common` and every infrastructure module. Health already imports `AppError` and `Policy` from `src/common`, so the sentence was already wrong on `main`.
  - Safe, and costs nothing.
- **`docs/architecture.md` not changed in the second round.**
  - Not safe. Row 203 still says only plan PRs and dependency updates are "labelled, not stopped". Since the second round, a PR that changes only the lint config is also labelled, not stopped, under any title, with no route. Part of S1.
- **The new behaviour is shown only by the self-test.**
  - True: `pr-guards` runs the base's copies (`extract-base.sh`).
  - Safe: my route table, the label probe and the replay run the head's copy directly.
  - It costs only that the first live run is the first PR after the merge, and no open PR touches the new paths.

## 12. Scope and hygiene

- **Scope.** The diff holds the twelve files the body names (`35-scope.txt`). None is under `apps/` or `packages/`. `save-log.sh`, `docs/quality/README.md` and `qa-scripts.yml` are untouched. `qa.test.sh` has a single hunk, `+12`, after the eval cases, and its `junit_in` stub is read by nothing after the block.
- **The label is right.**
- **The body** is 34 lines with the six headings in order. Its figures match my runs: 81, 11, 319, 95 KB, and #12 and #19 for rows 1 and 4a. Two exceptions: "eight small holes" (N8), and the N3 sentence (N1).
- **No added comment** in any of the 14 commits (`git show` of each, comment markers at line start: 0). Every hit of the skill's grep is inside a string.
- **No private address, port, machine path or token-shaped literal:**
  - in the added lines of any of the 14 commits, the commit messages and identities, the body, or the author's three comments;
  - in the author's 51 saved logs on `qa-logs` `pr/62/`. The only hit is a public heading anchor of `docs/quality/README.md`.
  - The test tokens in the new `qa.test.sh` block are built at run time (`fake_token`).

## Blockers

None.

## Should fix

**S1. The row this PR adds to the enforced table promises more than any check holds, and CodeRabbit's new instructions rely on it.**

`docs/architecture.md:203` says "The edges are enforced at all (ADR 0002)". It also says "the lint-config cases … fail when a rule is unplugged".

The file that turns both rules on, `packages/config/eslint/index.js`, is now harness. But each workspace's own `eslint.config.js` is a product path on no harness list: `apps/api`, `apps/web`, `packages/domain`, `packages/contracts`, and `e2e/eslint.config.mjs`. A rule switched off there for one folder is caught by nothing. The lint-config cases probe five API paths (`packages/config/eslint/module-boundaries.test.js:346-357`) and only `src/index.ts` of each pure package (`pure-packages.test.js:147`).

Repro (`31-workspace-config.log`):

- `apps/api/eslint.config.js` gains `{ files: ['src/modules/orders/**'], rules: { 'poke/module-boundaries': 'off' } }`.
- `src/modules/orders/qa-probe-users.ts` imports `../users/users.service.js`, which orders may not call.
- `npm test -w @poke-life/config` exits 0 (97/97), `eslint --max-warnings 0` on the file exits 0, `module-table.mjs` exits 0, and `harnessFiles` returns `[]`.
- A `fix(...)` title that names both files under `## Scope` takes it, with no label.

The same hole is on `main`. What is new is that this PR's row says it is closed, and its instructions now tell CodeRabbit "Which module a file may import is lint's check" (`.coderabbit.yaml:18`) and "Flag only what that row says it does not see" (`:24`). So the review would not flag it either.

The row's "Does not see" cell has a second gap. It names only plan PRs and dependency updates as "labelled, not stopped". Since the second round, a PR that changes only the lint config also passes, with no route, under any title.

Fix, either of:

- add `apps/*/eslint.config.js`, `packages/*/eslint.config.js` and `e2e/eslint.config.mjs` to `HARNESS`;
- or keep the row to `packages/config/**`, and name workspace overrides in its "Does not see" cell and in the `apps/api/src/**` instruction.

Either way, add the no-route case to the cell.

**S2. A lint dependency has no route between plan PRs, and the guard's own message sends the author to a route that refuses it.**

Repro (`32-lint-dependency.txt`, `checkScope` of both heads):

- **A new plugin** in `packages/config/package.json` with the lockfile, title `chore(deps)`: refused with "a new dependency (… add it in the plan PR that needs it, or in a fix(<scope>) PR that names the package.json under ## Scope)" (`scripts/guards/plan-scope.mjs:185`).
- **The same, as its own `fix(lint)` PR** with both files named under `## Scope`: refused with "HARNESS FILE: packages/config/package.json (harness changes go in their own PR)" (`:319`). It already is in its own PR.
- **A plugin major with the config edit it needs** (`package.json`, `eslint/index.js` and the lock): refused on deps (`NOT A PACKAGE FILE`) and on fix (`HARNESS FILE`).

`main` takes all three on the fix route. On the head there are only two ways forward:

- an open plan PR that names the file under `## Scope`, which the message and `scripts/guards/README.md:52` do say;
- an `exempt` entry for that PR number, merged first (`README.md:87`), which nothing names for this case.

After PR 22 only `exempt` is left. The new README bullet (`:47-48`) says the fix route refuses the file, but not where it goes instead. Renovate will open the third shape: a major of `eslint-plugin-react-hooks` that renames the `recommended-latest` preset used at `packages/config/eslint/index.js:43`.

Fix, at least: correct the message at `plan-scope.mjs:185` for a `package.json` that is harness, and name the `exempt` way in the deps bullet. Better: let the deps route take `packages/config/**` files beside a `packages/config/package.json` change; the PR is labelled `harness` anyway.

**S3. Nothing pins the new parse step.**

Three mutants survive both `guards.test.mjs` and `defect-register.test.mjs` (`28-mutants.txt`): C1 (`… .coderabbit.yaml || true`), C3 (`--ignore-path=/dev/null` dropped) and C4 (the step pointed at another file). Only C2 (`continue-on-error`) is caught.

The step at `.github/workflows/ci.yml:27-28` is requirement 3's whole check. The repository already pins a CI step this way: `defect-register.test.mjs` refuses the audit step with `|| true`, `continue-on-error`, `if: false`, or a replaced command (S8).

Fix: a case that reads `ci.yml` and fails unless the `lint` job runs `npx --no-install prettier --check --ignore-path=/dev/null .coderabbit.yaml` with no `|| true`, `continue-on-error` or `if:`.

## Notes

- **N1. The reason for dropping #57 N3's second half is not true.**
  - The body says: "Nothing calls either lint rule without a root any more (the module-table guard was the last caller)."
  - In fact 48 of the 50 RuleTester cases in `module-boundaries.test.js` (from `:27`) pass no `options` and run through the `apiRoot` guess. I counted by stubbing `RuleTester.run`. For `pure-imports` it is 0 of 17.
  - No verdict is wrong today, and the guard half is pinned (MT3, MT6).
  - The coordinator dropped the second half on this ground, so it may want to look again: `findLastIndex`, or a required `root` with a root given to the 48 cases. Correct the sentence in the body either way.
- **N2. The step passes a wrong value type.** CodeRabbit drops the whole file for a wrong type, as for a parse error. `auto_pause_after_reviewed_commits: none` passes the step with exit 0; the schema refuses it. It is named as debt, so this needs nothing now. The real schema check is what closes it.
- **N3. CodeRabbit's minor finding holds.** `pr-guards.yml:156` only warns when the label write fails. A PR that changes only `packages/config/**` and runs on a read-only token would pass `plan-scope` unlabelled; on `main` it needed only to name its files. The job summary still lists the files, and the reviewer reads the changed paths, not the label.
- **N4. CodeRabbit's trivial finding holds, with no leak found.** `scripts/qa/archive-ci-run.sh:62` prints `summary.md` even when the save left it out as not text (CR3). Printing it only when `not-kept.txt` does not name it would close that.
- **N5. `**/.npmrc` matches any name ending in `.npmrc`.** That is `harness-change.mjs:23` through `globToRegExp`. With the new rule, `apps/api/src/x.npmrc` leaves the product list. It is harmless, since npm reads only `.npmrc`, but `**/.npmrc` is not what the glob means to a reader.
- **N6. P3 survives.** Nothing pins that a `package.json` deeper than `packages/*/package.json` (for example `packages/config/eslint/package.json`) needs no route. The mutant only makes the guard stricter, so it fails closed. A one-line case would pin it.
- **N7. The heading check is strict about form and order** (`scripts/guards/guards.test.mjs:42`). Each of these trips it:
  - a note after a heading's title;
  - a second table whose rows start `| <id> | \`…\``;
  - sections out of the table's order.

  Its message names the heading, so an author can see why. Nothing to change unless such an edit is wanted.
- **N8. The body says "eight small holes".** The PR closes nine: gap 4, plus #55 S7 and N11 to N14, #57 N3, #54 N7 and #60 N4.
- **N9. Already on `main`, not this PR.** Two files on neither list weaken lint with no route and no label:
  - `scripts/dev-env.mjs` runs in every CI job's `npm ci` as the root `postinstall` (`package.json:22`), before `npm run lint`;
  - `.prettierignore` can hide any file from lint's Prettier.

  `scripts/dev-env.mjs` belongs in `HARNESS` in a later harness PR.
- **N10. Two instructions outside requirement 6 still ask for what lint checks.**
  - `src/common` at `.coderabbit.yaml:25-27`: "imports no module and not `@poke-life/domain`".
  - `packages/contracts` at `:39-41`: "an import from outside this package other than zod".

  Both rules are in the enforced table (`docs/architecture.md:200-201`). The `apps/api/src/**` instruction says "Flag only what that row says it does not see" (`:24`), and its path also matches `src/common`. A later harness PR could trim them.
- **N11. The new comment wording flags the hand-written line in the init migration** (`apps/api/prisma/migrations/20261129114534_init/migration.sql:250`, "-- Row rules Prisma cannot express … Hand-written"). The builder of PR 17 should not copy it as a header for the `CHECK` block. Two more gaps:
  - Prisma's `/* Warnings: … */` block in a destructive migration is generated too, but it is not a header. Whether "and the like" covers it is for CodeRabbit to guess.
  - The review skill's comment grep (`//|/\*|#`) cannot see `--`, so only CodeRabbit checks "a comment you add there is".
- **N12. The README's harness list is incomplete, and now carries weight.** The `harness-change` row at `scripts/guards/README.md:24` still leaves out `.gitleaksignore`, `.npmrc` and `**/.npmrc`. Line 30 now defines product paths as "less every harness path (`harness-change`, above)".

## Not verified

- **CodeRabbit on a later PR.** I did not see how it reads the new instructions on a later PR, or whether it merges two path instructions that match the same file. Its review here covers only this PR's own diff.
- **The read-only-token label path (N3).** I reasoned it from `pr-guards.yml`; I did not run it.
- **The `exempt` way out of S2.** Not run end to end: it needs a merged harness PR first.
- **`npm run build`, `test:int`, `npm audit`.** Not rerun. CI's `build` passed on `e64ecae`, and the PR changes no API code and no dependency.
- **CodeRabbit's schema.** I validated the file by hand, against a downloaded copy of the schema with the ajv 8 already in `node_modules`. The repository holds neither.

Three read-only agents (two skeptics, one critic) checked S1, S2 and this write-up against the code. Neither skeptic refuted S1 or S2. Their corrections are folded in above, and their reasoning is `36-skeptics.md` in the logs.

## Checklist

- `scope`: pass. The twelve files the body names; none under `apps/` or `packages/`; the three excluded files untouched; `qa.test.sh` changed in one hunk, the author's block (`35-scope.txt`).
- `tests_added`: pass.
  - Requirements 1 and 2: the gap 4 test and four route tests.
  - Requirement 3: the step itself, shown red. It is unpinned (S3).
  - Requirements 7, 8, 9 and 10: the S7, N3, N7 and N4 checks.
  - Requirements 4, 5 and 6 are configuration and instruction text. I checked them against the schema and with lint probes.
- `failing_first`: pass. The author's logs show each check red. I reproduced each one red on its own: the gap 4 test with `main`'s list (P10, exit 1), the step on `2e7e9d5` (exit 2), H1, B5 and N4-a (exit 1 each), `main`'s product rule (P1), the exception removed (P4), and the root not passed (MT3).
- `no_comments`: pass. No added comment in any of the 14 commits, in shell, YAML or `.mjs`.
- `no_secrets`: pass. gitleaks found nothing in the 14 commits, and the hygiene grep found nothing in the commits, messages, body, comments, or the author's 51 logs.
- `live_scenario`: pass. The replay of fifteen merged PRs through both guards found one difference, #57, which the decision intends.

```json
{
  "verdict": "pass with conditions",
  "commit": "e64ecaef193e65c566975bf02b801ff1ad68fe9b",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "The new enforced-table row claims the edges change only as a harness change, but a workspace eslint.config.js (product, unlabelled) can switch a rule off for one module and nothing fails; CodeRabbit is now told to trust the row",
      "evidence": [
        { "file": "docs/architecture.md", "line": 203 },
        { "file": "packages/config/eslint/module-boundaries.test.js", "line": 346 },
        { "file": ".coderabbit.yaml", "line": 18 },
        { "file": ".coderabbit.yaml", "line": 24 },
        {
          "command": "apps/api/eslint.config.js + { files: ['src/modules/orders/**'], rules: { 'poke/module-boundaries': 'off' } }, orders imports users; npm test -w @poke-life/config; eslint the file; module-table.mjs; harnessFiles",
          "output": "exit 0 (97/97); exit 0; exit 0 (15 rows); []"
        }
      ]
    },
    {
      "id": "S2",
      "severity": "should-fix",
      "title": "A new lint plugin, or a plugin bump with its config edit, has no route between plan PRs; the deps message sends the author to the fix route, which now refuses packages/config/package.json even in its own PR",
      "evidence": [
        { "file": "scripts/guards/plan-scope.mjs", "line": 185 },
        { "file": "scripts/guards/plan-scope.mjs", "line": 319 },
        { "file": "scripts/guards/README.md", "line": 47 },
        {
          "command": "checkScope on main and head: new plugin (deps, then fix with Scope), plugin bump + eslint/index.js (deps, fix)",
          "output": "main: deps refused, fix PASS, fix PASS; head: deps refused, fix refused HARNESS FILE, deps refused NOT A PACKAGE FILE, fix refused HARNESS FILE"
        }
      ]
    },
    {
      "id": "S3",
      "severity": "should-fix",
      "title": "The new .coderabbit.yaml parse step is pinned by nothing: || true, a dropped --ignore-path=/dev/null and another file each pass every check",
      "evidence": [
        { "file": ".github/workflows/ci.yml", "line": 28 },
        {
          "command": "mutants C1, C3, C4 on ci.yml; node scripts/guards/guards.test.mjs; node scripts/guards/defect-register.test.mjs",
          "output": "guards.test exit 0, defect-register.test exit 0 for each"
        }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "The body's reason for dropping #57 N3's second half is not true: 48 of 50 module-boundaries RuleTester cases call the rule with no root",
      "evidence": [{ "file": "packages/config/eslint/module-boundaries.test.js", "line": 27 }]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "The parse step passes a wrong value type, which CodeRabbit treats like a parse failure; named debt",
      "evidence": []
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "CodeRabbit's minor finding holds: a failed label write only warns, and the label now carries what a route did for lint-config PRs",
      "evidence": [{ "file": ".github/workflows/pr-guards.yml", "line": 156 }]
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "CodeRabbit's trivial finding holds: a summary the save left out as not text is still printed; no token leak found",
      "evidence": [{ "file": "scripts/qa/archive-ci-run.sh", "line": 62 }]
    },
    {
      "id": "N5",
      "severity": "note",
      "title": "**/.npmrc matches any name ending in .npmrc, so such a product file now leaves the product list",
      "evidence": [{ "file": "scripts/guards/harness-change.mjs", "line": 23 }]
    },
    {
      "id": "N6",
      "severity": "note",
      "title": "Mutant P3 survives: nothing pins that a nested package.json under packages/config needs no route (the mutant only makes the guard stricter)",
      "evidence": [{ "file": "scripts/guards/plan-scope.mjs", "line": 214 }]
    },
    {
      "id": "N7",
      "severity": "note",
      "title": "The heading check also trips on a note after a heading, a second table of the same shape, or sections out of order",
      "evidence": [{ "file": "scripts/guards/guards.test.mjs", "line": 42 }]
    },
    {
      "id": "N8",
      "severity": "note",
      "title": "The body says eight small holes; the PR closes nine",
      "evidence": []
    },
    {
      "id": "N9",
      "severity": "note",
      "title": "Already on main: scripts/dev-env.mjs (run by every CI npm ci) and .prettierignore are on neither list, so they weaken lint with no route and no label",
      "evidence": [{ "file": "package.json", "line": 22 }]
    },
    {
      "id": "N10",
      "severity": "note",
      "title": "The src/common and contracts instructions still ask for what lint checks, and overlap the apps/api/src/** 'flag only' instruction",
      "evidence": [{ "file": ".coderabbit.yaml", "line": 27 }]
    },
    {
      "id": "N11",
      "severity": "note",
      "title": "The new comment wording flags the init migration's hand-written header; the review grep cannot see SQL comments",
      "evidence": [
        { "file": "apps/api/prisma/migrations/20261129114534_init/migration.sql", "line": 250 }
      ]
    },
    {
      "id": "N12",
      "severity": "note",
      "title": "The README's harness-change list omits .gitleaksignore and .npmrc, and now defines product paths",
      "evidence": [{ "file": "scripts/guards/README.md", "line": 24 }]
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "12 files, none under apps/ or packages/, the three excluded files untouched, qa.test.sh one hunk (the author's block)"
    },
    "tests_added": {
      "result": "pass",
      "reason": "gap 4 and four route tests, the S7, N3 and N7 tests, the N4 qa.test.sh block; the CI step is the check itself (unpinned, S3); the rest is configuration text, checked by schema and lint probes"
    },
    "failing_first": {
      "result": "pass",
      "reason": "author's logs show each red; reproduced P10, 2e7e9d5 step (exit 2), H1, B5, N4-a, P1, P4 and MT3 red on their own"
    },
    "no_comments": {
      "result": "pass",
      "reason": "no added comment in any of the 14 commits (shell, YAML, .mjs)"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks over 14 commits clean; no private address, port, path or token-shaped literal in commits, messages, body, comments or the author's 51 logs"
    },
    "live_scenario": {
      "result": "pass",
      "reason": "replay of the last 15 merged PRs through main's and the head's plan-scope: 1 difference (#57), intended by the decision"
    }
  }
}
```

Verdict: pass with conditions

