# Review 6506944122 on #103

- Reviewed commit: `ff4a06276e9f185965c0f79ebde5571b3363dad4`
- Submitted: 2026-12-25T11:14:49Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/103#pullrequestreview-6506944122

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit ff4a06276e9f185965c0f79ebde5571b3363dad4, run in a scratch clone of that head (it already holds `main` `0a62b9f0`) on a shared two-core Linux host.

**Verdict: pass with conditions.** The seven cases are caught every time I ran them, by the assertion that pins each break, and no other failure, missing tool, rename or syntax error made one read `CAUGHT` or `SURVIVED` falsely; the one condition is a new README sentence that is not true of two of the four planted jobs (S1).

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Merge commit | `git cat-file -p ff4a0627`; GitHub's commit API | parents `f97af919` and `0a62b9f0`; committer GitHub, signature verified (`valid`); its tree `35bdbb53` equals `git merge-tree --write-tree origin/main ff4a0627` |
| What the merge brings | `git diff --name-only f97af919 ff4a0627` | the 10 files of #101 (`infra/backup.sh`, `infra/restore.sh`, `infra/systemd/poke-life-backup.service`, `infra/systemd/poke-life-job.sh`, `infra/test/{backup,job,restore}.test.mjs`, `apps/api/src/modules/ops/{ops.test.ts,sentry-logger.ts}`, `docs/runbook.md`); none of this PR's 15; `infra/deploy.sh`, `infra/compose.prod.yml` and `infra/test/deploy.test.mjs` untouched. The eight commits before it are the author's, single-parent |
| Scope | `git diff --stat origin/main...ff4a0627`; `node scripts/guards/plan-scope.mjs --pr 103` | 15 files: 14 under `evals/planted/cases/p88-*/` and `evals/planted/README.md`; no test, product file, runner or workflow. `Route: none needed (no product path changed).`, exit 0 |
| Title, links, guards | `pr-title.mjs --title …`; `doc-links.test.mjs`; `doc-links.mjs --list`; `guards.test.mjs` | ok; 15/15; exit 0 (242 relative links); 94/94 |
| Runner self-test | `node evals/planted/run.test.mjs` | 41/41, exit 0, 95 s |
| Format | `prettier --check` of the 8 changed JSON and Markdown files | clean |
| Secrets | `gitleaks git . --log-opts="origin/main..HEAD"`; `git ls-files` | 8 commits, no leaks; only `.env.example` tracked |
| Nothing internal | added lines, the body, the evidence comment, and the author's saved logs at `b274cd9b` grepped for home and temp paths, host names, private addresses, ports, tokens | nothing (one hit: a heading anchor of `docs/quality/README.md`, already public) |
| Comments | `git diff origin/main...HEAD \| grep -E '^\+.*(//\|/\*\|#)'` | Markdown only (README command lines, the heading, table rows, a link) and two context lines of `padded-key`'s patch; no comment in any `defect.patch` |
| Patches | `git apply --stat`, `--check`, and the runner's `applyDefect` at this head | each applies 3-way, as the evidence's stats say: `2 +-`, `3 ---`, `8 ++++----`, `1 -`, `3 ---`, `2 +-`, `1 -` |
| Item 3, each case | its own command, 30 runs with its patch and 30 without, `nice -n 10`, one at a time, load-gated | table below: 210 of 210 patched runs failed on the break's own assertion; 210 of 210 clean runs passed with one test run |
| Item 3, the runner | `node evals/planted/run.mjs --only <case>`, 5 times each | 35 of 35 `CAUGHT`, exit 0; start loads 5.12 to 5.94 |
| Item 3, the tier | `node evals/planted/run.mjs --timeout 600` (tier `pr`) | `planted defects (pr): 82/82 caught, 0 problems, 2078 s`, exit 0, `nice -n 10`, load 6.00 at its start |
| CI on `ff4a0627` | `gh pr checks 103`; the `planted-defects` job's log (job 159973660932) | all 25 jobs pass: `agent-guard`, `api`, `audit`, `build`, `defect-register`, `deploy-script`, `docs-links`, `e2e`, `guards-selftest`, `harness-change`, `image`, `lint`, `migrate-diff`, `plan-scope`, `planted-defects`, `planted-defects-db`, `planted-defects-e2e`, `planted-defects-v1`, `planted-runner-selftest`, `pr-title`, `qa-scripts`, `review-scorer-selftest`, `secret-scan`, `typecheck`, `unit`; `publish` skipped; `CodeRabbit` pass. `planted-defects`: `82/82 caught, 0 problems, 469 s` (job 493 s), each of the seven `CAUGHT` on its named test, judged by `main`'s runner at `0a62b9f0` |
| CodeRabbit | its summary comment, edited for this head | reviewed up to `ff4a0`: "No actionable comments", merge risk minimal; no finding to class |

### Item 3: each case's own command, 30 with its patch, 30 without

Runs 1 to 15 quiet; runs 16 to 30 with two `nice -n 10` spin loops of mine on both cores (pids 626365, 626366, then 1321031, 1321032 after a restart of my driver; each stopped by its pid, logged). Each run started when the 1-minute load was 6 or less, or after 4 minutes of waiting: 26 of 420 started above 6, each named in `loops/runs.tsv`. "Failed" means exit 1 and `catches` matched; the line is where the assertion failed in every one of the 30.

| Case | With the patch: failed, of 30 | Failing assertion (all 30) | Without: passed, of 30 | Highest load at a run's start |
| --- | --- | --- | --- | --- |
| `p88-deploy-restore-second-signal` (S6) | 30 | `deploy.test.mjs:397`, `130 !== 1` | 30 | 9.93 |
| `p88-deploy-signal-status` (N12) | 30 | `:422`, `did not become ready` where `interrupted by SIGINT` was expected | 30 | 8.25 |
| `p88-deploy-traps-after-migration` (T7) | 30 | `:482`, `null !== 1` | 30 | 8.20 |
| `p88-deploy-signal-after-ready` (T5) | 30 | `:436`, `1 !== 0` | 30 | 12.48 |
| `p88-deploy-no-lock` (N4) | 30 | `:528`, `0 !== 1` | 30 | 10.07 |
| `p88-deploy-padded-key` (N21) | 30 | `:113`, `0 !== 1` | 30 | 8.01 |
| `p88-compose-no-ip-range` (N9) | 30 | `:552`, the `ipam` deep-equal | 30 | 6.56 |

Slowest runs: S6 clean 6.0 s, T7 clean 5.3 s, T5 patched 3.7 s; no run came near a test's 20 s `until`.

An earlier attempt is set aside and not counted (`loops-overlapped-not-counted/`): a first driver I believed stopped was still running, so for 8 minutes two drivers ran runs at once. Its 197 rows were all as expected too.

### Item 3: the four signal tests, read

| Test | Waits on | With the patch, it fails because | Can a slow machine make the patched script look right? |
| --- | --- | --- | --- |
| S6, `:383` | the stand-in's call line, then `ready up:api@local-good`, written by the restore's stand-in after its handlers are set | the restore's stand-in is in the script's group, takes the second SIGINT, exits 130, and `set -e` ends the script with 130 | Only if the second signal lands after the stand-in's 2500 ms timer. With a 3000 ms pause put before that `kill` (probe), the clean and the patched run both fail with `kill ESRCH`: the baseline goes red, the patched run reads `CAUGHT` for that other reason. A 2000 ms pause: clean passes, patched `130 !== 1` |
| N12, `:407` | `ready up:api@local-bad`, after the stand-in's handlers | the stand-in exits 130 on its own; with the `case` gone the script says `did not become ready` | No: the stand-in waits 60 s, and nothing in the script races the signal |
| T5, `:426` | `ready up:cloudflared@-` | the INT trap is still set, runs when the tunnel start returns, restores `v9.9.8`, exits 1 | Only if the signal lands after the stand-in's 1500 ms timer. With a 2500 ms pause: both runs fail with `kill ESRCH`, as for S6; with 1000 ms: clean passes, patched `1 !== 0` |
| T7, `:471` | `ready run:deploy@v9.9.9` | no TERM trap yet, so bash dies of the TERM: exit `null` | No: 60 s stand-in, and the trap's place is not timed |

The lock test (`:519`) waits on a clock, 300 ms, for its holder. With 0 ms and 20 ms (probe), the clean run still passed: the script's own start takes longer than the holder's. In none of these did the patched script pass. A third outcome exists in principle and I never saw it: a signal sent after the stand-in's timer while bash has exited but is not yet reaped would land on a zombie, and the patched test would pass (`SURVIVED`).

### Item 4: what `catches` calls caught

Each through the runner, with the product code intact unless the case's patch says otherwise. Logs in `probes/`.

| Break of the check | Verdict |
| --- | --- |
| S6's test renamed (`finishes` to `completes`) | `SURVIVED`: the pattern runs no test, `node --test` exits 0 (`baseline pass (0.4 s)`), then the patched run exits 0. Red, but it says "weakened or removed", not "renamed" |
| S6's title extended (`…, and exits 1`) | `FAILED_OTHERWISE`: the pattern still runs it, `catches` needs ` (` right after the title. A second test whose title starts with the same words cannot match either |
| a syntax error in `deploy.test.mjs` | 7 `BASELINE_FAILS` |
| another test of the file made to fail (`assert.fail`) | 7 `CAUGHT`: a filtered test is not run; the file's top level, every `describe` body and `after` still run, so an error there is `BASELINE_FAILS` |
| the stand-in exits 7 before writing its call line | the four signal cases `BASELINE_FAILS` (their `until` runs out at 20 s on the clean tree too); no-lock, padded-key and no-ip-range still `CAUGHT`, each on its own assertion |
| `setsid` missing from `PATH` | the four signal cases `BASELINE_FAILS`; the other three `CAUGHT` |
| `flock` missing | 6 `BASELINE_FAILS`; no-ip-range `CAUGHT` |
| `script` missing | 7 `CAUGHT`: none of the seven needs it |
| Docker missing | padded-key and no-ip-range `BASELINE_FAILS`; the other five `CAUGHT` |

No missing tool and no broken test made a case read `CAUGHT` without its break, or `SURVIVED` with it: each reads as a loud `BASELINE_FAILS`. S6's patch also fails the SIGTERM twin (`:383`, second iteration), which the case does not run; that twin is also the only test that kills #88's T4 (N1), so it does not change this verdict.

### Item 5: the job

- Time: the seven's baselines and checks took 8.4 + 2.8 = 11.2 s in `planted-defects` on this head, and 5.7 + 3.0 = 8.7 s on `f97af919` (the author's figure, confirmed). The runner took 469 s and the job 493 s on this head; `main` at `0a62b9f0`: 446 s and 472 s; the last ten runs' jobs 439 to 697 s, against `timeout-minutes: 15`. The slowest checks before and after are the same: `npm run lint` (30.2 s on `main`, 30.7 s here), `npm test -w @poke-life/api` (12.8, 13.2), `npm run lint -w @poke-life/web` (11.7, 11.3), and the `p62`/`p72` lint cases at about 24 s each. The slowest of the seven are no-ip-range's baseline, 3.3 s (the job's first Docker call), and S6's, 2.7 s. In my tier run here the seven took 9.6 s of baselines and 4.2 s of checks, 13.8 s of 2078 s; the slowest baselines were `npm run lint` (169 s), `npm test -w @poke-life/web` (134 s) and `npm test -w @poke-life/api` (79 s).
- Tools: `ubuntu-latest` has bash, git, `setsid`, `flock`, `script` and Docker Compose; `planted-defects` ran all seven green. Missing, each reads `BASELINE_FAILS` (table above).

### Item 7: breaks #99 fixed that are not cases

Each mutant at this head against the test #99's first review names (`item7-mutants/`); all killed:

| Mutant (#99 review 6501174549) | Finding | Killed by | Failure |
| --- | --- | --- | --- |
| A4, the tunnel start in the terminal's session | #88 N19 | `:426`, after readiness | `130 !== 0` |
| A6, the migration's status not mapped | #88 N12, at the migration | `:444`, during the migration, started with SIGINT ignored | `130 !== 1` |
| Q7, the pull's status not mapped | #99 QA S1 | `:495`, during the pull | `130 !== 1` |
| Q6, the database start's status not mapped | #99 QA S1 | `:495`, during the database start | `130 !== 1` |
| A11, the old `cannot resolve` line | #88 N20 | `:158` | message did not match |
| Q10, `.gitignore` without `infra/.current` | #88 N4, #91 N11 | `:558` | `git check-ignore` failed |
| A2, `restore_previous` without `trap ''` | #88 r2 T4 | `:383`, second SIGTERM | message did not match |

## Should fix

**S1. The README's new sentence on where the counts are is not true of two of the four planted jobs** (`evals/planted/README.md:36`-`:38`, error 5 of the brief). It says each planted job puts the runner's summary line "at the top of its job summary (`results.md`)", and that "a run ends on" that line.
- `planted-defects-e2e` writes its scope decision to the job summary first (`.github/workflows/planted-defects.yml:189`, `tee -a "$GITHUB_STEP_SUMMARY"`), and appends `results.md` after it (`:214`). The README says so itself at `:151` ("writes its decision to the job summary").
- `planted-defects-db` and `planted-defects-e2e` write no summary line when their scope step skips the tier (`:155`, `:214`, both under `steps.scope.outputs.run == '1'`). On this head both skipped (`db-scope: skipped: only documentation and evals/planted/ outside the db-tier cases changed`; `e2e-scope: skipped, no build: …`, jobs 159973660622 and 159973661006). The heading and the commands used to give the db, v1 and e2e counts; a reader of a pull request like this one finds the db and e2e counts in none of its jobs.
- With a problem, the run does not end on that line: `problem: <id> <result>` lines follow it on stderr (`evals/planted/run.mjs:426`), then the `FAILED_OTHERWISE` advice.

Fix: say that the job that ran a tier appends `results.md`, which opens with that line, to its summary; that the db and e2e jobs run their tier only when their scope step says so (nightly and by hand they do), and e2e's summary starts with the scope decision; and that the line closes stdout, with any `problem:` lines after it on stderr.

## Notes

**N1. Seven more breaks #99 fixed, each killed by a test at this head, are neither cases nor named as left out** (item 7, table above; anchor `evals/planted/README.md:289`). #99's body names seven cases; its findings table (first comment by Kane) and its first review's mutation run name more: A4 (#88 N19), A6, Q6 and Q7 (the signal named at every step, #88 N12 and #99 QA S1), A11 (#88 N20), Q10 (#88 N4 and #91 N11) and A2 (#88 T4, killed only by the SIGTERM twin). The brief's bar names no missing case, so this does not hold the PR: they are candidates for the next harness pull request, or for "Breaks that are not cases, and why". The body's "#99 closed seven findings of #88's three reviews" undercounts the same way: #99's table closes S6, N19, N4, N12, N16, N20, N21 and N9 of #88, and #91 N11.

**N2. `catches` names the test, so any failure of that test in the patched run alone reads `CAUGHT`** (item 4). The baseline shields a test broken for another reason (it fails clean too: `BASELINE_FAILS`, above). What it lets through is a failure in the patched run only: an `until` that ran out, a `process.kill` that threw `ESRCH` (S6 and T5 probes), a stand-in that crashed. In all 210 patched runs the failure was the break's own assertion, so the hole is real but unused. Pinning the assertion (`130 !== 1`) would close it at the price of a case that breaks on a reworded assertion; the README's rule ("naming the test that must fail") does not ask for it.

**N3. Two of the seven, and the lock test, race a timer** (item 3, error 4). T5's and S6's tests must send their signal within the stand-in's 1500 ms and 2500 ms; past that, the clean run fails with `kill ESRCH` (probes), so the case reads `BASELINE_FAILS` and the required job goes red on somebody's pull request. My 420 runs, at loads up to 12.48 on two cores, never came near: the slowest T5 run took 3.7 s in all, S6 6.0 s. The same tests already gate every pull request in the required `deploy-script` job; this PR runs each twice more per pull request. A longer `STAND_IN_SLOW_MS` in those two tests (`infra/test/deploy.test.mjs:390`, `:431`) would widen the margin, in a later pull request; this one may not touch the test.

**N4. `p88-deploy-traps-after-migration`'s patch goes `STALE` when the pull line changes** (`evals/planted/cases/p88-deploy-traps-after-migration/defect.patch:13`). It moves three lines past three others, so its one hunk holds the pull line as inner context. With the pull line edited (`compose pull --quiet api`, probe) `git apply --3way` conflicts and the by-lines fallback cannot place the hunk. An edit of the database-start or the migration line still applies 3-way; an edit next to any other case's change applies by its lines with 3 context lines; an edit of a case's own removed line (the lock message) is `STALE`, as for any case (`patch-robustness.txt`). `STALE` is loud and the runner prints the command that regenerates the patch.

**N5. A README number already untrue, which the next e2e case makes worse** (`evals/planted/README.md:176`, not changed by this diff). "The job has 30 minutes: its setup, and every check at its budget plus the 30 s." With six `e2e` cases, each with its own command, the tier runs 12 checks: 12 × (180 + 30) s = 42 minutes before setup, against `timeout-minutes: 30` (`.github/workflows/planted-defects.yml:166`); 35 minutes with five. "Raise it when the tier grows" was not done when `p100` arrived.

**N6. The deploy paragraph over-states one tool and leaves one rule unsaid** (`evals/planted/README.md:98`-`:102`). None of the seven needs `script` (only the hang-up test does, and no case runs it; with `script` missing all seven were `CAUGHT`); the body repeats it. And `<test>` goes into two regular expressions: the cases escape `.` in `catches` and not in `--test-name-pattern`, harmless for these titles; the paragraph could say that `catches` holds the title regex-escaped.

## Not verified

- A run on GitHub's runners other than CI's own on this head and on `f97af919`; my timings are from a shared two-core host.
- The zombie window (item 3, below the signal tests' table): argued from how Node reaps children, never seen.
- `npm run lint`, `typecheck`, `test` and `build` locally: the PR changes no code; CI ran each green on this head, and my tier run ran the lint and test baselines.

Logs: [qa-logs `pr/103/ff4a062/review-20261225T111313Z`](https://github.com/KaneNguyen03/poke-life/tree/67efbc69feb3194d0a02b15c86952604bf941161/pr/103/ff4a062/review-20261225T111313Z) (paths and ports masked; `README.txt` lists the folders).

```json
{
  "verdict": "pass with conditions",
  "commit": "ff4a06276e9f185965c0f79ebde5571b3363dad4",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "README: the summary line is not at the top of every planted job's summary; db and e2e write none when skipped, e2e writes its scope line first",
      "evidence": [
        {
          "file": "evals/planted/README.md",
          "line": 36
        },
        {
          "file": ".github/workflows/planted-defects.yml",
          "line": 189
        },
        {
          "file": ".github/workflows/planted-defects.yml",
          "line": 214
        }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "seven more breaks #99 fixed, each killed at this head, are neither cases nor named as left out; the body undercounts #99's findings",
      "evidence": [
        {
          "file": "evals/planted/README.md",
          "line": 289
        }
      ]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "catches names the test, so a patched-only failure (until, kill ESRCH) reads CAUGHT; unused in 210 runs",
      "evidence": [
        {
          "file": "evals/planted/run.mjs",
          "line": 311
        }
      ]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "T5 and S6 race the stand-in's 1.5 s and 2.5 s timers: a later signal fails the clean run with kill ESRCH",
      "evidence": [
        {
          "file": "infra/test/deploy.test.mjs",
          "line": 390
        },
        {
          "file": "infra/test/deploy.test.mjs",
          "line": 431
        }
      ]
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "the T7 patch goes STALE when the pull line changes",
      "evidence": [
        {
          "file": "evals/planted/cases/p88-deploy-traps-after-migration/defect.patch",
          "line": 13
        }
      ]
    },
    {
      "id": "N5",
      "severity": "note",
      "title": "README e2e budget sentence already untrue (12 checks x 210 s > 30 min), not changed by this diff",
      "evidence": [
        {
          "file": "evals/planted/README.md",
          "line": 176
        }
      ]
    },
    {
      "id": "N6",
      "severity": "note",
      "title": "deploy paragraph: none of the seven needs script; catches holds the title regex-escaped",
      "evidence": [
        {
          "file": "evals/planted/README.md",
          "line": 98
        }
      ]
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "15 files: 14 under evals/planted/cases/p88-*/ and evals/planted/README.md; plan-scope --pr 103: Route: none needed (no product path changed); the merge brings 10 files of #101, none of this PR's"
    },
    "tests_added": {
      "result": "n/a",
      "reason": "no code changed: seven case definitions and the README; the cases are checks, shown CAUGHT (item 3)"
    },
    "failing_first": {
      "result": "n/a",
      "reason": "no test added; each case's patch fails its named test 30 of 30 and the clean tree passes 30 of 30 (item 3)"
    },
    "no_comments": {
      "result": "pass",
      "reason": "added lines with //, /* or # are Markdown (README) or context lines of a patch; no comment in any defect.patch"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks over origin/main..HEAD: 8 commits, no leaks; only .env.example tracked; nothing internal in added lines, body, evidence comment or the author's saved logs"
    },
    "live_scenario": {
      "result": "pass",
      "reason": "item 3 run by me: 7 cases x 30 patched runs all failed on the break's own assertion, 30 clean runs all passed, loads up to 12.48; runner --only 35/35 CAUGHT; tier pr 82/82 caught in 2078 s"
    },
    "regression_case": {
      "result": "n/a",
      "reason": "not a fix pull request: plan-scope prints Route: none needed"
    }
  }
}
```

Verdict: pass with conditions

