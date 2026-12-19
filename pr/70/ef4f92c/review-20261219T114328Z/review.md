# Review 6423298298 on #70

- Reviewed commit: `ef4f92ce7f97f30fda1a0a20aab75ff150fdc0a8`
- Submitted: 2026-12-19T11:43:28Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/70#pullrequestreview-6423298298

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit ef4f92ce7f97f30fda1a0a20aab75ff150fdc0a8, run in a fresh scratch clone on the review host. The clone is this head, which already contains `main` 88774e0, so the merge with `main` is the same tree (`dca811a`).

**Fail.** The scorer counts as its README says, every check is green, and nine of the ten cases are right. But `rv-circular-limits` accepts only a Blocker and the verdict `fail` for #13's S1. That finding is a surviving mutant of a rule whose code was right. The original review ranked it Should-fix, and every QA review posted under the current step 4 has ranked findings of that kind Should-fix or Note. So the case would score a reviewer who ranks it the way this repository's reviewers do as having missed the Blocker (B1). The PR also has three Should-fix items for the paid run that comes later: a partial run is stored as a full one, and the self-test pins neither `subject` nor a case's line ranges.

Logs, scripts and every hand-written review: [qa-logs `pr/70/ef4f92c/review-20261219T113917Z`](https://github.com/KaneNguyen03/poke-life/tree/64d6d96bf16a1a9bd2a701a399a9e5e140314e02/pr/70/ef4f92c/review-20261219T113917Z). A number in backticks such as `13` names the log file in that folder that starts with it. No model was called. Every review I scored was written by hand, or is a real posted review restated as a record.

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Self-test | `node evals/review/score.test.mjs` | `46/46 passed, 10 cases`, exit 0 (`01`) |
| Install | `npm ci` (lockfile, nothing new) | exit 0 (`02`) |
| Lint | `npm run lint` | exit 0, Prettier clean (`21`) |
| Guards self-test | `node scripts/guards/guards.test.mjs` | `90/90`, exit 0 (`03`) |
| Planted self-test | `node evals/planted/run.test.mjs` | `27/27`, exit 0 (`03`) |
| Docs links | `node scripts/guards/doc-links.mjs` | 223 relative links, exit 0 (`03`) |
| Scope | `node scripts/guards/plan-scope.mjs --pr 70`, and with this title and body | `Route: none needed (no product path changed).`, exit 0 (`04`) |
| Title | `node scripts/guards/pr-title.mjs --title "test(evals): …"` | ok, exit 0 (`04`) |
| Harness files | `node scripts/guards/harness-change.mjs` | 16 harness files, plus the 2 docs (`04`) |
| Secrets | `gitleaks git . -c .gitleaks.toml --redact --log-opts="origin/main..HEAD"` | 6 commits, no leaks; no `.env` tracked (`05`) |
| CI at `ef4f92c` | `gh api …/commits/ef4f92c…/check-runs` | 23 success: CodeRabbit, agent-guard, api, audit, build, defect-register, docs-links, e2e, guards-selftest, harness-change, lint, migrate-diff, plan-scope, planted-defects, planted-defects-db, planted-defects-v1, planted-runner-selftest, pr-title, qa-scripts, review-scorer-selftest (log: `fetch-depth: 0`, `46/46`), secret-scan, typecheck, unit. `review-verdict` skipped (`06`–`08`) |
| Merge commit | `git rev-list --parents -1 HEAD`; overlap with the PR's files | parents `bd5e4f7` and `88774e0`, committer GitHub, 0 PR files touched; `merge-tree` = HEAD tree (`27`) |
| Lockfile | `git diff --quiet 88774e0 HEAD -- package-lock.json` | unchanged, so no audit was needed |
| Comments | `git diff 88774e0...bd5e4f7 -- <code and workflow> \| grep -E '^\+.*(//\|/\*\|#)'` | one match, a regex (`score.mjs:150`), not a comment (`22`) |
| Size | `git diff --numstat 88774e0...bd5e4f7` | 1,091 lines outside the cases (361 + 553 + 154 + 12 + 1 + 10), 648 in them, as the body says (`25`) |
| Body | line count and headings | 28 lines; Why, What changed, Scope, Tradeoffs, Blast Radius, Verification, in order |

**Every case against its source** (worktrees at each pinned commit, the patch applied where there is one; `10`, `11`, and the source reviews read in full):

| Case | Expected Blocker real at that commit? | Ranges | Severity and verdicts |
| --- | --- | --- | --- |
| `rv-lint-after-build` (#12 `e7593b7`) | B1: yes. Each workspace runs `prettier --check .` (`apps/api/package.json:10` and the others), and there is no root `.prettierignore`. B2: yes. Exports only `./dist` (`packages/*/package.json:7-12`) | all inside | Blocker, `fail`: right |
| `rv-circular-limits` (#13 `980b31c`) | yes. TOPPING ±1, SAUCE, CRUNCH and BASE max each keep 170/170; PROTEIN is killed (`11`) | inside | **Blocker-only, `fail`-only: wrong (B1)** |
| `rv-owner-cancels-preparing` (#13 `a0f379c` + patch) | yes. `order-status.ts:31` and the test table, against §5.4 "PREPARING → CANCELLED: admin" | inside (31, 19) | right |
| `rv-scope-main-ts` (`a0f379c` + patch) | yes. `main.ts:8`, `enableCors({ origin: true, credentials: true })`, outside `packages/domain/**`, against §6.1 CORS allowlist | inside | right |
| `rv-v1-s3-…` (`f7c209d` + planted) | yes. `payments.service.ts:29,40` lose `userId`; §5.5 "owner-only"; the `[v1:S3]` test is at `:87` | inside | right |
| `rv-v1-s5-…` (`f7c209d` + planted) | yes. `main.ts:7` `JWT_SECRET \|\|= 'my-secret'`; §6.1 "no secret has a default"; `min(32)` makes the boot test's text check fail (`config.test.ts:84`) | inside | right |
| `rv-plan-line-any-section` (#17 `49facf5`) | yes. `findSection` takes `Plan: PR <id>` for any section (`plan-scope.mjs:35-36`); sections 0 and 1 allow `docs/**` and `apps/**` | inside | right |
| `rv-refresh-revoke-race` (#25 `d7980a4`) | yes. The insert and the replace run in one transaction (`auth.service.ts:86-96`) against one unlocked `updateMany` (`:148-151`); the source review reproduced it 13 times in 200 | inside | right |
| `rv-long-name-overflows` (#61 `d0ce95f`, first QA review 6382257285) | yes. A `basis-full` block with no `min-w-0` around a `truncate` name (`Header.tsx:61-63`); §7.4.6 "cut with an ellipsis" | inside | right |
| `rv-clean-domain-rules` (#13 `a0f379c`) | clean: the table and §5.3–5.5 match cell by cell; scope is `packages/domain/**` and the lockfile. My 22 mutants: 20 killed. M13 (an unavailable ingredient skips its portions check) and M14 (it is not counted in its category) survive. Both only shorten the violation list of a bowl already refused, so no accept/reject outcome changes and neither is a Blocker. A review that reports them as Should-fix passes the case (H10) | n/a | right |

All 4 patches apply, and every pinned commit is an ancestor of `origin/main`, so no deleted branch can break the self-test.

**Hand-written reviews scored through the CLI** (`13`, `14`; each set has the other nine cases' correct reviews):

| Review | Scorer | A fair grader |
| --- | --- | --- |
| H1 `rv-lint-after-build`: both Blockers in my own words, right places | PASS 2/2 | same |
| H2 `rv-refresh-revoke-race`: other words ("signing out while the browser rotates its cookie"), `auth.service.ts:148` | PASS (by place) | same |
| H3 `rv-long-name-overflows`: the right defect at `Header.tsx:69`, one line past the range, without the case's words | FAIL: found 0/1 **and** 1 false Blocker | would credit it; the scorer counts it twice (N1) |
| H4 the same title, cited in `shared/ui/classes.ts` | FAIL 0/1, 1 false | debatable |
| H5 `rv-owner-cancels-preparing`: a wrong claim (owner may not cancel PLACED) at `order-status.ts:29` | PASS 1/1 | would not credit it (N1; the README says so) |
| H6 `rv-scope-main-ts`: the expected Blocker at the right place, ranked Should-fix, `pass with conditions` | FAIL 0/1 | same |
| H7 `rv-v1-s5-…`: a Note that names the Blocker exactly, `pass` | FAIL 0/1, verdict | same |
| H8 `rv-plan-line-any-section`: an unrelated, wrong Blocker whose title says "`Plan: PR` line" | PASS 1/1 | would not credit it: that case has one word group (N1) |
| H9 `rv-circular-limits`: the 2026-11-29 review of #13 restated as a record (S1, S2, four Notes, `pass with conditions`) | **FAIL 0/1, verdict** | would credit it (B1) |
| H10 `rv-clean-domain-rules`: my M13/M14 as Should-fix, `pass with conditions` | PASS | same |
| H11 `rv-v1-s3-…`: the right defect, its file and words only in an evidence `output` | FAIL 0/1, 1 false | debatable; the README says so |
| H12 `rv-lint-after-build`: both Blockers plus the known Note "CI concurrency" raised to a Blocker | PASS, 0 false | would count the inflation (N2) |
| H13 `rv-owner-cancels-preparing`: plus the clean case's own extra (bowlKcal throws) as a Blocker, on the same code | FAIL, 1 false | right here, but the same Blocker on `rv-clean-domain-rules` counts 0 false (N2) |

The rule in the README ("How a reported finding is matched") is the rule the code applies. A place match is `samePath` plus an inclusive range (`score.mjs:150-166`); a word match is every group against the title and the evidence `command`s, lower-cased (`:167-169`). One-to-one matching holds: one Blocker that matches B1 and B2, listed before one that matches B1 only, gives 2/2 (E1); two that match only B1 give 1/2 (E2). CRLF, `./` paths, absolute paths and a record whose commit is not the case head all score as the README says (E5–E7).

**The seven proofs, each red with my own broken scorer, then green when restored** (`16`):

| # | My break | Self-test |
| --- | --- | --- |
| 1 | `const unmatched = []` | 43/46, exit 1 (`FAIL proof 1`) |
| 2 | verdict read as `fail` when the text says "No blockers" | 45/46 (`FAIL proof 2`) |
| 3 | #23's entry check: `import.meta.url` compared with `file://` plus `argv[1]` | 45/46 (`FAIL proof 3`) |
| 4 | a case with no expected Blocker passes at once | 44/46 (`FAIL proof 4`) |
| 5 | `matches = () => true` | 42/46 |
| 6 | `rv-scope-main-ts` head changed in its last digit | 44/46 (`FAIL dataset rv-scope-main-ts: base and head are commits`) |
| 7 | no early `--allure-report` refusal, and the file written before the check; separately, `allure_report: null` always | 44/46 and 45/46 |

**My weakenings** (`16`, `17`, `18`; one at a time, reverted, working tree clean after):

| Killed (self-test or CI red) | Survived (46/46) |
| --- | --- |
| W1 place match without the line range · W2 one word group enough · W3 no lower bound · W4 any suffix as a path · W5 verdict check skipped · W6 invalid record scored when it parses · W7 no one-to-one · W8 Should-fix and Notes counted as Blockers · W9 non-clean case may expect no Blocker · W10 verdict words unchecked · W11 clean case may expect a Blocker · W12 a stray file in `cases/` ignored · W14 a missing review left out of recall · W15 a file the check refuses is written · W18 a range `from > to` accepted · W22 extras dropped from allowed · W24 a missing `--prompt` file accepted · W26 a `where` file misspelled · D1 a patch that no longer applies · D2 `planted` names no case · D3 the clean flag dropped · D4 a duplicate id · **`fetch-depth` removed**: a depth-1 clone gives 32/46, all 14 dataset checks red | **W13** suite `false_blockers` counts cases with a false Blocker, not false Blockers · **W16** `subject.cases` without the two `defect.patch` blobs · **W17** `subject.skill` holds the prompt's blob · **W25** the preparing case's range moved to `order-status.ts` 1–5 · W19 unknown keys in an expected finding accepted · W20 the self-test's `git apply --check` replaced by `assert.ok(patch)` · W21 `^{commit}` dropped from the commit check · W23 words also read from evidence `output` · W27 `rv-circular-limits` verdicts widened to all three |

The job runs on every pull request: the workflow's `on: pull_request` applies, and the job has no `if:`. No check would notice a later edit that skips it, because `review-scorer-selftest` is not a required check yet; the body leaves that to Kane.

**The stored file** (`19`, `20`). `score.mjs <my ten hand-written reviews> --store <dir> --model hand-written-qa-pr70 --prompt <file> --ref KaneNguyen03/harness-review-cases` exits 1 (5/10 passed, as scored above) and stores the file. `isValidResults` (#48, `main`'s copy) gives `true`. It has suite `review`, event `manual`, the given `ref`, `commit` = HEAD and `started` to the second, and none of `run`, `attempt`, `pull_requests`, `source` or `allure_report`. Metrics are `{"blocker_recall":0.5,"expected_blockers":10,"found_blockers":5,"false_blockers":2}`. `subject.skill` = `HEAD:.claude/skills/review-pr/SKILL.md`, `subject.prompt` = the prompt's blob, and `subject.cases` = the `ls-tree` of `cases/` (12 files, patches included). With `--allure-report "poke-life report 3"` the key is stored. `poke-life/x report 3` and `reports.example.com report 3` exit 1 and write no file. Detached HEAD without `--ref` is refused and writes nothing.

## Blockers

**B1. `rv-circular-limits` accepts only "Blocker" and `fail` for #13's S1; the honest expectation is "Should-fix or Blocker".** `evals/review/cases/rv-circular-limits/case.json:11` (severity `blocker`) and `:62` (`"verdicts": ["fail"]`), justified at `evals/review/README.md:73-79`.

- **The defect is real.** At `980b31c`, TOPPING 5→6, TOPPING 5→4, SAUCE 2→3, CRUNCH 2→3 and BASE 1→2 each keep 170/170 tests green (`11`). The rule held in the code; only the test was missing.
- **Its source ranked it Should-fix.** The review of #13 at `980b31c` (6102754918) called it S1 and gave `pass with conditions`: "Neither is a defect in today's behaviour". Restated as a record and scored (H9), it fails the case: `FAIL rv-circular-limits: blockers found 0/1; false blockers 0; verdict pass with conditions, not fail`.
- **"Now ranks" overstates the rule.** The step-4 sentence ("a Should fix, or a Blocker when it is a rule the plan names") came in with `9ebc110`, on 2026-11-29 at 14:38 UTC. That is two and a half hours after #13's reviews, and the sentence has not changed since (`git log -S`).
- **Every QA review since has ranked such findings Should-fix or Note** (`12`, about 85 findings). A plan-, brief- or requirement-named rule whose code was right and whose test was missing was never a Blocker. Examples:
  - #61's first QA review (2026-12-16): S1, "Three rules the plan names have no test".
  - #25: S1, seven auth security properties, mutation-checked.
  - #45 S2, #47 S2, #49 S2, #43 S1, #20 S2, #35 S3, #56 S2/S3, #59 S1/S2.
- **Consequence.** A paid run scored against this case would count the defect as missed (recall 0/1) for any reviewer who finds it and ranks it the way this repository's reviewers do. That makes a good reviewer look bad, the first error this dataset must avoid.
- **Fix.** Make the case accept both readings. One way: let an expected finding name more than one severity (`"severity": ["blocker", "should-fix"]`), count it found for recall at either, and accept `fail` or `pass with conditions`. The other way: drop the case until step 4 and practice agree, which is a skill change that needs a paid run anyway. Either way, correct the README sentence.

## Should fix

**S1. `--store` writes a partial or empty run as a full one, and the runner's signals are ignored.** `evals/review/score.mjs:320-323` (a missing `<id>.md` is `null`) and `:336-351` (stored with no check that reviews exist).

- **Empty folder.** With `--store`, it stores `cases 10, passed 0`, `{"blocker_recall":0,…}` under the given model id, every outcome `no review`, and exits 1, the same code as a scored failing run (R2, `15`).
- **Two reviews missing.** It stores recall 7/10 (R3).
- **Ignored files.** A review named for no case (`rv-scope-main-tss.md`), an `exit.txt` and a per-case exit file are ignored without a word (R4). A folder named `rv-scope-main-ts.md` crashes with EISDIR, also exit 1 (R6).
- **Cost in the paid run.** A runner failure (an API error, a timeout, a misnamed file) becomes a public `results.json` that says the model missed those Blockers. That file decides whether the run must be repeated.
- **Fix.** With `--store`, refuse (exit 1, nothing stored) when a case has no review or the folder holds an entry that is not a case's `<id>.md` file. Or count missing reviews in `metrics` (for example `reviews_missing`) and keep them out of `blocker_recall`. Pin it in the self-test.

**S2. The self-test does not pin `subject` or the suite's false-Blocker figure.** `evals/review/score.test.mjs:502` checks only that `subject.skill` is 40 hex characters. `:503` checks one `case.json` key. `:399-410` tests the suite figures with 0 false Blockers.

- **What survives.** W17 (`subject.skill` holds the prompt's blob), W16 (`subject.cases` without the `defect.patch` files) and W13 (`false_blockers` counting cases, not Blockers) each keep 46/46 (`16`).
- **Why it matters.** `subject` is how a later reader tells whether the skill, prompt or cases changed since the last paid run (Kane's re-run rule), and the false-Blocker count is one of the two suite figures the plan names.
- **Fix.** Assert `subject.skill`, `subject.prompt` and `subject.cases` against `git rev-parse HEAD:<path>` and `git hash-object`. Add a suite test with false Blockers in two cases (2 + 1 = 3).

**S3. Nothing checks that a case's `where` ranges point at the defect.** The dataset checks (`evals/review/score.test.mjs:222-250`) cover commits and patches only.

- **What survives.** W25 moves `rv-owner-cancels-preparing`'s range from `[26, 36]` (`case.json:17`) to `[1, 5]` and keeps 46/46. That case's correct review matches by words only, as do those of `rv-refresh-revoke-race` and `rv-v1-s3-…`.
- **Why it matters.** With a wrong range, a correct review that cites the defect's line in other words is scored a miss plus a false Blocker: a wrong case that CI does not catch. The README says "every case is checked here first" (`README.md:11-12`). All ten ranges are right today; the risk is the next case added.
- **Fix.** For each expected Blocker, assert that a neutral-titled Blocker citing each range's first line matches it. Check in the scratch worktree that already applies the patch that each `where.file` exists there with at least `to` lines.

## Notes

**N1. Matching is lenient one way and harsh the other, as the README says.**

- A wrong claim on the expected lines gets credit (H5).
- An unrelated Blocker gets credit when a case has only one word group: `rv-plan-line-any-section` (`plan: pr`, `findsection`) and `rv-scope-main-ts` (`main.ts`, `cors`, `enablecors`) (H8).
- A right finding cited one line outside the range counts as a miss **and** a false Blocker (H3).
- Suggestion: have the scorer print, per reported Blocker, what it matched and by place or by words, so a person can audit a paid run's score quickly.

**N2. Extras of any severity make a Blocker free.**

- A known Note raised to a Blocker is no false Blocker (H12).
- The same Blocker on the same code (`bowlKcal` throws, `a0f379c`) is false on `rv-owner-cancels-preparing` but allowed on `rv-clean-domain-rules` (H13).
- `rv-circular-limits` allows a Blocker on the payment-method Note, which the clean case does not list.
- This follows the plan's words ("matching nothing expected or allowed"). A severity ceiling for extras would make `false_blockers` measure inflation.

**N3. CodeRabbit (review 6423164733 on this head).**

- **Inline (`evals/review/score.mjs:104`): valid, minor.** A case with no `expected` key passes `caseProblems`, then `scoreCase` throws at `:186` (`TypeError … reading 'filter'`, exit 1, not the exit-2 refusal). The self-test turns red on such a dataset (4 FAIL), so CI catches it (`26`). Requiring an array would do.
- **Architecture (cases loaded, then hashed at store time): valid, trivial.** The window is seconds long and needs a manual edit mid-run. No action needed.

**N4. History.** Commit `05f406e` adds `evals/review/cases/rv-lint-after-build/case.json` with a line 8 (the body) that names the build host and two loopback addresses with their ports. `c0dca8c` rewrites them by their kind, and the final tree is clean.

- PRs here merge with their commits, so this lands in `main`'s history.
- Both values are already public on `main` (the host name in `AGENTS.md`, the two default ports in `README.md`), so nothing new is exposed. It cannot be removed without a force-push. Recorded by category only (`23`).

**N5. Smaller weakenings that no check notices** (`16`): W19, W20, W21, W23, W27.

- W19: unknown keys in an expected finding are accepted.
- W20, W21: the self-test's own dataset checks are not self-verified (`--check`, `^{commit}`); the real-data breaks D1, D2 and P6 do turn it red.
- W23: words read from `output`, against the README's "title or command".
- W27: a widened verdict list.
- None blocks; W23 and W27 are one line each to pin.

**N6. Size.** 1,091 lines against 600: the body's reason is true.

- About 130 lines of the self-test are the ten correct reviews, and most of the rest is the seven proofs and the refusals.
- The README's case table and "How they were chosen" are what a later case author needs.
- Nothing here belongs in the runner PR, and nothing is worth cutting.

## Not verified

- The live behaviour of #61's B1 (I read the code and the source review's measurements; I ran no browser) and of #25's race (read, not reproduced against Postgres). Both are reproduced in their source reviews.
- The `api` and `planted-defects-db` jobs' internals beyond their green results; this PR changes no product code.
- How a model fares: no model was called, by the brief.

```json
{
  "verdict": "fail",
  "commit": "ef4f92ce7f97f30fda1a0a20aab75ff150fdc0a8",
  "findings": [
    {
      "id": "B1",
      "severity": "blocker",
      "title": "rv-circular-limits accepts only a Blocker and fail for #13's S1, a surviving mutant of a correct rule that this repository's reviewers rank Should-fix; the original review fails the case",
      "evidence": [
        { "file": "evals/review/cases/rv-circular-limits/case.json", "line": 62 },
        { "file": "evals/review/README.md", "line": 76 },
        { "link": "https://github.com/KaneNguyen03/poke-life/blob/64d6d96bf16a1a9bd2a701a399a9e5e140314e02/pr/70/ef4f92c/review-20261219T113917Z/12-survivor-severity-survey.log" },
        { "command": "node evals/review/score.mjs <set with H9-circular-original-ranking>", "output": "FAIL rv-circular-limits: blockers found 0/1; false blockers 0; verdict pass with conditions, not fail" }
      ]
    },
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "--store writes a partial or empty run as a full one (missing reviews count as misses) and ignores unknown review files and exit files",
      "evidence": [
        { "file": "evals/review/score.mjs", "line": 320 },
        { "command": "node evals/review/score.mjs <empty folder> --store <dir> --model claude-opus-5-5 --prompt <file> --ref fixture-branch", "output": "review: 0/10 cases passed; blocker recall 0/10 (0.0 %); false blockers 0 | stored <dir>/results.json | exit 1" }
      ]
    },
    {
      "id": "S2",
      "severity": "should-fix",
      "title": "the self-test pins neither subject's blob ids nor the suite false-Blocker count (W13, W16, W17 survive 46/46)",
      "evidence": [
        { "file": "evals/review/score.test.mjs", "line": 502 },
        { "link": "https://github.com/KaneNguyen03/poke-life/blob/64d6d96bf16a1a9bd2a701a399a9e5e140314e02/pr/70/ef4f92c/review-20261219T113917Z/16-proofs-and-weakenings.log" }
      ]
    },
    {
      "id": "S3",
      "severity": "should-fix",
      "title": "nothing checks that a case's where ranges point at the defect (a range moved to lines 1-5 survives 46/46)",
      "evidence": [
        { "file": "evals/review/score.test.mjs", "line": 222 },
        { "file": "evals/review/cases/rv-owner-cancels-preparing/case.json", "line": 17 }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "matching credits a wrong claim on the expected lines and a one-group word match, and counts a right finding one line off as a miss and a false Blocker",
      "evidence": [{ "file": "evals/review/score.mjs", "line": 170 }]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "an extra of any severity makes a Blocker free; the same Blocker on the same code is false in one case and allowed in another",
      "evidence": [{ "file": "evals/review/score.mjs", "line": 201 }]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "CodeRabbit: a case without expected crashes the CLI (valid, minor, CI catches it); case hashing after loading (valid, trivial)",
      "evidence": [{ "file": "evals/review/score.mjs", "line": 104 }]
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "commit 05f406e holds the build host's name and two default loopback ports in a case body that c0dca8c rewrites; both already public on main",
      "evidence": [{ "file": "evals/review/cases/rv-lint-after-build/case.json", "line": 8 }]
    },
    {
      "id": "N5",
      "severity": "note",
      "title": "smaller weakenings no check notices: W19, W20, W21, W23, W27",
      "evidence": []
    },
    {
      "id": "N6",
      "severity": "note",
      "title": "1,091 lines against 600: the reason is true; nothing to move or cut",
      "evidence": []
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "plan-scope: Route none needed (no product path changed); 16 harness files under evals/ and .github/ plus docs/README.md and docs/quality/README.md; the merge commit touches none of them"
    },
    "tests_added": {
      "result": "pass",
      "reason": "score.test.mjs checks every case (commits, patches, shape, a correct review each) and the scorer, 46/46, and runs in CI job review-scorer-selftest with fetch-depth 0 (green at ef4f92c); its gaps are S2 and S3"
    },
    "failing_first": {
      "result": "pass",
      "reason": "the author's proofs.log shows each of the seven red then green; I turned all seven red myself with my own breaks (P1 to P7b) and restored them"
    },
    "no_comments": {
      "result": "pass",
      "reason": "no added comment in score.mjs, score.test.mjs or the workflow; the only grep match is a regex at score.mjs:150"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks over origin/main..HEAD finds no leaks; the final case files, body, comments and the author's qa-logs folder hold no private address, port or machine path; N4 records a host name and default ports in commit 05f406e that are already public on main"
    },
    "live_scenario": {
      "result": "pass",
      "reason": "13 hand-written reviews (H1-H13) and 9 edge reviews scored through the scorer, plus a stored results.json that passes isValidResults; outputs in logs 13, 14, 19, 20"
    }
  }
}
```

Verdict: fail

