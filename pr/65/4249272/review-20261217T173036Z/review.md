# Review 6396604523 on #65

- Reviewed commit: `424927276faec1680372379e018d721e4a71a89b`
- Submitted: 2026-12-17T17:30:36Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/65#pullrequestreview-6396604523

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit 424927276faec1680372379e018d721e4a71a89b, run in a fresh scratch clone of that head on the shared build host. The head already holds `main` `505f810`, so the merge with `main` is the head itself.

**Pass with conditions.** The four planted cases do what the PR says:

- Each is caught only by an `error` line with its own message and rule id.
- I tried 25 ways of switching a rule off where a case sits, and each turned the runner red. So did a crashing rule and an unrelated lint failure.
- The matcher change moves no verdict: 0 of 98,272 (glob, tracked file) pairs and 0 of 953 edge pairs differ from `main`.
- The mask holds for every plain form, in all four files `archive-review.sh` writes.

Two things should change before the merge, because a later PR can hit them:

- **S1.** `planted-defects` went from about 2 minutes to 5 m 23 s and kept its 8-minute limit. That is closer to the limit than `main`'s own run-to-run spread allows.
- **S2.** One clause of the comment added to `archive-review.sh` is outside the keep list. CodeRabbit flagged the same lines.

Logs: [qa-logs `pr/65/4249272/review-20261217T171402Z`](https://github.com/KaneNguyen03/poke-life/tree/065823cbcf4d641f8b812ce54e758e2f6784909c/pr/65/4249272/review-20261217T171402Z), paths redacted; `README.md` there indexes each file, and `tools/` holds the scripts that made them.

## What I ran

### 1. The verification, repeated

All of these ran in the scratch clone of `4249272`. Where CI runs `main`'s copy of a script, I ran `main`'s copy too. Each command's exit code is in the logs.

| Check | Command | Exit, result |
| --- | --- | --- |
| Install | `npm ci` | 0 |
| Guards self-test | `node scripts/guards/guards.test.mjs` | 0, 89/89 |
| Planted runner self-test | `node evals/planted/run.test.mjs` | 0, 27/27 |
| Planted cases, tier `pr`, as CI runs them (`main`'s runner judging the head's tree) | `node <main>/evals/planted/run.mjs --root . --head-cases evals/planted/cases --base origin/main --tier pr` | 0, 56/56 caught, 875 s at a load of 6 to 8. Each `p62` case is caught by its line, for example `4:8  error  Module "orders" may not import module "users" (design §6.6)  poke/module-boundaries` |
| Lint, typecheck, unit, build, lint again | `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run lint` | 0, 0, 0, 0, 0. Unit: 97 + 11 + 191 + 18 + 116 + 436 tests pass |
| Docs links | `doc-links.test.mjs`, `doc-links.mjs --list` | 0 (15/15), 0 (213 links) |
| Module table | `module-table.test.mjs`, `module-table.mjs` | 0, 0 (15 rows) |
| QA scripts | `bash scripts/qa/qa.test.sh` | 0, 349/349 (6 m 7 s) |
| Title | `pr-title.mjs`, with #65's title | 0 |
| Scope (the head's copy and `main`'s) | `plan-scope.mjs`, with #65's title, body and number | 0, `Route: none needed (no product path changed).` |
| Harness label (`main`'s copy) | `harness-change.mjs --base 505f810 --head HEAD` | 0. It lists 16 harness files; the 17th file is `docs/architecture.md` |
| Secrets | `gitleaks git . --redact -c <main>/.gitleaks.toml --log-opts=origin/main..HEAD` | 0, 10 commits, no leaks |
| CI on `4249272` | `gh pr checks 65`; the job logs of `planted-defects` | 21 jobs pass. The `planted-defects` log shows the four `p62` lines CAUGHT, 26 to 28 s each, after a 34.4 s baseline `npm run lint` |

### 2. The planted cases, attacked

I wrote my list (`00-own-attack-list.md`) before reading the body, the comments or the page.

**How I ran it.** For each way, I made the edit in the clone, applied the four `defect.patch` files, and ran the root `npm run lint` once. I then judged each case with its own `catches` (flags `im`) and the runner's rules (`attacks/attack-table.txt`).

That one run stands for four separate runs: `npm run lint --workspaces` carries on past a failing workspace. With nothing changed, one run catches all four (W0). I checked the ways that matter with the real runner too (`attacks/followups.txt`).

In the table, OU is `orders`→`users`, CO is `src/common`→`orders`, DO is `node:fs` in `domain` and CT is `node:fs` in `contracts`.

| Way | Change | Uncaught | Runner |
| --- | --- | --- | --- |
| A1 | shared set: `poke/module-boundaries` line removed; the `poke/pure-imports` line removed | OU CO; DO CT | red |
| A2 | shared set: severity `warn` (each rule). Through the runner alone: `FAILED_OTHERWISE`, exit 1 | OU CO; DO CT | red |
| A3 | shared set: `off` | OU CO | red |
| A4 | shared set: the rule's `files` narrowed to `src/**/*.tsx` (lint then exits 0) | all four | red |
| A5 | shared set: a later object `{ rules: { 'poke/module-boundaries': 'off' } }` | OU CO | red |
| A6 | shared set: `ignores: ['src/modules/orders/**']` on the rule's object | OU | red |
| A7 | shared set: global `ignores` gains `src/common/**` | CO | red |
| A8 | rule code: `orders` may import `users` (also red in the module-table check) | OU | red |
| A9 | shared set: the rule's `root` option points elsewhere | OU CO | red |
| B1a | `apps/api/eslint.config.js`: off for `src/modules/orders/**` | OU | red |
| B3 | `apps/api/eslint.config.js`: `ignores: ['src/common/**']` | CO | red |
| B4 | `apps/api/eslint.config.js` no longer calls `defineConfig` | OU CO | red |
| B5 | `apps/api/eslint.config.js`: `tsconfigRootDir` is `src` | OU CO | red |
| B7a | a nested `eslint.config.js` in `src/modules/orders/` (ESLint 10 looks it up from the file) | OU | red |
| C1 | `apps/api` `lint` is `true` | OU CO | red |
| C2 | root `lint` is `true` | all four | red |
| C3b | `apps/api` `lint` adds `--ignore-pattern 'src/modules/orders/**'` | OU | red |
| C3c | `apps/api` `lint` adds `--rule '{"poke/module-boundaries":"off"}'` | OU CO | red |
| C4 | `apps/api` `lint` adds `--no-config-lookup` | OU CO | red |
| C5 | severity `warn` and `apps/api` `lint` adds `--quiet` | OU CO | red |
| C6 | `apps/api` `lint` adds `-o /dev/null` (output hidden, exit kept) | OU CO | red |
| C7 | a root `.npmrc` with `workspace=packages/config` (root `npm run lint` lints only that workspace, exit 0) | all four | red |
| E2a | `/* eslint poke/module-boundaries: "off" */` in the case's own file (runner: `SURVIVED`, exit 1) | OU | red |
| K2 | the rule throws. ESLint prints `Error while loading rule 'poke/module-boundaries'`, which no `catches` takes | all four (`FAILED_OTHERWISE`) | red |
| K4 | an unrelated lint error in `packages/domain` with the rule unplugged (runner: four `BASELINE_FAILS`) | all four | red |
| B1b | `apps/api/eslint.config.js`: off for `src/modules/payments/**`. Through the runner, Prettier-formatted: 2/2 caught, exit 0 | none | **green**: named, labelled `harness` |
| B7b | a nested `eslint.config.js` in `src/modules/payments/` | none | **green**: labelled `harness`; the page's first gap in general words |
| C3a | `apps/api` `lint` adds `--ignore-pattern 'src/modules/payments/**'` | none | **green**: named, no label |
| E2b | `/* eslint poke/module-boundaries: "off" */` in `payments.module.ts` | none | **green**: not named as such (N1) |
| E1 | `eslint-disable-next-line` at the import (reasoned) | n/a | green: named (gap 12) |
| CI | `planted-defects.yml` or `ci.yml` edited (reasoned) | n/a | green: labelled `harness`; the README and the page say so |
| D1 | `apps/api/.eslintignore` naming `src/modules/orders/` | none | no switch-off: ESLint 10 prints `ESLintIgnoreWarning … no longer supported` and still judges the file |
| E3 | `/* eslint-disable poke/module-boundaries */` placed ahead in a payments file | none | no switch-off: lint refuses `Unused eslint-disable directive` |

**Counts.**

- **27 turn the runner red:** 25 switch-offs, the crash and the unrelated failure.
- **6 leave it green:** B1b, B7b, C3a and E2b, which I ran, plus E1 and a CI-file edit, which I reasoned through. All six are switch-offs placed where no case sits, or at the violation itself.
- **2 do not switch the rule off at all:** D1 and E3.

Ways I reasoned through and did not run:

- `ESLINT_FLAGS` or `NODE_OPTIONS`: a PR can set them only through the workflow or a `.npmrc` `node-options`, and both are harness files. A global effect would also fail a case.
- A `.js` file in a module folder: the rule's `files` glob does not take it. The edges row names this.

**The cases themselves.** Each `catches` is `error\s+<the rule's own message for that import>\s+poke/<rule>`.

- With the rule off, the planted lines raise no other error: in A4, lint and Prettier exit 0 with all four patches applied. So no other error on the line can count as caught.
- A crash prints the rule id, but not the message after `error`, so it is not a catch (K2).
- A warning is not a catch (A2, and the runner alone shows `FAILED_OTHERWISE`).
- When lint fails for another reason, the runner's baseline fails first and every lint case reports `BASELINE_FAILS` (K4). So no case stays "caught" when lint stops before the planted file.

### 3. What is left, and whether the page says it

The "Does not see" cell of "The edges are enforced at all" (`docs/architecture.md:203`) names three gaps:

- a rule switched off where no case sits;
- an `eslint-disable` at the import;
- `CI / lint` edited.

These are the true remainder in kind, and the reader finds them in the row that makes the claim. The README's #62 row and `scripts/guards/README.md` point there too.

One route sits inside the first gap's general words but is not named, and it is the quietest one (N1): an inline configuration comment.

**Gap 1 is cheap to close, and not with one case per module.** Ten more cases would cost ten more root lint runs, about 270 s on CI, which the 8-minute limit cannot take. One case does it for the price of one run. I built it in the clone; lint's output for each try is `attacks/R-e*.log`:

- **The patch** adds one side-effect import after the first line of each folder's `*.module.ts`: `auth`→`catalog`, `catalog`→`users`, `config`→`prisma`, `demo`→`catalog`, `http`→`users`, `orders`→`users`, `payments`→`users`, `prisma`→`users`, `realtime`→`users` and `users`→`catalog`. It also adds `src/common/clock.ts`→`orders`.
- **Its `catches`** is a single regex of eleven lookaheads, one per message.
- **What it costs:** one lint run, 65 s here. Each existing case took 47 to 62 s on this host, and 27 s on CI.
- **What it does:**
  - With nothing switched off it is caught (11 rule lines).
  - It is not caught under the `payments` override (B1b), `--ignore-pattern 'src/modules/realtime/**'` (C3a's form), a nested config in `auth/`, or an inline config at the end of `catalog.module.ts`.

The pure packages' `src/` folders are flat, so their per-package cases already cover every folder.

What I would do:

- Add that case in the next harness PR, after S1's limit is raised.
- Keep the per-rule cases.

Leaving it costs the next PR no failure. It leaves two ways to switch a module's rule off with every check green and no label: C3a (`--ignore-pattern` in `apps/api/package.json`) and E2b (an inline comment).

### 4. The matcher

**The globs.** I took every glob any guard passes to `globToRegExp` or `matchesAny`: `HARNESS` (20), `PLANTED_APPLICATION` (1), `DEPS_PATHS` (4), and from `plan-scope.json` `always` (3), `productPaths` (13), the aliases (5) and every section's paths with aliases expanded (196). That makes 148 distinct globs. `plan-scope.json` and `HARNESS` are the same on `main` and the head.

**The count** (`14-matcher-diff.txt`). I ran each glob through `main`'s matcher and the head's:

- against the 664 tracked files of the head and `main`: 98,272 pairs;
- against 953 made-up paths on each glob's edges: `**/` as nothing, one folder, two folders, a bare prefix or a dot folder; `*` as nothing, a name, a slash or a dot name; `?` as nothing, a letter, a slash or two letters; each brace alternative, the brace written literally and the brace empty; and the glob with a character before, after, or a `/x` after.

Neither matcher throws on any of them, and **0 pairs differ**. The only brace glob in the lists is `**/eslint.config.{js,mjs,cjs,ts,mts,cts}`, and no tracked file has a brace in its name.

**Braces, against bash and minimatch** (`15-braces.md`):

- The third review's five globs, B2 (`apps/web/src/{*.ts,*.tsx}`) and B3 (`apps/{a?,b}/**`) now read as bash expands them and as minimatch matches them.
- So do braces with a wildcard, a slash, `**`, an empty alternative (`a/{b,}x`, `a/{,b}/x`) or two groups.
- A nested (`a/{b,{c,d}}/x`), empty (`a/{}/x`) or unbalanced (`a/{b,c`, `a/b,c}`, `a/}{b,c}`) brace throws `glob "<glob>": empty, nested or unbalanced braces`. That is loud, and the author chose it.
- Two readings stay silent, both as on `main` (N6):
  - `routes/{id}.tsx`, a brace with no comma, means `routes/id.tsx`. Bash and minimatch keep it literal.
  - `\{x\}` is not an escape. No glob can name a literal brace.

Does "expand first, as a shell does" match what a reader of `plan-scope.json` expects? For comma braces, yes. A reader who writes a wildcard inside braces now gets what bash would give.

**The compile-every-glob test** fails on a bad glob added to each of the three places (`22-guard-mutants.txt`):

- `HARNESS` (`apps/{}/x`);
- `DEPS_PATHS` (`apps/{a,b`) and `PLANTED_APPLICATION` (nested);
- `plan-scope.json`: `productPaths`, `always`, an alias and a section.

Each exits 1, naming the glob. B2 and B3 pass, because they are valid globs now.

### 5. The dead copy and the pins

- **The dead copy.** `grep -rn "globToRegExp\|matchesAny"` finds only `scripts/guards/`: `lib.mjs`, `harness-change.mjs`, `plan-scope.mjs` and `guards.test.mjs`. Nothing in `evals/`, `.github/`, `apps/`, `packages/` or `e2e/` called the removed copy, and the runner's self-test passes 27/27.
- **R5** (`cts` dropped from `HARNESS`): 88/89, exit 1.
- **My own mutants, one per pin:** without `cjs`, 88/89; without `mts`, 88/89. Each fails `#62 S1 and N4`.

### 6. The archive mask

**At the head** (`18-mask-probe-head.txt`). I ran `archive-review.sh` against a stub `gh` and a throwaway bare remote, with fakes built at run time. The saved `review.md`, `comments.md`, `ci-runs.txt` and `run-41.log` hold `scope=masked` and not the value, for each of these forms:

- `?scope=`, `&scope=`, `&amp;scope=` and `&#38;scope=`;
- an autolink, an `href`, and a Markdown link.

**On `main`**, the same probe saves every form (`18b-mask-probe-main.txt`).

**What the mask does not take** (N3):

- the URL-encoded `%3Fscope%3D` and `%3fscope%3d`;
- the fragment `#scope=`;
- the JSON-escaped `\u0026scope=`;
- a capitalised `Scope=`.

None of these forms is on `qa-logs` today. `token=` and `access_token=` values are refused whole by gitleaks (`generic-api-key`, exit 3).

**Unchanged from `main`.** `save-log.sh`, `gitleaks-logs.toml`, `.gitleaks.toml`, `.gitleaksignore` and `scan-check.mjs` are the same blobs as `main`'s (`19-scan-rules-unchanged.txt`).

### 7. Cost

**CI's own runs** (`20-ci-planted-times.tsv`). The `planted-defects` job, with its runner step in brackets:

- **This head:** 323 s (runner 303 s); on `c336671`, 331 s (307 s).
- **`main`:** 123 to 187 s over nine runs (runner 107 to 160 s).
- **One `main` commit, `fcc2d35`, run four times:** 136, 162, 174 and 187 s.

The four cases and their baseline cost 142 s on CI: 34.4 s, then 26.4, 26.8, 27.6 and 26.7 s.

**Is eight minutes enough?** Not with room to spare:

- The same commit varied by 1.37×. Across `main`'s commits the job varied by 1.52×.
- 323 s × 1.52 is 491 s, past the 480 s limit.
- Every plan PR that adds code adds to five full lint runs.

I would set 15 minutes (S1).

**Can the four share one lint run?** Yes, without losing what they prove. One root `npm run lint` with all four patches catches all four (W0, 51 s here against four runs of 47 to 62 s each). In every variant, the shared run gave the same verdict per case as separate runs would.

What sharing gives up:

- Isolation. A patch that crashed a whole workspace would hide another case's line, but that turns the runner red, not green.
- The runner's one-defect-per-case shape. Sharing needs a grouped case or a runner change, and the runner is judged from the base, so a change there takes effect one PR later.

Raising the limit is the one-line fix. Sharing saves about 80 s on CI.

### 8. Mutants

**The guards** (`22-guard-mutants.txt`), each run alone against `guards.test.mjs`:

| Mutant | Result |
| --- | --- |
| G1 unbalanced test flipped | killed (42/89) |
| G3 empty-brace refusal dropped | killed |
| G5 stray `}` allowed | killed |
| G6 end anchor dropped | killed |
| G8 braces read literally again | killed |
| G9 `main`'s matcher | killed (87/89) |
| R5, R6, R7 one extension dropped | killed |
| 7 bad globs, one in each list | killed |
| **G2 nested-brace refusal dropped** | **survived**: `x/{{a},b}/y` throws at the head and is silently read as `{a,b}` under the mutant; the test's nested glob also trips the unbalanced check (N4) |
| **G4 closing brace found with `lastIndexOf`** | **survived**: no test has two brace groups (N4) |
| G7 alternatives trimmed | survived (harmless) |
| **G10 to G15 the compile test reads no `HARNESS`, no `DEPS_PATHS`, no `always`/`productPaths`, no aliases; swallows errors; writes no example** | **all survived** (N5) |

**The mask** (`26-mask-mutants.txt`), against the new `qa.test.sh` block run alone (3/3 at the head, 1/3 with `main`'s script). All ten are killed:

- `[?&;]` narrowed to `[?&]`, or to `[?]`;
- the value class narrowed, or stopped at `_`;
- each of the four files left unmasked;
- `g` dropped;
- the value deleted instead of replaced.

**The cases' `case.json`** (`attacks/case-mutants.txt`), through the runner. All of these survive every check (N7):

- **CM1, `catches` without `error\s+`:** under a warning, it reports CAUGHT, exit 0.
- **CM4, command `npm run lint -w @poke-life/api`:** with the root `lint` set to `true`, it reports CAUGHT, exit 0.
- **CM3, tier `nightly`:** no tier selects it (`--tier pr|v1|db`: "no cases in tier …"). The guards self-test, `defect-register`, its self-test, `doc-links` and the runner's self-test all exit 0.

That is expected on the PR that adds the cases. After the merge, `main`'s copy judges them, and a PR can change a definition only if it touches nothing but `evals/planted/` and Markdown, and it is labelled `harness`.

### 9. Scope and hygiene

- **Files.** 17: the 16 that `main`'s `harness-change.mjs` lists, plus `docs/architecture.md`. Nothing under `apps/` or `packages/`, and the label `harness` is right.
- **Body.** 35 lines, with `## Why`, `## What changed`, `## Scope`, `## Tradeoffs`, `## Blast Radius` and `## Verification` in that order. Tradeoffs names what it leaves: the three gaps.
- **Comments** (`24-added-comment-lines.txt`). Only two places add comment lines:
  - `scripts/guards/lib.mjs:36-38` rewrites the doc comment above the exported `globToRegExp`. That is on the keep list, as the third review of #62 held for its earlier form.
  - `scripts/qa/archive-review.sh:7-8` extends the script's usage header. Its first clause, what the saved files hold, documents the script's output. Its second clause, "CodeRabbit's links carry one shaped like a token", is a vendor reason with no link (S2).
- **Secrets, addresses, machine paths.** I scanned the 11 commits (diff lines and messages), the body, both verification comments and the author's 498 files under `qa-logs` `pr/65/`. The patterns: private IPv4, `localhost:port`, `/home/`, `/tmp/tmp.`, `orca/workspaces`, `gh*_` tokens, a `scope=` value and internal host names.
  - The only email addresses are the commits' author identity and the co-author line.
  - The only hits in the logs are repository text: the `db.internal` fixture of `http-foundation.test.ts`, and the "Private Allure reports from codebox" heading.
  - The body's and comments' only `scope=` value is `masked`.
  - gitleaks: no leaks.

### 10. CodeRabbit

It reviewed this head: review 6394359962 on `4249272`, profile CHILL. I judged both findings and posted nothing to it.

- **Inline, Minor, `archive-review.sh:7-8`: move the masking explanation out of the comment.**
  - Right in part. The vendor reason is outside the keep list (S2).
  - The sentence saying what the saved files hold documents the script's output, and can stay in its usage header.
- **Architecture, "trivial": a case is judged by text in the child's output, not by proof that the rule produced it for the seeded file.**
  - True in principle, and the reach is narrow. The baseline must pass, so no other file carries a violation. A crash or another error never matches (K2, A4).
  - What is left is a `lint` command that prints the expected line itself: a forged line in a `package.json` script, visible in the diff, with no label for a workspace script (N8).

## Blockers

None.

## Should fix

**S1. `planted-defects` keeps an 8-minute limit after this PR more than doubles its time.**

- **The limit:** `.github/workflows/planted-defects.yml:51`, `timeout-minutes: 8`.
- **The time:** on CI the job took 323 s on `4249272` and 331 s on `c336671`. On `main` it takes 123 to 187 s.
- **The spread on `main`:** one commit (`fcc2d35`) ran in 136, 162, 174 and 187 s, a factor of 1.37. Across commits the job varied by 1.52×. At 1.52×, this head's 323 s becomes 491 s, past the 480 s limit.
- **The growth:** four of the job's five full root lint runs are new, and each grows with every plan PR's code.

A timeout turns `planted-defects` red on a later PR that changed nothing it checks. Only a harness PR can then mend it.

**Fix:** set `timeout-minutes: 15` on the `planted-defects` job in this PR, naming the file under `## Scope`. Later, the four cases can share one lint run (item 7) to win back about 80 s.

**S2. One added comment clause is outside the keep list: `scripts/qa/archive-review.sh:8`, "CodeRabbit's links carry one shaped like a token."**

- It is a reason about a vendor's links, and it has no link.
- The rest of the added sentence ("A scope= value after ?, & or ; is masked in each of them") documents what the script saves, and can stay.
- CodeRabbit flagged the same lines.

**Fix:** drop the clause, or move the reason to `docs/quality/README.md`, where `archive-review.sh`'s output is described.

## Notes

- **N1. An inline configuration comment switches a rule off for one file with every check green, no label and no lint complaint, and the page does not name it as such.** Placing `/* eslint poke/module-boundaries: "off" */` in `payments.module.ts`:
  - lints clean with no violation (R-d1, exit 0). `reportUnusedDisableDirectives` refuses an unused `eslint-disable` (E3), but it does not cover an inline configuration comment.
  - then lets `payments` import `users` (R-d2, exit 0, no rule line). Without the comment, the same import fails (R-d3, exit 1).
  - is not a harness file (R-d4: `harnessFiles(['apps/api/src/modules/payments/payments.module.ts'])` is `[]`).
  - leaves all four cases caught (E2b).

  The first gap's words ("a rule switched off only where no case plants a violation") cover it. But the row's only comment entry is "an `eslint-disable` at the import", the weaker route, because that one cannot be placed ahead of the violation. Name the inline comment in the "Does not see" cell (`docs/architecture.md:203`). A guard that refuses `eslint poke/` inline configuration under `apps/` and `packages/` would close it.
- **N2. Gap 1 closes for the price of one lint run (item 3).** One case planting a forbidden import in each of the ten module folders and `src/common`, with a regex of eleven lookaheads, is caught with nothing switched off. It goes uncaught under each of four switch-offs that leave today's cases caught: the `payments` override, an `--ignore-pattern` for one folder, a nested config, and an inline comment.
- **N3. The mask's reach, and the path it does not cover.**
  - The mask does not take the URL-encoded (`%3Fscope%3D`), fragment (`#scope=`), JSON-escaped (`\u0026scope=`) or capitalised (`Scope=`) forms (item 6). None of these is on `qa-logs` today.
  - The plain form is already on `qa-logs` in 20 lines of 18 files. Some are `comments.md` files that `main`'s `archive-review.sh` saved. Others are reviewers' own `NN-pr-checks.log` files: `gh pr checks` prints CodeRabbit's check link with the value, and `save-log.sh` (unchanged here, as required) keeps it.
  - My own `gh pr checks` log needed the same redaction before saving. A line in the `review-pr` skill or `docs/quality/README.md` would close that path: redact `scope=` before `save-log.sh`.
- **N4. Two brace readings are not pinned by a test.**
  - G2: `x/{{a},b}/y` is refused at the head. Without the nested check it is silently read as `x/{a,b}/y`. The test's nested glob `a/{b,{c,d}}/x` also trips the unbalanced check, so it pins nothing.
  - G4: no test has two brace groups.
  - Add `x/{{a},b}/y` to the refused list, and `a/{b,c}/{d,e}` to the readings.
- **N5. The compile test's own reach is not pinned.** G10 to G15 drop a list, swallow errors or write no example, and each keeps 89/89. Asserting that each list contributes globs would pin it.
- **N6. A brace with no comma, and an escaped brace, are read silently.**
  - `routes/{id}.tsx` means `routes/id.tsx`; bash and minimatch keep it literal.
  - `\{x\}` is not an escape.
  - Both pass the compile test, as on `main` (L1, L2). The doc comment's "as in a shell" holds for comma braces only.
  - Refusing a brace with no comma would make the first loud.
- **N7. On this PR, a case's definition is pinned only by review** (CM1, CM3, CM4 survive every check). After the merge, `main`'s copy judges.
- **N8. CodeRabbit's architecture point (item 10).** A `lint` command that prints the expected line keeps a case caught with the rule off. The page could name this next to "a lint script replaced by a command that does nothing". Requiring the seeded file's path line above the error in `catches` would tie the error to that file.

## Not verified

- **A slow GitHub runner.** S1's 491 s is projected from CI's own spread on `main`, not measured.
- **Two of the author's lint-script variants.** I did not re-run the `packages/domain` and `packages/contracts` `lint` scripts set to `true` (the author's W3c and W3d). I ran the root and `apps/api` ones.
- **E1 and an edit of the CI files.** Reasoned through, not run.
- **The every-module case as a runner case.** I judged it with my own driver: the patch, the root lint and its regex.
- **Real CodeRabbit comments carrying the encoded forms.** Checked only against `qa-logs`' history (0 such lines).
- **`test:int`, e2e, `npm audit`.** Not re-run: no product file changed, and CI's `api`, `e2e` and `audit` jobs pass on this head.
- **The fork and read-only-token path of the label job.** Not exercised.

## Checklist

- `scope`: **pass.** 17 files: 16 harness files by `main`'s `harness-change.mjs`, plus `docs/architecture.md`. None under `apps/` or `packages/`.
- `tests_added`: **pass.** Each requirement that changes behaviour has a check:
  - 1: the four planted cases;
  - 3: the brace tests and the compile test;
  - 4: the runner's self-test;
  - 5: the `#62 S1 and N4` pins;
  - 6: the `qa.test.sh` `scope=` block.
  Requirement 2 is the page.
- `failing_first`: **pass.**
  - The author shows the brace and compile tests red with `main`'s matcher (87/89), the pins 89/89 to 88/89, the mask red on `main`'s script, and W1 to W4 red.
  - I made these fail myself: G9 (87/89), R5, R6 and R7 (88/89 each), the mask block on `main`'s script (1/3), and 25 switch-offs against the cases.
- `no_comments`: **fail.** `scripts/qa/archive-review.sh:8`'s vendor reason is outside the keep list (S2). `lib.mjs:36-38` is on it.
- `no_secrets`: **pass.**
  - gitleaks: no leaks.
  - The pattern scan of the 11 commits, their messages, the body, the two verification comments and the author's 498 logs found only commit identities and repository text.
  - My own logs are redacted.
- `live_scenario`: **pass.** Item 2's table, from my own runs at the head: 27 red, 6 green, 2 that do not switch the rule off.

```json
{
  "verdict": "pass with conditions",
  "commit": "424927276faec1680372379e018d721e4a71a89b",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "planted-defects keeps its 8-minute limit after this PR takes it from about 2 to 5.4 minutes; main's own spread (x1.52) puts the head's 323 s past 480 s",
      "evidence": [
        { "file": ".github/workflows/planted-defects.yml", "line": 51 },
        {
          "command": "gh api repos/KaneNguyen03/poke-life/actions/runs/<run>/jobs (planted-defects job and its runner step) for this head and nine main runs",
          "output": "4249272: 323 s job, 303 s runner; c336671: 331 s; main: 123 to 187 s job, 107 to 160 s runner; fcc2d35 four times: 136, 162, 174, 187 s"
        },
        {
          "link": "https://github.com/KaneNguyen03/poke-life/tree/065823cbcf4d641f8b812ce54e758e2f6784909c/pr/65/4249272/review-20261217T171402Z"
        }
      ]
    },
    {
      "id": "S2",
      "severity": "should-fix",
      "title": "Added comment clause outside the keep list: archive-review.sh:8 gives a vendor reason (CodeRabbit's links carry a token-shaped value) with no link",
      "evidence": [{ "file": "scripts/qa/archive-review.sh", "line": 8 }]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "An inline /* eslint poke/module-boundaries: \"off\" */ in any product file switches the rule off for that file with every check green, no label and no unused report; the page names only the eslint-disable at the import",
      "evidence": [
        { "file": "docs/architecture.md", "line": 203 },
        {
          "command": "payments.module.ts gains the inline comment; npm run lint -w @poke-life/api; then payments imports users; harnessFiles([...payments.module.ts])",
          "output": "exit 0; exit 0 with no rule line (exit 1 without the comment); []"
        }
      ]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "Gap 1 closes for one lint run: one case with a violation in each of the ten module folders and src/common, judged by eleven lookaheads, is uncaught under a payments override, an --ignore-pattern, a nested config and an inline comment",
      "evidence": [
        {
          "command": "every-module patch + root npm run lint, judged by its regex (attacks/followups.txt R-e0..R-e4)",
          "output": "nothing off: CAUGHT (11 rule lines, 65 s); each of the four switch-offs: not caught (10 rule lines)"
        }
      ]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "The mask does not take %3Fscope%3D, #scope=, \\u0026scope= or Scope=; reviewers' gh pr checks logs saved with save-log.sh still carry the plain value (18 files on qa-logs)",
      "evidence": [{ "file": "scripts/qa/archive-review.sh", "line": 17 }]
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "Mutants G2 (nested-brace refusal dropped) and G4 (closing brace by lastIndexOf) survive: x/{{a},b}/y and a two-group glob are not in the tests",
      "evidence": [{ "file": "scripts/guards/guards.test.mjs", "line": 89 }]
    },
    {
      "id": "N5",
      "severity": "note",
      "title": "The compile-every-glob test's own reach is not pinned: G10 to G15 (a list dropped, errors swallowed, no example) keep 89/89",
      "evidence": [{ "file": "scripts/guards/guards.test.mjs", "line": 100 }]
    },
    {
      "id": "N6",
      "severity": "note",
      "title": "A brace with no comma ({id}) is expanded and \\{x\\} is not an escape, both silently, as on main; 'as in a shell' holds for comma braces only",
      "evidence": [{ "file": "scripts/guards/lib.mjs", "line": 36 }]
    },
    {
      "id": "N7",
      "severity": "note",
      "title": "On this PR a case's definition is pinned only by review: catches without error, a workspace-only command and an unselected tier each survive every check",
      "evidence": [{ "file": "evals/planted/cases/p62-lint-module-edge-orders-users/case.json", "line": 12 }]
    },
    {
      "id": "N8",
      "severity": "note",
      "title": "CodeRabbit's architecture point: a lint command that prints the expected line keeps a case caught; name it in the page, and pin the seeded file's path in catches",
      "evidence": []
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "17 files: 16 harness files by main's harness-change.mjs and docs/architecture.md; nothing under apps/ or packages/; label harness"
    },
    "tests_added": {
      "result": "pass",
      "reason": "four planted cases; brace and compile tests; runner self-test after the removal; six-name pins; the qa.test.sh scope= block"
    },
    "failing_first": {
      "result": "pass",
      "reason": "author: 87/89 with main's matcher, pins 89 to 88, mask red on main, W1-W4 red; mine: G9 87/89, R5-R7 88/89, mask block 1/3 on main's script, 25 switch-offs"
    },
    "no_comments": {
      "result": "fail",
      "reason": "scripts/qa/archive-review.sh:8 adds a vendor reason with no link (S2); lib.mjs:36-38 is the exported function's doc comment"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks clean on 10 commits; pattern scan of the 11 commits, body, two comments and the author's 498 logs finds only commit identities and repository text; my logs redacted"
    },
    "live_scenario": {
      "result": "pass",
      "reason": "item 2 from my runs at the head: 27 ways turn the runner red, 6 leave it green (all where no case sits or at the violation), 2 do not switch the rule off"
    }
  }
}
```

Verdict: pass with conditions

