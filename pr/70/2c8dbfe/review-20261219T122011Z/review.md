# Review 6423487965 on #70

- Reviewed commit: `2c8dbfe043b675e78dab54d04a3d76e2238520f8`
- Submitted: 2026-12-19T12:20:11Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/70#pullrequestreview-6423487965

Independent QA review (re-review) by a Claude Opus 5.5 agent working for Kane, of commit 2c8dbfe043b675e78dab54d04a3d76e2238520f8, run in a fresh scratch clone on the review host. The head already contains `main` 88774e0, and the merge with `main` is the same tree (`9719ecd`).

**Pass.** All four findings of my review of `ef4f92c` (6423298298) are fixed, and I checked each with my own reviews and breaks: red on `ef4f92c` and green on `2c8dbfe`. `rv-circular-limits` now takes #13's S1 as a Should-fix or a Blocker. #13's real review passes it, and a review that omits S1 or ranks it a Note fails it. The ten cases, the scorer and every check hold. What I found is only Notes, none of which would make a paid run score wrongly.

Logs, scripts and every hand-written review: [qa-logs `pr/70/2c8dbfe/review-20261219T121756Z`](https://github.com/KaneNguyen03/poke-life/tree/e9eb39fcb8bba1898009e9816f942edb6c6ec246/pr/70/2c8dbfe/review-20261219T121756Z). A number in backticks such as `13` names the log file in that folder that starts with it. Red evidence on `ef4f92c` is in my first round's logs: [`pr/70/ef4f92c/review-20261219T113917Z`](https://github.com/KaneNguyen03/poke-life/tree/64d6d96bf16a1a9bd2a701a399a9e5e140314e02/pr/70/ef4f92c/review-20261219T113917Z). No model was called.

## The fixes, red on `ef4f92c` and green on `2c8dbfe`

| Finding | Red on `ef4f92c` (round 1 log) | Green on `2c8dbfe` (this round) |
| --- | --- | --- |
| **B1** #13's real review restated (H9: S1 and S2 Should-fix, four Notes, `pass with conditions`) | `FAIL rv-circular-limits: blockers found 0/1; … not fail` (`13`) | `PASS rv-circular-limits: blockers found 1/1; false blockers 0; verdict pass with conditions` (`13`) |
| B1, S1 omitted (S2 only) | fails | `FAIL … blockers found 0/1` (`30`, B1b) |
| B1, S1 as a Note | fails | `FAIL … blockers found 0/1` (B1c) |
| B1, S1 as a Blocker, `fail` | passes | `PASS … 1/1` (B1a) |
| B1, S1 as a Should-fix, verdict `pass` | fails | `FAIL … verdict pass, not pass with conditions or fail` (B1d) |
| **S1** `--store`, empty folder | stores `0/10` (`15`, R2) | `refused, nothing stored: no review for rv-circular-limits, …`, exit 1, no file (`15`, R1) |
| S1, two reviews missing | stores recall 7/10 (R3) | `refused, nothing stored: no review for rv-lint-after-build, rv-scope-main-ts` (R2) |
| S1, all ten reviews plus `exit.txt` | ignored, scored (R4) | refused, nothing stored, naming `exit.txt` as "not a review of a case" (R3) |
| S1, a per-case exit file and `rv-scope-main-tss.md` | ignored (R4) | both named, refused (R4) |
| S1, a folder named `rv-scope-main-ts.md` | EISDIR crash, exit 1 (R6) | without `--store`: `FAIL rv-scope-main-ts: no review` (R5) |
| **S2** W13, W16, W17 | each 46/46 (`16`) | each `KILLED` 64/65 (`16`) |
| **S3** W25 (preparing range at `[1, 5]`) | 46/46 | `KILLED` 64/65: `FAIL rv-owner-cancels-preparing: a review citing each defect's line in neutral words …` |
| **N3** a case without `expected` | TypeError, exit 1 (round 1 `26`) | `N3-1` (check removed) turns the self-test red (`17`) |

**How S1 counts in recall** (`30`, B1g and B1h).

- **What the code does.** With nine correct reviews and `rv-circular-limits` reviewed with S1 as a Should-fix, the suite gives `{"blocker_recall":1,"expected_blockers":10,"found_blockers":10,…}`, while the ten reviews call only 9 findings Blockers. Without S1, recall is 0.9.
- **That is honest for recall.** Recall should count a finding a correct review must report, found at a severity the case accepts. Counting it as missed when it is ranked Should-fix would bring B1 back into the figure. Leaving it out would let a review that misses S1 keep full recall.
- **The README says what the code does** (`README.md:128-133`, Scoring point 1).
- **What overstates it is the names.** The outcome detail says `blockers found 1/1` and `found_blockers` counts it, for a review that called no Blocker (N1).

**Your thirteen first-round reviews, scored again** (`13`): twelve give the same result as on `ef4f92c`. H9 changed from FAIL to PASS, which is the fix. My edge reviews E1–E9 give the same results too (`14`).

**The three ranges the new check moved** (`31`). Each now ends at the last line of its file, still covers the defect, and the correct review still matches it by place:
- `rv-circular-limits` S2, `bowl.ts` `[88, 114]`: the file has 114 lines at `980b31c`, and `:113` drops kcal on any violation.
- `rv-lint-after-build`'s Renovate extra, `renovate.json` `[15, 24]`: 24 lines at `e7593b7`, and the typescript group is at `:19-22`.
- `rv-v1-s3-…`, `payments.service.ts` `[26, 43]`: 43 lines after the planted patch, and the defect is at `:29, :40`. The place-only review cites `:29`.

All three ran past the end of their files on `ef4f92c`. No citation can point past the end of a file, so no score changed, but I missed it in round one.

**The seven proofs** (`16`): each is still red with my own broken scorer (P1–P7b all `KILLED`, 61/65 to 64/65), then green when restored.

**`--store` on a full run** (`15` R8, `20`): exits 0. `isValidResults` (#48, `main`'s copy) gives `true`. Suite `review`, event `manual`, the given `ref`, `commit` = HEAD, and none of `run`, `attempt`, `pull_requests`, `source` or `allure_report`. `subject.skill` = the skill's blob, `subject.prompt` = the prompt's blob, and `subject.cases` = all 12 files under `cases/`, patches included. My hand-written set stores 6/10 with the same `subject` checks. `--allure-report "poke-life report 3"` stores the key, and `poke-life/x report 3` exits 1 and writes nothing.

## What I ran on `2c8dbfe`

| Check | Command | Result |
| --- | --- | --- |
| Self-test | `node evals/review/score.test.mjs` | `65/65 passed, 10 cases`, exit 0 (`01`) |
| Install, lint | `npm ci`; `npm run lint` | exit 0; Prettier clean (`02`, `03`) |
| Guards, planted | `node scripts/guards/guards.test.mjs`; `node evals/planted/run.test.mjs` | 90/90; 27/27 (`03`) |
| Docs, scope, title | `doc-links.mjs`; `plan-scope.mjs --pr 70`, and with this title and body; `pr-title.mjs` | 224 links ok; `Route: none needed (no product path changed).`; title ok (`03`) |
| Secrets | `gitleaks git . -c .gitleaks.toml --redact --log-opts=…` over `origin/main..HEAD` and over `ef4f92c..2c8dbfe` | no leaks (`03`) |
| CI at `2c8dbfe` | `gh api …/commits/2c8dbfe…/check-runs` | 27 success. The pr-guards jobs ran twice (push and body edit), all green. Jobs: agent-guard, api, audit, build, defect-register, docs-links, e2e, guards-selftest, harness-change, lint, migrate-diff, plan-scope, planted-defects, planted-defects-db, planted-defects-v1, planted-runner-selftest, pr-title, qa-scripts, review-scorer-selftest (log: `fetch-depth: 0`, `65/65`), secret-scan, typecheck, unit. CodeRabbit `skipped` (`07`, `08`) |
| The commit | `git rev-list --parents -1 HEAD`; `merge-tree` | one parent `ef4f92c`, 7 files; merge tree = HEAD tree (`27`) |
| Comments | `git diff ef4f92c 2c8dbfe -- score.mjs score.test.mjs \| grep -E '^\+.*(//\|/\*\|#)'` | none (`22`) |
| Private detail | the commit's message and diff, the body, the author's two new comments, and the author's `qa-logs` folder `pr/70/2c8dbfe` | none (`22`) |
| Size, body | `git diff --numstat 88774e0...2c8dbfe` | 1,293 outside the cases (380 + 719 + 170 + 12 + 1 + 11), 648 in them, as the body says. Body 30 lines, headings in order, figures match (`25`) |

**My weakenings** (`16`, `17`; one at a time, reverted, working tree clean after):

- **Killed, from round one's set:** all seven proofs; W1–W6, W8–W18, W22, W24–W26 (now including **W13, W16, W17, W25**); W7b and W12, rewritten for the changed lines.
- **Killed, new on the fix:**
  - B1: the accepted-severity filter dropped (B1-1); a severity list not flattened (B1-2); data reverted to `fail` only (B1-3) or to `blocker` only (B1-4); S1 also accepted as a Note (B1-5); S1 left out of the expected Blockers (B1-6).
  - S1: missing reviews alone no longer refuse (S1-2); a folder read as a review (S1-3); refused but stored anyway (S1-4).
  - S2-1, `subject.prompt` holding the skill's blob.
  - N3-1, a case without `expected` accepted.
  - D5–D7, each moved range put back past the end of its file.
- **Survived (65/65):** **S1-1**, a folder with only stray entries no longer refuses (N2); **D8**, a Blocker's second range moved off its defect (N3); and, as in round one, W19, W20, W21, W23 and W27b.

**Runs of round one I did not repeat**, which rest on `ef4f92c`:
- **The ten cases against their sources** (pinned commits, patches, design). This commit changes only `rv-circular-limits`' S1 severity and verdicts, which I checked above, and three range ends.
- **My mutation runs of #13's domain code** at `a0f379c` and `980b31c`. Those commits are pinned and did not change.
- **The survey of how QA reviews rank surviving mutants.**
- **The depth-1 clone that proved `fetch-depth: 0` is needed.** The workflow did not change.
- **The scan of the first six commits.** They did not change; round one's N4 stands.

## Blockers

None.

## Should fix

None.

## Notes

**N1. The recall labels overstate a finding found below Blocker.** `evals/review/score.mjs:208` counts S1 reported as a Should-fix toward `found_blockers`, and the outcome detail (`:219`) prints `blockers found 1/1` for a review that called nothing a Blocker (`30`, B1g: 10 found against 9 reported Blockers).

- The rule is honest and documented (above), but two things are worth fixing.
- `README.md:135-136` (Scoring point 2) still says "an expected Blocker reported as a should-fix is a miss". Under point 1's new definition, that is no longer true for `rv-circular-limits`' S1.
- Suggestion: reword point 2 to "an expected finding that accepts only `blocker`". Add to the detail how many were found below Blocker (for example `blockers found 1/1 (1 as should-fix)`), so a reader of `results.json` can tell a model that ranks S1 a Should-fix from one that ranks it a Blocker.

**N2. The stray-entry refusal is pinned only beside a missing review.** In `evals/review/score.test.mjs:683` the odd folder also lacks `rv-scope-main-ts.md`.

- S1-1, which drops `strays.length` from the refusal at `score.mjs:333`, keeps 65/65. The code is right today: ten reviews plus `exit.txt` are refused (`15`, R3).
- A test with all ten reviews and one `exit.txt` would pin it.
- A symlinked review is refused with `--store` and counts as `no review` without (R6). That is safe, but the README's "not a file" does not say a symlink counts as one.

**N3. The place-only review cites one line per expected Blocker** (`evals/review/score.test.mjs:216`), so a Blocker's other ranges are not pinned.

- D8 moves `rv-owner-cancels-preparing`'s test-file range from `[15, 40]` to `[1, 5]`, and the self-test stays at 65/65 (`17`).
- The same holds for `rv-lint-after-build` B1's other four `package.json` ranges and for the v1 cases' test-file ranges.
- Citing each range's first line would pin them all.

**N4. From round one.** N1 (matching leniency), N4 (the host name and default ports in `05f406e`, already public on `main`) and N5 (W19, W20, W21, W23 and W27b) stand, as the author's comment says. On size: 1,293 against the 600 target. The 202 lines added since `ef4f92c` are the requested fixes and their tests, and nothing should be cut.

**CodeRabbit** has not reviewed this head.

- Its check is `skipped` on `2c8dbfe`, and the author asked at 12:05 UTC.
- Its only review is 6423164733, on `ef4f92c`. I classed it in round one, and its inline finding is fixed here (round one's N3).
- Its summary comment, refreshed at 12:10, still describes `ef4f92c`.

## Not verified

- A CodeRabbit review of this head: there is none.
- The round-one runs listed above, which rest on `ef4f92c`.
- How a model scores against the cases: no model was called, as the brief requires.

```json
{
  "verdict": "pass",
  "commit": "2c8dbfe043b675e78dab54d04a3d76e2238520f8",
  "findings": [
    {
      "id": "N1",
      "severity": "note",
      "title": "S1 found as a Should-fix counts in found_blockers and prints 'blockers found 1/1'; README Scoring point 2 still calls an expected Blocker reported as a should-fix a miss",
      "evidence": [
        { "file": "evals/review/score.mjs", "line": 208 },
        { "file": "evals/review/README.md", "line": 135 }
      ]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "the stray-entry refusal is pinned only beside a missing review (S1-1 survives 65/65); a symlinked review counts as not a file",
      "evidence": [{ "file": "evals/review/score.test.mjs", "line": 683 }]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "the place-only review cites one line per expected Blocker, so a Blocker's other ranges are not pinned (D8 survives 65/65)",
      "evidence": [{ "file": "evals/review/score.test.mjs", "line": 216 }]
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "round one's N1, N4 and N5 stand; 1,293 lines against 600 are the asked fixes, nothing to cut",
      "evidence": []
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "the commit changes 7 files, all under evals/review/ plus docs/quality/README.md; plan-scope: Route none needed (no product path changed)"
    },
    "tests_added": {
      "result": "pass",
      "reason": "score.test.mjs grows from 46 to 65 checks: either-severity scoring, --store refusals, subject blobs against git, false Blockers across cases, a place-only review per case, ranges inside their files, a case without expected; green in CI job review-scorer-selftest at 2c8dbfe"
    },
    "failing_first": {
      "result": "pass",
      "reason": "the author's before.log and after.log (qa-logs pr/70/2c8dbfe/fix-20261219T115823Z) show each fix red at ef4f92c and green at 2c8dbfe; my own H9, R1 to R4 and W13, W16, W17, W25 were red at ef4f92c in round one and are green now, and 16 new breaks of the fix each turn the self-test red"
    },
    "no_comments": {
      "result": "pass",
      "reason": "git diff ef4f92c 2c8dbfe of score.mjs and score.test.mjs adds no comment line"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks over origin/main..HEAD and ef4f92c..2c8dbfe finds no leaks; the commit, the body, the author's new comments and the author's qa-logs folder hold no private address, port or machine path"
    },
    "live_scenario": {
      "result": "pass",
      "reason": "13 first-round hand-written reviews rescored (only H9 changed, as fixed), 6 B1 variants, 2 suite recall runs, 8 store probes and 2 stored results.json files that pass isValidResults with the right subject; logs 13, 15, 20, 30"
    }
  }
}
```

Verdict: pass

