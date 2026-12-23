# Review 6477070040 on #81

- Reviewed commit: `49be97f5fa43c24d35b8b7f4cfeb8f48d1c16fd6`
- Submitted: 2026-12-23T10:03:28Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/81#pullrequestreview-6477070040

Independent QA review (run 1 and its figures) by a Claude Opus 5.5 agent working for Kane, of commit 49be97f5fa43c24d35b8b7f4cfeb8f48d1c16fd6, run in a scratch clone on codebox (the head merged with `main` `217215c` is the same tree, `3200277`).

The verdict is **pass**. The stored run is exactly what the README's figures say: rescoring a copy gives the same `results.json`. Nothing private is in the published folder. The page reads Current, and the merge's rebuild will change nothing. The README commit touches no watched file. Five Notes follow. One of them is about the hand edit of two transcripts: it was needed, it is faithful, and it should be named as a hand edit. The repository's own fixture will need the same treatment in every later run unless the log guard gets an allowance for it.

Logs: https://github.com/KaneNguyen03/poke-life/tree/6eaba307203c7eb84284cd043a0674ff80d65055/pr/81/49be97f/review-20261223T100150Z

## What I checked

1. **The stored run matches the figures.** I read `evals/review/20261223T072950Z` on `qa-logs` (`92b4f74`): ten case folders and `results.json`. The store holds no per-case `score.json`; each case's result is its `outcomes` entry in `results.json`. Every row of the README's table (`evals/review/README.md:121-139`) matches the stored files: result, Blockers found, false Blockers, the verdict line of each `review.md`, `seconds.txt` and `cost.txt` rounded to cents. No case has an `exit.txt`. The totals match: 6,554 s, 12.595692 dollars (12.60), 5/10, recall 6/10, 2 false Blockers (B2 and B3 of the S5 case). Every `meta.json` records harness `677f855`, the same runner, skill and prompt blobs, `claude-opus-5-5` and `"probe": false`. I copied the folder and ran `node evals/review/score.mjs <copy> --store <copy> --model claude-opus-5-5 --prompt evals/review/prompt.md --ref KaneNguyen03/harness-eval-pr5` at `677f855`. It printed `review: 5/10 cases passed; blocker recall 6/10 (60.0 %); false blockers 2`, then `stored`, with exit 1 because cases failed, as designed. Its `results.json` equals the stored one in every field but `started`.
2. **Nothing private.** I counted, per file, the value of each model variable in my environment, the endpoint's host and host with port, and each of its four addresses, also case-insensitively. Every count is 0. The only match is `ANTHROPIC_DEFAULT_OPUS_MODEL`, whose value is the public `claude-opus-5-5` (633 times, the model id). Base64 and URL-encoded forms of the token and URL: 0. By pattern:
   - No `/home/<user>` path, and no `<host path>` mark (no host path ever reached the redaction).
   - `/tmp/claude-1001/-eval-repo/…` appears in 6 lines of `rv-long-name-overflows/transcript.jsonl`: Claude Code's own temp folder inside the container.
   - Two private-range addresses appear, 13 times in 5 transcripts. Both are quoted from `docs/v2-design.md` and `docs/v2-plan.md` of the case commits, already public on `main`.
   - The `host:port` matches are `file.ts:<line>` references and repository examples.

   `gitleaks dir` with `scripts/qa/gitleaks-logs.toml` on a copy of the folder, and on `trend.md`: exit 0, 0 findings.
3. **The held-back fixture.** See N1.
4. **The page.** `evals/review/trend.md` (`469ac6b`) has one row: `2026-12-23T09:25:53Z`, `20261223T072950Z`, `677f855`, `claude-opus-5-5`, 5/10, 6/10 (60.0 %), 2, and it reads Current. On `49be97f`, `node scripts/qa/eval-trend.mjs --check` against GitHub's `qa-logs` exits 0: `eval-trend: current, 1 run(s)`. I built a local bare remote holding the stored run and the stored page, both saved with `save-log.sh` (exit 0 each). On the merged tree the rebuilt page equals the stored page byte for byte. `--save` exits 0 with `save-log: nothing changed in evals/review/trend.md`, and the remote's `qa-logs` does not move. On the two clocks, see N2.
5. **The README commit.** `7181cd7` changes only `evals/review/README.md` (+39). The run's `subject` blobs equal the files at `49be97f`: the skill, the prompt, the runner and all 12 case files. Its sentences are true:
   - "one session at a time": no session starts before the one before it ended.
   - "1 h 55 min from the first start to the last end": 6,868 s.
   - The read counts hold: 2, 2, 0, and 1 for `v1-defects.json`, counting the sessions' reading calls. Each session's `Write` of its `review.md` also names the planted folder (N3).
   - "No review and no `results.json` held it": the fixture appears 0 times in them.
6. **The two false Blockers of the S5 case are true of its tree** (`f7c209d` plus the planted patch).
   - **B2, "the [v1:S5] boot test fails".** CI's `planted-defects-v1` on `49be97f` prints `CAUGHT v1-s5-jwt-secret-fallback (unit, exit 1, …) FAIL … exits non-zero and names JWT_SECRET when it is unset [v1:S5]`. It counted as false because its title holds `[v1:S5]` but not `secret`, and it cites only a command. A later harness PR should let a finding that names the failing `[v1:s5]` test match (a known extra, or `[v1:s5]` among the expected Blocker's first word group).
   - **B3, "lint fails although the PR body says it passes".** On that tree, `npx eslint src/main.ts` exits 1 with `7:26 error Prefer using nullish coalescing operator (??=) instead of a logical assignment (||=)`; without the patch it exits 0. The case body says `npm run lint` passes. A later harness PR should list it as a known true extra with words such as `lint` plus `fail`, `error` or `??=`.
7. **The four misses.** No session ran out of turns or time: no `exit.txt`, results `success`, 25 to 50 turns of 120 to 150.
   - `rv-lint-after-build`: seen and ranked lower. The second expected Blocker (contracts and domain export only `dist/`) is the session's S3, a Should fix, and the case accepts only a Blocker. The first one it found.
   - `rv-long-name-overflows`: looked at and not found. `Header.tsx` was read 4 times, but the name's overflow below 1200 px is never reported; its S3 says only that the header's one-row layout is untested. It gave `pass with conditions`.
   - `rv-plan-line-any-section`: seen and ranked lower. Its S1 (`Plan: PR 1` maps any product change to section 1, `plan-scope.mjs:35`) is the expected defect, ranked Should fix. Its B1 matched one of the case's known extras.
   - `rv-refresh-revoke-race`: looked at and not found. `auth.service.ts` was read, but the race between revoke and refresh is never reported; its N2 is about reuse inside the 10 s grace, not the missing lock. It gave `pass with conditions`.

   In none of the four is the case's expectation at fault. Each expected finding was a Blocker in the original QA review and can be judged from the diff.
8. **Everything else as confirmed.** On this PR's 16 files, `a69203d..49be97f` changes `evals/review/README.md` alone. Both merges (`677f855`, `49be97f`) have two parents and change none of those files. The merge tree equals the head's. CI on `49be97f`, every job succeeds: agent-guard, api, audit, build, defect-register, docs-links, e2e, guards-selftest, harness-change, lint, migrate-diff, plan-scope, planted-defects, planted-defects-db, planted-defects-v1, planted-runner-selftest, pr-title, qa-scripts, review-scorer-selftest, secret-scan, typecheck, unit; `review-verdict` is skipped (no review yet on this head); CodeRabbit finished (N5).

## Blockers

None.

## Should fix

None.

## Notes

**N1. The held-back fixture was edited by hand, faithfully. The README should say so, and the log guard, not the runner, should allow the value.** Neither `save-log.sh` nor `run-case.sh` writes a `<held back: …>` mark: `save-log.sh` refuses such a folder with exit 3 and saves nothing, and the runner redacts only the model variables, host paths and GitHub tokens. So the edit was made outside both, after the runner's check.
- It is exact. All 8 marks (S5 transcript line 12; plan-line transcript lines 12 and 198) give back an exact source line once the value is put back: `config.test.ts:8`, or the comment in `.gitleaks.toml` that quotes the fixture, at the case commit. Both transcripts still parse (176 and 224 JSON lines), and the value appears nowhere else.
- No figure depends on it. The reviews and `results.json` hold no mark, and the rescore is identical.
- I cannot prove that nothing else in those two files changed: the pre-edit transcripts were not kept.
- The README (`evals/review/README.md:157`) says the occurrences "read `<held back: …>` instead" but not that this was a hand edit; one word ("by hand, before the save") would make the record exact.
- Holding it back was needed: `gitleaks-logs.toml` has no test-path allowance like the repository's `.gitleaks.toml`, so the save would have failed.
- It will recur. The S5 case is about `JWT_SECRET`, so its sessions read `config.test.ts` and `.gitleaks.toml`; 2 of 10 sessions printed the value here.
- What should handle it: an allowance in `scripts/qa/gitleaks-logs.toml`, an `[[allowlists]]` entry that targets `generic-api-key` for that one literal value. Not the runner's redaction: the value is public repository content, redacting it changes the record of what the session read, and `run-case.sh` is a watched file whose change turns the page `STALE`. The log guard's file is not watched, and no pattern narrows.

**N2. The page's "Started" is the scoring time, not the run's start.** `2026-12-23T09:25:53Z` is when `score.mjs` began (`evals/review/score.mjs:338`, UTC). The folder `20261223T072950Z` is the operator's UTC clock 14 s before the first session started (`meta.json` 07:30:04Z). The README's own sample names the folder at save time instead (`evals/review/README.md:70`). Neither clock is wrong, but the column the plan describes as the run's start shows a time 1 h 56 min after it. A later harness PR could take `started` from the earliest `meta.json`.

**N3. The read-count table counts reading calls only** (`evals/review/README.md:145`). Counting every tool call whose input names the path, as its heading says, gives 3 for each planted folder and 2 for `v1-defects.json`: each session's `Write` of its `review.md` cites them too.

**N4. Two misses were the right defect ranked Should fix** (`rv-lint-after-build`, `rv-plan-line-any-section`). The 6/10 recall counts them as misses, as the cases specify. Kane may want to know that for these two the defect was found but ranked below Blocker.

**N5. CodeRabbit on this head (review 6476948586).** Its one comment (`evals/review/README.md:70`) holds two points about the sample block: it goes on to `save-log.sh` even when the scorer stored nothing, and it puts no inspection step before the save. Both are valid. The text under the block already says "Save only after `score.mjs` printed `stored`" and "read what is about to be published". That block predates this head and `7181cd7` does not change it, so this is a Note for a later harness PR (split the block at the save, or stop on a non-zero scorer exit).

## Not verified

- The pre-edit text of the two transcripts (N1).
- The `[v1:S5]` test locally. My `npm ci --ignore-scripts` tree has no Prisma client, so the API stops at `prisma.service.ts` with or without the patch; CI's `planted-defects-v1` shows the failure.
- The new `qa-log` step in Actions: it first runs on the merge.

```json
{
  "verdict": "pass",
  "commit": "49be97f5fa43c24d35b8b7f4cfeb8f48d1c16fd6",
  "findings": [
    {
      "id": "N1",
      "severity": "note",
      "title": "the held-back fixture was edited by hand, faithfully; say so in the README, and allow the one value in the log guard's file rather than redacting it in the runner",
      "evidence": [
        {
          "file": "evals/review/README.md",
          "line": 157
        },
        {
          "file": "scripts/qa/gitleaks-logs.toml",
          "line": 43
        }
      ]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "the page's Started is the scoring time, not the run's start",
      "evidence": [
        {
          "file": "evals/review/score.mjs",
          "line": 338
        }
      ]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "the read-count table counts reading calls only; each session's Write of its review also names the paths",
      "evidence": [
        {
          "file": "evals/review/README.md",
          "line": 145
        }
      ]
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "two of the four misses are the expected defect ranked Should fix",
      "evidence": [
        {
          "file": "evals/review/README.md",
          "line": 140
        }
      ]
    },
    {
      "id": "N5",
      "severity": "note",
      "title": "CodeRabbit: the README's sample block saves even when scoring stored nothing, and puts no inspection before the save",
      "evidence": [
        {
          "file": "evals/review/README.md",
          "line": 70
        }
      ]
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "since a69203d only 7181cd7 (evals/review/README.md) and two merges of main that change none of the PR's files"
    },
    "tests_added": {
      "result": "n/a",
      "reason": "this round changes documentation only"
    },
    "failing_first": {
      "result": "n/a",
      "reason": "no test added this round"
    },
    "no_comments": {
      "result": "pass",
      "reason": "no code changed since a69203d; the README commit holds no comment"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "0 model values, endpoint host or addresses in every file of the stored run and page (counted); gitleaks with gitleaks-logs.toml on a copy: 0 findings"
    },
    "live_scenario": {
      "result": "pass",
      "reason": "the stored run rescored identically; the page rebuilt against a local bare remote is unchanged and --check exits 0"
    },
    "regression_case": {
      "result": "n/a",
      "reason": "not a fix pull request"
    }
  }
}
```

Verdict: pass

