# Review 6504955929 on #101

- Reviewed commit: `b927db425b8765f6dcf2946bb878ca958d7133b9`
- Submitted: 2026-12-25T06:22:25Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/101#pullrequestreview-6504955929

Independent QA review (confirmation) by a Claude Opus 5.5 agent working for Kane, of commit b927db425b8765f6dcf2946bb878ca958d7133b9, run in a scratch clone of that head (merged with `main` `78c379bf`: the same tree), with stand-ins for Docker and receivers of my own on `127.0.0.1`.

**Verdict: pass.** SF1 is closed. In 35 pairs of runs of the three jobs, succeeding and failing with their own status, under a writable log, a log that cannot be written (`ulimit -f 0`, `/dev/full`) and no temporary folder, every exit status equals `main`'s. Every line reaches `main`'s stream once. A report is whole or not sent, never empty. The subshell changes no signal ending against `dfefdef6` but one timing, which is not worse than `main`. The new restore test kills R1. Four small guards of this round are not pinned by a test (N3); they are limits for "Left", not conditions.

Logs: https://github.com/KaneNguyen03/poke-life/tree/fd43c3289688defce7d6f03077445f46e60ea90a/pr/101/b927db4/review-20261225T062144Z (each `NN` below is a file there; captured requests kept with the key masked).

Nothing reached Sentry, R2, Cloudflare or a registry. No rehearsal stack was started: `infra/restore.sh` and `infra/backup.sh` did not change. Every loop ran under `nice -n 10` and read the load before each run (7 or less, or after 5 minutes of waiting).

## What I ran

| Check | Result |
| --- | --- |
| `git diff --stat dfefdef6 b927db42` | `docs/runbook.md` 6, `infra/systemd/poke-life-job.sh` 35, `infra/test/job.test.mjs` 49, `infra/test/restore.test.mjs` 19; `infra/restore.sh` and `infra/backup.sh` are the same blobs as at `dfefdef6` (`fc3fa04f`, `e2b66bda`) |
| `plan-scope --pr 101`, `pr-title` | `Route: fix between plan PRs. 10 changed.`; title ok |
| CI on `b927db42` (`03`) | 25 jobs pass (`agent-guard`, `api`, `audit`, `build`, `defect-register`, `deploy-script`, `docs-links`, `e2e`, `guards-selftest`, `harness-change`, `image`, `lint`, `migrate-diff`, `plan-scope`, `planted-defects`, `planted-defects-db`, `planted-defects-e2e`, `planted-defects-v1`, `planted-runner-selftest`, `pr-title`, `qa-scripts`, `review-scorer-selftest`, `secret-scan`, `typecheck`, `unit`) and `CodeRabbit`; `publish` and `review-verdict` skipped |
| Red first (`04`) | the head's `job.test.mjs` against `dfefdef6`'s job script: 3 of 36 red, the three SF1 tests (`1 !== 0`, `1 !== 0`, `1 !== 3`) |
| `gitleaks git` over `dfefdef6..b927db42` | no leaks; no added code comment; no machine path in an added line |

### Item 2: SF1 closed

Stand-in `docker.sh` (and a loopback HTTPS stand-in that answers 200 for the backup's copy), the real job scripts, each stream captured on its own (`20`, `21`). Modes: a writable log; `ulimit -f 0` with SIGXFSZ ignored (every write to a file fails); `/dev/full` for the log only, and for the log and the body (a stand-in `mktemp` on `PATH` hands out a link to `/dev/full` in my folder, so writes fail with `ENOSPC`); no temporary folder.

| Job | `main` | head, writable | head, `ulimit -f 0` | head, log on `/dev/full` | head, log and body on `/dev/full` | head, no folder |
| --- | --- | --- | --- | --- | --- | --- |
| cleanup succeeds | 0, 0 | 0, 0 | 0, 0 | 0, 0 | 0, 0 | 0, 0 |
| cleanup fails (3) | 3, 0 | 3, 1 (366 B) | 3, 0 | 3, 1 (366 B, no `last_line`) | 3, 0 | 3, 0 |
| reset succeeds | 0, 0 | 0, 0 | 0, 0 | 0, 0 | 0, 0 | 0, 0 |
| reset fails (3) | 3, 0 | 3, 1 (362 B) | 3, 0 | 3, 1 (362 B) | 3, 0 | 3, 0 |
| reset, no `ADMIN_EMAIL` | 1, 0 | 1, 1 (432 B, `last_line`) | 1, 0 | 1, 1 (362 B) | 1, 0 | 1, 0 |
| backup succeeds | 0, 0 | 0, 0 | 0, 0 | 0, 0 | 0, 0 | 0, 0 |
| backup, no credentials | 1, 0 | 1, 1 (482 B, `last_line`) | 1, 0 | 1, 1 (364 B) | 1, 0 | 1, 0 |

(Exit status, then requests and body size.) `main`'s column is the same in every mode. Each status equals `main`'s in all 35 pairs. No report was empty. When the body could not be written, the job printed `poke-life-job: the report of this failure was not sent, as its temporary file could not be written` (8 times). With no folder it printed `… as no temporary file could be made` (4 times). No file was left in the temporary folder. Streams: stdout and stderr equal `main`'s line for line in 30 of 35 pairs, once the report's one line is set aside. The other five are the backup's copy answered 200, where `main` glues the endpoint's answer onto `copied` (`answer-body-200backup: copied …`), the bug round two fixed. No line appears twice. The reset without `ADMIN_EMAIL` stops before the seed, as on `main`: no `run` call, only the wait and the report's DSN lookup.

### Item 3: the job in a subshell

At `dfefdef6`, `run` already ran in a subshell, as a pipeline element. What is new is the explicit `set -e` inside it (the parent now runs `set +e`) and the exit with `PIPESTATUS[0]`. `PIPESTATUS` read after the brace group holds the inner pipeline's statuses (checked: `{ false | true; } 3>&1` gives `1 0`). `finish` and `report` read only `job`, `tag`, `project`, `infra`, `repo`, `log` and `log_lost`, all set in the parent: `run` sets nothing they read.

- **`set -e` inside**: the statuses 1, 3, 129, 130 and 143 of the cleanup's `compose run` pass through, one request each. A reset whose seed fails with 3 exits 3. The reset without `ADMIN_EMAIL` stops at `fail` before the seed (`31`).
- **`tee`'s error line**: the job's lines go through `tee`'s standard input to its standard output. `2>/dev/null` takes only `tee`'s own message (`File too large`, `No space left on device`), and every job line reached the journal's stream in the `ulimit` and `/dev/full` runs (item 2).
- **Signals** (`30`, `32`), the same stand-in runs at `b927db42` and `dfefdef6`:

| Signal | When | `b927db42` | `dfefdef6` |
| --- | --- | --- | --- |
| TERM to the group | wait, work, backup's dump | 143, `Terminated` then the report line, 1 request, ≤0.1 s | the same |
| HUP to the group | wait | 129, `Hangup`, 1 request, 0.1 s | the same |
| TERM to the pid | wait | 143 after the whole wait (179 s), 1 report | 143 after 180 s |
| TERM, HUP to the pid | work, dump (10 s) | 143 / 129 after the step ends (10 s), 1 request | the same |
| TERM to the group | report | 143, 0.0 s, the request already sent, 2 temporary files left | the same |
| TERM to the pid | report | 143, 0.0 s, the request already sent, `curl` left to finish its own 5 s, 2 files left | 143, 3.5 s (waits for `curl`), 2 files left |
| INT to the group, SIGINT not ignored | work | killed by SIGINT (130), no report, 0.0 s | the same; `main` the same |

The one difference is the TERM to the pid alone during the report. The head ends at once and leaves `curl` running until its own 5-second limit. The request had already gone, and the status and the files left are as before. It is not worse than `main`, which has no report. The rest are round one's N2 and N3, in "Left".

### Item 4: the whole-file check

`wc -c` counts bytes and `${#content}` characters, so they differ only if the content holds a character of more than one byte. Nothing that enters the content can: the job's name is one of three words, the status and the event id are digits or hex, the project is `poke-life` or `poke-life-rehearsal`, the time is `date -u +%Y-%m-%dT%H:%M:%SZ`, and `last_line` leaves `own_line` through `LC_ALL=C tr -cd '\040-\176'`.

Run in `LANG=C.UTF-8 LC_ALL=C.UTF-8` with a backup folder named `dữ-liệu-✓` inside the checkout (`40`). The report went whole (470 bytes, as in the C locale), with `last_line` `backup: d-liu- is inside the checkout; …`. With a stand-in `wc` that answers one byte short, nothing was sent. The file was removed, and the job printed `… as its temporary file could not be written`.

### Item 5: N4 and the loop

The new restore test kills R1 (`count_in` with no number check): `stops before it writes, and says the database did not answer, when a count is answered with an empty line` red, 24 of 25 pass (`50`).

The three `infra/test` files 20 times at the head under `nice -n 10`, the load read before each run (gate: 0 to 240 s, loads 6.5 to 6.9 at start, `50`). Runs 11 to 20 had both cores held by two `while :; do :; done` loops of mine (pids 3825862 and 3825863, stopped after run 20, none left). Result: 20 of 20 green, 81 tests each, 44–137 s a run. The slowest bounded tests:
- the receiver that never answers: 6.07 s of its 9 s (busy);
- the report's 5 s test: 7.17 s whole, its own arrival-to-end window of 4.5–6.5 s held;
- the stop at the limit: 2.15 s of 10 s;
- the 36 tries: 5.63 s (a stand-in `sleep`).

No run timed out. `node --test infra/test/` once more: 141/141.

Mutants of this round's code, each alone in a copy of the head, a load read before each (`51`):

| Mutant | Result | Red test |
| --- | --- | --- |
| K1 exit with `tee`'s status | killed (25 red) | among them the three failed-job reports |
| K2 no size comparison (only `printf`'s status) | survived | |
| K3 `tee`'s error left on the journal | killed | the three SF1 tests |
| K4 `run` without `set -e` in its subshell | survived | |
| K5 `last_line` read from a log `tee` could not write | survived | |
| K6 the body file kept when it could not be written | survived | |
| R1 `count_in` takes any answer | killed | … when a count is answered with an empty line |

K4 is equivalent at this head: every command of `run` that can fail is followed by `|| fail` or is its last. K2 guards a short write that `printf` does not report, and no input here reaches one. K5 and K6 are guards whose path the tests take only where the result is the same without them: an empty log gives no `last_line` either way, and no test looks in the temporary folder after a failed write (N3).

### Item 6: the runbook, the body, CodeRabbit

Runbook 2.9's two lines are, letter for letter, what the script prints at this head. The first, `poke-life-job: the report of this failure was not sent, as no temporary file could be made`, appeared in every run with no temporary folder. The second, `… as its temporary file could not be written`, appeared in every run whose body file could not be written. In both the job ran with its own status, and every line it printed was kept on its stream (item 2). The verification comment of `b927db42` holds my two lines for round two's N1 and N2, word for word. The body points "Left" at that comment, and the comment lists all eight lines.

The body holds 39 lines of the author's text and the attribution, the six headings in order. Its figures for this head match mine: 141 tests in `infra/test/` (`node --test infra/test/`: 141/141), and 81 tests a run for the three files. The clean-clone line is labelled `44044b0c`.

CodeRabbit reviewed this head (review 6504606091). Its findings are classed in N2 and N4.

### Unchanged since `dfefdef6`, round two's evidence stands

- The restore (`infra/restore.sh` the same blob): 34 injected faults at 8 reads and the 20 signal endings, every last line true.
- The backup's copy (`infra/backup.sh` the same blob): 2xx only; no answer body, no key.
- The `.curlrc` cases: `curl -q` in both calls, nothing followed, no trace.

## Blockers

None.

## Should fix

None.

## Notes

These are limits; I ask for no new behaviour.

- **N1.** A TERM to the script's pid alone during the report now ends the script at once. `curl` is left to finish on its own, within its 5 seconds (`30`). The request has gone by then, and the status (143) and the two files left are as before. For "Left", under round one's N2: "a stop during the report can leave `curl` running for up to 5 s".
- **N2.** Runbook 2.9's second line (`docs/runbook.md:309`–`:311`) names one cause, "the temporary folder is full". A file-size limit, a quota or an I/O error print the same line (CodeRabbit). It also says every line "reached the journal", which is true of every run systemd starts. For the run by hand above it, the lines are on Kane's terminal. Neither changes what Kane does. If the page is touched again: "the temporary folder is full, or the file could not be written; … every line it printed was kept (the journal, or your terminal for a run by hand)".
- **N3.** Four guards of this round are not pinned by a test (`51`). They are the size comparison (`infra/systemd/poke-life-job.sh:97`), the skip of a log `tee` could not write (`:127`), the removal of a body file that could not be written (`:98`), and `set -e` inside `run`'s subshell (`:139`). Each behaves as written; read and run here, nothing reaches a case where it changes the outcome but K5. There, with a log cut short by a filling disk, the last line read back could be cut mid-path and send a fragment of it. For "Left": "four guards of the alert's pipeline have no test of their own: the body's size check, the skip of a log `tee` could not write, the removal of a body file that could not be written, and `set -e` inside the job's subshell".
- **N4.** CodeRabbit on this head, classed:
  - the cause named for the second line: valid, wording (N2);
  - terminal or journal: valid, wording (N2);
  - two restores at once: round two's N2, in "Left";
  - the wait bounded by tries, not time: round one's N5, in "Left";
  - its "Technical debt is declared" pre-merge warning: the body names the limits by pointing at the verification comment rather than listing each with its file. `docs/architecture.md`'s "Technical-debt register" asks for the latter; the check is a warning, not a CI job.

## Not verified

- Sentry and R2 themselves.
- A full `tmpfs`: no unprivileged user namespaces here. A file-size limit and `/dev/full` stood in.
- A real systemd stop and an installed unit.

```json
{
  "verdict": "pass",
  "commit": "b927db425b8765f6dcf2946bb878ca958d7133b9",
  "findings": [
    {
      "id": "N1",
      "severity": "note",
      "title": "A TERM to the pid alone during the report ends the script at once and leaves curl to finish within its 5 s; status and files left as before",
      "evidence": [
        {
          "file": "infra/systemd/poke-life-job.sh",
          "line": 136
        }
      ]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "Runbook 2.9 second not-sent line names only a full folder and says the journal, where a run by hand prints to the terminal; wording",
      "evidence": [
        {
          "file": "docs/runbook.md",
          "line": 309
        }
      ]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "Four guards of the pipeline are not pinned by a test: the size check, the skip of a log tee could not write, the removal of an unwritten body, set -e in the subshell",
      "evidence": [
        {
          "file": "infra/systemd/poke-life-job.sh",
          "line": 97
        }
      ]
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "CodeRabbit on this head classed: two wording points (N2), concurrent restores and the wait by tries already in Left, the technical-debt warning on naming limits in the body",
      "evidence": [
        {
          "file": "docs/runbook.md",
          "line": 311
        }
      ]
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "dfefdef6..b927db42 touches four files of ## Scope; restore.sh and backup.sh are the same blobs; plan-scope --pr 101: Route fix between plan PRs, 10 changed"
    },
    "tests_added": {
      "result": "pass",
      "reason": "the three SF1 tests and the N4 test fail without the change (red at dfefdef6: 3 of 36; R1 red); four guards without a test are named as limits (N3)"
    },
    "failing_first": {
      "result": "pass",
      "reason": "the head's job tests on dfefdef6's script: 3 of 36 red (1 !== 0, 1 !== 0, 1 !== 3); the N4 test red on mutant R1 (log 04, 51)"
    },
    "no_comments": {
      "result": "pass",
      "reason": "no added code comment in dfefdef6..b927db42"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks git over dfefdef6..b927db42: no leaks; no internal path, address or port in added lines or the comments"
    },
    "live_scenario": {
      "result": "pass",
      "reason": "no rehearsal asked: restore.sh and backup.sh unchanged, round two's live evidence stands; the job pipeline run end to end with stand-ins in 35 pairs against main, 22 signal runs, the whole-file probes"
    },
    "regression_case": {
      "result": "n/a",
      "reason": "body: \"Planted cases, for a harness pull request after this merges (`--review`)\"; found by the reviews of #88, #91 and this one, not after a merge"
    }
  }
}
```

Verdict: pass

