# Review 6388051645 on #62

- Reviewed commit: `2f8c967195e162f47896d826df8d163d9b981d0e`
- Submitted: 2026-12-17T09:00:30Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/62#pullrequestreview-6388051645

Independent QA review (re-review) by a Claude Opus 5.5 agent working for Kane, of commit 2f8c967195e162f47896d826df8d163d9b981d0e, run in a fresh scratch clone of that head (GitHub's merge of the author's `cbc2d28` with `main` `5943ce2`) on the shared build host.

**Pass with conditions.** The three Should-fix items of my review of `e64ecae` (6385853248) are fixed, and so are N1, N4, N6, N8, N9, N10 and N12. Every new check goes red on its own break, and nothing the merge of `main` brings touches this PR's files. Two things should still change, because a later PR will hit them:

- S1: the new `**/eslint.config.*` pattern also matches ordinary source modules, such as `apps/api/src/orders-eslint.config.ts`. Because a harness path is never a product path, such a file now needs no route. CodeRabbit's review of this head found the same.
- S2: the third member of S1's kind, a workspace's `lint` script replaced, is still open, and the enforced-table row says nothing of it. This PR's own CodeRabbit instructions defer to that row.

Logs: [qa-logs `pr/62/2f8c967/review-20261217T085948Z`](https://github.com/KaneNguyen03/poke-life/tree/6c74d5566258affcf27e54b391f2941aa1d24f7f/pr/62/2f8c967/review-20261217T085948Z).

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Install | `npm ci` | 0 |
| Lint (with the parse step) | `npm run lint` | 0 |
| Typecheck | `npm run typecheck` | 0 |
| Unit | `npm test` | 0 |
| Guards self-test | `node scripts/guards/guards.test.mjs` | 0, 86 ok |
| Module-table self-test, guard | `module-table.test.mjs`, `module-table.mjs` | 0 (11/11), 0 |
| Docs links | `doc-links.test.mjs`, `doc-links.mjs --list` | 0, 0 |
| The parse step | `npx --no-install prettier --check --ignore-path=/dev/null .coderabbit.yaml` | 0 |
| defect-register, v1 checks | `defect-register.test.mjs`, `v1-checks.mjs` | 0, 0 (8/8 hold) |
| no-exists-only (`main`'s copy) | `GUARDS_REPO=<clone> node <main>/no-exists-only-tests.mjs` | 0 |
| QA scripts | `bash scripts/qa/qa.test.sh` | 0, 321/321 |
| Title, scope (`main`'s copies, #62's title and body) | `pr-title.mjs`; `plan-scope.mjs --base origin/main` | 0; 0, `Route: none needed` (the head's copy also prints that) |
| Secrets | `gitleaks git . --redact -c .gitleaks.toml --log-opts=origin/main..HEAD` | 0, 20 commits, no leaks |
| The merge | `git log -1 --format=%P HEAD`; `git diff --name-only HEAD^1 HEAD` | parents `cbc2d28` and `5943ce2`, which is `origin/main`; it brings 18 files (17 under `apps/web/`, `e2e/header.spec.ts`), none of the PR's twelve; `git merge-tree --write-tree HEAD^1 origin/main` equals the head's tree `4c35b37` |
| CI on `2f8c967` | `gh pr checks 62`, each run's `head_sha` | all 21 pass: api, audit, build, defect-register, docs-links, e2e, guards-selftest, harness-change, lint, migrate-diff, plan-scope, planted-defects, planted-defects-db, planted-defects-v1, planted-runner-selftest, pr-title, qa-scripts, secret-scan, typecheck, unit, and CodeRabbit |

Not rerun: `npm run build` (CI's `build` passed on `2f8c967`), `test:int` (no API change) and `npm audit` (no dependency change).

## 1. S1: every `eslint.config.*` a harness file

**My repro again, on the head** (`11-s1-repro.log`). `apps/api/eslint.config.js` switches `poke/module-boundaries` off for `src/modules/orders/**`, and `orders` imports `users`:

- `npm test -w @poke-life/config` exits 0 (97/97), and `eslint --max-warnings 0` on the file exits 0. That is unchanged, as the author says.
- `harnessFiles` now returns `["apps/api/eslint.config.js"]`.
- A `fix(api)` title that names both files is refused with `HARNESS FILE: apps/api/eslint.config.js`.
- The override alone needs no route and is labelled.

So the override can no longer arrive unlabelled. The two-PR split carries the label on the first PR.

**Any depth is right.** ESLint 10.16 reads the nearest `eslint.config.*`. With a nested `apps/api/src/modules/orders/eslint.config.js` that declares no rules, the same forbidden import passes `eslint --max-warnings 0` (exit 0, `42-nested-config.log`). The pattern therefore has to reach inside `src/`, and this PR also closes that variant, which on `main` was a product file passing the fix route unlabelled.

**The four shapes the author pins** (test `#62 S1`) are all harness: the root, `apps/api`, `e2e`, and the not-yet-existing `apps/kiosk`. The test's one negative case is a plain `x.ts`.

**What else it matches.** `globToRegExp` turns `**/` into `.*` and drops the slash (`lib.mjs:22-25`), so `**/eslint.config.*` is `^.*eslint\.config\.[^/]*$` (S1). I ran each file below alone, under a `docs(...)` title (`10-route-table.md`, rows L1 to L4). `main` and `e64ecae` refused each with no route; the head passes each with no route, labelled:

| File | Is it an ESLint config? |
| --- | --- |
| `apps/web/src/features/menu/myeslint.config.tsx` | no |
| `packages/domain/src/bowl-eslint.config.ts` | no |
| `apps/api/src/eslint.config.helper.ts` | no: ESLint loads only `eslint.config.{js,mjs,cjs,ts,mts,cts}` |
| `apps/web/src/features/menu/eslint.config.tsx` | no |

**The cell's new text is true.** `docs/architecture.md:203` now says "A PR that changes only lint configuration and no product path passes with no route, under any title". Row F20b (`apps/api/eslint.config.js` alone, `docs` title) shows exactly that: refused with no route on `main` and `e64ecae`, and on the head no route, pass, labelled.

**The replaced `lint` script** (`12-lint-script.log`). On the head, set `apps/api/package.json` `"lint": "true"` and add the orders-to-users import:

- `npm run lint -w @poke-life/api` prints `> true` and exits 0.
- `harnessFiles(["apps/api/package.json"])` returns `[]`.
- `v1-checks.mjs` reports "8/8 hold"; M5 reads only `--fix`.
- A `fix(api)` title that names it passes on `main`, `e64ecae` and the head, unlabelled (row L5).

**Is it on `main` too?** Yes.

**Does anything here claim it closed?** Not in words, and that is the trouble. The row at `docs/architecture.md:203` says "The edges are enforced at all". Its "Does not see" cell names only the no-route and labelled cases. The body's Tradeoffs and the README never mention it. And this PR's `.coderabbit.yaml:24` tells CodeRabbit to "Flag only what that row says it does not see". Only the author's comment names the hole.

**How bad?** As bad as S1 was. One fix PR with two named files switches the boundary rule off for a whole workspace. No check, label or instruction catches it.

**Ending the kind.** This is the third member of one kind:

1. the shared rules (closed in round 1);
2. a workspace override (closed here);
3. the script that runs lint (open).

Each fix so far guards one input. What ends the kind is testing the effect: planted cases in the `pr` tier that plant a forbidden cross-module import in `apps/api`, and a forbidden import in `packages/domain` and in `packages/contracts`. Each would run `npm run lint` from the root, the command CI runs, and be caught by its rule id.

`planted-defects` takes its runner and case definitions from the base and the product paths from the PR (`planted-defects.yml:18-28`). So shared rules, a workspace override, a nested config, a lint script, an ignore file or a CI edit would each leave the plant uncaught, and the job would go red.

Today two planted lint cases exist, `p12-lint-any-web` and `p12-lint-unused-var`. They run `npm run lint -w` for `web` and `domain` only, so they already catch a replaced `lint` script in those two workspaces, but not in `api`, `contracts` or `config`. Neither plants a boundary or purity violation.

New planted cases belong in the next harness PR, with their own review. This PR only needs to stop claiming more than it holds (S2).

## 2. S2: a lint dependency's way in

**My three shapes on the three guards** (rows F7, F18, S2c, F24 of `10-route-table.md`):

| Shape | `main` | `e64ecae` | head |
| --- | --- | --- | --- |
| new plugin + lock, `chore(deps)` | refused (sends it to fix) | refused, H | refused, H; the message names an open plan PR or an `exempt` entry |
| same, its own `fix(lint)` PR, named | fix, pass, no label | refused (`HARNESS FILE`) | refused (`HARNESS FILE`) |
| plugin major + `eslint/index.js` + lock, `fix(deps)` | refused (`NOT A PACKAGE FILE`) | refused | **deps, pass, H** |

**Which files may now ride a `chore(deps)` / `fix(deps)` / `build(deps)` title** (`plan-scope.mjs:281-292`):

- **Which files:** a changed file that is not a deps-route package file, is harness, and sits under the folder of a changed `package.json`. That `package.json` must itself be both a deps-route file and harness.
- **Today:** only `packages/config/package.json` qualifies, so any file under `packages/config/` rides beside it. Its fields, entries and the lockfile are still judged: `scripts` is refused (`NOT A DEPENDENCY FIELD`), a `github:` entry is refused, and a new entry is refused.
- **Refused alongside it:**
  - `.coderabbit.yaml` (D1);
  - `scripts/guards/plan-scope.mjs` (D2);
  - `apps/api/eslint.config.js` (D3);
  - a file under `apps/` (S2d);
  - `packages/configx/x.js` (D8);
  - `packages/config/.npmrc`, by the npmrc check (D9).
- **A second package's `package.json`** (`packages/domain`) is judged as before and opens no folder. With it alone, `eslint/index.js` is refused (D5).
- **Does anything `main` refused for its content now pass unlabelled?** No. Every file that can ride is harness, so it is labelled. A harness file alone already needs no route here. A whitespace-only `package.json` edit opens the folder too (D6), but its riders pass with no route without it.

**The message** (`plan-scope.mjs:174-177`) names two ways, and both work (`16-s2-ways.txt`):

- An `exempt` entry for the PR's number: `exempt`, pass.
- An open plan PR (17) that names the new plugin's files under `## Scope`: it passes when `package.json`, `eslint/index.js` and `package-lock.json` are all named. Naming only "this package.json", as the message says, leaves `NOT EXPLAINED: package-lock.json`, and the guard prints that line (N3).

**Mutants of the new route** (`15-mutants-deps.txt`):

| Mutant | Result |
| --- | --- |
| W1: any harness file rides, wherever it is | killed by `#62 S2` |
| W5: the harness message dropped | killed by `#62 S2` |
| P3 (my first round's survivor) | killed by `#62 N6` |
| W2: any file under the folder rides | survives; equivalent today, since every file there is harness |
| W3: every changed `package.json` opens its folder | survives |
| W4: the folder prefix without its slash | survives |

W3 and W4 only let more harness files ride, all labelled (N2).

## 3. S3: the parse step pinned

Each break was applied alone to `ci.yml` and judged by `guards.test.mjs` (`13-s3-pin.txt`):

| Break | `#62 S3` |
| --- | --- |
| C1 `\|\| true` | red |
| C2 `continue-on-error: true` | red |
| C3 `--ignore-path=/dev/null` dropped | red |
| C4 another file | red |
| C5 `if: false` | red |
| C6 `shell: true {0}` on the step, so the command never runs | **green** |
| C7 a step before it that writes a valid `.coderabbit.yaml` | **green** |
| C8 `defaults.run.shell: true {0}` on the lint job | **green** |
| honest: the step renamed | green |
| honest: another plain step added | green |
| honest: the step moved after `npm run lint` | green |
| honest: an upload step with `if: always()` added to the job | **red** |

The pin uses `runsExactly` (`v1-checks.mjs:29-39`). It has the same reach as the existing pin of the audit step: the exact `run:` line, and no `continue-on-error` or `if:` anywhere in the job. That explains the last four rows (N1).

## 4. The notes of my first review

| Note | Now |
| --- | --- |
| N1 | Closed. Body: "No caller outside the rules' own tests calls either lint rule without a `root` … 48 of the 50 RuleTester cases … still rely on the path guess". True. |
| N4 | Closed. In a reduced `qa.test.sh` (`14-n4.log`), the head passes 24/24, including "N4 a run whose summary is not text is saved without it" and "N4 and the summary the save left out is not printed"; a kept summary is still printed ("N4 and its summary is printed once the save has accepted it"). With `e64ecae`'s `archive-ci-run.sh`: `FAIL N4 and the summary the save left out is not printed`, exit 1. `archive-ci-run.sh:62` gates the print with `is-text.sh`, the save's own test, inside an `&&` list, so `set -e` does not stop the script. |
| N6 | Closed. Mutant P3 now fails `#62 N6` (exit 1). |
| N8 | Closed. Body: "nine small holes". |
| N9 | Closed. `scripts/dev-env.mjs` and `.prettierignore` are in `HARNESS` (`harness-change.mjs:17`, `:22`), and test `#62 N9` pins them (rows F21, F22: labelled now). |
| N10 | Closed. `.coderabbit.yaml:27` (`src/common`) and `:41` (`contracts`) now leave imports to lint and name only what its row does not see. |
| N12 | Closed. The README's `harness-change` row names exactly the 20 entries of `HARNESS`, no more and no fewer (`17-n12.txt`). |
| N2, N3, N5, N7, N11 | Left, as recorded; S1's fix would also end N5. |

## 5. The table again

Each row on `main`, `e64ecae` and the head, with the label (H). The full table, 40 rows, is `10-route-table.md`. Here are the rows this round moves, and its own:

| Case | `main` | `e64ecae` | head |
| --- | --- | --- | --- |
| S1: `apps/api/eslint.config.js` + a probe, fix, named | fix, pass | fix, pass | fix, refused, H |
| F20b: `apps/api/eslint.config.js` alone, `docs` | no route, refused | no route, refused | none, pass, H |
| F13: `apps/api/eslint.config.js` moved into `packages/config/`, fix | fix, pass | fix, refused, H | none, pass, H |
| F21b: `scripts/dev-env.mjs` + an `apps/` file, fix | fix, pass | fix, pass | fix, refused, H |
| F21 / F22: `dev-env.mjs` / `.prettierignore` alone | none, pass | none, pass | none, pass, H |
| F24 / S2c: plugin major + `index.js` + lock, deps | refused | refused, H | deps, pass, H |
| S2c with `scripts` / with a `github:` entry | refused | refused, H | refused, H |
| S2d: major + an `apps/` file + lock, deps | refused | refused, H | refused, H |
| F18: new plugin + `index.js` + lock, deps | refused | refused, H | refused, H (the new message) |
| F10 / N6: `packages/config/eslint/package.json` alone | no route, refused | none, pass, H | none, pass, H |
| L1–L4: a source module named `*eslint.config.*` alone | no route, refused | no route, refused | **none, pass, H** (S1) |
| L5: `apps/api/package.json` `lint` replaced, fix, named | fix, pass | fix, pass | fix, pass, **no label** (S2) |

The rows of the first round (A1 to E2) are unchanged, pinned by tests that pass on the head. My own rows F1, F2, F5, F6, F7, F8 and F14 are unchanged too.

## 6. Replay

I ran `main`'s `plan-scope` and the head's over the last fifteen merged PRs, #61 to #48, with the title, body and files of each from GitHub, and package fields and the lockfile read at each PR's base and head (`41-replay.md`).

- **#57** differs: fix, pass, no label on `main`; no route, pass, harness on the head. All of its 7 files are under `packages/config/eslint/` or `docs/`. The decision intends this.
- **#61** is plan, pass on both.
- **#47** is plan, pass, harness on both; `e2e/eslint.config.mjs` is now one of its harness files.
- **The other twelve** are the same on both.

One difference in fifteen, and it is intended.

## 7. Nothing the fixes broke

Everything in the table at the top exits 0. `qa.test.sh` passes 321/321, including the two new N4 lines. The guards self-test passes 86 tests, the same as the author's.

## 8. The merge

`2f8c967`'s parents are `cbc2d28` and `5943ce2`. `5943ce2` is `origin/main`, #61. It brings 18 files: 17 under `apps/web/src/` and `e2e/header.spec.ts`. None of them is one of the PR's twelve, which are the same twelve as at `e64ecae` (`38-merge.txt`). All 21 jobs pass on `2f8c967`, by name, above.

## 9. The gates

- **History:** `e64ecae` is an ancestor of the head.
- **Files:** still the twelve.
- **The body:** 35 lines, with the six headings in order. It names what it leaves: the schema check, and the dropped half of #57 N3. It does not name the replaced `lint` script (S2).
- **The author's three comments** (7798657457, 7798658000, 7798658573) are there. None mentions CodeRabbit by handle (`grep -ci @coderabbit` gives 0 for each). The request 7799958390 is the coordinator's.
- **No added comment:** none in any of the six new commits (comment markers at line start, non-Markdown: 0).
- **No secrets:** no private address, port, machine path or token-shaped literal in the new commits, the merge message, the body or the three comments (`34-hygiene-commits.txt`). The author's 43 logs under `pr/62/cbc2d28/` are clean too; the one hit is the public doc anchor already noted.

## CodeRabbit's review of this head

6387706117, at `2f8c967`, has one inline finding, minor, at `harness-change.mjs:20`: "Match `eslint.config.*` at a filename boundary". It is correct on its merits. I reproduced it independently as rows L2 and L4, and it is S1 here.

Its suggestion is right too, with one refinement: fix the matcher, not the one pattern. Only three globs in `HARNESS`, the product list and `plan-scope.json` use `**/`. Making `**/` match whole folders, `(?:.*/)?`, changes the match of no tracked file (`40-glob-boundary.txt`), and it also ends my first round's N5 (`*.npmrc`).

## Blockers

None.

## Should fix

**S1. `**/eslint.config.*` also matches ordinary source modules, and those modules now need no route.**

`HARNESS` gains `**/eslint.config.*` (`scripts/guards/harness-change.mjs:20`). `globToRegExp` turns `**/` into `.*` and drops the slash (`scripts/guards/lib.mjs:22-25`), so the pattern matches any name that merely contains `eslint.config.`. Because a harness path is never a product path, such a file leaves the product list.

Repro: `apps/web/src/features/menu/myeslint.config.tsx`, `packages/domain/src/bowl-eslint.config.ts` and `apps/api/src/eslint.config.helper.ts`, each alone under a `docs(...)` title. Each is refused with no route on `main` and `e64ecae`, and passes with no route, labelled, on the head (`10-route-table.md`, L1 to L4).

This is a product path that `main` judged and that now only the label covers. That is the kind of loss the decision allowed for lint configuration, not for source. CodeRabbit's review of this head says the same (inline comment on `harness-change.mjs:20`).

Fix: in `globToRegExp`, make `**/` match whole folders (`(?:.*/)?`). This keeps the any-depth reach the nested-config case needs. Only three globs use `**/`, and the change alters the match of no tracked file (`40-glob-boundary.txt`). It also ends N5 of my first review. Add negative cases to `#62 S1`: `apps/api/src/orders-eslint.config.ts`, and if wanted `eslint.config.helper.ts`; ESLint loads only `.js`, `.mjs`, `.cjs`, `.ts`, `.mts` and `.cts`.

**S2. The enforced-table row still claims more than it holds: a workspace's `lint` script replaced is open, and nothing in the PR's documents names it.**

The row says "The edges are enforced at all" (`docs/architecture.md:203`), and this PR tells CodeRabbit to "Flag only what that row says it does not see" (`.coderabbit.yaml:24`). The repro on the head (`12-lint-script.log`) shows the gap:

- `apps/api/package.json` gets `"lint": "true"`, and orders imports users.
- `npm run lint -w @poke-life/api` exits 0.
- `harnessFiles` returns `[]`.
- `v1-checks.mjs` reports "8/8 hold".
- A `fix(api)` PR that names the file passes, unlabelled. The same is true on `main` and `e64ecae`.

The author names the hole only in a PR comment. It is not in the row's "Does not see" cell, the body's Tradeoffs, or the README.

Fix in this PR: name it in that cell and in Tradeoffs, as debt with its file, the workspaces' `package.json` `lint` scripts. Ending the kind (shared rules, workspace override, lint script) belongs in the next harness PR: planted `pr`-tier cases that plant a boundary and a purity violation and expect `npm run lint` to catch them by rule id. Those cases judge the effect, so any way of not running the rule turns `planted-defects` red (item 1).

## Notes

- **N1. The S3 pin has the same reach as the audit-step pin.** It does not see three weakenings: `shell: true {0}` on the step, a job-level `defaults.run.shell`, or an earlier step that rewrites the file (C6, C8, C7). It refuses an honest `if: always()` upload step anywhere in the job (`13-s3-pin.txt`). Refusing `shell:` and `defaults:` in `runsExactly` (`scripts/guards/v1-checks.mjs:29-39`) would harden both pins. That is a harness change of its own.
- **N2. Three mutants of the new deps route survive.** W2 (equivalent today), W3 and W4 (`15-mutants-deps.txt`). Each only lets more harness files ride a deps title, and all of those are labelled. A case where `apps/api/eslint.config.js` beside `apps/api/package.json` is refused would pin W3.
- **N3. The new-dependency message is incomplete for the plan route.** It says to name "this package.json", but the plan route also needs `package-lock.json` and the config edit named (`16-s2-ways.txt`). The guard's `NOT EXPLAINED` line then says so. The message at `scripts/guards/plan-scope.mjs:176` could say "and the lockfile".
- **N4. Left as recorded.** N2, N3, N5, N7 and N11 of my first review. S1's fix would end N5.
- **N5. The author's account checks out.** Every red-then-green they report for this round I reproduced on its own:
  - `#62 S1` and the S1 rows;
  - `#62 S2` and its shapes;
  - C1 to C5;
  - N4 on `e64ecae`'s script;
  - P3 against `#62 N6`.

  Their guards count (86) and `qa.test.sh` count (321) match mine.

## Not verified

- **CodeRabbit on a later PR.** How it applies the new `src/common` and `contracts` instructions to a later PR.
- **The read-only-token label path.** Reasoned from the workflow, as before; not run.
- **`npm run build`, `test:int`, `npm audit`.** Not rerun. CI's `build` passed on `2f8c967`, and the PR changes no API code and no dependency.
- **The planted cases proposed under S2.** Not written or run; reading `planted-defects.yml` shows they would run with the PR's own code.

## Checklist

- `scope`: pass. The same twelve files as at `e64ecae`, none under `apps/` or `packages/`. The merge of `main` adds 18 files to the merge commit, none of them the PR's (`38-merge.txt`).
- `tests_added`: pass. Each fix has a test: `#62 S1`, `#62 S2`, `#62 S3`, `#62 N6` and `#62 N9`, plus the two new N4 lines in `qa.test.sh`. N10 and N12 are text.
- `failing_first`: pass. The author's log shows each red. I reproduced each one red on its own:
  - S1 rows on `e64ecae`'s guard;
  - the S2 shapes on `e64ecae`'s guard;
  - C1 to C5 (`#62 S3` red);
  - N4 with `e64ecae`'s `archive-ci-run.sh` (exit 1);
  - P3 against `#62 N6`;
  - W1 and W5 against `#62 S2`.
- `no_comments`: pass. No added comment in any of the six new commits (shell, YAML, `.mjs`).
- `no_secrets`: pass. gitleaks over `origin/main..HEAD` is clean (20 commits). There is no private address, port, path or token-shaped literal in the new commits, the body, the three comments, or the author's 43 logs.
- `live_scenario`: pass. The replay of #61 to #48 through `main`'s and the head's `plan-scope` finds one difference, #57, which the decision intends (`41-replay.md`).

```json
{
  "verdict": "pass with conditions",
  "commit": "2f8c967195e162f47896d826df8d163d9b981d0e",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "**/eslint.config.* also matches source modules such as orders-eslint.config.ts, which then leave the product list and need no route",
      "evidence": [
        { "file": "scripts/guards/harness-change.mjs", "line": 20 },
        { "file": "scripts/guards/lib.mjs", "line": 22 },
        {
          "command": "checkScope, docs(...) title, each alone: apps/web/src/features/menu/myeslint.config.tsx, packages/domain/src/bowl-eslint.config.ts, apps/api/src/eslint.config.helper.ts",
          "output": "main: no route refused; e64ecae: no route refused; head: none PASS, harness"
        }
      ]
    },
    {
      "id": "S2",
      "severity": "should-fix",
      "title": "The enforced-table row says the edges are enforced at all, but a workspace lint script replaced with true turns the rule off unlabelled, and nothing in the PR's documents names it",
      "evidence": [
        { "file": "docs/architecture.md", "line": 203 },
        { "file": ".coderabbit.yaml", "line": 24 },
        {
          "command": "apps/api/package.json \"lint\": \"true\" + orders imports users; npm run lint -w @poke-life/api; harnessFiles; v1-checks.mjs; checkScope fix(api) named",
          "output": "exit 0; []; 8/8 hold; fix PASS, no label (also on main and e64ecae)"
        }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "The S3 pin misses shell: true {0}, job defaults.run.shell and a step that rewrites the file, and refuses an honest if: always() step (same reach as the audit pin)",
      "evidence": [{ "file": "scripts/guards/v1-checks.mjs", "line": 29 }]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "Mutants W2 (equivalent), W3 and W4 of the new deps route survive; each only lets more labelled harness files ride",
      "evidence": [{ "file": "scripts/guards/plan-scope.mjs", "line": 281 }]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "The new-dependency message names only the package.json for the plan route; the lockfile and config edit must be named too",
      "evidence": [{ "file": "scripts/guards/plan-scope.mjs", "line": 176 }]
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "Left as recorded: N2, N3, N5, N7 and N11 of the first review; S1's fix also ends N5",
      "evidence": []
    },
    {
      "id": "N5",
      "severity": "note",
      "title": "The author's red-then-green account for this round reproduces, with the same test counts",
      "evidence": []
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "the same twelve files as at e64ecae, none under apps/ or packages/; the merge's 18 files are none of them"
    },
    "tests_added": {
      "result": "pass",
      "reason": "#62 S1, S2, S3, N6, N9 tests and two N4 lines in qa.test.sh; N10 and N12 are text"
    },
    "failing_first": {
      "result": "pass",
      "reason": "reproduced red on their own: S1 and S2 rows on e64ecae's guard, C1-C5, N4 with e64ecae's script, P3, W1, W5"
    },
    "no_comments": {
      "result": "pass",
      "reason": "no added comment in the six new commits"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks over origin/main..HEAD clean (20 commits); hygiene grep clean on new commits, body, three comments and the author's 43 logs"
    },
    "live_scenario": {
      "result": "pass",
      "reason": "replay of #61 to #48 through main's and the head's plan-scope: 1 difference (#57), intended"
    }
  }
}
```

Verdict: pass with conditions

