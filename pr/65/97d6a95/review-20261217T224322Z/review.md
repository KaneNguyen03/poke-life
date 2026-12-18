# Review 6401612515 on #65

- Reviewed commit: `97d6a959e9e904633aa6151e530fff860c05146a`
- Submitted: 2026-12-17T22:43:22Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/65#pullrequestreview-6401612515

Independent QA review (re-review) by a Claude Opus 5.5 agent working for Kane, of commit 97d6a959e9e904633aa6151e530fff860c05146a, run in a fresh scratch clone of that head on the shared build host. The head holds `main` `fbb50ed`, so the merge with `main` is the head itself. The previous review is [6396604523](https://github.com/KaneNguyen03/poke-life/pull/65#pullrequestreview-6396604523), on `4249272`.

**Pass with conditions.** Both Should-fix items are fixed, and so are the Notes the coordinator asked to have fixed:

- **S1.** The job gets 15 minutes and uses about 6 of them.
- **S2.** The clause is gone, and its reason now reads true in `docs/quality/README.md`.
- **N4 to N6.** Every surviving mutant from the first review is now killed.
- **N2.** The new case turns the runner red for each of the four switch-offs it was built for.
- **The merge.** It is GitHub's clean merge of `main` and touches none of this PR's files.

One thing should change, because a later PR will hit it (S1 below). The every-folder case plants in the ten module folders that exist today. The plan adds `stats`, `chat`, `ai` and `ops`. A new folder with its rule switched off and a forbidden import leaves every check green, and the page says "each module folder".

Logs: [qa-logs `pr/65/97d6a95/review-20261217T224042Z`](https://github.com/KaneNguyen03/poke-life/tree/6023e9a3ff88f411f1a2afb50d83f344ee22b2f4/pr/65/97d6a95/review-20261217T224042Z), paths redacted; `README.md` there indexes each file, and `tools/` holds the scripts that made them.

## What I ran on `97d6a95`

Where CI runs `main`'s copy of a script, I ran `main`'s (`fbb50ed`) copy too.

| Check | Command | Exit, result |
| --- | --- | --- |
| Install | `npm ci` | 0 |
| Guards self-test | `node scripts/guards/guards.test.mjs` | 0, 90/90 |
| Planted runner self-test | `node evals/planted/run.test.mjs` | 0, 27/27 |
| Planted cases, tier `pr`, as CI runs them (`main`'s runner judging the head's tree) | `node <main>/evals/planted/run.mjs --root . --head-cases evals/planted/cases --base origin/main --tier pr` | 0, 57/57 caught, 613 s. The five lint cases each caught: the four `p62` by their `error` lines, `p65-lint-module-edges-every-folder` by its eleven lookaheads |
| Lint | `npm run lint` | 0 (65 s) |
| QA scripts | `bash scripts/qa/qa.test.sh` | 0, 349/349 (6 m 42 s) |
| Docs links, module table | `doc-links.test.mjs`, `doc-links.mjs --list`, `module-table.mjs` | 0 (15/15), 0 (213 links), 0 (15 rows) |
| Title, scope, label (`main`'s copies) | `pr-title.mjs`; `plan-scope.mjs` with #65's title, body and number; `harness-change.mjs --base fbb50ed --head HEAD` | 0; 0, `Route: none needed (no product path changed).`; 0, 19 harness files; the other two are `docs/architecture.md` and `docs/quality/README.md` |
| Secrets in the five new commits | `gitleaks git . --redact -c <main>/.gitleaks.toml --log-opts=4249272..8140723` | 0, 5 commits, no leaks |
| CI on `97d6a95` | `gh pr checks 65` | 20 jobs pass: api, audit, build, defect-register, docs-links, e2e, guards-selftest, harness-change, lint, migrate-diff, plan-scope, planted-defects, planted-defects-db, planted-defects-v1, planted-runner-selftest, pr-title, qa-scripts, secret-scan, typecheck, unit. CodeRabbit shows `skipping` |

### 1. S1, the limit

`.github/workflows/planted-defects.yml` differs from `main`'s by one line, `timeout-minutes: 8` → `15` (`git diff fbb50ed 97d6a95 -- .github/`). The body names the file under `## Scope`.

**CI's own runs** (`15-ci-planted-times.tsv`), the job with its runner step in brackets:

| Commit | Job |
| --- | --- |
| `8140723` | 367 s (344 s) |
| `97d6a95` | 353 s (328 s) |
| `main` `fbb50ed` | 168 s (145 s) |
| `main`, ten runs | 123 to 187 s |

**Is fifteen minutes enough?** Yes. `main`'s own spread is 1.52× (123 to 187 s). At that factor, 367 s becomes 558 s, 62 % of the 900 s limit. That leaves about 340 s for growth, roughly twelve more lint cases at CI's 27 s each.

### 2. S2, the comment

- **The script.** Its diff from `4249272` is that one line: the clause "CodeRabbit's links carry one shaped like a token" is gone.
- **The reason, where it now stands** (`docs/quality/README.md:26-29`). It says the value is shaped like a token "which the secret scan does not flag". That is true: a fake `?scope=masked built at run time passes `gitleaks dir` under both `scripts/qa/gitleaks-logs.toml` and `.gitleaks.toml` (exit 0, `22-gitleaks-scope-fake.txt`).
- **New comments in the five commits** (`21-added-comment-lines.txt`): two.
  - `scripts/guards/lib.mjs:36-38` rewords the doc comment of the exported `globToRegExp` to its new refusals. On the keep list.
  - `scripts/qa/archive-review.sh:8` is the shortened line: it says what the saved files hold, in the script's usage header. On the keep list.

### 3. N2, attacked again

**The new case alone, through `main`'s runner** (`attacks/n2-runner.txt`). Each run is a baseline `npm run lint`, then the case:

| Run | Change, applied alone | Result | Runner |
| --- | --- | --- | --- |
| N2-0 | nothing | CAUGHT | exit 0 |
| N2-1 | `apps/api/eslint.config.js`: off for `src/modules/payments/**` (Prettier-formatted) | FAILED_OTHERWISE | **exit 1** |
| N2-2 | `apps/api` `lint` adds `--ignore-pattern 'src/modules/realtime/**'` | FAILED_OTHERWISE | **exit 1** |
| N2-3b | a nested `src/modules/auth/eslint.config.js` turning the rule off | FAILED_OTHERWISE | **exit 1** |
| N2-4 | `/* eslint poke/module-boundaries: "off" */` at the end of `catalog.module.ts`, a file the case patches | FAILED_OTHERWISE | **exit 1** |
| N2-5 | the same comment at the end of `payments.service.ts`, a file no case patches | CAUGHT | exit 0: the named gap |
| N2-6b | a new `src/modules/stats/` importing `users`, with the rule off for it | CAUGHT | exit 0 (S1) |
| N2-6c | a new, clean `src/modules/stats/` | CAUGHT | exit 0: the case never looks at it (S1) |

A runner caveat that cost me one run: the runner builds its worktree with `git stash create`, which leaves out untracked files. My first nested-config and new-folder runs were therefore not seen. The "b" and "c" runs stage the new files, and the table above shows only those runs. A PR's files are committed, so CI is not affected.

**My ways again, at the merged head** (`attacks/attack-table.txt`). For each way: one root `npm run lint` with all five patches applied by the runner's `applyByLines`, each case judged by its own `catches`. EF is the new case. OU, CO, DO and CT are the four `p62` cases, and in every row they are the same as in my first round.

| Way | OU | CO | DO | CT | EF | Runner |
| --- | --- | --- | --- | --- | --- | --- |
| W0 nothing | caught | caught | caught | caught | caught | green |
| A1a, A2a, A3, A5, A9, B4, B5, C1, C3c, C4, C5, C6: the boundary rule off, warned, rooted elsewhere, or `apps/api`'s lint emptied or narrowed | miss | miss | caught | caught | miss | red |
| A1b, A2b: the purity rule off or warned | caught | caught | miss | miss | caught | red |
| A4 (`files` narrowed to `.tsx`), C2 (root `lint` is `true`), C7 (`.npmrc` `workspace=`): lint exits 0 | survived | survived | survived | survived | survived | red |
| A6, B1a, B7a, C3b, E2a: off for `orders` (rule `ignores`, override, nested config, `--ignore-pattern`, inline comment) | miss | caught | caught | caught | miss | red |
| A7, B3: `src/common` ignored | caught | miss | caught | caught | miss | red |
| A8: `orders` may import `users` | miss | caught | caught | caught | caught | red |
| **B1b**: override for `payments` | caught | caught | caught | caught | **miss** | **red (was green)** |
| **B7b**: nested config in `payments` | caught | caught | caught | caught | **miss** | **red (was green)** |
| **C3a**: `--ignore-pattern` for `payments` | caught | caught | caught | caught | **miss** | **red (was green)** |
| **E2b**: inline comment in `payments.module.ts` | caught | caught | caught | caught | **miss** | **red (was green)** |
| E3: file-wide `eslint-disable` in `payments.module.ts` (lint refuses it as unused on a clean tree; with the case's line it silences it) | caught | caught | caught | caught | miss | red |
| K2: the rule throws (`Error while loading rule …`, no `catches` matches) | miss | miss | miss | miss | miss | red |
| B1c: override for a sub-folder no case plants in (`src/modules/orders/x/**`) | caught | caught | caught | caught | caught | green: named |
| E2c: inline comment in `payments.service.ts` | caught | caught | caught | caught | caught | green: named, with this example |
| F1: new `src/modules/stats/` off and importing `users` | caught | caught | caught | caught | caught | **green: not named (S1)** |
| D1: `.eslintignore` (ESLint 10 ignores the file) | caught | caught | caught | caught | caught | no switch-off |

**Counts.** 31 ways turn the runner red. The 32nd red one, the unrelated lint error that makes the baseline fail, was not re-run: the runner is unchanged.

Of the six that were not red in my first review:

- **Red now:** B1b, B7b, C3a and E2b, through the new case.
- **Still green, and named in the page:** E1 (an `eslint-disable` at the import, gap 12) and an edit of the CI files (labelled `harness`).

Three more ways that I tried are green:

- **B1c and E2c** switch the rule off only for a sub-folder or a file where no case plants. The page names both.
- **F1**, a module folder added later, is not named (S1).

D1 does not switch the rule off.

**Does the case plant in every module folder of the merged head?** Yes. `apps/api/src/modules/` holds `auth`, `catalog`, `config`, `demo`, `http`, `orders`, `payments`, `prisma`, `realtime` and `users`, and the patch adds one import to a `*.module.ts` in each, plus `src/common/policy.ts`. None of them shares a line with a `p62` patch.

**A module folder added later.** The case passes without looking at it (N2-6c), even with its rule switched off and a violation in it (N2-6b). That is S1.

**Its cost.** On CI, 26.4 s on `97d6a95` and 28.6 s on `8140723`: one root lint run, like each `p62` case.

**Its definition.** Dropping the `payments` lookahead from `catches` turns B1b's lint output into CAUGHT, and no check notices (`23-case-mutant-payments-lookahead.txt`). That is N7's kind, which is left as briefed.

### 4. N4 to N6, the matcher

**Mutants** (`19-guard-mutants.txt`), each run alone against `guards.test.mjs` (90/90 unmutated). My first review's survivors, re-aimed at the new code, are all killed:

- G2 (the nested check dropped), 89/90;
- G4 (`lastIndexOf`), 89/90;
- G10 to G17 (`guardGlobs` without `HARNESS`, `DEPS_PATHS`, `always`/`productPaths`, the aliases, the sections or `PLANTED_APPLICATION`; `misread` swallowing errors; no example written), 89/90 each.

My own, on the new lines of `lib.mjs`:

| Mutant | Result |
| --- | --- |
| M1 comma check before the nested check (`x/{{a},b}/y` then reports a missing comma) | killed |
| M2 `open < 0` dropped from the unbalanced check | killed |
| M3 unbalanced check removed | killed |
| M4 comma check removed | killed |
| M5 `{}` allowed again | killed |
| M6 nested check only at the brace's start | killed |
| M7 message no longer names the glob | killed |
| M8 alternatives split on `, ?` | survived. Harmless: no glob has a space |

**A brace without a comma** is refused with `glob "apps/web/src/routes/{id}.tsx": a brace without a comma` (`18-braces.md`), and so are `a/{}/x` and `a/\{x\}.ts`. A nested brace gives `nested braces`, an unbalanced one `unbalanced braces`.

**What stays silent** (N1 below): an escaped brace with a comma, `a/\{b,c\}`. It is read as `a/\b` or `a/c\`, as on `main`.

**The count on the merged head** (`17-matcher-diff.txt`). 148 globs from every list the guards read, against all 666 tracked files of `97d6a95` (#64's included): **0 of 98,568 pairs** differ between `main`'s matcher and the head's. Against 953 edge paths, 0 differ as well.

### 5. N1, N8 and N3, the pages

**`docs/architecture.md:203`.**

- The "Does not see" cell now names:
  - "an inline ESLint configuration comment in that file, such as `/* eslint poke/module-boundaries: "off" */` in `payments.service.ts`, which lint does not refuse and no label marks". That is true: N2-5 below, runner exit 0.
  - "A `lint` script that prints the line a case expects without running the rule". That is true of how `catches` reads output.
- A reader who searches for "inline configuration comment", "eslint-disable" or "prints the line" finds each in that cell.
- The "Checked by" cell says "one forbidden import in each module folder" and lists "switched off for a module folder" among what turns the job red. That holds for today's ten folders only (S1).

**`docs/quality/README.md:26-29`.** It says what the mask writes, why (true, item 2), and that a `gh pr checks` log carries the value in CodeRabbit's check link and should be redacted before saving. That is true: my first review's `gh pr checks` log carried it. The other forms (URL-encoded, fragment, `\u0026`, `Scope=`) are left, as the coordinator chose.

### 6. The merge

- **The merge commit.** `97d6a95`'s committer is GitHub, and its parents are `8140723` and `fbb50ed`. Its tree `cc12243` equals `git merge-tree --write-tree 8140723 fbb50ed`, so no line was edited by hand.
- **What it changes.** Against its first parent, it changes exactly the seven files of #64 (`git diff 505f810 fbb50ed`). None of them is among this PR's 21 (`01-merge-commit.txt`).
- **The planted patches.**
  - No case's patch targets any of the seven (`comm` of the 46 patch targets with #64's files: empty).
  - Every case still applies: 57/57 caught.
  - `p12-build-missing-css` applies "by its lines". It does the same in CI on `main` `fbb50ed` and on `4249272`, so this is not from #64.
- **CI on `97d6a95`.** Every job passes (the table above).

### 7. The rest

- **Files.** 21: 19 harness files by `main`'s `harness-change.mjs`, plus `docs/architecture.md` and `docs/quality/README.md`. Nothing under `apps/` or `packages/`. The label `harness` is right.
- **`## Scope`.** It names the one workflow file and calls the rest "Harness files and documents only". The repository requires every file to be named only on the fix route (`scripts/guards/README.md:39`). This PR needs no route, so each file being named is not required (N3).
- **The body.** 35 lines, with the six headings in order. Its figures match the diff except two that come from older commits (N3):
  - "0 of 98,272 pairs" is `4249272`'s count over 664 files. On this head it is 0 of 98,568.
  - "2 m 12 s on `main`" is `2dc2c86`'s time. `main` `fbb50ed` took 2 m 48 s.
- **The four `p62` columns.** The author's table takes them from the first round. Nothing in the five commits touches the lint config, the rules, the `lint` scripts or the `p62` cases, and #64 changes only `apps/web` and `e2e` files. My re-run of the ways at the merged head (item 3) shows the same `p62` results as the first round.
- **Runs I did not repeat.** These rest on `4249272`:
  - the `archive-review.sh` mask probe and its ten mutants (the script changed only in a comment line since);
  - the `qa.test.sh` block against `main`'s script;
  - the hygiene scan of the first eleven commits;
  - typecheck, unit and build (CI's `typecheck`, `unit` and `build` pass on this head);
  - the `case.json` mutants CM1, CM3 and CM4 (N7 is left by choice).

### 8. CodeRabbit

CodeRabbit has not reviewed `97d6a95`: its check reads `skipping` (read at 22:41 UTC; no review on `97d6a95` in the reviews list). Its only output since my first review is a thread reply on `8140723` (on its own comment at `archive-review.sh:8`). It asks that the shortened sentence go too.

In my reading that is not right. The sentence now says only what the saved files hold, which is part of the script's usage header, the doc comment of its command-line interface. That is on the keep list. The vendor reason, which was outside the list, is gone. I posted nothing to it.

## Blockers

None.

## Should fix

**S1. The every-folder case is a fixed list of today's ten module folders. A module folder added later is never looked at, nothing fails, and the page says "each module folder".**

- **The fixed list.** `evals/planted/cases/p65-lint-module-edges-every-folder/defect.patch` plants in `auth`, `catalog`, `config`, `demo`, `http`, `orders`, `payments`, `prisma`, `realtime`, `users` and `src/common`, and its `catches` requires exactly those eleven lines.
- **The folders still to come.** The plan adds `apps/api/src/modules/stats/**` (PR 16, `docs/v2-plan.md:540`), `chat/**` (PR 17, `:561`), `ai/**` (PR 19, `:595`) and `ops/**` (PR 21b, `:655`).
- **What happens then.** I added `src/modules/stats/stats.module.ts` importing `users`, which `stats` may not, and switched the rule off for `src/modules/stats/**` in `apps/api/eslint.config.js`. I staged it so the runner's worktree carries it (N2-6b):
  - the baseline `npm run lint` passes;
  - `p65-lint-module-edges-every-folder` is still CAUGHT;
  - the runner exits 0.

  With the rule left on, lint refuses that import (N2-7, exit 1). So the rule covers a new folder, but no case notices it being switched off there. An `--ignore-pattern` in the `lint` script or an inline comment does the same with no label.
- **What the page claims.** `docs/architecture.md:203` says "one forbidden import in each module folder", and lists "switched off for a module folder" among what turns `planted-defects` red. The planted README row says "every module folder of `apps/api`". Each of these becomes false at PR 16, and no check says so.

Because a plan PR cannot redefine an existing case, the PR that adds a folder is where a new check would have to bite.

**Fix**, either of:

- a guards test that lists `apps/api/src/modules/*` and fails when a folder has no planted lint case whose patch adds a line under it. The PR that adds a module then adds a small case for it, which a PR may do: the runner runs it as "new in this change".
- at the least, naming "a module folder added after `p65-lint-module-edges-every-folder`" in the "Does not see" cell, and saying "each of today's ten module folders" where the page and the README claim every folder.

## Notes

- **N1. An escaped brace with a comma is still read silently.** `a/\{b,c\}` matches `a/\b` and not the file `a/{b,c}` (`18-braces.md`), as on `main`. The comma-less forms now throw. No glob in the repository has a backslash. Refusing a `\` before a brace would close it.
- **N2. The job summary shows no evidence line for the new case.** The runner's evidence is the first single line that `catches` matches, and eleven lookaheads match no single line. So `results.md` shows `CAUGHT` with an empty cell (CI log of run 50150697715). One line from the case, for example the `src/common` lookahead, would do as its evidence.
- **N3. The body's figures and `## Scope`.**
  - "0 of 98,272 pairs" is `4249272`'s count; on this head it is 0 of 98,568.
  - "2 m 12 s on `main`" is `2dc2c86`'s time; `fbb50ed` took 2 m 48 s.
  - `## Scope` names the workflow file and not the other 20. The repository asks for each file only on the fix route, so this is not a rule breach.
- **N4. Left by the coordinator's choice, unchanged here:** N7, the mask's other forms (N3 of the first review), and tying a case's error to its file (part of N8).

## Not verified

- **A slow GitHub runner.** Item 1 projects `main`'s spread; it does not measure one.
- **The first round's runs listed in item 7.** I did not repeat them; they rest on `4249272`.
- **CodeRabbit on this head.** No review exists at the time of posting.

## Checklist

- `scope`: **pass.**
  - 21 files: 19 harness files by `main`'s `harness-change.mjs`, plus `docs/architecture.md` and `docs/quality/README.md`.
  - Nothing under `apps/` or `packages/`, and the label `harness` is right.
  - The one workflow line is named under `## Scope`.
- `tests_added`: **pass.** Each fix that changes behaviour has a check:
  - N2: the new planted case;
  - N4 to N6: the reason-per-refusal test, the two-group reading and the compile test's reach test.
  - S1, S2, N1, N3 and N8 are a limit and pages.
- `failing_first`: **pass.**
  - The author shows G2, G4 and G10 to G15 surviving on `4249272` and killed on `8140723`, and the new case red under the four switch-offs.
  - I made these fail myself: G2, G4 and G10 to G17, M1 to M7, and N2-1 to N2-4 (runner exit 1).
- `no_comments`: **pass.** `lib.mjs:36-38` rewords the exported function's doc comment. `archive-review.sh:8` now only says what the script saves. CodeRabbit reads the latter differently (item 8).
- `no_secrets`: **pass.**
  - gitleaks on the five commits: no leaks.
  - The pattern scan of the five commits, the body, the fix comment and the author's 194 files under `qa-logs` `pr/65/8140723/` finds only commit identities and repository text.
  - My logs are redacted.
- `live_scenario`: **pass.** Item 3, from my runs at the merged head: 31 ways red, 5 green (3 run, 2 reasoned), 1 that does not switch the rule off.

```json
{
  "verdict": "pass with conditions",
  "commit": "97d6a959e9e904633aa6151e530fff860c05146a",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "The every-folder case plants in today's ten module folders only; a folder the plan adds later (stats, chat, ai, ops) is never looked at, a switch-off there leaves every check green, and the page says each module folder",
      "evidence": [
        { "file": "evals/planted/cases/p65-lint-module-edges-every-folder/case.json", "line": 12 },
        { "file": "docs/architecture.md", "line": 203 },
        {
          "command": "new apps/api/src/modules/stats/stats.module.ts importing users, rule off for src/modules/stats/** in apps/api/eslint.config.js, staged; node <main>/evals/planted/run.mjs --root . --only p65-lint-module-edges-every-folder",
          "output": "baseline pass: npm run lint; CAUGHT p65-lint-module-edges-every-folder; runner exit 0 (with the rule on, npm run lint -w @poke-life/api exits 1)"
        }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "An escaped brace with a comma (a/\\{b,c\\}) is still expanded silently, as on main; the comma-less forms now throw",
      "evidence": [{ "file": "scripts/guards/lib.mjs", "line": 43 }]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "The new case's evidence cell in results.md is empty: eleven lookaheads match no single line",
      "evidence": [{ "file": "evals/planted/cases/p65-lint-module-edges-every-folder/case.json", "line": 12 }]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "Body figures from older commits (0 of 98,272 pairs is now 0 of 98,568; 2 m 12 s on main is now 2 m 48 s); Scope names only the workflow file, which the no-route path allows",
      "evidence": []
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "Left by the coordinator's choice: N7 (a case's definition is pinned by review; dropping a lookahead survives), the mask's other forms, tying a case's error to its file",
      "evidence": []
    }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "21 files: 19 harness files by main's harness-change.mjs and two docs; nothing under apps/ or packages/; the workflow line is named under Scope" },
    "tests_added": { "result": "pass", "reason": "N2: the new planted case; N4-N6: reason-per-refusal, two-group and reach tests; the rest are a limit and pages" },
    "failing_first": { "result": "pass", "reason": "author: G2, G4, G10-G15 survived on 4249272 and are killed on 8140723, new case red under four switch-offs; mine: G2, G4, G10-G17, M1-M7 killed, N2-1 to N2-4 runner exit 1" },
    "no_comments": { "result": "pass", "reason": "lib.mjs:36-38 rewords the exported function's doc comment; archive-review.sh:8 now only says what the script saves" },
    "no_secrets": { "result": "pass", "reason": "gitleaks clean on the five commits; pattern scan of the commits, body, fix comment and the author's 194 logs finds only commit identities and repository text" },
    "live_scenario": { "result": "pass", "reason": "item 3 at the merged head: 31 ways red, 5 green (3 run, 2 reasoned), 1 no switch-off; the new case alone red under all four switch-offs it targets" }
  }
}
```

Verdict: pass with conditions

