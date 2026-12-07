# Review 6217110668 on #51

- Reviewed commit: `f59df52282070c139f774cf6ba81674a6e8ae420`
- Submitted: 2026-12-07T07:18:29Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/51#pullrequestreview-6217110668

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit f59df52282070c139f774cf6ba81674a6e8ae420, run in a scratch clone on codebox (`scripts/qa/scratch.sh`; merging `main` 25b0b9b changes nothing: `git merge-tree --write-tree origin/main HEAD` gives `b3690ad`, the head's own tree).

**Pass with conditions.** The fix removes the S4 failure at its cause whatever `date` prints, and the signal cases now catch three mutants `main`'s test misses; but two defects in the new test code would hit a later PR: a failing link check prints output `save-log.sh` refuses (S1), and a signal case whose wait times out leaves its script running on the real tools (S2).

Logs: https://github.com/KaneNguyen03/poke-life/tree/2bf0a68ecc79d551c7acde599e6e4e96d2f08c8d/pr/51/f59df52/review-20261207T070420Z

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Allure self-test | `node --test scripts/qa/allure.test.mjs` | 35/35 (`verify-allure.txt`) |
| QA scripts self-test | `GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid bash scripts/qa/qa.test.sh` | 214/214 (`verify-qa-test.txt`) |
| Prettier 3.10.1 (lockfile, after `npm ci`) | `npx --no-install prettier --check --ignore-unknown` on the 3 files; `prettier --check scripts/qa` | clean; the two `.sh` files have no Prettier parser, as in the root `prettier --check .` |
| Scope | `node scripts/guards/plan-scope.mjs --pr 51`; `git diff origin/main...HEAD --stat` | no route needed; exactly the 3 paths |
| Secrets, per commit | `gitleaks git . --log-opts="origin/main..HEAD" --redact` (8.30.1, repo config) | 4 commits with changes (the 5th, the merge, adds none): no leaks |
| Addresses, per commit | each commit's added lines and message scanned for an IPv4, `ts.net`, `allure-docker`, a URL, a `:port`, a token shape (`commit-scan.txt`) | no match in any of the 5 |
| Author's saved logs | `gitleaks dir qa-logs:pr/51/ -c .gitleaks.toml --redact` | no leaks |
| Comments | `git diff origin/main...HEAD \| grep -E '^\+.*(//\|/\*\|#)'` | 1 line: the shebang inside the `date` stub's string, `allure.test.mjs:1232`; not a comment |
| Body | 39 lines; Why, What changed, Scope, Tradeoffs, Blast Radius, Verification, in order; label `harness` | ok; 35 cases, 214 checks and run 47714955181 match; two statements off (N3) |
| Workspace lint, typecheck, test, build | not run | no workspace path changed; the only lint that reaches `scripts/qa` is the root `prettier --check .`, run above |

## The cause

The PR body states the author's cause; I checked it from the script and the CI log before reading the author's report comment, and added the checks below.

`allure-run.sh:176` took the start with `date +%s%3N` before `db:reset`; `video.mjs:37` takes the stop with `Date.now()` after the merge. S4 asserts `start >= began`, `stop >= start`, `stop <= now`. Attempt 1 on `7e94bc6` (job 146354221554, line 434) failed with the bare `the run time`; attempt 1 on `88124d6` (job 146364385659, line 434) says `stop 1796612094338 is before start 1796612094640`, stop 02:54:54.338 and start 02:54:54.640 UTC (`cause/ci-88124d6-timeline.txt`).

- The runner stamped that `FAIL` line at **02:54:54.418**, after the case ended: the "start" lies 222 ms in the runner's own future, and the stop fits.
- A single clock step does not fit: from the line before `node --test` (02:54:31.955) to the `FAIL` line is 22.463 s of wall time, and node's monotonic `duration_ms` is 22.441 s; a backward step of the 300+ ms needed would make the wall time the shorter. A forward step undone by an equal backward step inside those 22 s would leave no trace, so this alone does not exclude it. Two clocks would need `date` to read other than the realtime clock `Date.now()` reads; nothing suggests that. Where `began` is taken can only make the start earlier.
- What carries the cause is the exact fit with a published defect. uutils issue [#15697](https://github.com/uutils/coreutils/issues/15697), "date: %3N (width on %N) drops leading zeros of nanoseconds", reported on `rust-coreutils 0.10.0-1ubuntu2~26.04.1`, Ubuntu 26.04's default `date`: `%3N` of `.005123456` prints `512`, of `.050123456` prints `501` (GNU `005`, `050`); closed by PR #15698 on 2026-10-24. A true start of .064, .006 or .000 (nanoseconds `0640…`, `00640…`, `000640…`) prints `.640`: the logged value, with 274-338 ms between the two reads. Over 250-500 ms between them, the defect fails 5-8% of runs (my enumeration over every instant of a second). The archive has 4 failing attempts in 37 since #45 merged: two named S4, two from before `ran` named nothing (`qa-scripts-history.tsv`).
- The runner image's software list (`Ubuntu2604-Readme.md`, image 20261129.15, from the job log) lists `coreutils 9.5-1ubuntu2+0.0.0~ubuntu25` and does not say which implementation that package selects, so the runner's `date` is not verified from a published list (`cause/published-sources.txt`). codebox has GNU `date` 9.4, which prints `005 050 011 123` (`cause/codebox-date.txt`): real uploads, made on codebox, were not affected, and no codebox run can reproduce this failure.
- The verdict needs only this, and it holds: the start is now `node -e 'process.stdout.write(String(Date.now()))'`, the stop's clock, so what `date` prints no longer matters. `git grep -nE '%[0-9]?N\b'` over the whole tree finds nothing. The remaining `date` calls use no `%N`: `scripts/qa/archive-pr.sh:30` and `scripts/qa/archive-review.sh:39` (`%Y%m%dT%H%M%SZ`, folder names; `archive-pr.sh` compares its stamp with the `qa-logs` tree), `evals/skills/run-trial.sh:38` (`%FT%TZ`), `:42` and `:52` (`%s`, a duration), and the skills' `%Y%m%dT%H%M%SZ` examples. `.github/` has no `date`.

## The one line in `allure-run.sh`

- Readers of `began`: only `allure-run.sh:205` (`video.mjs`, which needs a safe integer). `Date.now()` gives 13 digits of milliseconds and `process.stdout.write` adds no newline. `node` already ran twice before line 176 (`db_check` at `:79` and `:172`, `node scripts/dev-env.mjs` at `:73`).
- The window between `armed=1` and the start grew from about 2 ms (`date`) to about 81 ms (`node -e`) on codebox. Probe P3 (`probes/P3-*.txt`) stalls that command for 3 s with a wrapper on `PATH` and signals inside it, at the head and on `main`. Both give the same end state for every signal: TERM to the script 143; TERM, INT, HUP to the group 143, 130, 129; the only `npm` call is `db:destroy`; no container or volume; the results folder kept (`started=1`); the reading process gone. `db:destroy` with no database is `compose down -v` on nothing (`scripts/dev-env.mjs:191-214`). The state is the one `cleanup` already handled; only the window is longer.

## The new S4 case is a real pin

- With the line reverted (O11), the new case fails: `stop 1796619073262 is before start 9999999999999`. At the head it passes; S4's older case passes either way on codebox's GNU `date`.
- The script reads no other `date` in that case: a logging stub (`probes/P4-*.txt`) records 0 calls at the head and exactly one, `+%s%3N`, with the line reverted.
- The split of S4's run-time check (`allure.test.mjs:1284-1290`) keeps the three bounds of the old single assert; `now` is read once just before them, which is if anything stricter.

## `qa.test.sh` prints failing output

One real case broken in each wrapped file, one at a time, full `qa.test.sh` each time; each run exited 1 (`batch34.txt`, `wrap/`):

| File | Break | What `qa.test.sh` printed | Count |
| --- | --- | --- | --- |
| `qa-log.test.mjs` | SF4 expects `.001Z` | `FAIL qa-log.mjs unit tests (qa-log unit tests: 7/8 passed) (got 1, want 0)`, then `FAIL SF4: formSince is the merge time …`, its message and `+ actual - expected` | 213/214 |
| `review-verdict.test.mjs` | "a valid record" expects 3 findings | `FAIL a valid record: exit 0 and one line` and the diff | 213/214 |
| `eval-results.test.mjs` | p14 expects `failed` | `FAIL evidence text with \| is scored, not refused (p14-jwt-secret-default)` and the diff | 213/214 |
| `scratch.test.sh` | first check expects 1 | `FAIL new <branch> makes a folder and a clone (got 0, want 1)` among its 73 lines | 213/214 |
| `allure.test.mjs` | clean run's `upload.txt` gets a trailing `X` | `✖ a clean run: …`, the `AssertionError` with both values, the assert's `file:line` | 213/214 |

The three custom-runner files print the message and values but no `file:line`: their own reporter, not this PR. A pass prints one `ok` line (214/214 above). The old `grep '^FAIL' "$t/scratch"` printed only the `FAIL` lines; `ran` prints them all, prefixed `     | `, with the rest; `scratch.test.sh` ends with `[ "$fail" -eq 0 ]`, so a `FAIL` line always comes with a non-zero exit, and nothing greps `^FAIL` from that output. Nothing is lost.

What the output can hold, scanned on codebox (`tools/scan-output.mjs` names any environment variable whose value appears, home paths, tailnet-range addresses, `allure-docker-service`, `ts.net` and token shapes; then `gitleaks dir` with `.gitleaks.toml`; then `save-log.sh` to a scratch bare remote through `QA_LOGS_REMOTE`, as `qa.test.sh` does):

| Break in | Env values | Home paths | Tailnet-range | Report link | Tokens | gitleaks | `save-log.sh` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `qa-log.test.mjs` | none | none | 0 | 0 | 0 | 0 | exit 0, saved |
| `review-verdict.test.mjs` | none | none | 0 | 0 | 0 | 0 | exit 0, saved |
| `eval-results.test.mjs` | none | none | 0 | 0 | 0 | 0 | exit 0, saved |
| `scratch.test.sh` | none | none | 0 | 0 | 0 | 0 | exit 0, saved |
| `allure.test.mjs` | none | none | 4, all the test's own stub | output lines 267, 268, 280, 281 | 0 | 8 (`tailnet-address`, `allure-report-url`) | **exit 3**, "nothing was saved" (S1) |

Every `allure-run.sh` that `allure.test.mjs` starts gets a temporary `HOME` (`allure.test.mjs:195`, `:284`, `:308`), so no case reads the real `~/.config/allure`; the other four files never start it. S3's fake credentials stay out of its messages by design (`:1043` prints only the prefix). The git calls of `qa-log.test.mjs:157-186` and `allure.test.mjs:44`, `:722` use the real `HOME`, so a failing git there could print what git says about the user's own git setup; none of the outputs above held anything. I found no path by which a real address, credential or value of real configuration reaches this output: no Blocker. The stub link of S1 is the test's own constant (`allure.test.mjs:29-42`), computed in public source since #45, so printing it exposes nothing that is not public already.

## The signal cases

| Case | Before | After | No longer caught |
| --- | --- | --- | --- |
| load gate (`:1118`) | signal once `host busy` is printed; `code != 0`, no calls, no results folder | signal once the script is blocked (`S`) with a `sleep 20` child (`napping`); the same three, plus every child seen then is stopped (`:1129`) | nothing; the signal now always lands in the nap, where it almost always landed |
| TERM during `db:reset` (`:1142`) | signal once `hanging-reset` exists; 143, `kill -0` false, calls `[reset, destroy]` | also wait for the relayed `stub reset`; 143, no stub running when `db:destroy` starts (`:1151`), `/proc` state not running, same calls | nothing; a zombie now counts as stopped, which it is |
| TERM to the script (`:1163`) | the same with `hanging-web` | the same pattern (`:1172`) | nothing |
| S4 run time (`:1284-1290`) | `assert.ok(a && b && c, 'the run time')` | the same three bounds, three asserts with values | nothing |

A blank `running-at-destroy` (`:1151`, `:1172`) also passes when `db:destroy` never ran, but the calls assertion beside it catches that (K3).

#45's mutants, at the head and against `main`'s test (`mutants/`, `mutant-summary.txt`):

| Mutant (`allure-run.sh`) | Head | `main`'s test |
| --- | --- | --- |
| K1 the database armed before the load wait | caught: load gate (calls hold `destroy`) | caught |
| K2 `TERM` leaving the suite running (`stop_children`'s child block off) | caught: both TERM cases ("… stopped before db:destroy") and the load gate ("the load wait is stopped") | TERM cases only |
| K3 the database left behind (no `destroy` in `cleanup`) | caught: both TERM cases | caught |
| K4 an interrupt leaving the load wait running (`nap` without `child=$!`) | caught: load gate, "the load wait is stopped" | **survives** |

My own mutants, on the lines this PR changes or the assertions it adds:

| Mutant | Result |
| --- | --- |
| O1 `running()` back to `kill -0` (`:246`) | survives: the script reaps its children before the checks, so no case meets a zombie. A probe shows why the change is right: a zombie child reads `Z`, `running` false, `kill -0` true (`procprobe.txt`) |
| O2 the three waits back to the old events | survives in 1 run; the window is not deterministic |
| O3 `until` made a fixed 1 s sleep | caught: TERM to the script (no quota); both TERM cases (25% quota) |
| D1 `cleanup` runs `destroy` before `stop_children` | caught at the head ("db:reset is stopped before db:destroy", "the suite is stopped before db:destroy"); **survives `main`'s test** |
| O15 D1 with the stub's record at `:80` blanked | survives: that record is what catches D1 |
| O14 the load gate waits for `host busy` only, with K4 | caught: "the load wait is stopped" |
| O9 `began` taken after `db:reset` | survives (N2) |
| O10 `began` rounded down to the second | survives this run (N2) |
| O11 the line back to `date +%s%3N` | caught by the new case |
| O4 `ran` prints its file on a pass | caught: "a passing test file prints its one ok line, and nothing else" |
| O5 `ran` always passes | caught: "a failing test file run through a temp file gets its FAIL line" |
| O6 `ran` prints no output | caught: "and its output, which names the failing case", "and the failing line" |
| O8 the Allure call site back to `ok $? 0` (full `qa.test.sh`) | survives: 214/214 (N1) |

O4-O6 ran through `tools/ran-harness.sh`, which runs `qa.test.sh`'s own `ok`, `ran` and stub lines (`:500-507`) from the mutated file; O8 ran the whole `qa.test.sh`. No new test reads its expected value from the code under test: the S4 bounds come from the test's clock, the `ran` checks from literals.

`/proc/<pid>/stat` parsing (the helpers copied from `:237-259`): processes named `a) Z 1 (b`, `sp ace`, `x)` and `) S 999 )` parse to the state and parent `ps` reports, because the state follows the last `) `; a pid that is gone gives `null`, not running, no children. A child that exits between the two reads (the CodeRabbit fix of `7e94bc6`): 10 s of `children()` against a parent spawning short-lived children, in one scope at `CPUQuota=25%`, saw 21 children, 4 gone before their `cmdline` was read; the head's `napping()` threw 0 times, `aec1873`'s (`c.argv[0].endsWith`) once (`probes/vanish-fuzz-and-O15.txt`).

## Steadiness

At the head, one run at a time, each started only at a 1-minute load of 4 or less (`steady.txt`, `steady/`), 05:49-06:51 UTC:

- the whole `allure.test.mjs`, no quota: **10 runs, 0 failures**, 35/35 each (node time 145 s mean, 314 s max: the host was busy);
- both S2 TERM cases, the load gate and both S4 cases (`--test-name-pattern`) under `systemd-run --user --scope -p CPUQuota=25%`: **30 runs, 0 failures**, 5/5 each (25.5 s mean, 29.8 s max).

These runs show no new flake. They cannot show the fix: codebox's GNU `date` never produced the S4 failure. Nobody has looped the S4 cases 200 times; the author's loops covered the signal cases only.

## CI evidence

From the API (`ci/attempts.txt`; job logs of each attempt 1 in `ci/`):

- `3113f89`, run 47741027148: attempts 1-5 green, as the author says. `f59df52` (this head), run 47744091618: attempt 1 green.
- `7e94bc6` (47735422295) and `88124d6` (47738609962): attempt 1 failed in S4's run time, as the author says; attempts 2-5 of both green. `aec1873` (47734499942), which also had the defect: green on both attempts. `6cf541e` on `main` (47714955181) and `8dc55ec` (47503552140, attempt 1, 191/192): `FAIL Allure guard and video self-test` with no case named.
- So heads with the defect went green 10 times in 12, and 6 greens after the fix are what a 5-11% flake gives half to two-thirds of the time. What supports the fix is the mechanism and that it takes `date` out of the path, not the greens. **To watch on `main` after the merge:** any `FAIL Allure guard` in `qa-scripts`. `ran` now names the case, so an S4 `stop … is before start …` would refute this cause; anything else is a new flake.

## The author's departures

- **`allure-run.sh` changed.** True: the wrong value is the script's own `date` reading, not the test, and the body says so first with the CI values. Safe: the same value form for its one reader, and `node` was already required. It costs a later PR nothing.
- **The defect not reproduced; the runner's `date` not verified.** True and disclosed. The published issue reproduces it on Ubuntu 26.04's `rust-coreutils 0.10.0`, and the logged value fits it exactly; the runner's package is still unverified. Safe either way: the fix does not depend on the cause. Cost: none, but see "To watch".
- **The 200-run loops covered the signal cases only, before the S4 change.** True: `loop-before.txt` at `6cf541e` (156 + 44 runs) and `loop-after.txt` at `aec1873`, both `S2: an interrupt at the load gate` and `S2: TERM`, both before `7e94bc6`'s `?.`. Safe: my 30 quota runs include both S4 cases and `7e94bc6`'s change. Cost: on codebox they could not show the fix anyway.
- **The signal-case changes did not cause the CI failures.** True for both failures that name a case (S4). Worth carrying: they add three catches `main`'s test misses (K4, the load-wait part of K2, D1) and read a zombie as stopped, without weakening an assertion. Cost: S2 below.

## Findings

### Blockers

None.

### Should fix

- **S1. A failing link check prints the test's stub report link, and `save-log.sh` then refuses the output.** `qa.test.sh:17` (`ran`) and `:508` now print `allure.test.mjs`'s output on a failure. Its link checks compare text built from the stub link (`allure.test.mjs:29-42`: a tailnet-range address with a port and the `allure-docker-service` path): `:490` and `:899` print it in the diff, and `:485-488`, `:875`, `:876` would when the script relays the sender's output. Breaking `:490` and running `qa.test.sh` put it at output lines 267, 268, 280 and 281; `gitleaks dir` with `.gitleaks.toml` found 8 matches there, and `save-log.sh` exited 3, "nothing was saved". Before this PR that output was never printed. So a later PR that breaks the upload path gets a public job log holding a tailnet-shaped link and a failing log it cannot save as the skills ask. And if `archive-ci-run.sh` ever gets the job logs it now records as `(log not available)` (14 of 15 archived `failed-jobs.log`), `save-log.sh` at `archive-ci-run.sh:62` would refuse that attempt, and under `set -e` the scoring at `:63-65` too, so the run of `test-logs` fails. Fix: have `ran` replace tailnet-range addresses and `allure-docker-service` links with a placeholder before printing (or give those asserts a message that names the mismatch without the values). Then show a failing link check's output passing `save-log.sh`.
- **S2. A signal case whose wait times out leaves its detached script running after the case deletes its stubs.** The `finally` of the three cases only removes the temp home (`allure.test.mjs:1137-1138`, `:1158-1159`, `:1179-1180`); the script was started `detached` (`:216-220`) and is never stopped. Probe P5 (`probes/P5-timed-out-wait.txt`) does what a timed-out load-gate case does, with logging guards behind the stubs on `PATH`. Within 20 s the script went on to the next `uptime`, `docker ps -a` and `docker volume ls` for the checkout's project, and `npm run db:destroy`, all from `PATH`; it skipped `db:reset` only because that log's folder had gone with the home. On a real checkout those are the real `uptime`, `docker` and `npm`, and the node test waits on the script's pipes until it ends. By reading (P5 covered the load gate): in the TERM cases the hanging stub never exits (`setInterval`, `:95`), so on codebox it stays running, and on CI the job runs to its 5-minute limit with no `ran` output. That is the one failure this PR still cannot name. The new waits make a timeout easy to reach: `napping` needs `argv[1] === '20'` (`:259`), so a later PR that changes `nap 20` (`allure-run.sh:145`) fails the load gate after 60 s with a bare `Error: timed out` (`:235`), then hits all of the above. `await p.done` (`:1127`, `:1149`, `:1170`) has no limit, so the body's "one 60 s limit" holds per `until` call only. Fix: in each `finally`, before `s.cleanup()`, stop the script's group (`try { process.kill(-p.child.pid, 'SIGKILL'); } catch {}`) and any `hanging-*` stub by its recorded pid, since `setsid` puts the stub in its own session. Let `until` take a description it puts in its error, and give the three cases a `{ timeout }` so `node:test` fails and names them.

### Notes

- **N1. The five `ran` call sites are not pinned.** `qa.test.sh:312`, `:313`, `:377`, `:480`, `:508`. The stub files pin `ran` itself, but O8 passes 214/214, so a later edit can bring back the case-less `FAIL` line unnoticed. This is a missing guard, not a defect at this head, hence a Note under this brief's bar. Fix: one check, for example `ok "$(grep -cE '2>&1; ran \$\?' "$0")" 5 "…"`.
- **N2. The run start is bounded, not placed.** `video.mjs:35` says the time is "the run's, from the reset of the database to the merge", but O9 (start after `db:reset`) survives, and O10 (start rounded to the second) survives whenever a case crosses a second boundary. This predates the PR. Fix: the stub `npm` records `Date.now()` at `reset`, and S4 asserts `start <= reset`.
- **N3. Two statements in the author's evidence are off.** Why says `qa-scripts` was red "on attempt 1 of this PR's first two heads", but the first head, `aec1873`, was green on both attempts; the red first attempts were the second and third heads, as Verification says. Verification also calls `3113f89` "the head"; the head is now `f59df52` (green, 1 attempt). And in the build comment, mutants 2 ("TERM leaving the suite running") and 4 ("an interrupt leaving the load wait running") are the same change (`stop_children`'s `if false`). My K4, a separate change, is caught at the head anyway.
- **N4. Failing `node --test` output carries absolute paths.** On codebox they are `file:///home/<user>/…`, and the author's `pin-red-before-fix.txt` already holds one. That is not a credential or an address; I note it because this output now goes to saved logs.
- **N5. One window in the script is still untested.** A trapped signal handled between `… &` and `child=$!` (`allure-run.sh:121`, `:126-127`) leaves `child` empty, so `cleanup` would destroy while `db:reset` runs. The window is microseconds wide and predates the PR; the new waits deliberately start after it.

## Not verified

- The runner's `date` package and version: no published list names it, and checking on the runner would need a CI change or a re-run, which this review may not do.
- The uutils defect itself, since installing `rust-coreutils` here was not asked for. The cause rests on the logged value, the runner's timestamps and uutils #15697.
- Whether the test's stub address equals any real host. Comparing would mean reading the private configuration. It is public in the test source since #45, so S1 adds no exposure.
- The fix's effect on CI beyond the 6 greens above: codebox cannot reproduce the failure.

## Checklist

- `scope`: pass. Exactly the three paths. `allure-run.sh` is named first in the body with the CI values, and the wrong value is the script's, not the test's.
- `tests_added`: pass. The new S4 case pins the start's source, the stub test files pin `ran`, and the signal cases gain `:1129`, `:1151` and `:1172`.
- `failing_first`: pass. The author's `pin-red-before-fix.txt` shows the new case red (`stop 1796612866364 is before start 9999999999999`), though without its command or exit code. No author log shows the `ran` checks or the three new assertions red first. I made each fail myself: O11, O4-O6, K4 and D1.
- `no_comments`: pass. The comment grep's only match is a shebang inside a string (`allure.test.mjs:1232`).
- `no_secrets`: pass. gitleaks is clean on the commits and on the author's saved logs, and no address, port, link or token appears in any commit's added lines or message. My saved logs passed `save-log.sh`'s scan; the one output that held the stub link is saved redacted, with a note.
- `live_scenario`: n/a. No product path changed (`plan-scope.mjs`: no route needed). This is test and harness code, and `allure-run.sh` ran only against the tests' stubs.

```json
{
  "verdict": "pass with conditions",
  "commit": "f59df52282070c139f774cf6ba81674a6e8ae420",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "A failing link check prints the test's stub report link, and save-log.sh then refuses the output",
      "evidence": [
        { "file": "scripts/qa/qa.test.sh", "line": 17 },
        { "file": "scripts/qa/qa.test.sh", "line": 508 },
        { "file": "scripts/qa/allure.test.mjs", "line": 490 },
        {
          "command": "break allure.test.mjs:490, run qa.test.sh, gitleaks dir -c .gitleaks.toml, then save-log.sh to a scratch remote",
          "output": "gitleaks: 8 findings (tailnet-address, allure-report-url) at output lines 267, 268, 280, 281; save-log exit 3: nothing was saved"
        }
      ]
    },
    {
      "id": "S2",
      "severity": "should-fix",
      "title": "A signal case whose wait times out leaves its detached script running after its stubs are deleted",
      "evidence": [
        { "file": "scripts/qa/allure.test.mjs", "line": 1137 },
        { "file": "scripts/qa/allure.test.mjs", "line": 259 },
        { "file": "scripts/qa/allure.test.mjs", "line": 1127 },
        {
          "command": "probe P5: start the load-gate case, wait until napping, then do what finally does (s.cleanup()) with logging guards on PATH",
          "output": "within 20 s the script ran uptime, docker ps -a, docker volume ls and npm run db:destroy from PATH"
        }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "The five ran call sites are not pinned (O8 passes 214/214)",
      "evidence": [{ "file": "scripts/qa/qa.test.sh", "line": 508 }]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "The run start is bounded, not placed (O9, O10 survive); predates the PR",
      "evidence": [{ "file": "scripts/qa/allure.test.mjs", "line": 1240 }]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "Two statements in the author's evidence are off (head count, duplicate mutant)",
      "evidence": []
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "Failing node --test output carries absolute home paths into saved logs",
      "evidence": []
    },
    {
      "id": "N5",
      "severity": "note",
      "title": "A signal between the fork and child=$! is untested; predates the PR",
      "evidence": [{ "file": "scripts/qa/allure-run.sh", "line": 126 }]
    }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "exactly the three paths; allure-run.sh named first in the body with the CI values" },
    "tests_added": { "result": "pass", "reason": "new S4 pin, stub test files for ran, three new signal-case assertions" },
    "failing_first": { "result": "pass", "reason": "author's red log for the new case; reviewer made it and each ran check fail (O11, O4-O6, K4, D1)" },
    "no_comments": { "result": "pass", "reason": "only grep match is a shebang inside a string at allure.test.mjs:1232" },
    "no_secrets": { "result": "pass", "reason": "gitleaks clean on the commits and the author's logs; no address, port, link or token in any commit" },
    "live_scenario": { "result": "n/a", "reason": "no product path changed; plan-scope needs no route" }
  }
}
```

Verdict: pass with conditions

