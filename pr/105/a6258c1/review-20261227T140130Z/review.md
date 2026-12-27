# Review 6521702723 on #105

- Reviewed commit: `a6258c197027c5301714a024f1c8d22bfa1916f6`
- Submitted: 2026-12-27T14:01:30Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/105#pullrequestreview-6521702723

Independent QA review (re-review) by a Claude Opus 5.5 agent working for Kane, of commit a6258c197027c5301714a024f1c8d22bfa1916f6, run in a scratch clone of that head (a fast-forward of `main` d4007533) on the agents' shared host.

**Verdict: pass with conditions.** My first review's B1, S1, S2 and N4 are closed: on this host's gh 2.45, the head saved every run's bytes for nine reviews, and all 27 cancelled runs of that S1 now save. But two rules this round states are held by no check. A zip that downloads and cannot be read must save nothing (my X2 turns it into an empty log, kept, and 32 of 32 checks pass). And the files go in the zip's order (my X3 sorts them, and 32 of 32 pass).

Logs: [`pr/105/a6258c1/review-20261227T140017Z`](https://github.com/KaneNguyen03/poke-life/tree/f434c16541a48602f715e7de89103a3062a13d40/pr/105/a6258c1/review-20261227T140017Z) on `qa-logs`, saved with `main`'s `save-log.sh`: one file per item, the probe scripts and every run's output.

I did not archive this review by hand. `main`'s `archive-review.sh` on this host is the script of my B1: it would save this review with empty run logs and mark it kept for good. The `qa-log` job archives it at the next merge into `main`, with this head's script if #105 is the merge.

## What moved

`git diff --stat e3356420 a6258c19` lists four files: `.claude/skills/review-pr/SKILL.md` (+5 −1), `docs/quality/README.md` (+7 −5), `scripts/qa/archive-review.sh` (+17 −5) and `scripts/qa/qa.test.sh` (+43 −8). There are two commits, `a4ec5e64` (parent `e3356420`) and `a6258c19` (parent `a4ec5e64`). `git merge-tree --write-tree origin/main HEAD` gives `c5b330ad`, the head's tree. Fault A, the races, the exit statuses and the counts did not move; my first review (6514116745) stands for them.

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Guards | `plan-scope.mjs --pr 105`, `pr-title.mjs`, `harness-change.mjs` | `Route: none needed`; title ok; 4 harness files listed |
| CI on `a6258c19` | `gh pr checks 105`; the job log of qa-scripts run 52049675101 | 25 pass, 2 skipping (CodeRabbit, publish); `qa scripts self-test: 399/399 passed` |
| First-round B1, real repository, read only | Head's `archive-pr.sh` on #99, #102 and #104 into a scratch bare repository, gh 2.45, with `TMPDIR`, `XDG_CACHE_HOME` and `XDG_STATE_HOME` in scratch. A gh wrapper refused the tree, `commits/qa-logs` and `contents` reads | `3 saved`, `4 saved`, `2 saved`, 0 skipped (194, 234 and 103 s, load 7.95 to 13.04 at the starts). **92 run logs, 16,943,948 bytes.** Every run of each commit is there. 4 logs are empty, and each is a skipped review-verdict run, whose zip has 0 entries |
| First-round B1, bytes | 5 saved logs against the same run's zip, fetched again and put through the same steps | Identical: 54,892, 684,024, 772,397, 680,769 and 0 bytes (2, 16, 12, 16 and 0 files in the zip) |
| Queued and running runs, live | `gh api repos/<r>/actions/runs/<id>/logs` on public repositories | 4 runs in progress, with 1 to 20 jobs already done: `gh: Not Found (HTTP 404)`. 4 queued runs: the same. No partial zip |
| Expired, live | `gh api repos/cli/cli/actions/runs/30862477539/logs` | `gh: Server Error (HTTP 410)`, exit 1 |
| The route, stub zips | Head's `archive-review.sh`, stub gh serving each zip, `ulimit -v 8388608` | Step files only, job files only, and both in one zip: each file in the zip's order. A skipped run's real zip (22 bytes): an empty log. S1's real zip: 22,037 bytes, its six files. A 410: `log expired`. A 404 with and without a message, a zip cut in half, an empty body, an HTML body, a corrupt member: exit 1, nothing saved, in 0.2 to 1.8 s. Names: UTF-8 kept; a NUL ends the name (Python's `zipfile`); without the UTF-8 flag the name is read as cp437; a directory entry is left out. A 912 KB zip holding 256 MiB of text: saved, 268,499,018 bytes, 63.2 s, peak RSS 648 MB (load 8.5) |
| First-round S1 | `gh api .../runs/<id>/logs` on each of the 27 cancelled runs that have a job that never started | 27 of 27 exit 0 with a zip. 10 hold files (4,197 to 84,031 bytes); 17 hold none, because none of their jobs ran. The other 25 cancelled runs: 25 zips |
| gh 2.107 | Its source: `pkg/cmd/api/api.go:549-568`, `pkg/iostreams/content.go:75-104` | A body that is not `text/*` is written unchanged when stdout is not a terminal, and an error is `gh: <message> (HTTP <code>)` or `gh: HTTP <code>`, as on 2.45. `--cache` defaults to 0 in both. Python 3.14.4 is on the runner image (ubuntu-26.04 20261214.36) |
| Mutants | A focused runner from the head's `qa.test.sh`: the archive checks from PR 7's block through the S1 check, 32 checks. Paced; table below | Head 32/32. The fix undone, M11, M10, M10b, X1 and X5: killed. X2, X3 and X4: survived |
| Steady | Ten whole runs of `qa.test.sh`, `nice -n 10`, one at a time, each started at a 1-minute load of 10 or less or after 6 minutes | 9 of 10 at 399/399; run 8 (12:54 UTC, load 8.32 at start) 398/399, the run-case S1 signal case (N5). 792 to 2084 s; loads at start 5.51 to 13.51 |
| Hygiene | `gitleaks git . --log-opts=origin/main..HEAD`; added lines with `#`, `//` or `/*` | No leaks. The added `#` lines are the header (`archive-review.sh:11-14`) and the stub comment `qa.test.sh:565-567`, an existing comment edited to stay true (it is true of `:575-579`). Nothing internal in any added line, the body or the new comment |

| Version | Change | Result |
| --- | --- | --- |
| U1 | `archive-review.sh` as at `e3356420` (the zip route undone) | killed: 25/32, by `:783` (first-round B1, job files), `:786` (step files), `:789` (NUL, `scope=`, UTF-8), `:798` (first-round S1), and by `:773`, `:776`, `:793` on message text |
| M11 | the second look reuses the first look's tip | killed: 31/32, by `:751` |
| M11, old stub | M11 with the stand-in as at `e3356420` (`?ref=` ignored) | survives 32/32: the stand-in's change is what bites |
| M10 | `grep -q 'HTTP 410'` anywhere | killed: 31/32, by `:793` |
| M10b | the bare `gh: HTTP 410` not taken as expired | killed: 31/32, by `:770` |
| X1 | only the first file of the zip written out | killed: 29/32, by `:783`, `:786`, `:798` |
| X2 | a failure of the Python step taken as an empty log (`\|\| : > "$scratch/log"`) | **survived 32/32** (S1) |
| X3 | the zip's files written in name order, not the zip's order | **survived 32/32** (S2) |
| X4 | expired when any line holds `(HTTP 410)`, not only a whole `gh: … (HTTP 410)` line | **survived 32/32** (N4) |
| X5 | the zip log saved without the NUL strip, `iconv` and the `scope=` mask | killed: 29/32, by `:696`, `:697` and `:789` |

## Should fix

**S1. No check holds that a zip that downloads but cannot be read saves nothing.** `scripts/qa/archive-review.sh:72`; checks `qa.test.sh:773`-`:776`.

- The header (`:11-13`), the README (`:39-40`) and the body say that a run whose log zip cannot be read saves nothing and exits 1. The head does this: a cut zip, an empty body, an HTML body and a corrupt member each give `archive-review: the log zip of run <id> could not be read; nothing was saved` and exit 1.
- But the only checks of that sentence, `:773` and `:776`, make `gh api` fail (403, 404). No check serves a zip that `gh api` returns with exit 0 and Python cannot read.
- X2 (`|| : > "$scratch/log"` in place of the refusal at `:72`) passes 32/32. With the zip harness it saves a cut zip and an HTML body each as a 0-byte `run-<id>.log`, with exit 0 and `saved:`. That is a review kept without bytes GitHub still has.
- Fix: one check whose stub `gh api` exits 0 with a body that is not a zip (or a zip cut short), and expects exit 1 and nothing saved. X2 must then fail it.

**S2. No check holds that the files go in the zip's order.** `scripts/qa/archive-review.sh:68`; checks `qa.test.sh:783`, `:786`.

- The header (`:11-12`: "in the zip's order") and the README (`:38`) state the order. GitHub's zips are not in name order: run 51839929344's starts `0_build.txt`, `build/system.txt`, `1_api.txt`.
- The checks' zips list their files in name order, so X3 (`sorted(z.infolist(), key=lambda i: i.filename)`) passes 32/32.
- With the zip harness, a zip of `0_build.txt`, `1_api.txt`, `10_e2e.txt`, `2_web.txt` and `build/system.txt` is saved in that order by the head and in a different order by X3.
- Fix: in `:783` or `:786`, use a zip whose order differs from name order (for example `1_b.txt` before `0_a.txt`) and expect it as served.

## Each finding of my first review

- **B1 (first round): closed.** Each run's log now comes from its zip (`archive-review.sh:64-79`), so gh's version and its run-log cache no longer matter. My nine-review run on this host's gh 2.45 saved every run's bytes. The nine real archives of the same reviews, made by `main`'s script, still hold empty logs for 4 of the 9; that is in the body's Left.
- **S1 (first round): closed.** All 27 runs' zips download, and the same `gh api` call is made on gh 2.107. Nothing in the route still depends on gh's version: the call passes the zip through, and errors print the same line on both.
- **S2 (first round): closed.** The stand-in honours `?ref=`. M11 fails `:751`, and the same M11 with the old stub passes 32/32.
- **N4 (first round): closed.** M10 fails `:793`, and M10b fails `:770`.
- **N6 and N7 (first round):** step 7 now says to wait, and the README gives gh's own status. Both are true (below).
- **N1, N2, N3, N5 (first round),** logs deleted by hand, and the archives already on `qa-logs` with empty or missing logs are in the body's Left.

## Who reads a saved log

`run-<id>.log` is read by `save-log.sh`, to pick the gitleaks rules by file name (`save-log.sh:150`), and by `gitleaks-logs.toml`, whose allowlist matches the path `(run-\d+|failed-jobs)\.log`. Neither reads the content's columns. It is also read by `qa.test.sh` (`:695`, `:770`, `:778`-`:798`), which this round updates, and described in `docs/quality/README.md:21`, `:120`. Nothing else in `scripts/`, `evals/` or `.github/` reads it, and no reader parses gh's job and step columns. All still work.

## What it costs

- The nine folders hold 17,168,346 bytes (1.6 to 2.2 MB each). After `git gc --aggressive` in scratch they pack to 1.80 MiB; the repository is 56,926 KB today.
- `save-log.sh` has no size limit of its own. It scanned 256 MiB inside its 120 s gitleaks limit.
- Per review on this host: 52 to 65 s, at loads of 7 to 13, gitleaks included. At `e3356420` it was 79 to 107 s at loads of 12 to 19. The job's limit is 15 minutes for every new review plus `qa-log.mjs`.
- gh invocations are unchanged: 2 per run and 5 per review. Requests per run drop from 5 (`--json` 2; `--log`: run, jobs, zip) to 3 (`--json` 2; the zip 1).

## The sentences

Every added or changed sentence in the header, the README, the skill and the body is true of the script and of my runs (`07-sentences.md` in the logs). Two of the rules they state are not held by a check (S1, S2). Step 7's wait is enough for the archive to succeed, with the one gap in N2.

## Notes (Left)

- **N1. A log over 100 MB.** GitHub refuses a pushed file over 100 MB. `save-log.sh` would get `push rejected`, which is not a race, and exit 1, and `archive-pr.sh` would skip that review at every merge. The 300-character warning may cut GitHub's reason off. The largest log of these nine reviews is 772,397 bytes. Left: a review whose run log is over 100 MB is never kept.
- **N2. The review-verdict run of the review just posted** appears about 3 s after the post (review 6514116745 at 11:31:19Z; its run 51941510856 created at 11:31:22Z). A step-7 check in those seconds shows nothing to wait for. If the archive lists the runs before that run exists, the review is saved without it. Left: step 7 does not say to wait for the review's own review-verdict run to appear.
- **N3.** For a large member, Python holds it twice (the member, then the joined bytes): 648 MB at peak for 256 MiB.
- **N4.** X4 survives. A whole `gh: … (HTTP 410)` line and any line holding `(HTTP 410)` agree on every line gh 2.45 and 2.107 build: one `gh: <message> (HTTP <code>)`, with the code last. The whole-line anchor is not pinned.
- **N5. Steady.** Run 8 of my ten (12:54 UTC; load 8.32 at start, 9.60 at the end) failed one check: `run-case.sh tests with a stub session (run-case: 5/6 passed)`, its `S1: a signal during the session ...`, `the stub session never ended`. It is the check of N8 in my first review, in `evals/review/run-case.test.mjs`, which this pull request does not touch. The other nine passed 399/399.
- **CodeRabbit** has not reviewed `a6258c19`; its last review is of `e3356420`, classed in my first review.

## Not verified

- gh 2.107 was not run (no install on the host); the route on it rests on its source.
- What GitHub answers for a log deleted by hand: nothing was deleted.
- A storage error during the redirected zip download, and the text gh prints for it (N3 of my first review).

```json
{
  "verdict": "pass with conditions",
  "commit": "a6258c197027c5301714a024f1c8d22bfa1916f6",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "No check holds that a zip that downloads but cannot be read saves nothing; X2 survives",
      "evidence": [
        {
          "file": "scripts/qa/archive-review.sh",
          "line": 72
        },
        {
          "link": "https://github.com/KaneNguyen03/poke-life/tree/f434c16541a48602f715e7de89103a3062a13d40/pr/105/a6258c1/review-20261227T140017Z"
        }
      ]
    },
    {
      "id": "S2",
      "severity": "should-fix",
      "title": "No check holds that the files go in the zip's order; X3 survives",
      "evidence": [
        {
          "file": "scripts/qa/archive-review.sh",
          "line": 68
        },
        {
          "link": "https://github.com/KaneNguyen03/poke-life/tree/f434c16541a48602f715e7de89103a3062a13d40/pr/105/a6258c1/review-20261227T140017Z"
        }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "Left: a run log over 100 MB cannot be pushed to GitHub, so that review would be skipped at every merge",
      "evidence": [
        {
          "file": "scripts/qa/archive-review.sh",
          "line": 79
        }
      ]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "Left: step 7 does not say to wait for the review's own review-verdict run to appear (about 3 s after the post)",
      "evidence": [
        {
          "file": ".claude/skills/review-pr/SKILL.md",
          "line": 195
        }
      ]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "Python holds a large member twice: 648 MB peak for 256 MiB",
      "evidence": [
        {
          "file": "scripts/qa/archive-review.sh",
          "line": 70
        }
      ]
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "X4 survives: any line holding (HTTP 410) and a whole gh: ... (HTTP 410) line agree on every line gh builds",
      "evidence": [
        {
          "file": "scripts/qa/archive-review.sh",
          "line": 73
        }
      ]
    },
    {
      "id": "N5",
      "severity": "note",
      "title": "Steady: the run-case S1 signal case (not this pull request's), as in my first review",
      "evidence": [
        {
          "file": "evals/review/run-case.test.mjs",
          "line": 207
        }
      ]
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "since e3356420: SKILL.md, README.md, archive-review.sh, qa.test.sh, two single-parent commits; against main the five files the body's Scope names; plan-scope Route: none needed; pr-title ok; harness-change lists four"
    },
    "tests_added": {
      "result": "fail",
      "reason": "the zip route, the ref-honouring stand-in and the 410 rule each have checks that fail without them (U1, M11, M10, M10b, X1, X5 killed); the refusal of an unreadable zip and the zip's order have none (X2, X3 survive): S1, S2"
    },
    "failing_first": {
      "result": "pass",
      "reason": "author's red run at e3356420 (15/22) in the verification comment; reproduced: e3356420's archive-review.sh fails 7 of the 32 focused checks, among them :783, :786, :789, :798"
    },
    "no_comments": {
      "result": "pass",
      "reason": "added # lines: the header archive-review.sh:11-14 and the existing stub comment qa.test.sh:565-567, edited to stay true; both true"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks git --log-opts=origin/main..HEAD: no leaks; no internal path, address or port in added lines, the body or the new comment"
    },
    "live_scenario": {
      "result": "pass",
      "reason": "head's archive-pr.sh on #99, #102, #104 into a scratch repository on gh 2.45: 9 saved, 92 run logs, 16,943,948 bytes, 4 empty all skipped runs; 27 of 27 S1 runs' zips download; queued and running runs answer 404 live"
    },
    "regression_case": {
      "result": "n/a",
      "reason": "not a fix-route pull request: plan-scope prints Route: none needed (no product path changed)"
    }
  }
}
```

Verdict: pass with conditions

