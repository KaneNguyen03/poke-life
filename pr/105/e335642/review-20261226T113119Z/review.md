# Review 6514116745 on #105

- Reviewed commit: `e33564202c36f9f32a1a628282c2a1fc6c442d44`
- Submitted: 2026-12-26T11:31:19Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/105#pullrequestreview-6514116745

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit e33564202c36f9f32a1a628282c2a1fc6c442d44, run in a scratch clone of that head (a fast-forward of `main` d4007533) on the agents' shared host.

**Verdict: fail.** Fault A is closed, and so are the parts of fault B the pull request names. But the host where the review-pr skill runs `archive-review.sh` has gh 2.45, and gh 2.45 prints no log at all (exit 0) for a run once GitHub serves that run's log zip job by job. At this head the script still saves every such run log empty and counts the review as kept for good. That is evidence lost and counted as kept, the costliest fault an archive can have, and it is the class of read that fault B says #105 closes.

Logs: [`pr/105/e335642/review-20261226T113011Z`](https://github.com/KaneNguyen03/poke-life/tree/7d3d397635d6022fe34ebe1e1e6bc785a04d6ca5/pr/105/e335642/review-20261226T113011Z) on `qa-logs`, saved with `main`'s `save-log.sh`; one file per item, the probe scripts and every run's output.

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Scope | `git diff --stat origin/main...HEAD` | The four files, +112 −21; no workflow or product file |
| Merge | `git merge-tree --write-tree origin/main HEAD` | `844f20c1`, equal to the head's tree |
| Guards | `plan-scope.mjs --pr 105`, `pr-title.mjs`, `harness-change.mjs`, `doc-links.test.mjs` + `doc-links.mjs --list`, `guards.test.mjs` | `Route: none needed`; title ok; 3 harness files listed; 15/15 and 242 links ok; 94/94 |
| CI on `e3356420` | `gh pr checks 105`, plus the job log of qa-scripts run 51884568879 | 25 pass, 3 skipping (CodeRabbit, publish, review-verdict); `qa scripts self-test: 394/394 passed` |
| A: real races | Two `archive-review.sh` processes at once against a scratch bare repository, 40 pairs with the same bytes and 40 with other bytes, using a stub gh whose `commits/qa-logs` and `contents?ref=` reads come from that repository | 80 of 80 folders held, each touched by one commit, both processes exit 0. Same bytes: 15 losers printed `nothing changed` after a lost push and then `url:`; 15 got `byte for byte`. Other bytes: 40 losers got `other content` (exit 1 from save-log), then `url:` |
| A: two `archive-pr.sh` at once | 16 pairs, each over one PR of 3 reviews | 32 of 32 summaries read `3 saved, 0 kept already, 0 withheld, 0 skipped`; 96 outcomes = 67 `saved:` + 29 `url:` lines; 48 of 48 folders held |
| A: every exit | A `save-log.sh` stand-in: exit 0 with `nothing changed` and no folder, the same with the second read failing, exit 1, exit 1 with the read failing, exit 1 with another review now in the folder, exit 0 with only this review's `review.md` there, and exits 2, 3, 5 and 124 | 1 → skipped; 2, 5, 124 passed through → skipped; 3 passed through → `withheld.txt`; the `review.md`-only folder → `1 saved` (N1) |
| B: run list and log reads | 21 probes with a stub gh: the list fails in five ways, prints some ids and then fails, prints nothing; 21, 999 and 1000 runs; `run view --json` fails for one run; the log read fails with a 410 (with and without a message, and on stderr line 2), 404, gh 2.107's `log not found: <job>`, 403, a run in progress, exit 1 with nothing on stderr, and `HTTP 410` in mid-line; and the log read exits 0 printing nothing | Each as the body says, with three additions. A failed `--json` ends the script with gh's own status and nothing saved, but no line of its own. 999 runs: saved, 999 logs, 305 s with the stub. An empty `--log` with exit 0 is saved as an empty log (B1) |
| gh on the qa-log runner | qa-log run 51876428735's job log (lines 16-19), and that image's readme | ubuntu-26.04 20261214.36; line 99: `GitHub CLI 2.107.0` |
| The 410 | `gh run view 30862477539 --repo cli/cli --log` (gh 2.45); gh 2.107.0 and go-gh v2.17.1 source | `failed to get run log: HTTP 410: Server Error (https://api.github.com/repos/cli/cli/actions/runs/30862477539/logs)`, exit 1; 2.107 builds the same first line (`view.go:344`, go-gh `HTTPError.Error()`) |
| Real repository, read only | Head's `archive-pr.sh` on #99, #102 and #104 into a scratch bare repository. A gh wrapper refused the tree, `commits/qa-logs` and `contents` reads; `TMPDIR` and the gh cache dirs were in scratch | `3 saved`, `4 saved` and `2 saved`, 0 skipped. **91 of 91 run logs empty.** Same files and the same runs as the real folders; 4 of the 9 real folders are short of logs (B1) |
| Mutants | A focused runner from the head's `qa.test.sh` (the 10 new checks and their setup), paced; table below | Head 11/11; `main`'s scripts 2/11 (9 of the 10 new checks red, the 410 one green); the author's 8 killed; mine: M9 killed, M10 and M11 survived |
| Steady | Ten whole runs of `qa.test.sh`, `nice -n 10`, one at a time, each started at a 1-minute load of 10 or less or after 6 minutes | 9 of 10 green at 394/394; run 1 (07:39 UTC, load 9.02 at start) 393/394, the run-case S1 signal case (N8). 465 to 1714 s; loads at start 3.08 to 18.64 |
| Secrets, comments | `gitleaks git . --log-opts=origin/main..HEAD`; `git diff origin/main...HEAD \| grep -E '^\+.*(//\|/\*\|#)'` | 2 commits, no leaks, no tracked `.env`; the only added comments are header lines (`archive-pr.sh:14-16`, `archive-review.sh:11-14`) |

| Version | Change | Result |
| --- | --- | --- |
| M1 (author) | `archive-pr.sh:35` as on `main` | killed by `qa.test.sh:747` |
| M2a (author) | no second `archived` call | killed by `:739` and `:742` |
| M2b (author) | any exit 0 trusted | killed by `:739` and `:745` |
| M3 (author) | a failed list ignored | killed by `:751` |
| M4 (author) | no `--limit 1000` | killed by `:754` and `:756` |
| M5 (author) | no 1000 guard | killed by `:756` |
| M6a (author) | a 410 read as a failure | killed by `:759` |
| M6b (author) | every failure read as expired | killed by `:761` and `:763` |
| M9 | the second look made before the save, not after it | killed by `:739` and `:742` |
| M10 | `grep -q 'HTTP 410'` anywhere in the error text | **survived**, 11/11 (N4) |
| M11 | the second look reuses the tip the first look read | **survived**, 11/11 (S2) |

## Blockers

**B1. On gh 2.45, `archive-review.sh` saves a run whose log it could not read as an empty log, and the review is kept for good.** `scripts/qa/archive-review.sh:62`-`:67`.

- The script now trusts gh's exit status alone. gh 2.45 prints only step files named `<job>/<n>_<step>.txt` from the zip, and it skips any step without one in silence (`attachRunLog`/`displayRunLog` in its `view.go`, 487-560). GitHub now serves each run's zip job by job instead: `0_qa-scripts.txt` and `qa-scripts/system.txt`. Then gh 2.45 prints nothing and exits 0.
  - qa-scripts run 51872894239 (7d41e9f): a zip fetched fresh today holds only `0_qa-scripts.txt` (54,248 bytes) and `qa-scripts/system.txt`. `gh run view 51872894239 --log`, with gh's cache in scratch: exit 0, **0 lines**. The zip that gh had cached in the host's shared temp folder (`$TMPDIR/gh-cli-cache`; gh 2.45 does not use `XDG_CACHE_HOME` for it) at 01:15 holds step files too (`qa-scripts/1_Set up job.txt` and 7 more), and from it gh gives 579 lines. GitHub changes a run's layout some time after it ends.
  - The same holds for 51839929286, 51884568879 (this head's own qa-scripts run) and 51661854609: exit 0, 0 lines.
- Head's `archive-pr.sh` on #99, #102 and #104, read only, saving to a scratch bare repository: `3 saved`, `4 saved` and `2 saved`, 0 skipped. In all 9 folders, all 91 `run-<id>.log` files are 0 bytes, and every save printed `saved:`. Each would be `kept already` from then on.
- The real `qa-logs` shows the same loss. The 9 real folders were all saved by hand from the same host. In 224ef89, 388ed05 and ad8f6fd 9 of 10 logs are empty, and in c3e9aba 8 of 9. In 224ef89 the empty ones are all 8 pull_request runs that ended `success`; the review was posted more than two hours after them.
- Across the whole branch: 719 of the 1,632 archived `run-<id>.log` files are empty. Each folder's `ci-runs.txt` says 629 of them are runs that ended `success` or `failure`, in 89 review folders: CI 81, qa-scripts 77, planted-defects 75 and more.
- gh 2.107 on the qa-log runner reads the job files (`jobLogFilenameRegexp` in its `logs.go`). But the job never rebuilds a review that has already been kept.
- These sentences are not true at this head on that host:
  - `archive-review.sh:11-12`, "or when a run's log cannot be read, it saves nothing and exits 1";
  - `docs/quality/README.md:38-39`, the same;
  - the body's "Every archive now holds every run of its commit (up to 999)";
  - review-pr `SKILL.md:201`, "keeps ... the full CI logs".

  The true words today: "when `gh run view --log` fails, it saves nothing and exits 1; a log that gh prints as empty is saved empty (gh 2.45 prints nothing for a run whose zip GitHub serves job by job)". I tried them against the item-4 runs and the four `gh run view --log` calls above.
- The body's verification "7 saved, each with every run of its commit (9 to 12)" counts files (`real/run-log-counts.txt`), not their bytes. With gh's cache in the shared temp folder, whether a log came out at all depended on what another session had cached.
- Fix: do not depend on gh's parsing of the zip. One way: fetch `repos/<o>/<r>/actions/runs/<id>/logs` with `gh api`, and write its text files out in the zip's order with `unzip -p` or Python's `zipfile`. Another: refuse (exit 1) a run whose `--log` printed nothing while its `--json` jobs include one that is not `skipped` and has steps. Add a check whose run-view stub exits 0 with no output for a run that has such a job. The zip route also closes S1: the zip of 51661854609 downloads (7,693 bytes, exit 0).

## Should fix

**S1. On the qa-log runner (gh 2.107), a cancelled run with a job that never started fails the log read for good.** `scripts/qa/archive-review.sh:63`-`:64`.

- In gh 2.107, a job that is not `skipped`, has no steps and has no file in the zip is fetched from `actions/jobs/<id>/logs` (`populateLogSegments`, `logs.go:93-155`). There a 404 becomes `log not found: <job id>` (`logs.go:53-54`), without the `failed to get run log` prefix.
- pr-guards run 51661854609 on 0461caf is such a run. Its jobs harness-change and plan-scope are `cancelled` with 0 steps, and its zip has files for the other three jobs only. `gh api repos/KaneNguyen03/poke-life/actions/jobs/159692814938/logs` gives `gh: HTTP 404` with a `BlobNotFound` body.
- So at every merge the job prints `archive-review: the log of run 51661854609 could not be read (log not found: 159692814938); nothing was saved`. It skips the review and warns again at the next merge, for good. My stub run of that text gives exit 1 and nothing saved. On `main` the same run is written as `log expired`.
- 27 of the repository's 52 cancelled runs are like this, all pr-guards, on commits that carry QA reviews of #19, #44, #52, #62, #67, #74, #79, #80, #81, #85, #86, #89, #91, #93, #98 and #101.
- Today a hand run from the shared host (gh 2.45) gets past them, but only with the empty logs of B1. The body's Left names only logs deleted by hand, and neither the README nor the warning says what a person should do.
- A log deleted by hand goes the same way if GitHub answers 404 for it. Both gh versions turn that into `failed to get run log: log not found` (2.45 `view.go:419`, 2.107 `view.go:498`), and the job prints `... could not be read (failed to get run log: log not found); nothing was saved` at every merge. Today a person's only way out is to build and save that folder by hand.
- Fix: the zip route of B1 removes this case. If that route is not taken, add this case to Left and to the README, with the step a person takes.
- Cost per merge: about 12 requests and an 8 KB zip on 0461caf, where the bad run is first in the list. Where it comes last, about 55-65 requests and every zip.

**S2. No check pins that the second look reads `qa-logs` at its new tip.** `scripts/qa/qa.test.sh:574`.

- The stub gh drops the query (`${path%%\?*}`), so `contents/...?ref=<tip>` answers at any tip.
- M11 makes `archived` reuse the tip from the first look, and the suite stays at 11/11.
- With a stub that answers only at the ref asked, M11 turns 3 of 12 race losers into exit 1 with `qa-logs does not show it holding this review`, though the folder is there. `archive-pr.sh` would count those as skipped: a wrong count, mended at the next merge.
- The head, in the same harness, gave `url:` and exit 0 for all 15 such losers.
- Fix: let the stub serve `contents` only at the ref its fixture belongs to, or keep one fixture per ref, so that M11 fails `:739`.

## Notes

- **N1.** The second look, like the first, counts any folder whose `review.md` opens with this review's line, whatever else it holds (`archive-review.sh:29`). Stand-in: a folder holding only this review's `review.md` → `url:`, `archive-pr: 1 saved`. CodeRabbit's second architecture finding says the same. Left: a folder written short by an older script, or by a racing writer, is taken as kept.
- **N2.** CodeRabbit's inline comment holds (`archive-review.sh:69`). With a stand-in `tee` that exits 1 and `save-log.sh` exiting 3, `archive-review.sh` exits 1, and `archive-pr.sh` prints `skipped (exit 1)` instead of withholding the review. The next run where `tee` works withholds it. Its proposed diff (redirect to the file, then `cat` it) keeps the status.
- **N3. What the new error line can expose.** `archive-review.sh:64` copies gh's first stderr line. In the job it reaches only archive-pr's `::warning::` line, cut at 300 characters (`archive-pr.sh:53`), and never `withheld.txt`. From gh 2.107 and go-gh source, an error status (not 404) from the storage that the logs endpoint redirects to, or a network error during that download, prints the redirected URL with its signed query. That is a short-lived read link to a log of this public repository; it is no token and nothing of a private repository. The text before the URL runs to about 90-220 characters, so the cut usually falls before the query. Not seen live.
- **N4.** M10 survives. The anchored and unanchored patterns agree on every message that gh 2.45 and 2.107 build for this call, from their source; the anchor is not pinned.
- **N5.** CodeRabbit's first architecture finding, as a limit for Left: nothing bounds the time one review may take in the qa-log job (15 minutes for the archive step, `qa-log.mjs` and the saves), and a review that fails for good is read again, up to its bad run, at every merge. The 17 reviewed commits of #95 to #104 hold 9 to 12 runs, so the longer list adds nothing measurable today. Each built review took 79 to 107 s on the shared host at a 1-minute load of 12 to 19.
- **N6.** Step 7 of review-pr runs `archive-review.sh` right after the review is posted. The review's own review-verdict run takes 13 to 36 s (the last 15 runs), and while it is in progress the head exits 1 and saves nothing. The body names runs in progress; the skill does not say to wait.
- **N7.** `docs/quality/README.md:38`: "when ... a run's details ... cannot be read ... it ends with exit 1". A failed `run view --json` ends the script with gh's own status under `set -e`: exit 1 in my stub run, an HTTP error. True words: "it ends with exit 1, or with gh's own status when a run's details cannot be read".
- **N8. Steady.** Run 1 of my ten (07:39 UTC; load 9.02 at start and 19.49 at the end, while my item-4 probes ran) failed one check: `run-case.sh tests with a stub session (run-case: 5/6 passed)`, its `S1: a signal during the session ...`, `the stub session never ended`. The other nine passed 394/394. `evals/review/run-case.test.mjs` copies none of the four files. Its S1 signal case sends SIGTERM 2,000 ms after it spawns `run-case.sh` (`run-case.test.mjs:207-210`). `run-case.sh` traps TERM (`:25`) and runs the trap after its current command, so when its setup (clone, checkouts, `gc --prune=now`, push; `:27-45`) takes longer than 2 s, the stub session never starts and the 15 s wait for its end mark is futile. An instrumented copy: at load 17.50 `spawnSync` returned in 2,141 ms with `started false` and the check failed; at 14.31 and 8.96 it returned in 5,455 and 6,204 ms with `started true` and passed. A fix can send the signal once `<mark>.started` exists, not at a fixed 2 s.
- **N9.** A real archive short of runs: `pr/69/49e8558/review-20261219T090755Z` holds 20 of its commit's 22 runs. The two missing are CI 50467212776 and qa-scripts 50467212814; the default `--limit` of 20 was filled by 14 review-verdict runs. Left names archives already on `qa-logs` without their logs; these figures size that.
- **CodeRabbit** reviewed `e3356420` (review 6513178754): the time budget is N5 (a limit; not caused by this pull request in practice), the header-only trust is N1 (it was already true of the first look), and `tee` is N2 (holds, but needs `tee` to fail). Its pre-merge check passed.

## Not verified

- gh 2.107 itself was not run: no install on the host. S1 rests on its source and on the API's 404 for the job log.
- What GitHub answers for a log deleted by hand (no delete), and a storage error's message live (N3).
- When exactly GitHub moves a run's zip from step files to job files: 7d41e9f's runs, which ended at about 00:46, had step files at 01:15 and job files by 07:5x.
- Whether the author's 7 forced saves held any log bytes: their scratch repository is gone.

```json
{
  "verdict": "fail",
  "commit": "e33564202c36f9f32a1a628282c2a1fc6c442d44",
  "findings": [
    {
      "id": "B1",
      "severity": "blocker",
      "title": "On gh 2.45 archive-review.sh saves a run log it could not read as an empty file, and the review is kept for good",
      "evidence": [
        {
          "file": "scripts/qa/archive-review.sh",
          "line": 62
        },
        {
          "link": "https://github.com/KaneNguyen03/poke-life/tree/7d3d397635d6022fe34ebe1e1e6bc785a04d6ca5/pr/105/e335642/review-20261226T113011Z"
        }
      ]
    },
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "On gh 2.107 a cancelled run with a job that never started fails the log read at every merge, for good",
      "evidence": [
        {
          "file": "scripts/qa/archive-review.sh",
          "line": 63
        }
      ]
    },
    {
      "id": "S2",
      "severity": "should-fix",
      "title": "No check pins that the second look reads qa-logs at its new tip; M11 survives",
      "evidence": [
        {
          "file": "scripts/qa/qa.test.sh",
          "line": 574
        }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "The second look counts any folder whose review.md opens with this review's line, whatever else it holds",
      "evidence": [
        {
          "file": "scripts/qa/archive-review.sh",
          "line": 29
        }
      ]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "A failing tee turns save-log.sh's exit 3 into exit 1 (CodeRabbit inline)",
      "evidence": [
        {
          "file": "scripts/qa/archive-review.sh",
          "line": 69
        }
      ]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "The new error line copies gh's first stderr line, which can hold a short-lived signed storage URL",
      "evidence": [
        {
          "file": "scripts/qa/archive-review.sh",
          "line": 64
        }
      ]
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "M10 (HTTP 410 matched anywhere) survives; the anchor is not pinned",
      "evidence": [
        {
          "file": "scripts/qa/archive-review.sh",
          "line": 63
        }
      ]
    },
    {
      "id": "N5",
      "severity": "note",
      "title": "Limit: nothing bounds one review's time in the qa-log job, and a review that fails for good is read again at every merge",
      "evidence": [
        {
          "file": ".github/workflows/qa-log.yml",
          "line": 21
        }
      ]
    },
    {
      "id": "N6",
      "severity": "note",
      "title": "Step 7 of review-pr archives right after posting, while the review's own review-verdict run (13-36 s) is in progress: exit 1",
      "evidence": [
        {
          "file": ".claude/skills/review-pr/SKILL.md",
          "line": 197
        }
      ]
    },
    {
      "id": "N7",
      "severity": "note",
      "title": "README: a failed run details read ends with gh's own status, not always exit 1",
      "evidence": [
        {
          "file": "docs/quality/README.md",
          "line": 38
        }
      ]
    },
    {
      "id": "N8",
      "severity": "note",
      "title": "Steady: run-case.test.mjs S1 signal case signals at a fixed 2 s, before run-case.sh's setup ends under load",
      "evidence": [
        {
          "file": "evals/review/run-case.test.mjs",
          "line": 207
        }
      ]
    },
    {
      "id": "N9",
      "severity": "note",
      "title": "A real archive short of runs: pr/69/49e8558 holds 20 of 22 runs, without its CI and qa-scripts runs",
      "evidence": [
        {
          "file": "scripts/qa/archive-review.sh",
          "line": 56
        }
      ]
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "four files (archive-pr.sh, archive-review.sh, qa.test.sh, docs/quality/README.md), no workflow or product file; plan-scope: Route: none needed; pr-title ok; harness-change lists the three scripts; doc-links 15/15; guards 94/94"
    },
    "tests_added": {
      "result": "pass",
      "reason": "ten checks, qa.test.sh:739-763, one per changed behaviour; the author's eight undone versions and my M9 each fail one; M10 and M11 survive (N4, S2)"
    },
    "failing_first": {
      "result": "pass",
      "reason": "author's red/new-checks-on-main.txt; reproduced: the focused runner on main's scripts gives 2/11, 9 of the 10 new checks red, the 410 one green as the body says"
    },
    "no_comments": {
      "result": "pass",
      "reason": "the added # lines are header comments of archive-pr.sh:14-16 and archive-review.sh:11-14; the rest are strings and heredocs in qa.test.sh"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks git --log-opts=origin/main..HEAD: 2 commits, no leaks; no tracked .env; no internal path, address or port in added lines, the body or the evidence comment"
    },
    "live_scenario": {
      "result": "fail",
      "reason": "items 2-4 run by me: races and exit statuses as the body says; B probes as the body says; but on the real repository head's archive-pr.sh saved 9 reviews of #99, #102 and #104 with 91 of 91 run logs empty (B1)"
    },
    "regression_case": {
      "result": "n/a",
      "reason": "not a fix-route pull request: plan-scope prints Route: none needed (no product path changed)"
    }
  }
}
```

Verdict: fail

