# Review 6504127636 on #101

- Reviewed commit: `dfefdef633dccad01e3b95e091c590b21eac3f3a`
- Submitted: 2026-12-25T04:28:00Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/101#pullrequestreview-6504127636

Independent QA review (re-review) by a Claude Opus 5.5 agent working for Kane, of commit dfefdef633dccad01e3b95e091c590b21eac3f3a, run in a scratch clone of that head (merged with `main` `78c379bf`: the same tree) and a local rehearsal stack (`local-qa101b`, project `poke-life-rehearsal`) on the project's host.

**Verdict: pass with conditions.** S1 to S4 of my first review are closed, each shown on this head: a restore no longer ends on a line the data contradicts (34 injected faults and 20 signal endings, live), no `curl` reads a user configuration, and every number and check I could not pin last round now turns a test red. One thing must still change: when the temporary folder fills, the log pipeline that serves the report turns a cleanup or reset that succeeded into a job that exits 1 and sends an empty report, which `main` never did (SF1).

Logs: https://github.com/KaneNguyen03/poke-life/tree/f1b97cab16827086903c7069f710d12dde534038/pr/101/dfefdef/review-20261225T042707Z (each `NN` below is a file there; captured requests kept with the key masked).

The jobs and the restores ran under `env -i` or in a scratch copy with only the variables named in the logs; receivers were listeners of mine on `127.0.0.1`, the R2 stand-in a loopback HTTPS server, and the rehearsal's `infra/.env`, credentials file and job environment held throwaway marker strings. Nothing reached Sentry, R2, Cloudflare or a registry. Every heavy step (`npm ci`, the checks, the image, the deploy, the fault and signal runs, the loop, the mutants) started at a 1-minute load of 7 or less after the gate (`01`, `20`, `21`, `70`, `71`); the seed (one `compose run`) and the single live run of 2.9 started without it, at loads 21 and 22.

## What I ran

| Check | Result |
| --- | --- |
| `ce1b8597` | GitHub's merge (`gh api …/commits/ce1b8597`: `verified true, valid`), two parents `cdbfd6da` and `78c379bf`, tree equal to `git merge-tree --write-tree cdbfd6da 78c379bf`; its four files are #100's, none of this pull request's ten |
| `git diff --stat ce1b8597 dfefdef6` | seven files, each named in `## Scope`; against `main` still the ten files, `plan-scope`: `Route: fix between plan PRs. 10 changed.` |
| Clean clone (`01`) | `node --test infra/test/` 137/137, `ops` 16/16, lint, typecheck, `npm test` (11, 206, 151, 648, and node suites 99, 18), build, lint again, guards 94/94, `doc-links` ok |
| CI on `dfefdef6` (`03`) | 25 jobs pass (`agent-guard`, `api`, `audit`, `build`, `defect-register`, `deploy-script`, `docs-links`, `e2e`, `guards-selftest`, `harness-change`, `image`, `lint`, `migrate-diff`, `plan-scope`, `planted-defects`, `planted-defects-db`, `planted-defects-e2e`, `planted-defects-v1`, `planted-runner-selftest`, `pr-title`, `qa-scripts`, `review-scorer-selftest`, `secret-scan`, `typecheck`, `unit`) and `CodeRabbit`; `publish` and `review-verdict` skipped |
| Image, rehearsal | `local-qa101b` built in 81 s (load 6.4), `deploy: local-qa101b is ready`, seeded by the real reset job (373 orders), a 1.5-million-row table, a 61 MB dump, `poke` made to differ from it (`live` vs `dump`, one order's note) |

### Item 2: S1, live

**My case of round one** (`20`): a `scripts/docker.sh` in a copy of `infra/` that fails only the first `… datname = 'poke'` query with Postgres's recovery message, then passes every call to the real one.

| Script | Exit | Last line | `orders` checksum before, after | Databases after |
| --- | --- | --- | --- | --- |
| `cdbfd6da` (round one) | 0 | `… now holds <dump>` | `54f8735a835a`, `54f8735a835a` | `poke poke_incoming` |
| `dfefdef6` | 1 | `restore: the database server did not answer, so nothing was written and database poke of compose project poke-life-rehearsal is unchanged; run this again once it answers` | `54f8735a835a`, `54f8735a835a` | `poke` |

**The same fault at every other read the script decides on**, each as a failure, an empty line, a notice line in front of the number, and two lines (32 runs, `20`):

| Read | Side of the trap | Last line (all four faults) | Exit | Data |
| --- | --- | --- | --- | --- |
| does `poke` exist | before | `… did not answer, so nothing was written …` | 1 | unchanged, `poke` only |
| tables in `poke` | before | the same | 1 | unchanged |
| first session count | before | the same | 1 | unchanged |
| does `poke_incoming` exist | before | the same | 1 | unchanged |
| tables in `poke_incoming` after the load | after | `… is unchanged: it holds what it held before` | 1 | unchanged, scratch dropped |
| session count before the swap | after | the same | 1 | unchanged, scratch dropped |
| report: does the kept copy exist | after (swap committed) | `cannot tell whether …` | 1 | the dump in, `poke_before_<stamp>` |
| report: is the scratch database gone | after (swap committed) | `cannot tell whether …` | 1 | the dump in, `poke_before_<stamp>` |

No ending's line is contradicted by the data, and no ending exits 0 without the dump in place.

- **`count_in`** (`infra/restore.sh:55`–`:61`) assigns `answer` on every call before it looks at it, so a stale value cannot pass for this call's; it accepts only `^[0-9]+$`. `exists` runs inside `if`, which turns off `set -e` there, but `fail` ends with `exit 1`, which `if` does not swallow: the `exists`, `tables` and session rows above end on `fail`'s line, exit 1.
- **`report`**: `now holds` (`:113`) needs the probed name present and `<db>_incoming` gone. With the kept copy, that is the committed swap. Without one (a new target), it is the committed rename. The new `cannot tell` (the kept copy and the scratch database both there) can only come from a `poke_before_<stamp>` that another restore started in the same second made; `cannot tell` is then the truth. Its other branch, either probe failing or not answering 0 or 1, is the last two rows.
- **The twenty signal endings** (`21`), again in a real pseudo-terminal (Ctrl-C written to it, TERM to the group, the terminal closed): first checks 130/130/130/143/killed by HUP, `poke` unchanged; load and swap 130/130/130/143/1, `is unchanged` where a line could be printed, unchanged; report 0/0/0/0 with `now holds`, and 1 after the hang-up (the terminal gone), the dump in each time. Each the same as on `cdbfd6da`, no Postgres restart, nothing left running.

### Item 3: S3, closed

Both calls start `curl -q` (`infra/backup.sh:75`, `infra/systemd/poke-life-job.sh:97`); `restore.sh` has no `curl`, and the third match, `poke-life-job.sh:110`, is a message. With `location` and `trace-ascii` in the file `curl` 8.5 reads under each of `HOME` (`.curlrc`), `CURL_HOME` (`.curlrc`) and `XDG_CONFIG_HOME` (`.curlrc`; this `curl` ignores `curlrc` there, `main`'s copy shows it), at the head: the report got its 301 and stopped (`Sentry did not take the report … (HTTP 301)`), the copy got its 307 and stopped, nothing reached the redirect target, no trace file, no file holding a key. `main`'s copy under the same files followed 50 redirects and wrote a trace holding the access key id (`25`). Live: 2.9's command with that `.curlrc` in `HOME`, one request at my listener, none at the target, no trace, `last_line` as the runbook quotes, nothing left in `infra/` (`26`).

### Item 4: the copy counts only on a 2xx

A 3 MB dump (so `curl` sends `Expect: 100-continue`) against my HTTPS stand-in, the same inputs through `main`'s `backup.sh` and the head's (`40`):

| Answer | `main` | Head |
| --- | --- | --- |
| 200 | 0, `answer-body-200backup: copied …` | 0, `backup: copied … off the host` |
| 204 | 0, `copied` | 0, `copied` |
| 301, 307 | 0, `answer-body-30xbackup: copied …` (no copy made) | 1, `… made no off-host copy: the endpoint answered HTTP 301` (307), dump kept |
| 400, 403, 500 | 1, `… failed or passed its deadline of 6 s` | the same |
| closes the connection | 1, the same | 1, the same |
| never answers | 1 after 6.1 s (deadline 6 s) | 1 after 6.1 s |
| 200 with a 2 MB body | 0, the 2 MB body written to standard output, then `copied` | 0, `copied`, no body |
| explicit `100 Continue`, then 200 | 0, body glued to `copied` | 0, `copied` (`%{http_code}` reads the final 200) |

No answer body or key reached standard output, standard error or a file at the head. `--fail` takes 400 and up (exit 22 first), the new check takes everything else that is not `2??`; no answer ended in `copied` without a 2xx, and no 2xx was called failed. Through the job, the report's `last_line` was `backup: wrote poke-life-<time>.dump, but made no off-host copy: the endpoint answered HTTP 301`: the status is the only thing of the answer (`50`). A receiver that answers 2xx before it has read the upload would still count; that is HTTP's limit, the same on `main`.

### Item 5: N4 (stand-in `docker.sh`, the real scripts; `50`)

| Temporary folder | cleanup / reset that succeed | a failing cleanup | backup, no credentials |
| --- | --- | --- | --- |
| missing | exit 0, the same lines and order as `main` | 1, then `… was not sent, as no temporary file could be made` | 1, `backup.sh`'s lines, then the same line |
| not writable | the same | the same | the same |
| **full** | **exit 1, a report with an empty body sent** (`main`: 0, nothing) | 1, an empty report | 1, an empty report |

(The file-size limit below also stopped the stand-in dump's write, for `main` and the head alike, so the backup row under "full" shows only that both fail.) With no log file the job runs `run` directly: its lines reach the journal on their own streams in `main`'s order, and only the script's own temporary files are ever removed. **Full** is SF1. I could not make a full `tmpfs` without sudo here (`unshare -rm`: "write failed /proc/self/uid_map: Operation not permitted"), so I filled it with a file-size limit (`ulimit -f 0` on the job, its output read through a pipe outside the limit): every write to a regular file fails, as on a full folder. `tee` behaves the same on a real `ENOSPC`: `tee /dev/full` prints `No space left on device` and exits 1, and the job's own pipeline shape with a `run` that succeeds exits 1 under `pipefail`.

### Item 6: N9

With an empty `infra/.current`: `poke-life-job.sh backup` prints `backup: infra/.current names no deployed tag, so there is no database to back up` and exits 1, the line and status `main`'s `backup.sh` gives, then its report; the cleanup and the reset still refuse with `poke-life-job: infra/.current names no deployed tag, so there is no API to run the job with` (`50`).

### Item 7: the tests

The three `infra/test` files 30 times at the head, runs 16 to 30 with two `while :; do :; done` loops of mine on both cores (pids 2872556 and 2872557, stopped after run 30, none left): 30 of 30 green, 77 tests each, 41–56 s a run at loads 2.3–27.5 (`70`; the gate read 7 or less before it started). The slowest bounded tests: the receiver that never answers 5.15 s of 9 s; the report's 5 s, 5.35 s for the test with its arrival-to-end window of 4.5–6.5 s (`infra/test/job.test.mjs:528`); the stop at the limit 1.21 s of 10 s; the 36 tries 1.30 s (a stand-in `sleep`). No run was re-run.

Red first (`04`): the head's tests against `ce1b8597`'s scripts fail restore 4 of 24 (the failed first existence, table and session counts, the rename with the scratch database left), job 5 of 33 (three `.curlrc`, no temporary file, the backup's tag message), backup 7 of 20 (three `.curlrc`, the command line, 200, 301, 307); against `44044b0c`'s `backup.sh`, 3 of 20 (200, 301, 307). The author's counts.

Mutants, each alone in a copy of the head, then `node --test` of the file `deploy-script` runs for it (`71`):

| Mutant | Result | Red test |
| --- | --- | --- |
| M1 job: 2 tries, not 36 | killed | tries the database 36 times, 5 s apart … |
| M2 job: the report's limit 8 s, not 5 | killed | gives up on a report that gets no answer after 5 s |
| M3 job: the body file kept | killed | leaves no file in the temporary folder after a report |
| M4 job: control bytes kept in `last_line` | killed | keeps control bytes, a tab and non-ASCII out of last_line … |
| M5 job: the first `SENTRY_DSN` line wins | killed | sends to the last SENTRY_DSN line … |
| M6 restore: no session check before the swap | killed | refuses at the second session check … |
| M7 backup: 2 tries, not 36 | killed | tries the database 36 times … and dumps nothing |
| R1 restore: `count_in` takes any answer, not only a number | **survived** | |
| R2 restore: `now holds` without `left == 0` | killed | never says the dump is in, nor exits 0, when the rename fails and the scratch database is left … |
| R3 job: no `-q` in the report | killed | the three `.curlrc` cases |
| R3 backup: no `-q` in the copy | killed | the command line, `HOME`, `CURL_HOME` (and `XDG_CONFIG_HOME`) |
| R4 backup: the copy counts below 400 | killed | … 2xx answer: 301, 307 |
| R5 job: no fallback when the log cannot be made | killed | runs the job, with its own status, when no temporary file can be made … |

The tree was clean after each. R1: the tests fail a query (exit status) but never answer one with something that is not a number; my live matrix shows the check at work (the empty, notice and two-line rows of item 2). Without it, an empty answer to the first existence query skips the session checks and the run ends `is unchanged`, exit 1, after loading: still true, but no longer "before it writes" (N4).

### Item 8: the runbook

Steps 2.9, 2.11 and 5 at the head, read top to bottom. Every command pastes as printed (`$P` is set in step 4; the leftover's drop command reads `$P -d postgres -c 'DROP DATABASE "poke_incoming" WITH (FORCE)'`). Every quoted message is the script's at this head: `restore: about to write …`, `… now holds <dump>`, `cannot tell whether …`, `database poke_incoming is left from an earlier run; …`, `restore: the database server did not answer, so nothing was written …`, the report's lines in 2.9, and 2.9's `last_line`. Step 5 now says `--force` replaces a leftover without asking and that only a run without it refuses; nothing on the page says the next run refuses a leftover. After `did not answer` and after `cannot tell`, it says to wait until step 4's first command prints a size again, list the databases, and read them by `poke_before_<UTC time>`; that is safe, as both mean nothing more is written until Kane runs the step again. The copy's new line is not quoted; 2.11's "keeps the dump, fails, and says so" covers it. One sentence is not true: 2.9's `… was not sent, as no temporary file could be made`: "the temporary folder (`/tmp`, or `TMPDIR`) is full or missing; the job itself ran" (`docs/runbook.md:306`–`:307`). On a full folder that line does not appear, and a job that succeeded is called failed (SF1).

### Item 9: the body, the table, CodeRabbit

The body holds 39 lines of the author's text and the attribution, the six headings in order. Its figures match mine, apart from two left from `44044b0c`: `node --test infra/test/` reads 133/133 (137 at this head) and the loop's "73 tests each" (77 at this head, `70`); a figure to update, nothing more. "Left" with the verification comment of `44044b0c` names my N1, N2, N3, N5, N7 and N11 truly; N6 and N8 are now in the runbook, N4, N9 and N10 are fixed. The corrected rows: the restart row says the session check runs twice and the last second is not covered; the N5 row says it is fixed for a run without `--force` and what step 5 does. Both are true. No added code comment, no machine path, address or port in any added line, `gitleaks git` over `cdbfd6da..dfefdef6` (four commits): no leaks. CodeRabbit reviewed this head (review 6503746442): its findings are classed in N3.

## Blockers

None.

## Should fix

**SF1. A full temporary folder turns a cleanup or reset that succeeded into a failed job.** `infra/systemd/poke-life-job.sh:131` runs the job as `{ run … | tee "$log" >&2; }` under `set -o pipefail`. When `mktemp` (`:126`) succeeds but writing to the log then fails (a full `tmpfs` `/tmp`, a full disk), `tee` keeps copying to the journal but exits 1, and the pipeline's status becomes the job's: `finish` exits 1 and reports it. `compose run` always writes `Container … Creating` to stderr, so the cleanup and the reset meet it on every run (`50`):

```
cleanup-ok-full  head exit=1 requests=1   (main: exit=0 requests=0)
  | {"event":"sandbox_cleanup","deleted":0}
  | Container x-api-run-1 Creating
  | tee: <run>/tmp.…: File too large
  | …/poke-life-job.sh: line 89: printf: write error: File too large   (five lines, 89 to 94)
  | poke-life-job: sent a report of this failure to Sentry
reset-ok-full    head exit=1 requests=1   (main: exit=0 requests=0)
```

The report itself is empty (the body file could not be written: the request's body was 0 bytes), so Sentry would answer 400; my listener took it. A failed job's own status (say 3) is replaced by 1 the same way, as `pipefail` returns the rightmost failure. Runbook 2.9 (`docs/runbook.md:306`–`:307`) says a full folder gives `… was not sent, as no temporary file could be made` and "the job itself ran", which is not what happens. Fix: keep `run`'s status, not `tee`'s (`PIPESTATUS[0]`, or `tee "$log" || cat`), check that the body file was written before sending, and a test with a `tee` or `ulimit -f 0` that makes the log unwritable. CodeRabbit found the same on this head (valid).

## Notes

These are limits; I ask for no new behaviour.

- **N1.** The `XDG_CONFIG_HOME` case of the `.curlrc` tests (`infra/test/backup.test.mjs:518`, `infra/test/job.test.mjs:501`) writes `.curlrc`, the file this host's `curl` 8.5 reads there; CodeRabbit reports a `curl` 8.21 that reads `curlrc` instead. On such a `curl` the case would pass without its file being read. `-q` covers both; the tests prove it only for the name the test's `curl` reads. A line in "Left" would do: "the XDG case of the `.curlrc` tests uses `.curlrc`, the name `curl` 8.5 reads".
- **N2.** `now holds` trusts that no other restore runs at the same time: two restores of the same database started in the same second share `poke_before_<stamp>`, and one started on a new target that another process creates meanwhile reads the target as its own. Step 5 runs one restore at a time. For "Left": "two restores at once, of the same database, can read each other's work."
- **N3.** CodeRabbit on this head (review 6503746442), classed: the job's status after a failed log write (valid, SF1); the XDG fixture name (valid for a newer `curl`, not for this host's, N1); a deadline for the `SENTRY_DSN` lookup (not shown: `compose config --environment` does not ask the daemon, round one's `23`); a new target created by another process (valid only for concurrent work, N2).
- **N4.** No test answers a count with something that is not a number, so `count_in`'s `^[0-9]+$` (`infra/restore.sh:56`) can go with every test green (R1, `71`). It works live (item 2). For the checklist's `tests_added` to pass, one restore test whose stand-in answers an empty line would do.

## Not verified

- Sentry and R2 themselves: every request went to my listeners.
- A full `tmpfs`: I could not mount one without sudo; a file-size limit stood in (SF1), and `/dev/full` showed `tee` on `ENOSPC`.
- A real systemd stop at a time limit, and an installed unit.

```json
{
  "verdict": "pass with conditions",
  "commit": "dfefdef633dccad01e3b95e091c590b21eac3f3a",
  "findings": [
    {
      "id": "SF1",
      "severity": "should-fix",
      "title": "A full temporary folder turns a cleanup or reset that succeeded into a failed job (exit 1) with an empty report; runbook 2.9 says otherwise",
      "evidence": [
        {
          "file": "infra/systemd/poke-life-job.sh",
          "line": 131
        }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "The XDG_CONFIG_HOME case of the .curlrc tests uses .curlrc, the name curl 8.5 reads; a newer curl reading curlrc would let it pass unread",
      "evidence": [
        {
          "file": "infra/test/backup.test.mjs",
          "line": 518
        }
      ]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "now holds trusts that no other restore runs at the same time (same-second kept name, a target created meanwhile)",
      "evidence": [
        {
          "file": "infra/restore.sh",
          "line": 113
        }
      ]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "CodeRabbit on this head classed: log-write status valid (SF1), XDG name valid for newer curl only (N1), DSN lookup deadline not shown, concurrent target creation valid only for concurrent work (N2)",
      "evidence": [
        {
          "file": "infra/systemd/poke-life-job.sh",
          "line": 68
        }
      ]
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "No test answers a count with something that is not a number: count_in's number check can be removed with every test green",
      "evidence": [
        {
          "file": "infra/restore.sh",
          "line": 56
        }
      ]
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "plan-scope --pr 101: Route fix between plan PRs, 10 changed; ce1b8597 is GitHub's verified merge of main with #100's four files only; ce1b8597..dfefdef6 touches seven files of ## Scope"
    },
    "tests_added": {
      "result": "fail",
      "reason": "count_in's number check (restore.sh:56) has no test that fails without it: mutant R1 survives (N4); every other change of this round, and M1-M7, turn a test red (log 71); the full-folder path of SF1 has no test"
    },
    "failing_first": {
      "result": "pass",
      "reason": "the author's red runs at ce1b8597 (restore 4, backup 4, job 5) and at 44044b0c (301, 307, 200 body); 12 of my 13 mutants of this round turn a test red; R1 survives (N4)"
    },
    "no_comments": {
      "result": "pass",
      "reason": "no added code comment in the ten files"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks git over cdbfd6da..dfefdef6: no leaks; no env file tracked; no internal path, address or port in added lines or the comments"
    },
    "live_scenario": {
      "result": "pass",
      "reason": "rehearsal local-qa101b: S1 closed under 32 injected faults at 8 reads and the 20 signal endings, every line true; 2.9 with a hostile .curlrc; the full-folder fault (SF1) is shown with stand-ins, not live"
    },
    "regression_case": {
      "result": "n/a",
      "reason": "body: \"Planted cases, for a harness pull request after this merges (`--review`)\"; found by the reviews of #88, #91 and this one, not after a merge"
    }
  }
}
```

Verdict: pass with conditions

