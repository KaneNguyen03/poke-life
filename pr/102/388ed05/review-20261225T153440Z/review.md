# Review 6508790267 on #102

- Reviewed commit: `388ed050e457c8b845765e04c5241ee4759b7fc7`
- Submitted: 2026-12-25T15:34:40Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/102#pullrequestreview-6508790267

Independent QA review (re-review) by a Claude Opus 5.5 agent working for Kane, of commit 388ed050e457c8b845765e04c5241ee4759b7fc7, run in a scratch clone on a shared two-core Linux host.

**Verdict: pass with conditions.** The three conditions of review 6507856035 are met, and the code does what the body says. Each wait prints its window and a check pins it, so K2 and three other wrong windows fail. The last line's two counts equal what my stand-in saw in five runs. The two comments are gone. Every refusal answers as at `224ef893`. Four new or changed sentences are not true of this head, and each needs only a few words changed: three in the body and one in `docs/quality/README.md`. The true words are under Should fix.

The head is GitHub's merge of `main` `c3a0618e` into the author's `ac5e3826`; the clone is the head. Logs: [`pr/102/388ed05/review-20261225T153259Z`](https://github.com/KaneNguyen03/poke-life/tree/4a2c6f94db17976c1cafe3d8648fac5c887f182c/pr/102/388ed05/review-20261225T153259Z) (its `README.md` lists each file; `probes/` holds the scripts).

## What I ran

| # | Check | Command | Result |
| --- | --- | --- | --- |
| 1 | Only this moved | `git diff --stat 224ef893 ac5e3826`, `git rev-list --parents`, `gh api …/commits/388ed050…` | Three files: `docs/quality/README.md` +9 −1, `scripts/qa/qa.test.sh` +6 −4, `scripts/qa/save-log.sh` +12 −7. Six commits, one parent each. The merge commit has parents `ac5e3826` and `c3a0618e`, committer GitHub, signature `valid`. It brings 15 files, all under `evals/planted/`, none of the PR's four. `git merge-tree --write-tree origin/main 388ed050` gives the head's tree `d141a6e1`. `archive-review.sh` is unchanged since `224ef893`. |
| 2 | S3 | `git diff c3a0618e 388ed050 -- scripts/ \| grep -E '^\+\s*#'`, then a grep for the two lines | Both comments are gone, and this round adds no comment line to `qa.test.sh`. The only `#` lines the PR adds are the two scripts' headers and three `#!/bin/sh` lines inside heredocs. |
| 3 | S2 | the PR's 16 new and changed checks alone (the suite's preamble, stand-in `gh` and fixtures), each against a mutant of the head's `save-log.sh` | All caught, below. |
| 3 | S2, paced | the same 16 checks, 10 runs, 5 under two busy loops of mine | 10 of 10 pass, 16/16 each. Plain: 23 s each, start load 4.0 to 6.5. Under the loops: 34 to 38 s, start load 3.7 to 5.7, each pair of loops stopped by its pids. `:206`'s margin (the end minus the first push) was 3,892 to 4,758 ms against its 7,000 ms bound. The fetch-failure save made 17 to 25 waits, the all-race save 7 to 14. |
| 4 | N1 | five saves against a bare remote whose hook counts each push and refuses it as a race, with a `git` wrapper that counts and fails fetches | Each last line's two counts equal the stand-in's: every push lost, `4000 100 400`: 10 pushes, 0 failed fetches, printed `10` and `0`. The same with the real numbers: 51 and 0, printed `51` and `0`, after 245.3 s. One push lost, then every fetch fails: 1 and 21, printed `1` and `21`. Mixed, every other fetch fails: 7 and 7 (`4000 100 400`), 3 and 2 (`10000 2000 8000`, windows 2.000, 4.000, 8.000, 8.000). |
| 5 | Words | each new or changed sentence against the scripts, the workflows and the cases below | Four not true (S1 to S4). The rest hold. |
| 6 | Nothing else answers differently | my 33 refusal cases, `224ef893`'s `save-log.sh` against the head's, `QA_LOGS_RACE_MS` unset | Every exit and message is the same; the diff of the two summaries is empty (wait lines filtered; no case reaches the deadline). |
| 6 | Who reads the two lines | `grep -rnE "trying again\|could not push\|lost to a race\|could not fetch qa-logs"` over scripts, workflows, skills and docs | Only `qa.test.sh` parses them (`:184`, `:206`, `:207`, `:210`, `:211`). `archive-pr.sh:44` copies `^save-log:` lines into `withheld.txt`, and `:52` prints a log's last 3 lines in a warning; neither parses them. Nothing reads them in `archive-ci-run.sh`, a workflow or the review skill. |
| 7 | Steady | `bash scripts/qa/qa.test.sh` twice; the thirty-racer test alone three times | The whole suite: 383/383 in 371 s and 365 s (start load 4.89 and 1.07; peak 14.5 and 10.3). Thirty-racer alone: 3/3 each, in 29, 28 and 30 s (start load 0.83, 6.47 and 6.06; peak 13.7, 15.0 and 14.1). 496 waits: none at or past its window, and every printed window on the sequence 0.25, 0.5, 1, 2 s. Each racer that waited drew a sequence of its own. |
| 8 | CI | check runs of `388ed050` | 28: 26 success (the 25 jobs and CodeRabbit), `publish` and `review-verdict` skipped. `qa-scripts`: 383/383, job 270 s; the thirty-racer test took about 11 s in it. At `ac5e3826` the job took 293 s (4m53s, as the body says). |
| 8 | Guards | this head's (as `main`'s) `plan-scope.mjs --pr 102`, `pr-title.mjs`, `harness-change.mjs`, `doc-links.mjs --list`, `guards.test.mjs` | `Route: none needed (no product path changed).`; title ok; the three harness files; doc-links exit 0; 94/94. |
| 8 | Secrets | `gitleaks git . --log-opts=c3a0618e..388ed050` | 12 commits, no leaks. The author's new evidence folder (11 files) and verification comment hold nothing internal. |

### S2: the window check, broken on purpose

| Mutant of `save-log.sh` | Result |
| --- | --- |
| K2: the window never doubles, `window=$window` (`:235`) | caught: `got 0.100 0.100 0.100 0.100 0, want 0.100 0.200 0.400 0.400 1` |
| never capped, `window=$((window * 2))` | caught: `got 0.100 0.200 0.400 0.800 0` |
| tripling, `window * 3` capped | caught: `got 0.100 0.300 0.400 0.400 0` |
| starting at twice the first value | caught: `got 0.200 0.400 0.400 0.400 0` |
| the right window printed, the wait drawn from twice it | caught this time, by "each within its window" (`got 1 differ 2`); that check reads 6 waits, so it misses this one run in 64 (N1) |
| the old last line (`224ef893`'s) | caught by `:206` (`got 0 1 1 1`) and `:210` (`got 1 0 1`) |
| lost pushes not counted | caught by `:206` and `:210` |
| the two counts swapped | caught by `:206` and `:210` |

The author's choice in the all-race save is sound. The save whose retries fail at the fetch always reaches four waits (17 to 25 waits in my 10 runs), so `:212` pins windows 1 to 4 exactly in every run. All four wrong windows above fail there. The all-race save adds a check of each later window it reaches against the same sequence. It cannot let a wrong first four past. It checks a window after the fourth only when that save reaches it, which it did in every run here (7 to 14 waits).

### N1: can a retry be counted wrongly?

No. A retry follows either a push refused as a race, which adds one to `lost` (`save-log.sh:291`), or a failed fetch, which is the loop's only `continue` (`:241`). Every other way out of an attempt exits. So `attempt - 1 - lost` (`:227`) is the number of failed fetches. The first attempt never reaches `:241`: when its fetch fails, it builds on an empty branch and pushes. A retry's fetch can fail for a local reason as well as a remote one, and the line then still says what happened: the retry "could not fetch qa-logs".

### The words (item 5)

The new and changed sentences that hold:

- The header's exit-1 clause, "the push failed, or lost a race and no retry landed in 240 s" (`save-log.sh:25`): a second attempt follows only a lost race.
- "The 240 s are per save" (`:30`).
- `test-logs` "makes up to four saves, the run's and one per planted tier, and stops at the first that fails" (`:30`–`:31`). The run's save is `archive-ci-run.sh:61`. One save per scored tier follows at `:65`; `eval-results.mjs:7`–`:11` has three tiers. `set -e` is at `:17`. My probe stopped at the tier save that failed, as below.
- `qa-log` "makes one per review not yet kept, then qa-log.md and the trend page, and goes on after a failed review save" (`qa-log.yml:46`, `:48`, `:54`; `archive-pr.sh:52`).
- "more than 960 s": 4 × 240 s are the deadlines alone. Each save also scans before its deadline starts, and one save took 245.3 s with the real numbers.
- The body: "`main`'s saves end in about 2 min" (my first round: 129 s). And "What such a qa-log run leaves unsaved, the next merge's run saves": `qa-log.yml` runs on every push to `main`, over every PR from #11, and `archive-pr.sh` tries again every review not kept. Both pages replace themselves.
- The exit-1 row (`docs/quality/README.md:47`) names each of the 14 `exit 1` lines of the head's `save-log.sh`: `:52`, `:80`, `:84`, `:89`, `:97`, `:159`, `:160`, `:166`, `:184`, `:228`, `:253`, `:276`, `:282`, `:289`. None is missing, and it names nothing that is not there.
- The README's first three sentences on `archive-review.sh` (`:32`–`:36`) and the body's exception in `Blast Radius` hold in all my cases. The archived review gives exit 0 and one `url:` line. Another review gives exit 1. A 404, 500 or rate limit on one read gives exit 1 "already exists", or exit 0 when the bytes are the same; the body says "can end with exit 1", which holds.

## Should fix

Each is a new or changed sentence that is not true of this head. The true words were tried against every case I ran.

**S1. "A remote that refuses every push" takes 960 s only when it refuses each push as a race.** The sentence is in `save-log.sh:33` and in the body's `Tradeoffs` (twice: "ends it after one save, in about 4 min" and "take more than 960 s"). The header says just before it that "any other push error ends the save at once", and that is what happens. I ran the `qa-log` step's saves (three reviews not yet kept, then `qa-log.md`) against a remote whose hook refuses every push with "denied by a policy of this remote". The four saves took 19 s and ended "not a race; giving up". The true words are "against a remote that refuses every push as a race". With them, the sentence holds in each case: every push lost with the real numbers took 245.3 s a save, so four saves take more than 960 s. For a refusal that is not a race, the sentence makes no claim.

**S2. The body's "an attempt whose archive failed stays out of qa-logs" is not true when a tier's save fails.** I ran `archive-ci-run.sh` on a planted-defects run (stand-in `gh`, run 502 from the suite's fixtures) against a remote that took the first push and refused every later one as a race. The run's folder landed (`saved: ci/2026-12-03/planted-defects-502-1-68e68f1`). The `pr` tier's save then ended with `could not push in 3 s (pushes lost to a race: 5; retries that could not fetch qa-logs: 0)`, exit 1 after 13 s. `qa-logs` then held the run's folder but not `evals/planted-pr/…/results.json`. True words: "what a failed archive did not save stays out of qa-logs (the whole attempt when the run's own save failed, a planted tier's scored results when a later save failed) until its test-logs run is re-run or archive-ci-run.sh is run by hand". They hold for the first save failing (`archive-ci-run.sh:61` under `set -e`) and for this probe.

**S3. `docs/quality/README.md:37`–`:38`: "When the tip or review.md cannot be read (no such file, an error, a rate limit), it builds and saves the review as before, and save-log.sh decides".** This is not true for a rate limit or an error that also hits the next read. With a stand-in `gh` that answers every read after the review's with a rate limit, `archive-review.sh` ends with exit 1 at the reviews read: `gh: API rate limit exceeded for user (HTTP 403)`. It builds nothing, and `save-log.sh` never runs. A 500 on every read does the same. A rate limit usually covers every call, not one. True words: "When the tip or review.md cannot be read (no such file, an error, a rate limit), it goes on as before: it reads the rest from GitHub, and ends with exit 1, saving nothing, when that read fails too; otherwise save-log.sh decides." They hold in all my cases: not archived, 404 with other or the same bytes, 500 and rate limit on `review.md` alone, and a 500 or rate limit on every read.

**S4. The body's "an exit-1 row that names every way save-log.sh ends with 1" claims more than the row does.** The row names every `exit 1` the script gives itself (above). A failing step of the script also ends it with 1 under `set -e`. With `TMPDIR` set to a folder it cannot write, `save-log.sh` printed `mktemp: failed to create directory via template '<W>/ro/tmp.XXXXXXXXXX': Permission denied` and exited 1. True words: "an exit-1 row that names every check that ends save-log.sh with 1". Alternatively, the row could add "or a step of its own fails (a temporary folder cannot be made)".

## Notes

Each is a limit; none adds behaviour.

- **N1.** The windows printed are pinned exactly, but the range a wait is drawn from is pinned only by a sample. "Each within its window" (`qa.test.sh:207`) reads the first three waits of two saves. A script that printed the right window and drew from twice it would pass one run in 64.
- **N2.** CodeRabbit's inline comment on `qa.test.sh:206`: the check allows the save to end at most 7 s after the first push. In my 10 runs the margin was 3,892 to 4,758 ms (start load up to 6.5, 5 runs under two busy loops). In the first round, every full run passed, at peaks up to 24. I saw no failure. The risk is the one CodeRabbit names, for a runner slower than these.
- **N3.** CodeRabbit's architecture finding is valid. `eval-trend.mjs:190`–`:196` checks the trend page's row count once, against the tip it read. `save-log.sh` then replaces the page on every retry without a second check, so an older page can replace a newer one. The window for that grows from about 20 s on `main` to 240 s. A later rebuild restores the row.
- **N4.** The first review's N2, N3, N4, N6, N7 and N9, which the author recorded and did not take, stand as limits.
- **N5.** The body's "lifts a two-core machine's load to between 22 and 32 for under 80 s" is the author's measurement. Mine this round: 28 to 30 s, with peaks of 13.7 to 15.0 (start load 0.8 to 6.5). In the first round: 27 to 102 s alone, with peaks of 12.7 to 36.5. What the test reaches depends on what else runs on the host.

Unchanged this round, so the first review stands, each in one line:

- The refusals before the push: 33 cases, the same as `main` with `QA_LOGS_RACE_MS` unset.
- The credentials in output: git prints a remote URL without its user part.
- The pipe against the here-string: the here-string reads every size as a race.
- `archive-review.sh`: archived, another review, and the fallbacks, as in its eleven cases.

## CodeRabbit

It reviewed `388ed050`: one architecture finding (valid, N3) and one inline comment on `qa.test.sh:206` (N2). Neither is a Blocker or a Should fix.

## Not verified

- A race on GitHub itself; every race here ran against local bare repositories.
- A real rate limit from GitHub. S3 rests on a stand-in `gh` that answers every read with GitHub's rate-limit message.
- `test-logs` and `qa-log` at full scale on a runner. The figures are per save, times the number of saves.

## The verdict record

```json
{
  "verdict": "pass with conditions",
  "commit": "388ed050e457c8b845765e04c5241ee4759b7fc7",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "'A remote that refuses every push' takes 960 s only when it refuses each push as a race (save-log.sh:33, the body's Tradeoffs twice)",
      "evidence": [
        {
          "file": "scripts/qa/save-log.sh",
          "line": 33
        },
        {
          "command": "probes/qalog-sim.sh with REFUSAL=policy: the qa-log step's saves (3 reviews, then qa-log.md) against a remote that refuses every push not as a race",
          "output": "archive-pr.sh over 3 reviews took 15 s, the qa-log.md save 4 s (exit 1); the step's saves 19 s; save-log: not a race with another push; giving up"
        },
        {
          "link": "https://github.com/KaneNguyen03/poke-life/tree/4a2c6f94db17976c1cafe3d8648fac5c887f182c/pr/102/388ed05/review-20261225T153259Z"
        }
      ]
    },
    {
      "id": "S2",
      "severity": "should-fix",
      "title": "The body's 'an attempt whose archive failed stays out of qa-logs' is not true when a tier's save fails after the run's folder landed",
      "evidence": [
        {
          "file": "scripts/qa/archive-ci-run.sh",
          "line": 65
        },
        {
          "command": "probes/partial.sh: archive-ci-run.sh 502 1 (planted run, stand-in gh) against a remote that takes the first push and refuses every later one as a race",
          "output": "exit 1 after 13 s; saved: ci/2026-12-03/planted-defects-502-1-68e68f1; qa-logs holds the run's folder: yes; the pr tier's scored results: no"
        }
      ]
    },
    {
      "id": "S3",
      "severity": "should-fix",
      "title": "docs/quality/README.md:37-38 says a failed tip or review.md read leads to a build and save that save-log.sh decides; a rate limit or error on every read ends archive-review.sh with exit 1 before save-log.sh runs",
      "evidence": [
        {
          "file": "docs/quality/README.md",
          "line": 37
        },
        {
          "command": "probes/archive.sh, case A8b: a stand-in gh answers every read after the review's with a rate limit",
          "output": "exit 1; qa-logs unchanged; gh: API rate limit exceeded for user (HTTP 403)"
        }
      ]
    },
    {
      "id": "S4",
      "severity": "should-fix",
      "title": "The body's 'an exit-1 row that names every way save-log.sh ends with 1' claims more than the row: a failing step under set -e also ends it with 1",
      "evidence": [
        {
          "file": "scripts/qa/save-log.sh",
          "line": 85
        },
        {
          "command": "save-log.sh with TMPDIR set to a folder it cannot write",
          "output": "mktemp: failed to create directory via template '<W>/ro/tmp.XXXXXXXXXX': Permission denied; exit 1"
        }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "The draw range of a wait is pinned by a sample of 6 waits only: a script that prints the right window and draws from twice it passes one run in 64",
      "evidence": [
        {
          "file": "scripts/qa/qa.test.sh",
          "line": 207
        }
      ]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "CodeRabbit on qa.test.sh:206: the 7,000 ms bound after the first push; my margins 3,892-4,758 ms, no failure",
      "evidence": [
        {
          "file": "scripts/qa/qa.test.sh",
          "line": 206
        }
      ]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "CodeRabbit's architecture finding: a stale trend page can replace a newer one; the window grows from about 20 s to 240 s",
      "evidence": [
        {
          "file": "scripts/qa/eval-trend.mjs",
          "line": 190
        }
      ]
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "The first review's N2, N3, N4, N6, N7 and N9, recorded and not taken, stand as limits",
      "evidence": [
        {
          "file": "scripts/qa/save-log.sh",
          "line": 247
        }
      ]
    },
    {
      "id": "N5",
      "severity": "note",
      "title": "The body's 'between 22 and 32 for under 80 s' is the author's measurement; mine: 28-30 s, peaks 13.7-15.0 this round; 27-102 s, peaks 12.7-36.5 in the first",
      "evidence": [
        {
          "file": "scripts/qa/qa.test.sh",
          "line": 161
        }
      ]
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "plan-scope --pr 102: 'Route: none needed (no product path changed).'; this round touches 3 of the PR's 4 files; the merge brings 15 files, all under evals/planted/, none of the PR's"
    },
    "tests_added": {
      "result": "pass",
      "reason": "qa.test.sh:210 (one lost push then failed fetches, both counts) and :212 (windows 0.1, 0.2, 0.4, 0.4 and every later window); :206 and :207 read the new lines"
    },
    "failing_first": {
      "result": "pass",
      "reason": "the author's red runs (K2 gave 0.100 0.100 0.100 0.100 0; 224ef893's script gave 1 0 1) and mine: K2, three wrong windows, the old last line and two miscounts each fail"
    },
    "no_comments": {
      "result": "pass",
      "reason": "the two comments of qa.test.sh are gone and this round adds none; the only # lines the PR adds are the script headers and #!/bin/sh in heredocs"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks over c3a0618e..388ed050: 12 commits, no leaks; nothing internal in the body, the author's comment or its 11 evidence files; the first review's credential probe stands"
    },
    "live_scenario": {
      "result": "pass",
      "reason": "run by me: 33 refusal cases (same as 224ef893), the last line's counts against a stand-in in 5 runs, 10 paced runs of the new checks, 2 full runs and 3 thirty-racer runs, 13 archive-review cases"
    },
    "regression_case": {
      "result": "n/a",
      "reason": "plan-scope prints 'Route: none needed'; this pull request does not take the fix route"
    }
  }
}
```

Verdict: pass with conditions

