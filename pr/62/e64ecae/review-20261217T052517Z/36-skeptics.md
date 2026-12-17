# Independent read-only skeptics and a completeness critic (three agents, same rules as the reviewer)

## refute S1: refuted=False severity_right=True

S1 stands. No check I could find catches the scenario, and Should-fix is the right rank. Its wording needs one correction (point 1).

1. The wording, read literally: both rules are turned on in packages/config/eslint/index.js:39-40 (`'poke/module-boundaries': ['error', …]`, `'poke/pure-imports'`). That file is harness (harness-change.mjs:18, `packages/config/**`). So the sentence "the lint config that turns both rules on … change only as a harness change" is literally true of that file. The defect is the row's broader claim. Its rule is "The edges are enforced at all", and its checked-by cell says the lint-config cases "fail when a rule is unplugged" (architecture.md:203). A product-path override turns the rule off and no case fails. Row 200 also says the config cases cover "everywhere in `src/`", but they probe five sample paths (module-boundaries.test.js:346-357; pure-packages.test.js:146 probes only src/index.ts). Neither row's "Does not see" cell mentions workspace overrides. The finding should be reworded to say this, not to say that the row names the workspace configs.

2. Nothing else catches it:
- Labels: `node --input-type=module -e "import {harnessFiles}…"` on the five workspace configs and packages/config/eslint/index.js printed `["packages/config/eslint/index.js"]`. None of the five workspace configs is harness. Main's HARNESS has no `eslint`/`apps` entry (grep printed nothing).
- Tests: in the files I searched (apps, packages, e2e, scripts, evals), only packages/config/eslint/*.test.js and the guards mention the rule or `calculateConfigForFile`. guards.test.mjs:499 checks the rule file and the module-table guard only.
- Planted defects: no case under evals/planted/cases plants a module-edge or pure-import violation (the lint cases are p12-lint-any-web, p12-lint-unused-var, v1-m5-lint-fix-chain). The `planted-defects` run would therefore not notice the rule being off.
- CodeRabbit: .coderabbit.yaml:18 says "Which module a file may import is lint's check", and :24 says "Flag only what that row says it does not see". So its instructions point away from the orders->users import. The only rule matching eslint.config.js is the no-comments one (:50). Separately, my notes say CodeRabbit has not run automatic reviews on this repo since mid-December.
- CI: ci.yml:31 runs `npm run lint` and :57 runs the workspace tests. These are exactly what passed in the reviewer's log 31-workspace-config.log (97/97 tests, eslint exit 0, module-table OK, harnessFiles `[]`).

3. Rank: this is not a failing run, and the hole is also on main, so it is not a Blocker. It is more than a Note: the row is new in this PR and states an enforcement guarantee that is false. CodeRabbit's instructions (:24, :38) are written to trust these rows. A later plan PR whose scope covers apps/api/** can include apps/api/eslint.config.js with no label. The fix is cheap: add `{apps,packages}/*/eslint.config.*` and `e2e/eslint.config.mjs` to HARNESS, or name the gap in "Does not see". Should-fix is right.

Not checked: I ran no lint or tests. I relied on the reviewer's log 31 for the passing run.

## refute S2: refuted=False severity_right=True

I could not refute S2. Outside a plan PR, no route, skill or rule gives such a PR a documented way forward. One part of the finding overstates the gap: the plan-PR way forward is written down.

What the code does (clone at e64ecae):
- `packages/config/package.json` still counts as a product path. `scripts/guards/plan-scope.mjs:212-215` keeps any `DEPS_PATHS` file in the product list even when it matches `HARNESS`, and `HARNESS` includes `packages/config/**` (`harness-change.mjs:18`). So the PR needs a route. The "none" route does not apply.
- The deps route refuses a new dependency (`plan-scope.mjs:183-185`) and any change to `eslint/index.js` (`plan-scope.mjs:281,292`). The fix route refuses any file that matches `HARNESS` (`plan-scope.mjs:310,319`). Any other title gets no route at all.
- I re-ran the cases with `node --input-type=module -e` and `checkScope`:
  - `fix(config): add plugin` with `packages/config/package.json` and the lockfile, both named under `## Scope`: route fix, refused, "HARNESS FILE: packages/config/package.json".
  - `chore(config): add plugin`: no route, refused.
  - `fix(deps): bump with config`: route deps, refused, "NOT A PACKAGE FILE: packages/config/eslint/index.js".
  - `chore(config): config edit only`: route none, accepted. Splitting the PR only works if the config edit also lints under the old version.
- The reviewer's log `32-lint-dependency.txt` shows main accepting all three of these PRs on the fix route.

Where the docs leave the gap:
- README lines 47-48 say the fix route refuses `packages/config/package.json`, but not where such a PR should go instead.
- `exempt` is described only as a mechanism, and it is empty (README line 87; `plan-scope.json:39`). Using it would first need a separate harness PR that edits `plan-scope.json`.
- No skill text covers this. Searching `.claude/skills/*/SKILL.md` for "dependenc", "exempt" and "route" finds only comment rules and the plan-title rule (`build-plan-pr/SKILL.md:30`).
- `AGENTS.md:74` points to the guards README, which has the gap.
- Nothing forbids new lint dependencies: no hits in `v2-plan.md`, `v2-design.md` or `architecture.md`.

Correction to the finding: the plan route is named. The refusal message itself says "add it in the plan PR that needs it" (`plan-scope.mjs:185`), and README line 52 says "An open plan PR can still change one by naming it under ## Scope". Most plan sections are probably still open (`v2-plan.md:30-59`; README line 51 says only #12 and #19 have merged). So the dead end only hits a PR opened between plan PRs and every PR after PR 22. The finding should say that only `exempt` goes unnamed. The fix clause in the message (`plan-scope.mjs:185`) is now plainly wrong for `packages/config/package.json`.

Rank: Should-fix is right. The PR breaks something main allowed, a routine ESLint major bump that needs a config edit. The refusal message points authors to a route that now refuses them. It is not a Blocker: a plan PR or an `exempt` entry still gets such a change through, nothing unsafe is let in, and the guard fails closed.

Not checked: whether `renovate.json` groups ESLint majors. I also can't tell which plan PRs have merged, because the read-only rules ruled out network calls.

## completeness critic

The draft misses or gets wrong six things in its review of poke-life #62 at e64ecae.

1. **Survivors are ranked too low.** `.claude/skills/review-pr/SKILL.md:72-73` says: "A survivor means a rule no test pins: a Should fix, or a Blocker when it is a rule the plan names." `logs/28-mutants.txt` shows P3, C1, C3 and C4 SURVIVED. The draft files them only as Notes (N2 and N6). They should be Should fix, or the draft should say why the rule does not apply.

2. **The scope check is never recorded.** `SKILL.md:150` says `scope` is never `n/a`, and neither the draft nor progress records the forbidden-path check.
   - `git diff --numstat origin/main...HEAD -- apps packages scripts/qa/save-log.sh docs/quality/README.md .github/workflows/qa-scripts.yml scripts/qa/qa.test.sh` prints only `12 0 scripts/qa/qa.test.sh`.
   - That is a single hunk, `@@ -446,6 +446,18 @@`.
   - `junit_in` (`qa.test.sh:453`) overwrites `$t/stub/run-download`, but `grep -n run-download` finds no later reader.
   - So the check passes, but the draft should record it.

3. **Two path instructions still ask for what lint checks.**
   - `.coderabbit.yaml:27` (src/common: "imports no module and not @poke-life/domain") is covered by `poke/module-boundaries` (`docs/architecture.md:200`).
   - `.coderabbit.yaml:41` (contracts: "an import from outside this package other than zod") is covered by `poke/pure-imports` (`docs/architecture.md:201`).
   - The `apps/api/src/**` instruction at `:24` says "Flag only what that row says it does not see". Its path also matches src/common, so `:24` and `:27` contradict each other.

4. **The new migration-comment rule hits main's own template and has no check.**
   - `AGENTS.md:91-92` and `.coderabbit.yaml:52` now class `apps/api/prisma/migrations/20261129114534_init/migration.sql:250` ("-- Row rules Prisma cannot express … Hand-written", no link) as an author comment outside the allowed list.
   - Meanwhile `.coderabbit.yaml:35` asks each new table's migration for such a hand-written block. The next migration that copies init's header will be flagged.
   - The QA no_comments grep cannot see SQL comments: `printf '+-- Row rules\n' | grep -cE '^\+.*(//|/\*|#)'` prints `0` (`review-pr/SKILL.md:87`). So "a comment you add there is" has no check.

5. **A doc sentence in the diff points at an incomplete list.** The PR edits the README:24 `harness-change` row, which still leaves out `.gitleaksignore`, `.npmrc` and `**/.npmrc` (`harness-change.mjs:21-23`). README:30 now defines product paths as "less every harness path (`harness-change`, above)". In node, `matchesAny('apps/api/.npmrc', HARNESS)` returns `true`, but the row would not tell a reader that.

6. **Evidence nits.**
   - The draft's S1 cites `pure-packages.test.js:146`, but the `src/index.ts` probe is at `:147` (`grep -n src/index.ts` prints 147).
   - Line 1 of `logs/33-pr-checks.txt` holds a CodeRabbit URL with an opaque `scope=ghh_…` value. Redact it before `save-log`.

I checked no CodeRabbit behaviour online, such as whether several matching path instructions are merged, and I did not confirm the merged-PR numbers #12 and #19.
