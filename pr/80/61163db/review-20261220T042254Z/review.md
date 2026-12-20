# Review 6428276763 on #80

- Reviewed commit: `61163dbb026d97ae164f93e919746987fb563e2b`
- Submitted: 2026-12-20T04:22:54Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/80#pullrequestreview-6428276763

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit 61163dbb026d97ae164f93e919746987fb563e2b, run in a fresh scratch clone of that head merged with `main` f36253d (the merge changes nothing: `git merge-tree --write-tree origin/main 61163db` gives the head's own tree, 7b5fee1).

**Verdict: pass with conditions.** The guard and the validator judge correctly in every case I tried: on the fix route the head lets through a new case's `case.json` and `defect.patch` and nothing else, and every CI job is green. Two texts are false and should change before merge: the skill's new "Record what CI caught" step, and the job named in the body's `## Scope`.

Logs: [qa-logs `pr/80/61163db/review-20261220T041954Z`](https://github.com/KaneNguyen03/poke-life/tree/b319c5d8df4697ea85ebebba9f2a66d1f8bc22dc/pr/80/61163db/review-20261220T041954Z) (redacted; the probe scripts are in `probe/`).

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Install | `npm ci` | exit 0 |
| Guards self-test | `node scripts/guards/guards.test.mjs` | exit 0, 94/94 |
| Validator tests | `node scripts/qa/review-verdict.test.mjs` | exit 0, 57/57 |
| Planted self-test | `node evals/planted/run.test.mjs` | exit 0, 30/30 |
| Review scorer self-test | `node evals/review/score.test.mjs` | exit 0, 65/65, 10 cases |
| Lint | `npm run lint` | exit 0 (Prettier clean) |
| Docs links | `node scripts/guards/doc-links.mjs`, `doc-links.test.mjs` | exit 0 (229 links), exit 0 (15/15) |
| Scope guard | `node scripts/guards/plan-scope.mjs --pr 80` | exit 0, `Route: none needed (no product path changed).` |
| Title guard | `node scripts/guards/pr-title.mjs --pr 80` | exit 0 |
| Secrets | `gitleaks git . --log-opts=origin/main..HEAD` | exit 0, no leaks; only `.env.example` tracked |
| `add-case.mjs --escaped`, real break | see item 4 below | `CAUGHT`, exit 0 |
| CI on 61163db | `gh pr checks 80`, logs read | all 22 jobs pass (below); `review-verdict` skipping (no owner review yet) |

CI jobs, by name: CI: `lint`, `typecheck`, `unit`, `api`, `build`, `e2e`, `audit`, `migrate-diff`; pr-guards: `guards-selftest` (94/94), `plan-scope` (`Route: none needed`), `pr-title`, `secret-scan`, `harness-change` (10 harness files, labelled `harness`); planted-defects: `planted-defects` (pr 59/59 caught, 0 problems), `planted-defects-v1` (19/19), `planted-defects-db` (21/21), `planted-runner-selftest` (30/30), `review-scorer-selftest` (65/65); `qa-scripts` (349/349); `docs-links`; `defect-register`; `agent-guard`.

**The plan's five proofs, red then green** (`proofs*.log`, `mutants.log`):

| Proof | Red | Green (head) |
| --- | --- | --- |
| 1. new folder, both files added and named: ok; new `defect.patch` not named: not ok | head's `guards.test.mjs` with `main`'s `plan-scope.mjs`: exit 1, 92/94 | exit 0, 94/94; break table rows 1 and 2 |
| 2. existing `case.json` changed: `HARNESS FILE` | mutant "named is enough" (M01): exit 1, 90/94 | row 4 `HARNESS FILE: evals/planted/cases/p13-fee-25000/case.json` |
| 3. a file under `evals/review/cases/`: `HARNESS FILE` | mutant "any pair under `evals/`" (M07): exit 1, 93/94 | row 6 `HARNESS FILE: evals/review/cases/rv-fee-rounding/case.json` |
| 4. allowance widened to `evals/**` makes the self-test exit 1 | M08: exit 1, 93/94 | reverted: exit 0, 94/94 |
| 5. a record without `regression_case`: validator exits 1 | `main`'s validator: exit 0; head's tests with `main`'s validator: exit 1, 53/57 | head, file mode: `checklist.regression_case is missing`, exit 1; with the key exit 0 |

**Break table: `checkScope` on a `fix(api): round the fee` PR**, which also changes two product files (`apps/api/src/main.ts`, `apps/api/src/app.module.ts`). The calls go through `probe/breaks.mjs` with `added` filled in as git would fill it, and run once against `main`'s copy and once against the head's (`breaks-main.log`, `breaks-head.log`):

| # | Change | `main` f36253d | head 61163db |
| --- | --- | --- | --- |
| 1 | new case folder, both files added and named | refused: `HARNESS FILE …/case.json` | **ok**: both `new planted case (added and named)` |
| 2 | same, only `case.json` named | refused | refused: `HARNESS FILE` both, `NOT NAMED …/defect.patch` |
| 3a | only `defect.patch` added (no `case.json`), named | ok (taken as "re-anchored") | refused: `HARNESS FILE …/defect.patch` |
| 3b | same, unnamed | ok (taken as "re-anchored") | refused: `HARNESS FILE`, `NOT NAMED` |
| 3c | only `case.json` added, named | refused | refused: `HARNESS FILE …/case.json` |
| 4 | existing case's `case.json` changed, named | refused: `HARNESS FILE` | refused: `HARNESS FILE` |
| 5 | existing case's `defect.patch` changed, unnamed | ok: re-anchored | ok: re-anchored |
| 6 | new folder under `evals/review/cases/`, named | refused | refused: `HARNESS FILE` |
| 7 | new runner file `evals/planted/runner2.mjs`, named | refused | refused: `HARNESS FILE` |
| 8 | case one level deeper, `cases/x/y/{case.json,defect.patch}` | refused | refused: `HARNESS FILE` both |
| 9a | rename of an existing case folder (`--no-renames`: delete + add), all named | refused | refused: `HARNESS FILE …/p13-fee-25000/case.json` (the deleted one) |
| 9b | same, only the new folder named | refused | refused: `HARNESS FILE`, `NOT NAMED` |
| 10 | `case.json` added in one folder, `defect.patch` in another, both named | refused | refused: `HARNESS FILE` both |
| 11 | new folder plus a third file `notes.md`, all named | refused | refused: `HARNESS FILE …/notes.md` |
| 12 | existing case's `defect.patch` deleted, unnamed | ok ("re-anchored") | ok ("re-anchored"); `planted-defects` then reports `CHANGED` (pre-existing) |
| 13 | new folder named by its directory only | refused | refused: `HARNESS FILE`, `NOT NAMED` both |
| 14 | new `v1-*` folder, both added and named | refused | ok (N4) |
| 15 | 8 product files + new case (10 counted) | refused | ok |
| 16 | 9 product files + new case (11 counted) | refused | refused: `11 files, more than 10` |
| 17 | new case + an existing `case.json` changed | refused | refused: `HARNESS FILE …/p13-fee-25000/case.json` |

The same through the CLI, on real commits in my clone (`cli-e2e.log`): a fix commit with the case `add-case.mjs` made (item 4), both files named, gives exit 0 on the head and exit 1 on `main` (`HARNESS FILE …/case.json`). A `git mv` of `p13-fee-25000` gives `D`, `D`, `A`, `A` under `--no-renames`, and exit 1 on both copies. On the head, every harness file except a new case's two files is still refused.

**Mutation run** over the new logic, one change at a time, reverted after each (`mutants.log`; 18 killed, 4 survived):

| # | Mutant | Result |
| --- | --- | --- |
| M01 | `newCase` drops `added.includes` | killed (90/94) |
| M02 | `newCase` drops `names.includes` | survived. Equivalent for `ok`: `unnamed` still refuses an unnamed file; only the printed lines change |
| M03 | the pair check: `every` becomes `some` | killed |
| M04 | an added `defect.patch` counts as re-anchored again | killed |
| M05 | a new case is never exempt from `HARNESS` | killed |
| M06 | a new case's files are not counted | killed (through its printed lines) |
| M07 | `NEW_PLANTED_CASE` becomes any pair under `evals/` | killed |
| M08 | `NEW_PLANTED_CASE = ['evals/**']` | killed |
| M09 | nested case folders allowed (`cases/**`) | killed |
| M10 | the CLI does not pass `added` | killed |
| M11 | `addedFiles` uses `--diff-filter=AM` | killed |
| M12 | `addedFiles` drops `--no-renames` | survived. Safe direction: a renamed path leaves `added` and is refused |
| M13-M15 | cut-off line removed / `<= 81` / `82` | killed (56/57 each) |
| M16 | file mode exempt too (`!(pr >= 81)`) | killed |
| M17 | `regression_case` may not be `n/a` | killed |
| M18 | key dropped from `CHECKLIST` | killed |
| M19, M20 | `--pr` mode (newest, `--review`) stops passing `pr` | killed |
| M21 | `add-case.mjs`: `escaped` not stored in `source` | **survived** every self-test (N1) |
| M22 | `add-case.mjs`: `--escaped` still requires `--review`, `--finding` | **survived** every self-test (N1) |

**The validator** (`validator.log`, `validator-records.log`). For `--pr` mode on hand-made records I put a stub `gh` first on PATH that returns the record as the review posted on head `24b370e`:

| Record | `main`'s copy: file / `--pr 79` / `--pr 80` / `--pr 81` | head's copy: file / `--pr 79` / `--pr 80` / `--pr 81` |
| --- | --- | --- |
| #79 review 6427961615 (real; `--pr 79 --head 24b370e`, with and without `--review`) | 0 / 0 (79) | 1 (`regression_case is missing`) / 0 (79) |
| #78 review 6427155764 (real; `--pr 78 --head c10a509`, with and without `--review`) | 0 / 0 (78) | 1 / 0 (78) |
| with `regression_case` (`n/a`) | 0 / 0 / 0 / 0 | 0 / 0 / 0 / 0 |
| without `regression_case` | 0 / 0 / 0 / 0 | **1** / 0 / 0 / **1** |
| all seven keys plus an unknown key | 0 / - / 0 / 0 | 0 / - / 0 / 0 (ignored) |
| six keys plus an unknown key | 0 / 0 / 0 / 0 | 1 / 0 / 0 / 1 (for the missing key) |
| `regression_case: "maybe"` | 0 / 0 / 0 / 0 (ignored) | 1 / 1 / 1 / 1 |

A reviewer of a PR numbered 81 or above must write `"regression_case": {"result": …, "reason": "<not empty>"}` in the checklist. The result is `n/a` unless `plan-scope` printed `Route: fix`. On the fix route it is `pass` when the new case is `CAUGHT` in the PR's own planted run; `n/a` quoting the body's reason when the PR adds no case but gives one; and `fail`, with a Blocker, when it adds no case and gives no reason. A `fail` forbids the verdict `pass`.

## Blockers

None.

## Should fix

**S1. The skill's "Record what CI caught" step sends the reviewer to `main` before the code it breaks has reached `main`.** `.claude/skills/review-pr/SKILL.md:87-90`: "After you post the review, each break that a CI job's command caught … make it again in a clean checkout of `main`". At that point the reviewed PR is still open. The breaks a review makes are mostly of code the PR adds, and that code is not on `main`. Every killed mutant in this review targets `NEW_PLANTED_CASE` or `REGRESSION_CASE_FROM_PR`, and `git grep -l -e NEW_PLANTED_CASE -e REGRESSION_CASE_FROM_PR origin/main -- scripts | wc -l` gives `0` (head: `2`), so `add-case.mjs` has nothing to break there. The step also names only `--review`, but without `--escaped`, `add-case.mjs` refuses: `missing: --review --finding` (`addcase.log`). Fix: "after the PR merges" (or "for a break of code already on `main`"), and "with `--review` and `--finding`". CodeRabbit's inline comment on line 88 is the same finding.

**S2. The body's `## Scope` names the wrong job.** "so `planted-runner-selftest` fails without it (30/65 passed)". `evals/review/score.test.mjs` runs in `review-scorer-selftest` (`.github/workflows/planted-defects.yml:49-59`). `planted-runner-selftest` runs `evals/planted/run.test.mjs` (`:39-47`), which passes 30/30 with or without the fixture change. The figure is right: `main`'s `score.test.mjs` against the head's validator gives 30/65, exit 1 (`proofs-red-score.log`). Fix: name `review-scorer-selftest`.

## Notes

**N1. `add-case.mjs --escaped` has no test.** M21 and M22 survive all four self-tests. The file never had a test (`git grep add-case` finds no caller in a test), and the plan asks for no proof of it, so I do not hold the PR for it. One real run (item 4) shows it works today. A small spawn test of `--escaped` would pin both the `source` shape and the required flags.

**N2. The cut-off at #81 (item 1).**
- The reason is true. Run 50505307164 judged #71 (head `94ea11e`, committed 14:13 UTC) at 15:31 UTC with `BASE_SHA` `ef6b8a9`, though `main` had been at `f045848` since 14:57. In the 8 recent review-verdict runs I read, `BASE_SHA` was the merge base of the head and `main`, and every one of those pushes merged `main`. So no run tells "main at the last push" apart from "the `main` the branch last merged". Either way, an older PR that merges `main` after #80 lands meets this validator.
- A fixed number is a fair tool. GitHub never reuses a PR number in a repository, and the workflow takes `pr` from the event, not from the review. In file mode `pr` is undefined, `undefined < 81` is false, and the key is required.
- The hole is the one the body names. A PR numbered 81 or above, opened before #80 merges, whose review follows the older skill after a push that brings in #80's validator, turns `review-verdict` red, and the reviewer posts again. The constant is also tied to this PR's number: if #80 were replaced by a new PR, 81 would have to move.
- Proof 5 holds in file mode and in `--pr` mode from #81 on.
- This review, on #80: the base is `f36253d`, so `main`'s copy judges it, and that copy ignores `regression_case` entirely (any value).
- #81 opened before #80 merges: the same holds until a push brings #80's validator into its base; from then on, a review without the key is red.

**N3. The ten-file limit counts the case (item 3).** The plan's rule does not speak to the limit. Counting the two named case files matches "every named file counts", and a fix of 8 other files still fits (rows 15 and 16). Of the product fix PRs so far, #64 (7 files) would fit with its case; #46 (9) and #24 (10) would not. No document says what such a fix does: split it, or give the reason for no case. One sentence in `evals/planted/README.md`, "Adding a case", would settle it.

**N4. `v1-*` folders on the fix route (item 4).** Row 14 is ok on the head and refused on `main`. That is within the plan's words ("a new case folder") but wider than `scripts/guards/README.md:178` ("A `v1-*` case comes from the plan PR that closes its defect … or from a harness PR"). In practice it matters little. `add-case.mjs` refuses a `v1-` id (`^p\d+-`), a v1 case also needs its tagged test and a regenerated register that `defect-register` checks, and any folder can carry the `v1` field, so a folder-name filter alone would not close it.

**N5. The README's re-anchoring sentence is narrower than the plan route.** `scripts/guards/README.md:94` now says "On the **plan** and **fix** routes … `defect.patch` (only that file of an existing case)". The plan route still takes an added `defect.patch` of a new folder, unnamed, as "re-anchored (allowed)" on both copies (`plan-route-added-patch.log`, section 19's title). The plan leaves that route out, and a folder without `case.json` is never run, so this is harmless. Saying "on the fix route, of an existing case" would make the sentence exact.

**N6. The new skill step could ask for two more things.** At `.claude/skills/review-pr/SKILL.md:53-57`:
- A new case runs with its own definition (`evals/planted/run.mjs:126-129`), including its `check.command` (`:223`). So the reviewer should check that the command is the CI job's and that `catches` names the fix's new test.
- A case in tier `db` or `v1` is `CAUGHT` in `planted-defects-db` or `planted-defects-v1`, not in `planted-defects`.

**N7. The rule and the check have different scopes.** `docs/quality/README.md:356` says every bug found after merge gets its case in the PR that fixes it. The skill checks only PRs that take the fix route, so a `fix(<harness>): …` PR (route none, like #74) gets `n/a`. That is the plan's "on a `fix` pull request" read as the route, which is a fair reading; saying so in the rule would close the gap.

**CodeRabbit** reviewed this head (review 6428158110). Its three items:

| Item | Class |
| --- | --- |
| Inline, `SKILL.md:88`: wait for PR-only code to reach `main` | valid, the same as S1 |
| Architecture: the scorer is stricter than live QA for older six-key records | valid observation, Note level. `evals/review/score.mjs:204` calls `validate` with no PR, so a record without the key counts as a miss. No model run exists yet ("A later pull request adds the runner"), that run will give the model this skill, and the same already holds for each of the six keys |
| `plan-scope.mjs:11-12`: remove the comments | not a finding. The two lines rewrite the fix-route sentence of the file's existing header so that it stays true; keeping the old sentence would make it false. They add no new comment |

## The author's five departures

1. Cut-off: see N2. The reason is true, a fixed number is fair, file mode always requires the key, and proof 5 holds for every PR from #81 on.
2. `score.test.mjs`: needed, and it is the smallest change (the key name joins the fixture list; Prettier reflowed it; `score.mjs` is untouched). But the job named is wrong (S2).
3. Ten files: see N3.
4. `v1-*`: a widening the plan's words allow; it matters little (N4).
5. `moved` / re-anchored: an existing case's changed `defect.patch` still passes unnamed (row 5, and the CLI test). A new folder with only one of its files fails (rows 3a and 3c) with `HARNESS FILE …` and the closing line naming "case.json and defect.patch of a new folder". `main` used to accept a lone added `defect.patch` (rows 3a and 3b), so this is a correct tightening.

**Item 4, `add-case.mjs --escaped`** (`addcase.log`):
- The break: `FAILED: {}` becomes `FAILED: { CARD_PAID: 'SUCCEEDED' }` in `packages/domain/src/payment-status.ts`.
- The run: `--id p81-failed-card-repaid --pr 81 --escaped "…" --defect … --job unit --check "npm test -w @poke-life/domain" --catches "FAIL .* > nextPaymentStatus: every status × event > FAILED on CARD_PAID → null"`. Result: baseline pass, `CAUGHT`, exit 0, and the break was taken out of the tree.
- `source` is `{"pr": 81, "escaped": "…"}`, with no `review` or `finding`.
- Flags still required: `--id`, `--pr`, `--escaped`, `--defect`, `--job`, `--check`, `--catches` (`missing: --defect --job --check --catches`).
- No existing case file changed: the hash of every other file under `cases/` is the same before and after.
- `node evals/planted/run.mjs --only p81-failed-card-repaid`: `CAUGHT`, exit 0. `main`'s runner run the way CI runs it (`--head-cases evals/planted/cases --base origin/main`) prints `note: p81-failed-card-repaid: new in this change`, then `CAUGHT`.
- The case was then removed, and the tree is clean.

**Texts.** I checked each changed sentence of the skill, the four documents, the schema description and the guard's two messages against what the code does. Apart from S1, S2, N5 and N7, they match. A builder of a fix PR learns from `evals/planted/README.md` ("Adding a case") and `docs/quality/README.md` what to run and which two paths to name. A reviewer learns from step 2 of the skill when a missing case is a Blocker: no case and no reason in the body, on a PR whose `plan-scope` prints `Route: fix`.

**Scope and hygiene.**
- Scope: harness only, labelled `harness`. 11 of the 12 paths are the section's; `score.test.mjs` is explained. `lib.mjs` and every existing case are untouched.
- Body: 32 lines, with the fixed headings in order. Every figure in the author's verification comment matched my runs.
- Comments: `git diff origin/main...HEAD | grep -E '^\+.*(//|/\*|#)'` finds only `plan-scope.mjs:11-12`, which edit the header; every other hit is Markdown or a string.
- Private details: none in the diff or the body.
- The agent guard refused no command of this review.

## Not verified

- The full planted tiers, `qa.test.sh`, `typecheck`, `test`, `build`, `e2e` and the integration tests were not run locally (the PR changes no product path). I read their CI logs on 61163db instead: 59/59, 19/19, 21/21, 349/349, all green.
- Whether a push that does not merge `main` moves `base.sha`: no run I found tells the two apart (N2).
- The head did not move while I worked: it is still 61163db.

```json
{
  "verdict": "pass with conditions",
  "commit": "61163dbb026d97ae164f93e919746987fb563e2b",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "Record-what-CI-caught step remakes a PR-only break on main before the PR merges, and omits --finding",
      "evidence": [
        { "file": ".claude/skills/review-pr/SKILL.md", "line": 87 },
        {
          "command": "git grep -l -e NEW_PLANTED_CASE -e REGRESSION_CASE_FROM_PR origin/main -- scripts | wc -l",
          "output": "0"
        }
      ]
    },
    {
      "id": "S2",
      "severity": "should-fix",
      "title": "Body names planted-runner-selftest; score.test.mjs runs in review-scorer-selftest",
      "evidence": [{ "file": ".github/workflows/planted-defects.yml", "line": 59 }]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "add-case.mjs --escaped has no test (M21, M22 survive)",
      "evidence": [{ "file": "evals/planted/add-case.mjs", "line": 81 }]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "Cut-off 81: reason true, fair tool; hole for a PR opened before #80 merges",
      "evidence": [{ "file": "scripts/qa/review-verdict.mjs", "line": 26 }]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "New case files count toward the ten-file limit; docs do not say what a 9-file fix does",
      "evidence": [{ "file": "scripts/guards/plan-scope.mjs", "line": 343 }]
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "Fix route accepts a new v1-* folder, wider than Who adds what",
      "evidence": [{ "file": "scripts/guards/README.md", "line": 178 }]
    },
    {
      "id": "N5",
      "severity": "note",
      "title": "Re-anchoring sentence is narrower than the plan route",
      "evidence": [{ "file": "scripts/guards/README.md", "line": 94 }]
    },
    {
      "id": "N6",
      "severity": "note",
      "title": "Skill step could ask to read the new case command and name the db and v1 jobs",
      "evidence": [{ "file": ".claude/skills/review-pr/SKILL.md", "line": 53 }]
    },
    {
      "id": "N7",
      "severity": "note",
      "title": "Rule covers every escaped bug; the check covers only the fix route",
      "evidence": [{ "file": "docs/quality/README.md", "line": 356 }]
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "harness only, labelled harness; 11 of 12 paths in the section, score.test.mjs explained; plan-scope --pr 80 exit 0 Route: none needed; lib.mjs and every existing case untouched"
    },
    "tests_added": {
      "result": "pass",
      "reason": "every guard and validator behaviour the plan names has a test that fails without it (18 of 22 mutants killed; M02 equivalent, M12 refuses more); add-case.mjs --escaped has none (N1), checked by one real run"
    },
    "failing_first": {
      "result": "pass",
      "reason": "author's table reproduced: guards 92/94 with main's plan-scope, validator tests 53/57 with main's validator, scorer 30/65 with main's fixture; all exit 0 on the head"
    },
    "no_comments": {
      "result": "pass",
      "reason": "only plan-scope.mjs:11-12 changed comment text, rewriting the existing header's fix-route sentence so it stays true; no new comment"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks over origin/main..HEAD exit 0, no leaks; only .env.example tracked; no private path, host or port in the diff or body"
    },
    "live_scenario": {
      "result": "pass",
      "reason": "harness PR with no live part; the break table stands in: 20 checkScope cases on main and head, 2 CLI runs on real commits, one add-case --escaped case CAUGHT"
    },
    "regression_case": {
      "result": "n/a",
      "reason": "not a fix pull request: title ci(guards), plan-scope Route: none needed"
    }
  }
}
```

Verdict: pass with conditions

