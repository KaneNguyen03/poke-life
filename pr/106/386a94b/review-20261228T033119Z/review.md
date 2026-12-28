# Review 6525633153 on #106

- Reviewed commit: `386a94bb26cfedd5fa8b83f316a52fb2ab263b53`
- Submitted: 2026-12-28T03:31:19Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/106#pullrequestreview-6525633153

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit 386a94bb26cfedd5fa8b83f316a52fb2ab263b53, run in a scratch clone on codebox.

**Verdict: pass with conditions.** The new S1 signal case rests on no clock that can fail a correct `run-case.sh`, and it catches every wrong change of the TERM handling I made except one that `main`'s case also misses. One sentence of the body and the comment is not true: the stub's `sleep 4` does decide pass or fail, for a `run-case.sh` that does not wait for the session (S1).

Logs, redacted: [qa-logs `pr/106/386a94b/review-20261228T032839Z`](https://github.com/KaneNguyen03/poke-life/tree/c54bd8f7303acf39373f399f2b63d3a0b026149f/pr/106/386a94b/review-20261228T032839Z). `runs.tsv` there has one line per run (load at start, gate wait, time, result, timing); `runs/` has each run's output. Every run used `nice -n 10`, one at a time. Each started at a 1-minute load of 10 or less, or after 360 s of waiting. The busy block was gated once, at its start.

## What I ran

| Item | Command | Result |
| --- | --- | --- |
| 1 Scope | `git rev-list --parents origin/main..HEAD`; GitHub's commit API; `git diff --name-only c80acb08 386a94bb` against `d4007533..f57034a8` | `c80acb08` has one parent (`d4007533`) and changes one file, `evals/review/run-case.test.mjs` (+35 −15). `386a94bb` has parents `c80acb08` and `f57034a8`; GitHub made and signed it (`verified: true`). It brings exactly the five files of #105. `git merge-tree --write-tree origin/main HEAD` equals `HEAD^{tree}` (`1f16cbb9`). |
| 1 Guards | `node scripts/guards/plan-scope.mjs --pr 106`; `pr-title.mjs`; `harness-change.mjs`; `node scripts/guards/guards.test.mjs` | `Route: none needed (no product path changed).`; `PR title ok`; lists only `evals/review/run-case.test.mjs`; `guards self-test: 94/94 passed`. All exit 0. |
| 1 Count | `scripts/qa/qa.test.sh:891` | `qa.test.sh` runs the file as one check and prints its last line. Nothing asserts the count. The file still has 6 cases. My three runs print `run-case: 6/6 passed`. |
| 2 Quiet | the test file alone, 20 times (`KEEP_SCRATCH=1`, only to read the marks' times) | 20/20 pass. Load 9.3 to 17.7. File 13.2 to 41.5 s. End mark 7.3 to 26.3 s after the file started, which bounds S1. End mark 4.0 to 4.2 s after the start mark. |
| 2 Stand-in | my `git` stand-in outside the repository, sleeping 0.5 s per call made under `STUB_MODE=signal` or `slow` only, 10 runs | 10/10 pass. Load 9.3 to 24.7. S1's setup 15.3 to 26.4 s, the whole S1 case at most 31.3 s. |
| 2 Near the limit | the same stand-in at 3.0 s and at 5.0 s per call (27 git calls in the setup) | H2 at 3.0 s passes: setup 83.4 s, S1 at most 87.4 s. H1 at 5.0 s fails as designed: `the setup of run-case.sh did not start a stub session within 120 s: status null, signal SIGKILL`. |
| 2 Busy | one block of 10 runs with two `nice -n 10` busy loops (pids 3976001, 3976002), 328 s, gated once at load 7.45 | 10/10 pass. Load 7.5 to 21.0. End mark at most 28.1 s after the file started. The loops were killed by pid; none was left alive. |
| 3 Old failure | `main`'s test at `d4007533`, with my 0.5 s stand-in, 10 runs | 10/10 fail, each with only `FAIL S1: a signal during the session ...` and `the stub session never ended`. No start mark in any run: the signal landed during the setup. Load 7.3 to 9.8. |
| 4, 5 Wrong changes | one change at a time in a second clone, the test file run once each (table below) | 13 of 14 wrong changes are caught; A5 survives, as it does on `main`. T7, T8 and T9 probe the stub's clocks. |
| 6 Counts | CI logs and check names (below) | 383 is `d4007533`'s count, and CI prints the same. The 17 checks #105 added make 400. Every check that should run ran. |
| 7 Steady | `bash scripts/qa/qa.test.sh` at the head, 3 times | 400/400 each. Run 1: 21:12 UTC, load 13.86 after 360 s, 1,832 s. Run 2: 00:40 UTC, load 8.44, 504 s. Run 3: 00:49 UTC, load 3.48, 420 s. |
| 9 Hygiene | `gitleaks git . --log-opts=origin/main..HEAD`; a grep of added lines for comments | No leaks; no `.env` tracked; no comment added; nothing internal in the diff or in the author's evidence. |
| 9 CI | `gh pr checks 106`; the `qa-scripts` job log | All 25 jobs pass on `386a94bb` (agent-guard, api, audit, build, defect-register, deploy-script, docs-links, e2e, guards-selftest, harness-change, image, lint, migrate-diff, plan-scope, planted-defects, planted-defects-db, planted-defects-e2e, planted-defects-v1, planted-runner-selftest, pr-title, qa-scripts, review-scorer-selftest, secret-scan, typecheck, unit). publish is skipped. `qa-scripts` prints `run-case: 6/6 passed` and `qa scripts self-test: 400/400 passed`. CodeRabbit passed. |

I did not run `npm ci`, lint, typecheck, test or build: no check here needed `node_modules`. `evals/` is covered only by the root `prettier --check .`, which passed in CI's `lint` job on this head.

### Every clock the changed case rests on (item 2)

| Clock | What would make it fail a correct `run-case.sh` | Tried |
| --- | --- | --- |
| `timeout: limit * 1000` with SIGKILL, `run-case.test.mjs:204,217-218` | Setup plus the 4 s session longer than 120 s. That means about 116 s of setup, or 4.3 s per git call on average across its 27 calls. | The nearest any passing run came was H2 at 87.4 s, with 3 s per call. With the 0.5 s stand-in the most was 31.3 s (S03, load 16.2). Quiet and busy runs stayed under about 29 s. H1 shows what happens past the limit: status null, SIGKILL, and the start-mark message. A probe shows Node's `spawnSync` returns at its timeout even when a grandchild still holds the pipe (`probe-spawnsync-timeout.txt`), so 120 s really is a bound. |
| The stub's `sleep 4`, `:110` | Nothing. Bash runs a trapped TERM only after the foreground command ends, so a runner that waits returns after the end mark whatever the length. | T7 (`sleep 0`, correct runner) passes. T8 (`sleep 0` and the session run as `& wait $!`) passes too, so the sleep is the margin that catches a runner that does not wait (S1). |
| Start mark before the signal, `:110` | Nothing. The order does not matter to a runner that waits. | T9 (signal first, then the start mark) passes. |
| The shell that passes its pid, `:209` | Nothing on timing. `$$` is `sh`'s pid; `exec`, and then `env`'s exec of bash, keep it. | T10 (no `exec`, so the pid is `sh`'s) fails with `status null, signal SIGTERM`. A wrong pid is caught, not hidden. |
| Outside the case: `qa-scripts`' `timeout-minutes: 10` (`.github/workflows/qa-scripts.yml:21`) | `qa.test.sh` took 4 min 39 s on CI at this head. The case's worst case, 120 s, still fits. | Read only. |

In all 41 of my passing runs of the new case, the end mark came 4.0 to 4.4 s after the start mark, and each passed the status 143 assertion.

### Wrong changes (items 4 and 5)

Each row is one run of the test file at the head with one change; `main` rows use `main`'s test at `d4007533`.

| # | Change | Result on the head's case | On `main`'s case |
| --- | --- | --- | --- |
| M1 | TERM trap removed (`run-case.sh:25`) | caught: `returned before the stub session ended ... status null, signal SIGTERM` | **passes 6/6** (the author is right) |
| M2 | `trap '' TERM` | caught: `did not end run-case.sh with 143 ... status 0` | not run |
| M3 | `trap ':' TERM` | caught: `... status 0` | not run |
| M4 | `trap 'exit 0' TERM` | caught: `... status 0` | not run |
| M5 | session run as `& wait $!` (`:70`) | caught: `returned before the stub session ended ... status 143` | not run |
| T6 | stub's end mark removed (test) | caught: same message, status 143 | not run |
| A1 | trap runs, the store kept as it is: the transcript written into `$dest` from the start | caught by `leaks(store)` (`:235`): `store-3/rv-fixture/transcript.jsonl` | not run |
| A2 | session not waited for (`... < /dev/null &`) | caught by the start-mark assertion: the runner returned with status 2 before the session began | not run |
| A3 | `trap 'exit 1' TERM` | caught: `... status 1` | **passes 6/6** |
| A4 | `trap 'exit 130' TERM` | caught: `... status 130` | not run |
| A5 | EXIT trap emptied: the two `mktemp` folders kept | **survives 6/6**. 12 temp folders left, 2 of them holding the made-up token (N1) | **passes 6/6** |
| A6 | TERM noted, store written, then `exit 143` | caught by the store assertion (`:236`): `[ 'rv-fixture' ]` | not run |
| A7 | TERM re-raised (`trap - TERM; kill -TERM $$`) | caught: `status null, signal SIGTERM` (N2) | not run |
| T7 | stub `sleep 0`, correct runner | passes, as expected | not run |
| T8 | stub `sleep 0` with M5 | **passes**: M5 is no longer caught (S1) | not run |
| T9 | signal before the start mark | passes, as expected | not run |
| T10 | pid of `sh`, not of the runner | caught: `status null, signal SIGTERM` | not run |

**What the signal proves now (item 5).** The old signal came from `spawnSync`'s timer and the new one comes from the stub. Both are SIGTERM sent by pid to the runner's bash, and to nothing else. Neither reaches the process group. The foreground child (`docker.sh`, `sg`, the stub) gets nothing in either case. Bash does not see who sent it. In the new case it lands at a fixed point, after the stub has written its init line with the token and URL, its stderr with the addresses, and `review.md`. So the stage holds unredacted values when the trap runs, as in the old case when it worked. The store must stay empty, and that check means the same thing in both cases.

The new case proves as much as the old one meant to about the store after a signal during the session. It proves more: the signal always lands during the session, the runner must wait for it, and the status must be 143. M1 and A3 show the old case proved less.

Neither case covers a real stop of the job. Ctrl-C sends SIGINT to the whole group, and an Actions cancel or a `systemd` stop signals the session too. Both cases cover only `kill <runner pid>`.

### 383, 399 and 400 (item 6)

- The author's three local runs were at `c80acb08`, which is based on `d4007533`, from before #105. CI on `main` at `d4007533` also prints `383/383` (run 51876428688).
- CI's `400/400` on `c80acb08` ran on `refs/pull/106/merge`, `392a191`, GitHub's merge with `f57034a8`.
- The author's 383 check names are a subset of CI's 400. The difference is exactly the 17 checks #105 added (`ci/names-*.txt`).
- The earlier 399 was at #105's head `a6258c19`, a different base. CI printed 399 there too. At `e3356420` the count was 394.
- My three runs at this head print the same 400 names as CI at this head, with no FAIL.

No check that should run was skipped.

### The sentences (item 8)

I checked each figure of the body and the comment against the author's `runs.tsv` and `*.jsonl` and against my own runs. All hold except the `sleep 4` sentence (S1):

- Start mark 0.85 to 9.28 s quiet, with 11 runs over 2 s; 6.79 to 19.46 s with the stand-in; 0.82 to 2.65 s busy.
- Signal 2 to 73 ms after the start mark; end mark 4.002 to 4.267 s after the signal; status 143 in all 40 runs.
- Loads and run lengths as stated. The busy block took 163 s.
- The pacing held in every run.
- The old case failed 20/20.
- `main`'s case passes with M1. My `main-M1` agrees.
- `qa.test.sh` printed 383/383 three times at `c80acb08`.
- 25 distinct jobs pass on `c80acb08` (`pr-guards` ran twice there). CodeRabbit and publish were skipped.
- "Six wrong changes" are five of `run-case.sh` and one of the stub (T6), as the body says.
- The two removed helpers were used only by this case.
- The body has 36 lines of the author's text, under the fixed headings in order.

**CodeRabbit** reviewed this head (its summary comment covers `386a94bb`): "No actionable comments", and 5 pre-merge checks passed. There is no finding to class.

## Blockers

None.

## Should fix

**S1. The body and the comment say the stub's `sleep 4` "does not decide pass or fail". It does, for a `run-case.sh` that does not wait for the session.**

- Where: `evals/review/run-case.test.mjs:110`; body, Tradeoffs, clock (2); comment 8129155685, "Clocks the case still rests on".
- The reason the body gives holds only for a runner that runs the session in the foreground: "bash runs a trapped signal only after the foreground command ends". M5 breaks exactly that property, and the 4 s are what catch it. With `sleep 0` and the session run as `& wait $!` (T8), the case passes 6/6. With `sleep 4` (M5), it fails with `run-case.sh returned before the stub session ended ... status 143`. The body lists M5 among its caught wrong changes.
- The sentence is true for flakiness: no length of the sleep fails a correct runner (T7). It is not true as written.
- Fix, in the body and the comment only, no code: "For a run-case.sh that waits for the session, its length cannot change the result. It is the 4 s by which a run-case.sh that does not wait returns before the end mark, so it is what catches that wrong change."

## Notes

**N1. The case does not check the runner's two `mktemp` folders after the signal.**

- Where: `evals/review/run-case.sh:24`.
- A5 empties the EXIT trap. The case, and the whole file, still pass 6/6. The run left 12 temp folders, and 2 of them held the made-up token.
- `main`'s case passes the same (`main-A5`), so this PR adds nothing here. The case's name is about the store, and the store stays empty.
- `evals/review/README.md:109-111` says only a killed run leaves those folders. No test pins that a TERM does not.
- A test-only remedy, outside this PR: run the case with its own `TMPDIR` and assert it is empty afterwards.

**N2. The case pins status 143; `evals/review/README.md:108` says only that a signalled runner "exits non-zero".**

- Where: `evals/review/run-case.test.mjs:232`.
- A runner that re-raises SIGTERM after its cleanup (A7) fails the case with `status null, signal SIGTERM`, although a shell would read its exit as 143. This is a choice, not a flake.
- If 143 is the contract, the README could name it.

**N3. The first assertion's message says "within 120 s" for any return before the session.**

- Where: `evals/review/run-case.test.mjs:224`.
- A2's runner exited with status 2 at once, and the case printed `did not start a stub session within 120 s: status 2`.
- The status it prints is enough to diagnose it. Wording only.

**N4. Limit. The stub signals its runner by pid number, whether or not the runner still exists.**

- Where: `evals/review/run-case.test.mjs:110`.
- In A2 the runner had returned before the stub started, and the stub's start mark appeared afterwards: the orphaned stub sent its TERM to a pid that was no longer its runner. The same can happen if the 120 s SIGKILL lands while `docker.sh` is starting.
- With `pid_max` 4194304, reuse of that number within seconds is very unlikely. It happens only with a broken runner or at the limit.
- I take no new stop or check into this pull request for it. Left: the stub signals by pid without checking the pid is still its runner.

## Not verified

- Signals sent to the whole process group (Ctrl-C, an Actions cancel): neither the old case nor the new one covers them, and I did not try them.
- Behaviour with a shell other than dash or bash as `sh`.
- The direct `exec docker` path of `scripts/docker.sh`: codebox lacks the docker group, so all my runs went through `sg docker`. CI's runs went through `exec docker` and passed.
- `npm run lint` locally: CI's `lint` job on this head is my evidence.

```json
{
  "verdict": "pass with conditions",
  "commit": "386a94bb26cfedd5fa8b83f316a52fb2ab263b53",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "The body and the comment say the stub's sleep 4 does not decide pass or fail; it is what catches a run-case.sh that does not wait (T8 passes with sleep 0)",
      "evidence": [
        { "file": "evals/review/run-case.test.mjs", "line": 110 },
        {
          "command": "the head's test with the stub's sleep 4 made sleep 0 and run-case.sh's session run as '& wait $!' (mut-T8), then with sleep 4 (mut-M5)",
          "output": "mut-T8: run-case: 6/6 passed; mut-M5: FAIL S1 ... run-case.sh returned before the stub session ended: it did not wait for the session: status 143, signal null"
        },
        { "link": "https://github.com/KaneNguyen03/poke-life/tree/c54bd8f7303acf39373f399f2b63d3a0b026149f/pr/106/386a94b/review-20261228T032839Z" }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "The case does not check the runner's two mktemp folders after the signal; the EXIT trap emptied survives here and on main",
      "evidence": [{ "file": "evals/review/run-case.sh", "line": 24 }]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "The case pins status 143 where the README says a signalled runner exits non-zero; a runner that re-raises SIGTERM fails it",
      "evidence": [{ "file": "evals/review/run-case.test.mjs", "line": 232 }]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "The start-mark message says within 120 s for any return before the session",
      "evidence": [{ "file": "evals/review/run-case.test.mjs", "line": 224 }]
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "Limit: the stub signals its runner by pid number whether or not the runner still exists",
      "evidence": [{ "file": "evals/review/run-case.test.mjs", "line": 110 }]
    }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "One author commit with one parent, changing only evals/review/run-case.test.mjs; GitHub's signed merge brings only #105's five files; plan-scope: Route: none needed; pr-title, harness-change and the guards' self-test (94/94) exit 0; merge-tree equals the tested tree" },
    "tests_added": { "result": "pass", "reason": "The PR changes only this test case; 20 quiet, 10 stand-in and 10 busy runs pass, and 13 of 14 wrong changes of run-case.sh or the stub are caught (A5 survives here and on main)" },
    "failing_first": { "result": "pass", "reason": "The author's log shows main's case failing 20/20 with a slowed git and the new case passing; I reproduced 10/10 failures of main's case with my own stand-in, then 10/10 passes of the new one" },
    "no_comments": { "result": "pass", "reason": "No added line is a code comment" },
    "no_secrets": { "result": "pass", "reason": "gitleaks on origin/main..HEAD finds no leaks; no .env tracked; the only values are the test's made-up token and documentation addresses" },
    "live_scenario": { "result": "pass", "reason": "Items 2 to 5 run by me: 20 quiet, 10 stand-in, 2 near-limit and 10 busy runs; main's case made to fail 10/10; 17 wrong changes on the head's case and 3 on main's" },
    "regression_case": { "result": "n/a", "reason": "plan-scope prints Route: none needed, not Route: fix" }
  }
}
```

Verdict: pass with conditions

