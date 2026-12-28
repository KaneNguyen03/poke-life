# Review 6531603075 on #108

- Reviewed commit: `72fdc1d912c467aea4161325c968e5e00e9e8011`
- Submitted: 2026-12-28T14:12:33Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/108#pullrequestreview-6531603075

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit 72fdc1d912c467aea4161325c968e5e00e9e8011, run in a scratch clone on codebox (the head merged with `main` 913215a4; the merge tree equals the head's, `fa443e53`).

Pass with conditions: nothing I tried changed a file the rebuild must not change, filed wrong bytes, skipped a scan or a mask, or changed what `archive-review.sh` and `save-log.sh` do today, but three guards that the script names (a run on another commit, a run not completed, more than 100 runs) have no check, and their wrong changes survive the whole suite.

Logs: https://github.com/KaneNguyen03/poke-life/tree/d0ea433bc1af054f8aff8cab104572a2de4d27e6/pr/108/72fdc1d/review-20261228T141102Z

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Scope | `git log`, `git diff --stat origin/main...72fdc1d` | 6 files, +512 −25; `bb64272`, `06b6c78`, `29e9d49` one parent each; `72fdc1d` GitHub's merge of `913215a4` (brings only `evals/review/run-case.test.mjs`) |
| Guards | `plan-scope.mjs --pr 108`; `pr-title.mjs`; `harness-change.mjs`; `node --test scripts/guards/*.test.mjs` | `Route: none needed`, exit 0; title ok; 5 harness files listed (all `scripts/qa/`); 14/14 pass |
| CI on `72fdc1d9` | `gh pr checks 108` | 25 jobs pass (agent-guard, api, audit, build, defect-register, deploy-script, docs-links, e2e, guards-selftest, harness-change, image, lint, migrate-diff, plan-scope, planted-defects, planted-defects-db, planted-defects-e2e, planted-defects-v1, planted-runner-selftest, pr-title, qa-scripts, review-scorer-selftest, secret-scan, typecheck, unit); `publish` skipped; CodeRabbit pending. `qa-scripts` run 52280948246: `438/438 passed` |
| Old checks unchanged | the 400 non-rebuild lines of `qa-scripts` on `72fdc1d` against `main`'s run 52220082692 | same 400 lines, same order; `qa.test.sh` diff removes no line |
| Count | `git ls-tree -r -l qa-logs -- pr` on a clone of `qa-logs` (tip `e2e371d8`) | 1,673 run logs in review folders, 730 of 0 bytes in 124 folders; 719 in 122 folders named before `20261226T113119Z` |
| `archive-review.sh`, `main` against head | both on one stand-in `gh`, 9 answers (two runs with NUL, `scope=` and bad UTF-8; 410 with and without a message; zip cut short; 404; 502; empty zip; zip of folders only; no runs) | same requests, same saved tree, same exit and same lines in all 9, but the cut zip's Python traceback line (`line 3` against `line 7`, N5) |
| `save-log.sh` with `QA_LOGS_FILL` | unset, empty, `x`, `pr/7/abcdef0` on a normal save | unset and empty save as `main`; set, exit 2 and nothing saved |
| Live rebuild, 15 folders | `QA_LOGS_REMOTE=<scratch bare copy> rebuild-run-logs.sh <folders>`, 4 runs | 37 filled (all 15 folders' counts and bytes equal the author's table), 12 never had a log (11 skipped, 1 cancelled with 0 steps in each job), 1 failed (`pr/76/4153e81`, attempt 2 started 21:37:41 after the save); 72 requests |
| Against the clone taken before | `git diff --raw`, `merge-base --is-ancestor`, `rev-list` | 14 commits, 0 merges, each one folder; 37 M, all `run-<id>.log` of 0 bytes before, modes unchanged; 14 A, all `review-<UTC>.rebuild-<UTC>.md` beside a folder; nothing removed or renamed |
| Second pass over the 15 | same command | 3 requests, no commit, `12 recorded already`, the failed folder asked again |
| Bytes, another route | 4 filled logs (runs 46262918238, 51884568889, 47196867298, 50499053925): a fresh zip read by `main`'s `archive-review.sh` code, and each job against `actions/jobs/<id>/logs` | 4 of 4 byte for byte; 19 of 19 jobs equal to a top-level file of the zip |
| Stand-in `gh` | 404, 410, 502, empty zip, zip of folders only, zip of one empty file, attempt 3 started before the save, a run `in_progress`, a run on another commit, a run not listed, 101 runs, a plain 403 | only the zip with files and attempt 3 filled; 410 expired and not asked again; 404, 502 failed and asked again (404 filled on the next run); others failed with why, never fetched; 101 runs: the folder failed after 1 list, no fetch; plain 403: failed, no wait |
| Odd folders | no `review.md`; a `review.md` naming another commit; a `live-` folder; `run-<id>.log` that is a folder; `run-abc.log`; a path with `..`; a trailing `/`; a 0-byte log of mode 100755 | failed with no request, or not taken, or exit 2; the 100755 log filled and kept 100755 |
| Killed | between fetch and save (in `keep_log`), in `pre-receive`, in `post-receive` | tip unchanged, unchanged, moved with the whole folder; each rerun finished (5, 5, 0 requests) |
| Race | another save lands first: another folder; the same run log with other bytes | retry saved on the new tip; refused, `is not an empty run log`, other bytes kept |
| Full suite at the head | `nice -n 10 bash scripts/qa/qa.test.sh`, paced | 3 runs, all `438/438`: 11:21 UTC load 22.88 (after 6 min waiting), 2418 s; 12:51 load 13.21, 1881 s; 13:29 load 16.13, 2467 s |
| Secrets, comments, merge | `gitleaks git . --log-opts=origin/main..72fdc1d`; added `#` lines; `git merge-tree` | no leaks in 3 commits, no `.env` tracked; only the script headers; tree `fa443e53` both |

### Wrong changes (19, each alone, the 38 new checks run with the suite's preamble)

| Mutant | Wrong change | New checks red |
| --- | --- | ---: |
| m01 | `run-log.sh:35`: a 404 read as expired | 0 (caught by the old check `qa.test.sh:776`, archive-review on a 404) |
| m02 | `rebuild:193`: a run re-run once after the save is filled | 4 |
| m03 | `rebuild:192`: no `head_sha` check | **0, survives the suite** |
| m04 | `rebuild:192`: no `completed` check | **0, survives the suite** |
| m05 | `rebuild:182`: a list of up to 1000 runs taken as one page | **0, survives the suite** |
| m06 | `rebuild:81`: floor `-le` to `-lt` | 1 |
| m07 | `save-log:274`: a fill accepts a run log that is a link | 0, survives |
| m08 | `save-log:298`: no pre-push `differs` check | 0 (caught by the old checks `qa.test.sh:469-471`) |
| m09 | `save-log:324`: a fill that loses a race removes the folder | 0, survives |
| m10 | `run-log.sh:16`: no NUL strip | 16 |
| m11 | `rebuild:92`: any 403 taken as a rate limit | 0, survives |
| m12 | `rebuild:193`: re-run time compared the wrong way | 6 |
| m13 | `save-log:274`: a run log with the same bytes refused | 0, survives |
| m14 | `rebuild:169`: the latest commit of `review.md` as its save time | 0, survives |
| m15 | `rebuild:92`: a 429 not taken as a rate limit | 1 |
| m16 | `rebuild:181`: a listed folder does not reset the failure streak | 0, survives |
| m17 | `rebuild:229`: a refusal withholds run logs even when another file was flagged | 0, survives |
| m18 | `rebuild:141`: the record named `.txt` | 22 |
| m19 | `rebuild:150`: logs under 30 bytes taken as empty | 5 |

Of the ten that survive, m03, m04 and m05 are S1. The other seven fail safe (N1). No new check rests on a clock: the stand-in `sleep` records its argument, and the one wait the checks time is only a range around a reset 100 s away (`qa.test.sh:918`).

## Blockers

None.

## Should fix

**S1. Three guards of `rebuild-run-logs.sh` have no check.** The header (`scripts/qa/rebuild-run-logs.sh:13-14`) and the body say a run that is not on the reviewed commit or not completed is not filled, and the author's account says more than 100 runs fail the folder. The code does it (`rebuild-run-logs.sh:182`, `:192`), and my stand-in shows it: run 207 on another commit and run 206 `in_progress` are `failed`, never fetched; 101 runs fail the folder after one list. But no check holds it: m03 (drop `[ "$head" != "$sha" ]`), m04 (drop `[ "$status" != completed ]`) and m05 (`.total_count <= 1000`) each leave all 438 checks green, since the stand-in's `runs()` writes every run `completed` on the folder's commit (`qa.test.sh:830`) and no case lists more than 100. Close it: three stand-in cases in `qa.test.sh` (a listed run on another `head_sha`, a run not `completed`, `total_count` 101), each red under the matching mutant.

## Notes

**N1. Seven more wrong changes survive, and each fails safe** (`scripts/qa/save-log.sh:274`, `:324`; `scripts/qa/rebuild-run-logs.sh:92`, `:169`, `:181`, `:229`). m07 and m09 are stopped by the pre-push tree check (exit 3); m13 only refuses an idempotent re-save; m11 adds one 60 s wait and one retry; m14 cannot differ while each `review.md` has one commit; m16 stops a run sooner; m17 still saves nothing that is flagged. Close it, if wanted: a check for m07 (a run log that is a link) and m11 (a plain 403 fails without a wait).

**N2. A sentence of `docs/quality/README.md` reads wrong** (`docs/quality/README.md:54`): "An empty run log saved since then is a run whose log zip holds no file (a skipped run), and is right." The nearest "then" is the first review of #105 (26 Dec 11:31 UTC). Since then `pr/105/e335642/review-20261226T113119Z` was saved by the old script with 10 empty logs, 9 of which I filled. Close it: "since `f57034a8`".

**N3. The docs' way to find rebuilt folders also lists the author's evidence** (`docs/quality/README.md:73`): `git ls-tree -r --name-only qa-logs | grep '\.rebuild-'` prints today 123 files under `pr/108/bb64272/build-20261228T092619Z/records/`, none of them a record of a rebuilt folder. Close it: `grep -E '^pr/[0-9]+/[0-9a-f]{7}/review-[0-9TZ]+\.rebuild-'`.

**N4. Two figures of the body do not agree with each other.** "About 1.5 min per folder" for 123 saves is about 3 h, against "About 1.5 h" in Blast Radius; the author's pass took 94 min, my 14 saves took 75 to 125 s each at a load of 16 to 27. "About 990 GitHub requests" counts 63 invocations; one `--all` asks about 124 lists + 729 logs + 43 allowance reads + 1, about 897 (my 15 folders cost 72, as that count predicts). Both are on the safe side. Close it: "1.5 to 3 h, about 900 requests".

**N5. The only difference I found between the head's `archive-review.sh` and `main`'s** is the line number in Python's traceback on a zip cut short (`scripts/qa/run-log.sh:20`): `File "<string>", line 7` against `line 3`, on stderr before the same `archive-review: the log zip of run 101 could not be read; nothing was saved`, the same exit 1 and the same requests. No change needed.

**N6. Limit: a killed run leaves its temp folder** (`scripts/qa/rebuild-run-logs.sh:48-49`). The EXIT trap does not run on SIGKILL; my K1 probe left one folder (a bare clone of `qa-logs`, 46 MB, and a save's checkout of about 440 MB when killed in a save). Left: no cleanup after SIGKILL.

**N7. Limit: a run re-run after its folder was saved stays empty** (`scripts/qa/rebuild-run-logs.sh:193`): `pr/76/4153e81`, run 50539844264. Every `--all` asks its list again (1 request) and exits 1. Left: reading `actions/runs/<id>/attempts/<n>/logs`.

**N8. Limit: a log that holds the value of a token from the environment** (`scripts/qa/rebuild-run-logs.sh:228-229`): `save-log.sh` exits 3 without a `File:` line, so the whole folder is not saved and is asked again on every run (CodeRabbit's inline comment). Nothing is published. Left: naming the file in that refusal.

**N9. `--all` also takes folders saved since #105.** Today's `archive-review.sh` saves a skipped run's log as 0 bytes, rightly; `--all` asks it once and commits a `never had a log` record (`pr/105/a6258c1` in my sample). The real run makes one more commit for each such folder saved before it.

**N10. CodeRabbit reviewed this head** (review 6529644275). Its architecture finding on the destination: the rebuild reads `KaneNguyen03/poke-life` (`rebuild-run-logs.sh:34`) while `save-log.sh` pushes to the checkout's `origin` (`save-log.sh:129`); valid, a Note, and checked before the real run below. Two rebuilds at once can add a record contradicting a fill: valid, a limit (run one at a time). Line 81 lets 2,001 left become 2,000, one below the header's "2000 or fewer": valid, a nit. Line 229 is N8. Its "Technical Debt Is Declared" check failed: the one-page limit of 100 runs is not named in the body; a Note.

**N11. The summary's "lowest" allowance mixes two counters.** A response's `x-ratelimit-remaining` read 4,973 while `GET /rate_limit` read 4,983 a second later; the floor takes the lower, so it errs on the safe side.

## Items 1 to 14

1. Scope: six files, three author commits with one parent, GitHub's merge as described; guards pass; `harness-change` lists the five `scripts/qa/` files.
2. Normal saves: the same on 9 stand-in answers but N5; old check lines unchanged; only `QA_LOGS_FILL` set to a value switches the mode, and then a normal save stops with exit 2.
3. Evidence: none changed. Odd names, links, folders, `..`, non-review folders, fixed-script folders, a lost race, and kills at three points all left every other byte as it was; history only grew.
4. Wrong bytes: none filed. A zip of another run could be filed (nothing in a zip names its run), as `main`'s `archive-review.sh` would file it today.
5. Kinds: 410 expired, a zip with no file never had a log, anything else failed; an expired log is asked once and never again; a cancelled run whose jobs have 0 steps (47196867109) is rightly never had a log.
6. Private: every fill goes through `keep_log` and `save-log.sh`'s scan under its `run-<id>.log` name; the checks `rebuild E3` show the mask and a withheld log (stays empty, record names the rule, other logs saved); m10 and m18 turn them red.
7. Stopped: whole or untouched at each kill; reruns cost 5, 5 and 0 requests; second pass 3 requests, no commit.
8. Requests: 72 for 15 folders, one at a time, 1 s apart; rate-limit waits as the checks show; nothing side by side. I could not read the author's report of the four places, so I compared with GitHub's pages myself: one wait and one retry, then a stop, where the pages allow growing retries; a 1 s pause for every request where they ask it for writes; at most 60 a minute against 900 points; no request after a stop. Each is on the safe side.
9. Record: one file beside each folder, found from the folder's parent or `git log` of a filled log; `archive-pr.sh` (exact `grep -qx`), `qa-log.mjs` (`[a-z]+-[0-9TZ]+$`), `archive-review.sh`, `save-log.sh` and the docs links are not thrown by it. I would confirm the place: it is the only one that adds nothing inside a folder and lands with the fills in one commit.
10. Checks: 19 wrong changes, 7 red by new checks, 2 by old ones, 10 survive (S1, N1); no new check rests on a clock.
11. Steady: 3 runs, all `438/438`: 11:21 UTC load 22.88 (after 6 min waiting), 2418 s; 12:51 load 13.21, 1881 s; 13:29 load 16.13, 2467 s; no check failed, the 4 s race check included.
12. Sentences: 730 in 124 and 1,673 confirmed; 719 in 122 confirmed; filled counts and bytes of 15 folders equal the author's; CI 437/438 at `bb64272` confirmed; N2, N3, N4.
13. Real run: below.
14. Hygiene: only script headers added; body 24 lines, headings in order; nothing internal in the added lines or the evidence; CodeRabbit classed in N10.

## The real run

`scripts/qa/rebuild-run-logs.sh --all`, from a checkout of `main` after the merge, writes about 123 commits to `qa-logs` (one per folder, plus one per folder saved since with a skipped run, N9), about 641 fills and 123 records; it asks about 900 requests and takes 1.5 to 3 h (N4). Stopped, the folder it was in is untouched and a rerun goes on from there. Before it: check `git remote get-url origin` names `KaneNguyen03/poke-life` (N10) and that none of `GITHUB_REPOSITORY`, `QA_LOGS_REMOTE`, `QA_LOGS_FILL` is set; check the allowance is above 3,000 and 2 GB are free under the temp folder (N6); run one rebuild at a time. Expect exit 1 for `pr/76/4153e81` (N7).

## Not verified

- The four places the author's report names: the report is not in the body, the comment or the saved logs (item 8 gives my own comparison).
- A real 410, 403 or 429 from GitHub: no log is older than 90 days yet and I sent nothing to provoke a limit; all three were tried with the stand-in only.
- The remaining 109 folders live: the brief limits the sample to 15.

```json
{
  "verdict": "pass with conditions",
  "commit": "72fdc1d912c467aea4161325c968e5e00e9e8011",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "the head_sha, completed and 100-run guards of rebuild-run-logs.sh have no check (m03, m04, m05 survive)",
      "evidence": [
        {
          "file": "scripts/qa/rebuild-run-logs.sh",
          "line": 192
        },
        {
          "file": "scripts/qa/rebuild-run-logs.sh",
          "line": 182
        },
        {
          "file": "scripts/qa/qa.test.sh",
          "line": 830
        }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "seven more wrong changes survive, each failing safe",
      "evidence": [
        {
          "file": "scripts/qa/save-log.sh",
          "line": 274
        }
      ]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "docs: 'An empty run log saved since then ... is right' is not true of pr/105/e335642",
      "evidence": [
        {
          "file": "docs/quality/README.md",
          "line": 54
        }
      ]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "docs: the grep for rebuilt folders also lists the author's 123 evidence records",
      "evidence": [
        {
          "file": "docs/quality/README.md",
          "line": 73
        }
      ]
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "body: 1.5 min per folder against 1.5 h; 990 requests against about 900 for one pass",
      "evidence": []
    },
    {
      "id": "N5",
      "severity": "note",
      "title": "the only A/B difference: the cut zip's Python traceback line number",
      "evidence": [
        {
          "file": "scripts/qa/run-log.sh",
          "line": 20
        }
      ]
    },
    {
      "id": "N6",
      "severity": "note",
      "title": "limit: SIGKILL leaves the run's temp folder",
      "evidence": [
        {
          "file": "scripts/qa/rebuild-run-logs.sh",
          "line": 49
        }
      ]
    },
    {
      "id": "N7",
      "severity": "note",
      "title": "limit: a run re-run after the save stays empty and every --all exits 1",
      "evidence": [
        {
          "file": "scripts/qa/rebuild-run-logs.sh",
          "line": 193
        }
      ]
    },
    {
      "id": "N8",
      "severity": "note",
      "title": "limit: a token-value refusal leaves the folder unsaved and asked again",
      "evidence": [
        {
          "file": "scripts/qa/rebuild-run-logs.sh",
          "line": 229
        }
      ]
    },
    {
      "id": "N9",
      "severity": "note",
      "title": "--all also records folders saved since #105 with a skipped run",
      "evidence": [
        {
          "file": "scripts/qa/rebuild-run-logs.sh",
          "line": 58
        }
      ]
    },
    {
      "id": "N10",
      "severity": "note",
      "title": "CodeRabbit's findings classed",
      "evidence": [
        {
          "file": "scripts/qa/rebuild-run-logs.sh",
          "line": 34
        }
      ]
    },
    {
      "id": "N11",
      "severity": "note",
      "title": "the lowest allowance mixes two counters, on the safe side",
      "evidence": [
        {
          "file": "scripts/qa/rebuild-run-logs.sh",
          "line": 103
        }
      ]
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "6 files under scripts/qa/ and docs/quality/; plan-scope Route: none needed, exit 0; harness label"
    },
    "tests_added": {
      "result": "fail",
      "reason": "38 new checks, but three guards have none (S1)"
    },
    "failing_first": {
      "result": "pass",
      "reason": "the author's check-mutants.md shows each new check red under a wrong change; 7 of my 19 turn new checks red"
    },
    "no_comments": {
      "result": "pass",
      "reason": "only the script header comments are added"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks on origin/main..72fdc1d: no leaks; no .env tracked"
    },
    "live_scenario": {
      "result": "pass",
      "reason": "items 3 to 8 run: 15 live folders into a scratch copy, stand-in gh, kills, races, A/B"
    },
    "regression_case": {
      "result": "n/a",
      "reason": "not a fix pull request: plan-scope prints Route: none needed"
    }
  }
}
```

Verdict: pass with conditions

