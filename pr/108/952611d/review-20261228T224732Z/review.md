# Review 6537498031 on #108

- Reviewed commit: `952611d4dd4bc1f9ecde8fb89b05d8a3fdcc363f`
- Submitted: 2026-12-28T22:47:32Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/108#pullrequestreview-6537498031

Independent QA review (confirmation) by a Claude Opus 5.5 agent working for Kane, of commit 952611d4dd4bc1f9ecde8fb89b05d8a3fdcc363f, run in a scratch clone on codebox (the head merged with `main` 913215a4; the merge tree equals the head's, `8ecb3fb8`).

Pass: S1 of my review on `72fdc1d9` is closed, the five new cases are steady and each turns red under its wrong change, no script under `scripts/qa/` but `qa.test.sh` changed, and every changed sentence I checked is true; one sentence of "Its limits" is incomplete (N1).

Logs: https://github.com/KaneNguyen03/poke-life/tree/61497647bd2e43db416895c3f5e2bef6a41d171d/pr/108/952611d/review-20261228T224631Z

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Scope | `git log 72fdc1d9..952611d4`, `git diff --stat`, `git diff --quiet` per script | one commit `952611d4`, one parent (`72fdc1d9`); `docs/quality/README.md` (+22 −3) and `scripts/qa/qa.test.sh` (+20); `rebuild-run-logs.sh`, `run-log.sh`, `archive-review.sh`, `save-log.sh` byte for byte as at `72fdc1d9`; `main` still `913215a4` |
| CI on `952611d4` | `gh pr checks 108` | 25 pass: agent-guard, api, audit, build, defect-register, deploy-script, docs-links, e2e, guards-selftest, harness-change, image, lint, migrate-diff, plan-scope, planted-defects, planted-defects-db, planted-defects-e2e, planted-defects-v1, planted-runner-selftest, pr-title, qa-scripts, review-scorer-selftest, secret-scan, typecheck, unit; `publish` and `review-verdict` skipped; CodeRabbit pending. `qa-scripts` run 52318844014: `443/443 passed` |
| Old checks | CI's 443 lines less the 5 new, against the 438 of `72fdc1d9` saved by my first review | the same 438 lines, in the same order |
| Wrong changes, in a scratch copy, the rebuild block (`qa.test.sh` 803-951 with the suite's preamble) | m03, m04, m05, m07, m11 as in my first review, one at a time | m03: 42/43, red only `rebuild S1: a run GitHub lists on another commit...` (load 17.40); m04: 42/43, red only `rebuild S1: a run that is not completed...` (19.58); m05: 42/43, red only `rebuild S1: a commit with more than 100 runs...` (13.43); m07: 42/43, red only `fill N1: a run log that is a link...` (16.75); m11: 39/43, red `rebuild N1: a 403 that names no rate limit...` and the three S1 cases (16.18) |
| The block at the head, 10 times | `nice -n 10 bash <block>`, paced | 10 of 10 at `43/43`; loads at start 13.33, 14.76, 11.29, 20.42, 27.36, 18.14, 19.10, 22.23, 15.76, 29.62 (each after 6 min waiting); 117 to 465 s |
| The whole suite | `nice -n 10 bash scripts/qa/qa.test.sh`, paced | `443/443`, 2409 s, load 17.20 at start (after 6 min waiting); no check failed, the 4 s race check included |
| Docs, "since `f57034a8`" | 0-byte run logs on `qa-logs` today, in folders stamped after `f57034a8` (27 Dec 18:37 UTC), against their `ci-runs.txt` | 1: `pr/108/72fdc1d/review-20261228T141233Z/run-52284292350.log`, `review-verdict ... skipped`; true |
| Docs, the find command | the new `grep -E` on today's `qa-logs` | lists no file of `pr/108/bb64272/build-20261228T092619Z/records/` |
| Secrets, comments | `gitleaks git . --log-opts=72fdc1d9..952611d4`; added `#` lines under `scripts/` | no leaks; 0 |

## What the five cases show

Each runs in one rebuild of two folders (`qa.test.sh:932-951`), with no clock: the stand-in `sleep` records its argument and the checks count it.

- **Another `head_sha`** (run 112): not fetched, left 0 bytes, the record says `failed: the run is completed on 2222222`, and the folder's run 111 is filled and saved. Red under m03 only.
- **Not completed** (run 113, `in_progress`): not fetched, left 0 bytes, the record says `failed: the run is in_progress on 1111111`. Red under m04 only.
- **101 runs** (`pr/12/1212121`): one list, no fetch, run log 0 bytes, no record, `failed, GitHub's list of runs on 1212121 is not one page of at most 100 runs`. Red under m05 only.
- **A plain 403** (run 114): one request, no wait, record `failed: gh: Resource not accessible by integration (HTTP 403)`. Red under m11, with the three cases above, since that rebuild then stops at the second refusal and saves nothing (N2).
- **A run log that is a link** (`run-131.log` to an empty `run-132.log`): `save-log.sh` with `QA_LOGS_FILL` exits 1, `is not an empty run log`, and the tip does not move. Red under m07 only.

## Blockers

None.

## Should fix

None. S1 is closed.

## Notes

**N1. One sentence of "Its limits" is incomplete** (`docs/quality/README.md:97`): "while `save-log.sh` pushes to the checkout's `origin`". `save-log.sh` pushes to `GITHUB_REPOSITORY` when it is set, and to `origin` only when it is not (`scripts/qa/save-log.sh:129`). The sentence is true in the case it warns about, with neither set, which is how the real run is started; with `GITHUB_REPOSITORY` set both scripts use it. Close it, if wanted: "while `save-log.sh` pushes to `GITHUB_REPOSITORY`, else the checkout's `origin`".

**N2. The 403 case shares its rebuild with the S1 cases** (`scripts/qa/qa.test.sh:942`), so m11 turns four checks red, not one. Each S1 case is still red alone under its own wrong change. No change needed.

**N3. Limits already named, now in the docs** (`docs/quality/README.md:82-98`): each line matches my first review's probes and the scripts at the head, which did not change: a SIGKILL leaves the temp folder (`rebuild-run-logs.sh:48-49`, 46 MB and about 440 MB); `pr/76/4153e81` run 50539844264 asks one list and exits 1 on every `--all`; a token value is refused with exit 3 and no `File:` line (`save-log.sh:84-86`), so the folder is not saved (`rebuild-run-logs.sh:229`, `:240`); a folder saved since #105 with a skipped run gets one record (`pr/105/a6258c1`); two rebuilds at once; more than 100 runs (`rebuild-run-logs.sh:182`); the repository read by name (`rebuild-run-logs.sh:34`). CodeRabbit's nit on line 81 is left with a reply; a limit, as before.

**N4. The body's figures** agree with mine: 75 to 125 s per save at a load of 16 to 27, 1.5 to 3 h, about 900 requests (124 lists, 729 logs, 44 allowance reads). Its "The review confirmed the place" stands for my "I would confirm the place", with my reason; the decision stays Kane's.

**N5. CodeRabbit** set its status to pass on this head after the owner's `@coderabbitai review` (19:26 UTC); it posted no new review or comment, so there is no new finding to class.

## Not verified

- No live rebuild: the four scripts are byte for byte as at `72fdc1d9`, so my live runs of the first review (15 folders, stand-in answers, kills, races, A/B against `main`) stand for them.
- The author's 20 runs of the block and two whole runs: I read their figures and ran my own instead.

```json
{
  "verdict": "pass",
  "commit": "952611d4dd4bc1f9ecde8fb89b05d8a3fdcc363f",
  "findings": [
    {
      "id": "N1",
      "severity": "note",
      "title": "Its limits: save-log.sh pushes to GITHUB_REPOSITORY when set, not only to origin",
      "evidence": [
        {
          "file": "docs/quality/README.md",
          "line": 97
        }
      ]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "the 403 case shares its rebuild with the S1 cases, so m11 turns four checks red",
      "evidence": [
        {
          "file": "scripts/qa/qa.test.sh",
          "line": 942
        }
      ]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "limits already named, now in the docs, each true",
      "evidence": [
        {
          "file": "docs/quality/README.md",
          "line": 82
        }
      ]
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "the body's figures agree with mine",
      "evidence": []
    },
    {
      "id": "N5",
      "severity": "note",
      "title": "CodeRabbit: no new finding on this head",
      "evidence": []
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "one commit since 72fdc1d9, two files; the four scripts byte for byte as at 72fdc1d9"
    },
    "tests_added": {
      "result": "pass",
      "reason": "five cases close S1 and two of N1: another head_sha, not completed, 101 runs, a plain 403, a linked run log"
    },
    "failing_first": {
      "result": "pass",
      "reason": "each new case red under my wrong change: m03, m04, m05, m07, m11"
    },
    "no_comments": {
      "result": "pass",
      "reason": "no # line added under scripts/"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks on 72fdc1d9..952611d4: no leaks; no .env tracked"
    },
    "live_scenario": {
      "result": "pass",
      "reason": "scripts unchanged since 72fdc1d9, so the first review's live runs stand; ran again: 5 mutants, the block 10 times, the whole suite once"
    },
    "regression_case": {
      "result": "n/a",
      "reason": "not a fix pull request: plan-scope Route: none needed"
    }
  }
}
```

Verdict: pass

