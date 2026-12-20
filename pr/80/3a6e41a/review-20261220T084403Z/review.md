# Review 6429226862 on #80

- Reviewed commit: `3a6e41abf4811e7177aa5a9d0c642d5881775090`
- Submitted: 2026-12-20T08:44:03Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/80#pullrequestreview-6429226862

Independent QA review (re-review) by a Claude Opus 5.5 agent working for Kane, of commit 3a6e41abf4811e7177aa5a9d0c642d5881775090, run in a fresh scratch clone of that head merged with `main` f36253d (the merge changes nothing: `git merge-tree --write-tree origin/main 3a6e41a` gives the head's own tree, a6d4644).

**Verdict: pass.** The one commit on top of 61163db closes S1, S2, N1 and N6 from review 6428276763 and adds the allowed N3 sentence. Each new sentence is true of `add-case.mjs`, `evals/planted/README.md` and `planted-defects.yml`. The new test kills both mutants that survived before, nothing else moved, and all 23 CI jobs pass on 3a6e41a. N2, N4, N5 and N7 stay as recorded limits, as the coordinator chose.

Logs: [qa-logs `pr/80/3a6e41a/review-20261220T084257Z`](https://github.com/KaneNguyen03/poke-life/tree/6bbbcf503f78109ed0870ecf1d92930d926692bd/pr/80/3a6e41a/review-20261220T084257Z).

## The five items

| Item | Result | Evidence |
| --- | --- | --- |
| **S1**: record a caught break after merge, from that day's `main`, with every flag | closed | See below; `skill-command.log` |
| **S2**: body `## Scope` | closed | Names `review-scorer-selftest` (30/65 without the key) and `evals/planted/run.test.mjs` (job `planted-runner-selftest`). Both are outside the section's paths: the section names `add-case.mjs`, not its test. The body is 35 lines, headings in order |
| **N1**: a test of `add-case.mjs --escaped` | closed | Kills M21 and M22 and passes 31/31 on the head; runs in a scratch repository and leaves nothing; job `planted-runner-selftest` |
| **N6**: the job by the case's tier, and read `check.command` | closed | Matches `planted-defects.yml` |
| **N3**: one sentence | closed, no new rule | See below |

**S1.** `.claude/skills/review-pr/SKILL.md:90-101` and `evals/planted/README.md:111-112` now say the same thing: a caught break becomes a case once the reviewed PR has merged, in one small harness PR from that day's `main`, with `--review` and `--finding`. Each sentence holds:
- "before that, the code it breaks is not on `main`": true of breaks to the PR's own code, which is what the first review showed.
- The command block names `--id p<n>-<short-name> --pr <n> --review --finding --defect --job --check --catches`. That is exactly the `need` list of `add-case.mjs:32-40` without `--escaped`, and it matches `--help`. "`--tier db` when its check needs the database" matches `add-case.mjs:86` (`if (flag('tier')) meta.tier = flag('tier')`).
- I ran the block as written on a real break in my clone (`FAILED: {}` becomes `FAILED: { CARD_PAID: 'SUCCEEDED' }`): `CAUGHT`, exit 0, `source {pr: 80, review, finding}`, and no other case file changed. I then removed the case by its path.
- No other document gives a different timing: `grep -rn "add-case\|adds the breaks" --include=*.md` finds only lines that agree.

**N1.** The test `add-case --escaped needs no --review or --finding and stores source {pr, escaped}` (`evals/planted/run.test.mjs:211-229`):

| Run | `node evals/planted/run.test.mjs` |
| --- | --- |
| head | exit 0, 31/31 |
| M21, `escaped` not stored (`{ pr: Number(flag('pr')) }`) | exit 1, 30/31: `Expected values to be strictly deep-equal` (`pr: 2`) |
| M22, `--escaped` still requires `--review`, `--finding` | exit 1, 30/31: `missing: --review --finding` |

It copies `add-case.mjs`, `run.mjs` and `lib.mjs` into a `toyRepo()`, a git repository under the self-test's own `mkdtemp` scratch, and runs with `TMPDIR` set to that scratch's `tmp-` folder. With `TMPDIR` pointed at an empty folder of mine, the head and both mutant runs left 0 entries there and printed `scratch removed`, and my clone stayed clean. CI runs it in `planted-runner-selftest`: the job log has `ok   add-case --escaped needs no --review or --finding and stores source {pr, escaped}` and `31/31 passed, scratch removed`.

**N6.** `SKILL.md:53-60`. `planted-defects.yml:77` runs `--tier pr`, which selects cases with no `tier` (`(c.tier ?? 'pr') === tier`); `:103` runs `--tier v1`; `:153` runs `--tier db`. The db job runs when `db-scope.mjs` says so, and `decide` says run for any changed path outside the documentation and `evals/planted/`, which a fix PR always has. "A new case runs with its own definition" matches `evals/planted/run.mjs:126-129`, and `check.command` is what the runner executes (`:223`).

**N3.** `evals/planted/README.md:120-121`: "The case's two files count toward the fix route's 10, so a fix of 9 or 10 other files cannot carry it: split the fix, or give the reason for no case in its body." That is true: 8 + 2 passes and 9 + 2 is refused (rows 15 and 16 of the first review). It adds no rule: the limit is the route's, and "a reason for none in the PR body" is the skill's existing `n/a` case.

## Nothing else moved

- `git diff --stat 61163db...3a6e41a`: the three named files, +44 -11.
- `git diff 61163db...3a6e41a | grep -E '^\+.*(//|/\*|#)'` finds nothing: no added comment.
- Added lines and the body: no private path, host or port. `gitleaks` over `61163db..3a6e41a` and over `origin/main..HEAD`: exit 0, no leaks.
- Local runs on the head, all exit 0:
  - `npm run lint`;
  - guards self-test 94/94, validator tests 57/57, scorer 65/65, planted self-test 31/31;
  - `doc-links.mjs` and `doc-links.test.mjs` (15/15);
  - `plan-scope.mjs --pr 80` (`Route: none needed`), `pr-title.mjs --pr 80`.

**CI on 3a6e41a**, every job pass:
- CI: `lint`, `typecheck`, `unit`, `api`, `build`, `e2e`, `audit`, `migrate-diff`.
- pr-guards: `guards-selftest` (94/94), `plan-scope` (`Route: none needed`), `pr-title`, `secret-scan`, `harness-change` (11 harness files).
- planted-defects: `planted-defects` (pr 59/59 caught, 0 problems), `planted-defects-db` (21/21), `planted-defects-v1` (19/19), `planted-runner-selftest` (31/31), `review-scorer-selftest` (65/65).
- `qa-scripts` (349/349), `docs-links`, `defect-register`, `agent-guard`.
- `review-verdict`: run 50594623516, on the author's reply review 6428869433, base `f36253d`: "is not a QA review, and head 3a6e41a of #80 has no QA review, so there is nothing to judge".

**CodeRabbit** re-assessed this head after the 08:02 request: its check is `success` at 08:07, and its summary says "up to `3a6e4`", "No concrete functional defect remains established". It left no new review or inline comment. The one architecture item it carries over (offline scoring counts a record without `regression_case` as a miss) is the same item I classed as Note level in the first review, and it is unchanged. The author's reply on its SKILL.md:88 thread is accurate. The author's comment says "CodeRabbit is skipping"; that was written at 07:15, before the second request.

## Blockers

None.

## Should fix

None.

## Notes

None new.

## Not verified

- The full planted tiers, `qa.test.sh`, `typecheck`, `test`, `build` and `e2e` were not run locally (no product path changed). I read their CI logs on 3a6e41a instead.
- The head did not move while I worked: it is still 3a6e41a.

```json
{
  "verdict": "pass",
  "commit": "3a6e41abf4811e7177aa5a9d0c642d5881775090",
  "findings": [],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "61163db...3a6e41a changes only the three named harness files; plan-scope --pr 80 exit 0 Route: none needed; the body's ## Scope names both paths outside the section"
    },
    "tests_added": {
      "result": "pass",
      "reason": "the new run.test.mjs test pins add-case --escaped: M21 and M22 each exit 1 (30/31), the head passes 31/31; the skill and README changes add no behaviour"
    },
    "failing_first": {
      "result": "pass",
      "reason": "author's table reproduced: M21 and M22 exit 1, 30/31, with the same messages; head exit 0, 31/31"
    },
    "no_comments": {
      "result": "pass",
      "reason": "git diff 61163db...3a6e41a | grep -E '^\\+.*(//|/\\*|#)' finds nothing"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks over 61163db..3a6e41a and origin/main..HEAD exit 0, no leaks; no private path, host or port in the added lines or the body"
    },
    "live_scenario": {
      "result": "pass",
      "reason": "harness PR with no live part; the skill's new add-case command, run as written on a real break, is CAUGHT with every flag it names"
    },
    "regression_case": {
      "result": "n/a",
      "reason": "not a fix pull request: title ci(guards), plan-scope Route: none needed"
    }
  }
}
```

Verdict: pass

