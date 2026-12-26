# Review 6511234232 on #104

- Reviewed commit: `ad8f6fd4188dea1e8c15e25537aeb2000d922335`
- Submitted: 2026-12-26T00:28:00Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/104#pullrequestreview-6511234232

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit ad8f6fd4188dea1e8c15e25537aeb2000d922335, run in a scratch clone of that head (it already holds `main` `76b0c9a0`) on a shared two-core Linux host.

**Verdict: pass with conditions.** The fifteen cases put back exactly the breaks they name, each lands on its own line at this head, each pattern selects one test, and 860 direct runs, 45 runner runs and tier `pr` found every case caught every time with its break in. Two things are not true yet: the README's list of what these tests need leaves out `ps`, which `p91-backup-impossible-date`'s test needs (S1), and the Sentry case's clean check timed out once under load, a timer race the README's limit does not name (S2).

Logs: [qa-logs `pr/104/ad8f6fd/review-20261226T002644Z`](https://github.com/KaneNguyen03/poke-life/tree/1b5e328e4b4c4e4205db96856f7724acee14d7c5/pr/104/ad8f6fd/review-20261226T002644Z) (paths, ports and pids masked).

## What I ran

| Item | Check | Command | Result |
| --- | --- | --- | --- |
| 1 | scope | `git diff --stat origin/main...HEAD` | 31 files: 30 under `evals/planted/cases/` (15 folders, `case.json` + `defect.patch` each), `evals/planted/README.md`; no test, product, runner or workflow file |
| 1 | guards | `node scripts/guards/plan-scope.mjs --pr 104`; `pr-title.mjs`; `harness-change.mjs --base origin/main --head HEAD`; `doc-links.mjs --list`, `doc-links.test.mjs` | `Route: none needed (no product path changed).`; `PR title ok`; 31 files listed; 242 relative links ok, self-test 15/15; exit 0 each |
| 1 | self-tests | `node scripts/guards/guards.test.mjs`; `node evals/planted/run.test.mjs` | `guards self-test: 94/94 passed`; `41/41 passed, scratch removed` (loads 5.6, 6.0) |
| 2 | patches apply | `git apply --check` per patch; `index` blob = `HEAD:<file>` | 15/15 apply; every `index` blob is the file's blob at this head, so each applies 3-way on its own line |
| 2 | twins | runner's `parsePatch` over each removed line | exactly the three the body names: `deploy.sh:54`/`:89`, `restore.sh:94`/`:138`, `poke-life-job.sh:42`/`:46` |
| 2 | twin line edited | edit the removed line, `node evals/planted/run.mjs --only <case>` | `SURVIVED` (applied by its lines, 0 context lines) for all three, also for a whitespace-only re-indent; a unique line edited: `STALE`; the twin edited: `CAUGHT`; exit 1 for each red (N1) |
| 3 | each case, direct | its `check.command`, patched then clean, `nice -n 10` | table below: 430/430 patched runs failed on their named test with `catches` matching; 429/430 clean runs passed with the named test's `✔` line (one Sentry timeout, S2) |
| 3 | margins | a pause put before the signal (scratch copy of the test) | stalls of 2.2 s, 1.2 s, 1.5 s tolerated (clean passes, patched fails on its break); at 2.8 s, 1.8 s, 2.3 s both runs fail `kill ESRCH` |
| 3 | runner | `node evals/planted/run.mjs --only <case>`, 3 times each | 45/45 `CAUGHT`, every baseline `pass`, exit 0 each (start loads 4.7 to 7.8) |
| 3 | tier | `node evals/planted/run.mjs --tier pr --timeout 600` | `planted defects (pr): 97/97 caught, 0 problems, 3597 s`, exit 0 (start load 5.58, up to 13 during); the fifteen `CAUGHT` |
| 4 | patterns | every title of the four files (a stub `node:test` that records titles), Node's rule: name, any ancestor's name, or the full name | each of the 21 `deploy-script` cases selects one test; each `catches` matches one title; no case title has a regular-expression character but `.` |
| 4 | other failure | break the named test, product intact; `it.skip` the named test; a pattern or `-t` matching nothing | `BASELINE_FAILS` (node and Vitest); `SURVIVED` (node and Vitest); exit 0, node prints `ℹ tests 1` |
| 5 | tools | each of `ps`, `curl`, `openssl`, `setsid`, `flock`, `git` replaced by a stub that fails as a missing command | each clean check fails; runner with `ps` missing: `BASELINE_FAILS p91-backup-impossible-date` |
| 5 | time | CI log of `planted-defects` on `ad8f6fd4` | the 29 new steps: 30.5 s by their own figures, 30.7 s wall with apply and reset; job 569 s against `timeout-minutes: 15`; my tier, at loads 6 to 13: 14 baselines 29.9 s + 15 checks 42.6 s = 72.5 s |
| 8 | hygiene | `gitleaks git . --log-opts=origin/main..HEAD`; added `#`, `//`; `/home/`, `/tmp/`, ports in added lines, body and evidence | no leaks (16 commits); no code comment; nothing internal |
| 8 | merge | `git merge-tree --write-tree origin/main HEAD` | `d85bf960…` = the tested tree; 16 single-parent commits |

### Item 3: each case, its own command

Runs 1 to 15 (or 10) quiet; the other half with two `nice -n 10` spin loops of mine on both cores (one block, pids recorded and stopped by pid at its end). "Patched" counts runs that exited non-zero with `catches` matching and the line `✖ <title> (`; "clean" counts runs that exited 0 with `✔ <title> (` and `ℹ tests 1` (Vitest: `Tests 1 passed | 15 skipped`). Load is the 1-minute load at a run's start. Each batch waited for a load of 6 or less, or 4 minutes; per-run gating at this hour's loads (7 to 18) would have taken days, so the load of every run is in `runs.tsv` instead.

| Case | Patched failed | Clean passed | Highest start load |
| --- | --- | --- | --- |
| `p88-deploy-restore-signals-not-ignored` | 30/30 | 30/30 | 14.42 |
| `p88-deploy-tunnel-start-in-terminal-group` | 30/30 | 30/30 | 10.02 |
| `p88-deploy-migration-status-unmapped` | 30/30 | 30/30 | 9.10 |
| `p99-deploy-db-start-status-unmapped` | 30/30 | 30/30 | 9.76 |
| `p99-deploy-pull-status-unmapped` | 30/30 | 30/30 | 10.39 |
| `p91-restore-report-interruptible` | 30/30 | 30/30 | 9.16 |
| `p91-job-failure-not-reported` | 30/30 | 30/30 | 11.40 |
| `p88-deploy-cannot-resolve-names-no-command` | 20/20 | 20/20 | 12.81 |
| `p88-current-not-ignored` | 20/20 | 20/20 | 12.37 |
| `p91-restore-open-session` | 20/20 | 20/20 | 11.29 |
| `p91-restore-incoming-without-force` | 20/20 | 20/20 | 10.39 |
| `p91-backup-no-db-wait` | 20/20 | 20/20 | 17.75 |
| `p91-backup-impossible-date` | 20/20 | 20/20 | 14.07 |
| `p91-job-no-db-wait` | 20/20 | 20/20 | 14.80 |
| `p91-sentry-follows-redirect` | 20/20 | **19/20** | 18.56 |
| `p88-deploy-restore-second-signal` (#103, in the limit) | 30/30 | 30/30 | 11.60 |
| `p88-deploy-signal-after-ready` (#103, in the limit) | 30/30 | 30/30 | 11.04 |

Every patched failure was its break's own assertion (`130 !== 1`, `130 !== 0`, `0 !== 1`, `1 !== 0`, the expected line missing, `writes` not empty, `git check-ignore` failing, the Sentry `until` timing out), except one Sentry run that hit Vitest's 5 s timeout with the break in (S2). One stop of the host cut one run (pull, patched): it wrote no row and is not counted; the batch was finished under a new label.

How each timer-bound test fails with its patch, and whether a slow machine can make it look right:
- `p88-deploy-restore-signals-not-ignored`: without `trap ''` the setsid parent dies of the second SIGTERM and the TERM trap restores again, naming SIGTERM. A late SIGTERM either finds no group (`kill ESRCH`, red) or lands while the script is in `fail`, where the armed trap still restores again. It cannot look right.
- `p88-deploy-tunnel-start-in-terminal-group`: the tunnel's stand-in, in the script's group, dies of SIGINT and `set -e` ends the script with 130. A SIGINT that lands after the stand-in's 1,500 ms but before the script exits meets `trap ''` (`deploy.sh:89`, intact in the mutant) and the patched run passes. That window is the time to print one line and exit; none of 30 runs or the probes hit it (N2).
- `p91-restore-report-interruptible`: without the report's `trap ''`, the first SIGINT kills the setsid parent of the slow query and the INT trap exits 130. Any SIGINT while the script lives does the same, so it cannot look right.
- `p91-sentry-follows-redirect`: fetch follows the 307 and the `TypeError` warning never comes, so the 3,000 ms `until` throws. A slow machine makes it fail sooner (Vitest's 5,000 ms timeout), not pass.

The two no-wait cases: the named "tries the database 36 times" tests fail on the exit status and the missing `slept` file, and replace `sleep` with a stub, so they cost 0.4 s and 0.5 s as baselines on CI. The "as after a boot" tests sleep a real 5 s and catch their mutant only by `>= 5`: a slow mutant run passes them. The choice is sound.

## Blockers

None.

## Should fix

**S1. The README's list of what these tests need leaves out `ps`** (`evals/planted/README.md:114`-`:117`, error 5). The backup file's TLS stand-in runs `execFileSync('ps', ['-eo', 'args='])` on every upload it accepts (`infra/test/backup.test.mjs:133`), and `p91-backup-impossible-date`'s test makes that upload (`:457`-`:469`). With `ps` replaced by a stub that fails as a missing command, its clean check fails, and the runner says `BASELINE_FAILS p91-backup-impossible-date: its check fails on the clean tree` (load 13.98). The evidence comment says `ps` is needed by "one job test, run by no case". The runners have `ps` (ubuntu-26.04; `deploy-script` 141/141), so CI is not affected today. True words: "Their tests need bash, and among them git, `setsid`, `flock`, `curl`, `openssl`, `ps` (`infra/test/backup.test.mjs:133`) and the Docker CLI with Compose (`compose config`), as the runners of `planted-defects` and `deploy-script` have; only the deploy file's hang-up test, which no case runs, also needs `script`." Tried against the commands the four files spawn (`ps` at `backup.test.mjs:133` and `job.test.mjs:645`, the latter in no case's test; `script` only at `deploy.test.mjs:250`) and against the missing-tool probe for each listed tool.

**S2. `p91-sentry-follows-redirect` races two timers, and its clean check timed out once** (`apps/api/src/modules/ops/ops.test.ts:245`, error 1). The test boots the API, throws once and waits up to 3,000 ms for the warning (`:91`), all within Vitest's default 5,000 ms per-test timeout: the API's `unit` project sets none (`apps/api/vitest.config.ts:31`-`:40`; only `int` sets 20,000 at `:47`). My quiet run 5 (start load 14.85) ended `TestTimeoutError: Test timed out in 5000ms` after 5,064 ms, with the warning already logged. In the runner that is `BASELINE_FAILS`, and the required job goes red. My busy run 2 (load 16.36) was `CAUGHT` by the same timeout with the break in. On CI the whole baseline took 5.4 s with start-up, so the margin there is wide, and the test already runs in `unit` on every pull request; but the README's limit (`:117`-`:123`) names only the five signal tests. Fix: name it there, for example: "The check of `p91-sentry-follows-redirect` boots the API and must see the warning within Vitest's 5,000 ms per-test timeout, which the API's `unit` project does not raise, and within the test's 3,000 ms wait (`apps/api/src/modules/ops/ops.test.ts:91`); a machine slow enough to miss them fails its clean run, and the case reads `BASELINE_FAILS`." Or give the test its own timeout in a test pull request. Tried against the config, the test, and my 21 clean runs (one timeout, at the highest loads of the night).

## Notes

**N1. A twin line edited reads `SURVIVED`, not `STALE`, and so does a re-indent** (`evals/planted/lib.mjs:160`-`:168`). At this head each of the three lands on its own line (3-way, same blob). Edit the removed line (`TERM` to `TERM QUIT` at `deploy.sh:54`, an argument at `restore.sh:94` or `poke-life-job.sh:42`) and the runner removes the twin by its lines with 0 context, the named test passes, and the case reads `SURVIVED … (applied by its lines, 0 context lines; node evals/planted/run.mjs --regenerate <id> refreshes it)`. A whitespace-only re-indent of `deploy.sh:54` does the same: the exact pass, down to no context, runs before the whitespace-blind one. "Red either way" is true (exit 1 each), but `--regenerate` does not refresh it (it writes only a `CAUGHT` case), and the README's "When your PR breaks a case" does not name this; the body's Tradeoffs does. Also `p88-deploy-restore-signals-not-ignored` and `p88-deploy-signal-after-ready` have the same defect lines (`describeSignature`), so the `CHANGED` check cannot tell a move from `:54` to `:89`; A2's test passes with `:89` removed (the probe above), so such a move also reads red.

**N2. "A signal later than that fails the clean run with `kill ESRCH`"** (`evals/planted/README.md:122`) holds once the script has exited; a signal after the pause but before the exit is ignored, and in the tunnel case the patched run then passes (above). The probes agree with the README's figures: true words, "a signal later than that, once the script has ended, fails the clean run with `kill ESRCH`".

**N3. "(the titles of these cases have none; …)"** (`:108`) is true of the 21 cases now, and turns untrue with the first case for a `local-*` title (`infra/test/deploy.test.mjs:294`, `restore.test.mjs:310`, `job.test.mjs:242`). True words that a next case cannot break: "(the titles of the 21 cases of #103 and #104 have none; …)".

**N4. "420 runs of the seven cases"** (`:125`): "the seven" lost its antecedent when `:113`-`:114` became "Each of these cases". True words: "420 runs of #103's seven cases".

**N5. The body's "against `main`'s 420 to 666 s"** misses `main`'s own run at `76b0c9a0`: runner 679 s, job 709 s. Over the last 20 runs of `planted-defects`: runner 423 to 679 s, job 443 to 709 s; the limit is 15 minutes. The 30.5 s is right.

**N6. CodeRabbit** reviewed this head on the owner's request: "No actionable comments". Its pre-merge check "Technical Debt Is Declared" passed, with an optional suggestion to name the signal window in the Tradeoffs: taste.

## Items

1. Scope: 31 files, only the 15 case folders and the README; guards and self-tests above.
2. Each case: the source findings match (#88 r1 N4, r2 T4/S6/N12, r3 N19/N20; #91 r1 N3/N5/N6, r2 SF3/N3/N5; #99 QA S1); each patch puts back that fault only (A11's line is #88 N20's quoted text); twins as N1.
3. Caught every time: table above; S2 is the one clean failure.
4. `catches` and patterns: one test each; another failure of the named test reads `BASELINE_FAILS`, a skipped one `SURVIVED`; the Sentry case is selected by its file and `-t`, and its `FAIL` line also matches a Vitest timeout (S2).
5. The job: ubuntu-26.04 has every tool; a missing one reads `BASELINE_FAILS`; 30.5 s added, job 569 s of 900 s.
6. README: S1, N2, N3, N4; the recipe for the four files, the margins, line numbers and #103 sentence hold; the two table rows match the fifteen, every other row differs from `main`'s only in spacing.
7. Missing: none; #101's eight and #103 N1's seven are here under names that say their break; CI judged all fifteen `CAUGHT`.
8. Hygiene: no comment, nothing internal, body 31 lines with the headings in order, its figures match mine but N5. CI on `ad8f6fd4`, 25 jobs pass: `agent-guard`, `api`, `audit`, `build`, `defect-register`, `deploy-script`, `docs-links`, `e2e`, `guards-selftest`, `harness-change`, `image`, `lint`, `migrate-diff`, `plan-scope`, `planted-defects`, `planted-defects-db`, `planted-defects-e2e`, `planted-defects-v1`, `planted-runner-selftest`, `pr-title`, `qa-scripts`, `review-scorer-selftest`, `secret-scan`, `typecheck`, `unit`; `publish` skipped; CodeRabbit pass (N6). [`planted-defects`](https://github.com/KaneNguyen03/poke-life/actions/runs/51839929361/job/160268111177): `planted defects (pr): 97/97 caught, 0 problems, 547 s`, and each of the fifteen `CAUGHT` on its named test's `✖` (or `FAIL`) line.

## Not verified

- A run at the CI runner's own speed: my runs were on a shared two-core host at loads 4 to 18.
- The tunnel case's narrow late-signal window (N2): reasoned from the script, not hit.
- Sentry itself: the tests use a local stand-in.

```json
{
  "verdict": "pass with conditions",
  "commit": "ad8f6fd4188dea1e8c15e25537aeb2000d922335",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "README lists what the deploy-script cases' tests need without ps, which p91-backup-impossible-date's test needs",
      "evidence": [
        {
          "file": "evals/planted/README.md",
          "line": 114
        },
        {
          "file": "infra/test/backup.test.mjs",
          "line": 133
        }
      ]
    },
    {
      "id": "S2",
      "severity": "should-fix",
      "title": "p91-sentry-follows-redirect races Vitest's 5 s timeout and a 3 s wait; its clean check timed out once, and the README limit does not name it",
      "evidence": [
        {
          "file": "apps/api/src/modules/ops/ops.test.ts",
          "line": 245
        },
        {
          "file": "apps/api/vitest.config.ts",
          "line": 31
        }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "A twin line edited, or re-indented, makes the case read SURVIVED, not STALE; A2 and T5 share defect lines",
      "evidence": [
        {
          "file": "evals/planted/lib.mjs",
          "line": 160
        }
      ]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "\"A signal later than that fails the clean run with kill ESRCH\" holds once the script has ended",
      "evidence": [
        {
          "file": "evals/planted/README.md",
          "line": 122
        }
      ]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "\"the titles of these cases have none\" turns untrue with the first case for a local-* title",
      "evidence": [
        {
          "file": "evals/planted/README.md",
          "line": 108
        }
      ]
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "\"420 runs of the seven cases\" lost its antecedent",
      "evidence": [
        {
          "file": "evals/planted/README.md",
          "line": 125
        }
      ]
    },
    {
      "id": "N5",
      "severity": "note",
      "title": "The body's \"main's 420 to 666 s\" misses main's own run at 76b0c9a0 (679 s runner, 709 s job)",
      "evidence": [
        {
          "file": ".github/workflows/planted-defects.yml",
          "line": 63
        }
      ]
    },
    {
      "id": "N6",
      "severity": "note",
      "title": "CodeRabbit: no actionable comments; one optional pre-merge suggestion (taste)",
      "evidence": []
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "31 files, all under evals/planted/ (15 case folders and the README); plan-scope: Route: none needed (no product path changed)"
    },
    "tests_added": {
      "result": "n/a",
      "reason": "no code changed: the cases are data whose checks are existing tests"
    },
    "failing_first": {
      "result": "n/a",
      "reason": "no test added; each case's patched run fails its named test (430/430 direct, 45/45 runner, CI CAUGHT)"
    },
    "no_comments": {
      "result": "pass",
      "reason": "no code comment in any added line or defect.patch; # hits are Markdown references, URL fragments and bash ${#…} context"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks git over origin/main..HEAD: 16 commits, no leaks; no .env tracked; nothing internal in the diff, body or evidence comment"
    },
    "live_scenario": {
      "result": "fail",
      "reason": "item 3 run by me: 430/430 patched runs caught, 429/430 clean runs passed; one clean Sentry run timed out at load 14.85 (S2)"
    },
    "regression_case": {
      "result": "n/a",
      "reason": "not a fix pull request: plan-scope prints Route: none needed"
    }
  }
}
```

Verdict: pass with conditions

