# Review 6507581411 on #103

- Reviewed commit: `5deb2376faa2a01de08530adfe17b1cff2a26503`
- Submitted: 2026-12-25T12:28:06Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/103#pullrequestreview-6507581411

Independent QA review (confirmation) by a Claude Opus 5.5 agent working for Kane, of commit 5deb2376faa2a01de08530adfe17b1cff2a26503, run in a scratch clone of that head (it holds `main` `0a62b9f0`) on a shared two-core Linux host.

**Verdict: pass with conditions.** S1 a and b of review 6507267305 now hold, and so does every clause of c but one: "the pattern holds the test's title as it is" is not true of a title of the file with a regular-expression character other than `.`. Used as it is, `:294`'s title `rehearses a local-* tag …` selects no test, the check exits 0, and a case for it would read `SURVIVED` (S1).

For everything else my two reviews (6506944122, 6507267305) stand: the 14 case files are unchanged, and so are the 420 runs, the 35 runner runs and the tier run behind them.

## What I read and ran

| Item | What | Result |
| --- | --- | --- |
| 1. Only this moved | `git diff --stat 23b38265 5deb2376`; `git diff 23b38265 5deb2376 -- evals/planted/cases \| wc -c` | `evals/planted/README.md \| 16 ++++++++++------`, one file, three hunks (the recipe at `:103`-`:110`, the runs at `:116`-`:117`, the runner's range at `:193`); `0`. One commit, parent `23b38265`, by the author |
| 2. Every title of the file against the recipe | a script that lists the 42 titles of `infra/test/deploy.test.mjs` (the 27 `it(` calls with their loops expanded) and tests each, used as it is, as a regular expression against all 42, as Node does (`item2-titles.txt`) | 39 select themselves alone. `:408`'s and `:444`'s first titles select 2 each, themselves and their "also when…" twins, as the README now says. `:294`'s `rehearses a local-* tag under its own project, pulling nothing and leaving the tunnel off` selects **none**: `-*` is a quantifier, so the pattern needs `local tag`, `local- tag` …, never `local-* tag` |
| 2. The seven `case.json` | the same script | each pattern is its test's title as it is; each `catches` equals `^\s*✖ ` + the title with `[.*+?^${}()\|[\]\\]` escaped + ` \(`; each pattern selects 1 of the 42 |
| 2. Runs (`nice -n 10`, one at a time, loads 6.90 and 6.75 at start; `item2-pattern-runs.txt`) | `node --test --test-reporter=spec --test-name-pattern=<p> infra/test/deploy.test.mjs` | `:408`'s short title as it is: `✔` that test and its twin, `ℹ tests 2`. Anchored `^…$`: that test alone, `ℹ tests 1`. `:294`'s title as it is: exit 0, only `✔ infra/test/deploy.test.mjs`, no test run. Anchored `^…$`, as the README says for a title that begins another: the same, no test. With `local-\*`: `✔ rehearses a local-* tag …`, `ℹ tests 1` |
| 2. The author's nine runs | the comment of 12:20 | I re-ran its last two (`:408` short and anchored): same counts. The seven need no re-run: the case files are unchanged, and each of my 420 runs printed `✔ <its title>` with `ℹ tests 1`. `ℹ tests 1` alone does not show that a test ran: a pattern that selects nothing prints it too, counting the file (above) |
| 2. a and b | `:116`-`:117`; `:193` | a: each signal test ran 60 times in my loops (30 with its break, 30 without), 420 runs of the seven; highest start load 12.48 (signal-after-ready), 9.93 (restore-second-signal): true. b: runner 96 to 151 s, job 156 to 744 s over the nine `planted-defects-e2e` jobs on the heads of #100 and #101 (my review 6507267305, item 4): true |
| 3. The body's figures | each `planted-defects` job on this branch: 4 runs, one per head | the seven's baselines + checks: `f97af919` 5.7 + 3.0 = 8.7 s, `ff4a0627` 8.4 + 2.8 = 11.2 s, `23b38265` 5.5 + 2.8 = 8.3 s, `5deb2376` 5.9 + 3.2 = 9.1 s: "8.3 to 11.2 s … over every head's run", true. Runner 519, 469, 438, 543 s: "438 to 543 s", true; 82/82 each. 33 lines, 18 of them text, the fixed headings in order; the new comment is linked |
| 4. CI on `5deb2376` | `gh pr checks 103`; the `planted-defects` job (160086029914) | all 25 pass: `agent-guard`, `api`, `audit`, `build`, `defect-register`, `deploy-script`, `docs-links`, `e2e`, `guards-selftest`, `harness-change`, `image`, `lint`, `migrate-diff`, `plan-scope`, `planted-defects`, `planted-defects-db`, `planted-defects-e2e`, `planted-defects-v1`, `planted-runner-selftest`, `pr-title`, `qa-scripts`, `review-scorer-selftest`, `secret-scan`, `typecheck`, `unit`; `publish` skipped. `planted-defects`: `planted defects (pr): 82/82 caught, 0 problems, 543 s` |
| 4. CodeRabbit | its check; its summary comment | check `skipping`: "Review limit reached" on `5deb237`, its merge risk still "up to `23b38`". No review of this head, so no finding to class |
| Guards, hygiene | `plan-scope.mjs --pr 103`; `pr-title.mjs`; `doc-links.mjs --list`; `gitleaks git . --log-opts="origin/main..HEAD"`; `git diff 23b38265 5deb2376 \| grep -E '^\+.*(//\|/\*\|#)'` | `Route: none needed (no product path changed).`; ok; exit 0; no leaks; two hits, both Markdown (`#103's`, `#100 and #101`); only `.env.example` tracked |

## Should fix

**S1. One clause of c is not true of every title of the file** (`evals/planted/README.md:105`). "the pattern holds the test's title as it is". Node reads the pattern as a regular expression. A `.` in a title still matches itself, which is all the seven need (their titles have no other such character). But the test at `infra/test/deploy.test.mjs:294`, `rehearses a local-* tag under its own project, pulling nothing and leaving the tunnel off`, has `*`. Its title as it is selects no test: the run exits 0 with only the file reported. So does the anchored form the README gives at `:109`. Escaping that one character, `local-\*`, selects it. A case written by the recipe for that test would read `SURVIVED`, and `add-case.mjs` would refuse to save it, so the failure is loud. But the clause, as a rule for a deploy case, is not true of it.

Words that are true, in place of the clause: "the pattern holds the test's title as it is, any regular-expression character in it other than `.` escaped (the seven's titles have none; `local-*` at `infra/test/deploy.test.mjs:294` would need `local-\*`)".

## Left

- **L1 (N2 of review 6506944122).** `catches` names the test, not its assertion. A failure of that test in the patched run alone (an `until` that ran out, a `kill ESRCH`) reads `CAUGHT`. In 210 patched runs every failure was the break's own assertion.
- **L2 (N4).** `p88-deploy-traps-after-migration`'s patch holds the pull line as inner context. An edit of that line makes it `STALE`, and the runner names the command that regenerates it.

## Not verified

- The 42 titles come from the source with the loops expanded by hand. Node does not list tests it filters out. The count matches the file's loops (27 `it(` calls), and the three titles that matter were run.
- A review of this head by CodeRabbit: its limit was reached.

Logs: [qa-logs `pr/103/5deb237/review-20261225T122722Z`](https://github.com/KaneNguyen03/poke-life/tree/344257e72465382e480adab7b460e715b2bd6f74/pr/103/5deb237/review-20261225T122722Z) (paths masked; `README.txt` lists the files).

```json
{
  "verdict": "pass with conditions",
  "commit": "5deb2376faa2a01de08530adfe17b1cff2a26503",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "README :105 'the pattern holds the test's title as it is' selects no test for deploy.test.mjs:294 (local-*)",
      "evidence": [
        {
          "file": "evals/planted/README.md",
          "line": 105
        },
        {
          "file": "infra/test/deploy.test.mjs",
          "line": 294
        }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "Left: catches names the test, not its assertion (N2 of review 6506944122)",
      "evidence": []
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "Left: the T7 patch goes STALE when the pull line changes (N4 of review 6506944122)",
      "evidence": [
        {
          "file": "evals/planted/cases/p88-deploy-traps-after-migration/defect.patch",
          "line": 13
        }
      ]
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "this round changes evals/planted/README.md only (three hunks); the case files are unchanged; plan-scope --pr 103: Route: none needed"
    },
    "tests_added": {
      "result": "n/a",
      "reason": "no code changed: case definitions and the README"
    },
    "failing_first": {
      "result": "n/a",
      "reason": "no test added; the case files are as at ff4a0627, where each failed its named test 30 of 30 with its patch and passed 30 of 30 without"
    },
    "no_comments": {
      "result": "pass",
      "reason": "the round's added lines with # are Markdown text; no code comment"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks over origin/main..HEAD: no leaks; only .env.example tracked"
    },
    "live_scenario": {
      "result": "pass",
      "reason": "review 6506944122 item 3 stands: the 14 case files are unchanged; five pattern runs here"
    },
    "regression_case": {
      "result": "n/a",
      "reason": "not a fix pull request: plan-scope prints Route: none needed"
    }
  }
}
```

Verdict: pass with conditions

