# Review 6508998985 on #102

- Reviewed commit: `d18b570b590c7fd16808e4c3317c1cc263cc6e69`
- Submitted: 2026-12-25T16:08:50Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/102#pullrequestreview-6508998985

Independent QA review (confirmation) by a Claude Opus 5.5 agent working for Kane, of commit d18b570b590c7fd16808e4c3317c1cc263cc6e69, run in a read-only check of the commit, its body and its CI, with one probe of `archive-review.sh` against a stand-in `gh`.

**Verdict: pass with conditions.** The one commit on `388ed050` changes two text places and no code, and S1, S2 and S4 of review 6508790267 now read as my words and are true. S3 reads as my words too, but those words were not fully true, and the error is mine. CodeRabbit found it on this head and I confirmed it: when the run list or a run's log cannot be read, `archive-review.sh` does not end with exit 1. It saves the review without those logs. `docs/quality/README.md:37`–`:39` needs the corrected words under Should fix.

Logs: [`pr/102/d18b570/review-20261225T160748Z`](https://github.com/KaneNguyen03/poke-life/tree/3729c9b825bc242c2c6815b761cf74211610aa84/pr/102/d18b570/review-20261225T160748Z) (its `README.md` lists each file).

## What I checked

| # | Check | Command | Result |
| --- | --- | --- | --- |
| 1 | Only this moved | `git rev-list --parents 388ed050..d18b570b`, `git diff 388ed050 d18b570b` | One commit, `d18b570b`, one parent (`388ed050`). Two files, +4 −3. `scripts/qa/save-log.sh:33` gains "as a race". `docs/quality/README.md:37`–`:39` replace "it builds and saves the review as before, and `save-log.sh` decides" with S3's words. No other line moved. `c3a0618e` (`main`) is an ancestor of the head. |
| 2 | S1, S2, S4 | the diff; the body now against the body I read at `388ed050` | S1, header (`save-log.sh:33`): "against a remote that refuses every push as a race, three such reviews and qa-log.md take more than 960 s". S1, body: "Against a remote that refuses every push as a race, three such reviews and `qa-log.md` take more than 960 s". S2, body: "what a failed archive did not save stays out of `qa-logs` (the whole attempt when the run's own save failed, a planted tier's scored results when a later save failed) until …". S4, body: "an exit-1 row that names every check that ends `save-log.sh` with 1". Each is my words, and the sentence around each still says what it said. |
| 2 | The departure | the body's `test-logs` sentence | "a remote that refuses every push as a race ends it after one save, in about 4 min". The phrase is the sentence's subject, so "against" would not fit, and adding "as a race" alone is sound. Against such a remote, the run's save ends at its deadline (245.3 s with the real numbers at `388ed050`), and `archive-ci-run.sh` stops there under `set -e` (`:17`, `:61`). |
| 2 | S3 | `docs/quality/README.md:37`–`:39`; 5 cases of `archive-review.sh` with a stand-in `gh`, `review.md` absent | It reads as my words, but those words are not true of every read in "the rest". When the review list, the comments or a run's details cannot be read, it ends with exit 1 and saves nothing (shown before; and here for the comments and a run's details). When the run list cannot be read, it saves the review with `review.md` alone and exits 0. When a run's log cannot be read, it saves it with `log expired` in that run's log. See S1 below. |
| 3 | The body | `diff` of the two bodies | It differs only in the four places, plus one line in `Verification` linking the new verification comment and one blank line. It is 39 lines with the attribution, so at most 40 of the author's. The body and the new comment hold nothing internal. |
| 4 | CI | check runs of `d18b570b`, the latest of each name | 25 success: `agent-guard`, `api`, `audit`, `build`, `defect-register`, `deploy-script`, `docs-links`, `e2e`, `guards-selftest`, `harness-change`, `image`, `lint`, `migrate-diff`, `plan-scope`, `planted-defects`, `planted-defects-db`, `planted-defects-e2e`, `planted-defects-v1`, `planted-runner-selftest`, `pr-title`, `qa-scripts`, `review-scorer-selftest`, `secret-scan`, `typecheck` and `unit`. `publish` is skipped, and CodeRabbit ends in success. `qa-scripts`: 383/383. `pr-guards` ran three times on this head, once per body edit; one run was cancelled when a later one started, and the latest passed. `plan-scope` printed `Route: none needed (no product path changed).` |
| — | Secrets | `gitleaks git . --log-opts=388ed050..d18b570b` | No leaks. |

### `archive-review.sh` when a later read fails

The stand-in `gh` serves the review, answers 404 for `review.md` (the sentence's "no such file"), and fails one later read with GitHub's rate-limit message.

| Case | Exit | Saved |
| --- | --- | --- |
| Every read answers | 0 | `ci-runs.txt`, `review.md`, `run-41.log` |
| The run list fails (`archive-review.sh:48`, `for run in $(gh run list …)`: `set -e` does not stop a failed command in a `for` list) | 0 | `review.md` only |
| A run's log fails (`:51`, `\|\| echo "log expired"`) | 0 | `ci-runs.txt`, `review.md`, `run-41.log` holding `log expired` |
| A run's details fail (`:49`) | 1 | nothing |
| The comments fail (`:45`) | 1 | nothing |

## Should fix

**S1. The S3 words I gave do not hold for the run list or a run's log, and `docs/quality/README.md:37`–`:39` now carries them.** The table above shows both cases saving with exit 0. True words, which hold for every case above and for my earlier ones:

> When the tip or `review.md` cannot be read (no such file, an error, a rate limit), it goes on as before and reads the rest from GitHub. When the reviews, the comments or a run's details cannot be read, it ends with exit 1 and saves nothing. A run list it cannot read leaves the run logs out, and a run log it cannot read is kept as `log expired`. Then `save-log.sh` decides.

The earlier cases were: the review archived already, and a 404, 500 or rate limit on the tip or on `review.md` alone (`save-log.sh` then decides); a 500 or a rate limit on every read (exit 1 at the reviews read).

## Notes

- **N1 (a limit, as on `main`).** `archive-review.sh:48` saves an archive without run logs when `gh run list` fails. `archive-pr.sh:32` then counts the folder as kept, so no later run adds them. This is CodeRabbit's point and it is valid. Fixing the code would add behaviour; this pull request need only say it (S1).
- CodeRabbit's grammar note on the colon after "as before" (`:37`) is a matter of style. The words in S1 drop that colon anyway.

Everything else stands as my two reviews left it: the code and the tests are as at `388ed050`, and so are their runs. That covers the refusals, the loop, the counts, the windows, `archive-review.sh`'s other cases, the paced runs and the limits N1 to N5 of review 6508790267.

## CodeRabbit

It reviewed `d18b570b` (review 6508983201). It made one inline comment, on `docs/quality/README.md:38`: the run list's failed read lets the archive be saved without run logs. That comment is valid; it is S1 here, with N1 as the limit underneath. Its grammar note is not a finding.

## Not verified

- A real rate limit from GitHub on the run list alone. The cases use a stand-in `gh`.
- Nothing else was run at this head: no line of code or test changed since `388ed050`.

## The verdict record

```json
{
  "verdict": "pass with conditions",
  "commit": "d18b570b590c7fd16808e4c3317c1cc263cc6e69",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "The S3 words in docs/quality/README.md:37-39 do not hold for the run list or a run's log: archive-review.sh saves without them, exit 0",
      "evidence": [
        {
          "file": "docs/quality/README.md",
          "line": 38
        },
        {
          "file": "scripts/qa/archive-review.sh",
          "line": 48
        },
        {
          "command": "runlist.sh: archive-review.sh 11 21 with a stand-in gh, review.md absent, gh run list failing with a rate limit",
          "output": "exit 0; saved folder: pr/11/1234567/review-20261129T010000Z; its files: review.md"
        },
        {
          "link": "https://github.com/KaneNguyen03/poke-life/tree/3729c9b825bc242c2c6815b761cf74211610aa84/pr/102/d18b570/review-20261225T160748Z"
        }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "archive-review.sh:48 saves an archive without run logs when gh run list fails, and archive-pr.sh never adds them (as on main)",
      "evidence": [
        {
          "file": "scripts/qa/archive-review.sh",
          "line": 48
        }
      ]
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "one commit, one parent, two text places (save-log.sh:33, docs/quality/README.md:37-39); CI plan-scope: 'Route: none needed (no product path changed).'"
    },
    "tests_added": {
      "result": "pass",
      "reason": "no code or test changed since 388ed050, whose tests stand (qa.test.sh:206, :207, :210, :212)"
    },
    "failing_first": {
      "result": "pass",
      "reason": "as at 388ed050: the author's red runs and mine (K2, three wrong windows, the old last line, two miscounts) stand; this commit changes no code"
    },
    "no_comments": {
      "result": "pass",
      "reason": "the one changed # line is save-log.sh's header, its public description; no comment added"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks over 388ed050..d18b570b: no leaks; nothing internal in the body or the new comment"
    },
    "live_scenario": {
      "result": "pass",
      "reason": "no code changed, so the runs at 388ed050 stand; one probe here: archive-review.sh with one later read failing, 5 cases"
    },
    "regression_case": {
      "result": "n/a",
      "reason": "plan-scope prints 'Route: none needed'; this pull request does not take the fix route"
    }
  }
}
```

Verdict: pass with conditions

