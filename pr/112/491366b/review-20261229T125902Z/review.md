# Review 6545149228 on #112

- Reviewed commit: `491366b41d0922646a7c6d9206c2764482feff83`
- Submitted: 2026-12-29T12:59:02Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/112#pullrequestreview-6545149228

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit 491366b41d0922646a7c6d9206c2764482feff83, run in a scratch clone on codebox.

**Pass.** The head's test fails for 17 of the 19 broken runners that `main`'s test passes (the other two are named limits: A10, B08), passed thirty of thirty runs at loads of 14.7 to 35.9, and nothing but the runner's own two folders ever appeared in the folder it counts. The older assertions still see what they saw on `main`. Three Notes, none a condition.

Logs, redacted: [qa-logs `pr/112/491366b/review-20261229T125714Z`](https://github.com/KaneNguyen03/poke-life/tree/13cb3ad1ce485d4d4671a3c287688ba3a586bd96/pr/112/491366b/review-20261229T125714Z). `results.tsv` has one line per run, with the load at its start and end. No model was called: every run used the test's own stand-in, one run at a time under `nice -n 10`.

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Scope | `plan-scope.mjs --pr 112`, `git diff --name-only e12af64f` | exit 0, `Route: none needed`; one file, two single-parent commits. `run-case.sh` and `run-trial.sh` have `main`'s blobs |
| Title, harness, links | `pr-title.mjs`, `harness-change.mjs`, `doc-links.mjs` | exit 0 each |
| Guards' self-test | `guards.test.mjs` | 132/132 |
| Merge result | `git merge-tree --write-tree origin/main HEAD` | equals the head's tree |
| Secrets | `gitleaks git` over the two commits | no leaks; no `.env` tracked |
| CI on this head | check runs by name | 25 of 25 Actions jobs that ran pass, `publish` skipped. `qa-scripts`: `443/443`, with `run-case: 6/6` |
| CodeRabbit | its summary on this head | finished: no actionable comments |

CI jobs, all green: agent-guard, api, audit, build, defect-register, deploy-script, docs-links, e2e, guards-selftest, harness-change, image, lint, migrate-diff, plan-scope, planted-defects, planted-defects-db, planted-defects-e2e, planted-defects-v1, planted-runner-selftest, pr-title, qa-scripts, review-scorer-selftest, secret-scan, typecheck, unit.

### Broken runners

Each is `run-case.sh` with one thing changed (`bent-runners.txt`), run under `main`'s test and the head's.

| Runner | `main` | Head | What the head's signal case says |
| --- | --- | --- | --- |
| true runner | 6/6 | 6/6 | |
| A01 EXIT trap without cleanup | **6/6** | 5/6 | left both |
| A02 only `base` removed | **6/6** | 5/6 | left one |
| A03 only `stage` removed | **6/6** | 5/6 | left one |
| A04 cleanup on the last line | **6/6** | 5/6 | left both |
| A05 TERM trap drops the EXIT trap | **6/6** | 5/6 | left both |
| A06 cleanup 3 s late, detached | **6/6** | 5/6 | left both |
| A07 both folders outside `TMPDIR` | **6/6** | 5/6 | two folders not there, `[]` |
| A08 one folder outside | **6/6** | 5/6 | two folders not there, one |
| A09 signal before the folders | 5/6 | 5/6 | no start mark, status 143 |
| A10 cleanup 3 s late, output open | **6/6** | **6/6** | passes, as the body says |
| B01 contents removed, folders kept | **6/6** | 5/6 | left both |
| B02 cleanup only when the status is 0 | **6/6** | 5/6 | left both |
| B03 trap dropped before the session | **6/6** | 5/6 | left both |
| B04 `$work` removed, not `$base` | **6/6** | 5/6 | left one |
| B05 a third folder, kept | **6/6** | 5/6 | two folders not there, three |
| B06 TERM trap keeps a dump file | **6/6** | 5/6 | left the dump |
| B07 signal between the two `mktemp` | 5/6 | 5/6 | no start mark, SIGTERM |
| B08 a third folder outside `TMPDIR`, kept | **6/6** | **6/6** | passes (N1) |
| B09 quick cleanup, detached | **6/6** | 5/6 | left both, in the one run I made (N2) |
| B10 `rmdir` for `rm -rf` | **6/6** | 5/6 | left both |
| B11 TERM trap makes a folder | **6/6** | 5/6 | left it |
| B12 a correct runner with one `mktemp` folder | 6/6 | 5/6 | two folders not there, one: the pin of two, which the body names |

A01 to A10 are the author's, rebuilt from the description; B01 to B12 are mine.

### Were the folders there before the signal

`run-case.sh:23` makes both folders, before the traps (`:24-25`) and before the session (`:62`). The stand-in is started only by `:62`, so its signal cannot come before both exist. A signal from elsewhere, before both exist, ends the run with no start mark, and the first assertion fails (A09, B07). If only one is in `TMPDIR`, the count fails (A08, B12). Two is right on the path this case takes: the third `mktemp` (`:124`) is made in the store, after the session, and a signalled run never gets there.

### Can it fail by chance

- **Other writers: nothing.** I ran the true runner with an inotify watch on its `TMPDIR`, four times with the signal and twice without, half through `sg` as on codebox and half with a stand-in `id` that names the docker group, as on GitHub's runner. Each time the only top-level events were two creates and two deletes, of the two `mktemp` folders.
- **Still alive when the test looks: nothing.** In the same six runs a parent that adopts orphans had no child left when the runner returned, and the folder was already empty. Bash runs the EXIT trap to its end before it exits.
- **Thirty runs.** Written before them: thirty of thirty. Result: 30 of 30, each 6/6, in 14.8 to 158.3 s, 1-minute load at the start 14.71 to 35.89. In each, the start mark held two names and the folder was empty afterwards; both are in `results.tsv`.
- **No wait added.** The signal case, five runs each in turn: `main` 10.9, 12.3, 9.0, 10.1, 8.1 s; head 9.5, 7.7, 10.3, 6.5, 9.1 s.

### The older assertions

- The true runner gives the same under both tests: `status 143, signal null`, empty output, no store, no leak.
- Four defects that the older assertions are there for fail under both tests, by the same assertion: O1 the TERM trap copies unredacted output into the store; O2 the runner does not wait for the session; O3 it ends with 1; O4 it leaves an empty case folder in the store.
- `STUB_TMP` is read only in the stand-in's `signal` branch (`run-case.test.mjs:110`), so the other cases run no `ls`. Only the signal case sets it, or a `TMPDIR`.

### The first message

True in each way I made it fail: the runner exits at once (`status 2`); the session never starts and the runner goes on (`status 0`); the test's own stop, with the limit at 5 s in a copy (`signal SIGKILL`); a signal before the session (`status 143`, or `signal SIGTERM` before the traps).

### What else the file can reach

`scripts/qa/qa.test.sh:1051` runs the file as one foreground `node` process and reads its exit code and output. The new folder is inside the file's own `mktemp` scratch folder, the stand-ins are on the `PATH` of the runners it starts only, and it opens no port. No other tracked file names `STUB_TMP`. It reaches no other check, and I found none that reaches it.

### The open Note

`docs/quality/README.md:496-500` does ask for a paid run after a merge that changes `run-case.sh`, and it makes no exception for a prompt line: `evals/review/score.mjs:252-257` hashes the whole file, so the trend page would say `STALE`. No sentence asks for one after a change to `run-case.test.mjs`, and it is not among the hashed files, so this pull request asks for no paid run. Given to the hook as strings, the old probe is refused (exit 2, `env-dump`) and the `compgen -e` form passes (exit 0).

## Blockers

None.

## Should fix

None.

## Notes

**N1. Limit. A folder the runner makes outside `TMPDIR` and keeps is not seen.** `evals/review/run-case.test.mjs:239-250`. B08 makes a third folder with `mktemp -d -p <elsewhere>` and never removes it: 6/6 at `main` and at the head. The case watches `TMPDIR` only. The true runner makes nothing elsewhere but the store's own part folder. The body's "A runner that makes a third one in `TMPDIR` must change the 2" is true as written. Nothing to do here.

**N2. Limit. A detached cleanup that is quick is judged by a race.** `evals/review/run-case.test.mjs:245-250`. B09 removes both folders in a detached process at once. The one run I made caught it; another could pass. The race can only let a broken runner through, never fail the true one, which cleans up before it exits. The author's comment names this as not verified. Nothing to do here.

**N3. The body's reason for leaving both probes covers only one of them.** The body's Scope says "that wording waits for the next change that asks for one anyway" of both scripts. The sentence in `docs/quality/README.md` names `run-case.sh`, and I found none in the repository that asks for a paid run after a change to `evals/skills/run-trial.sh`. True words: "It asks for a paid run after a change to `run-case.sh`. Nothing asks for one after a change to `run-trial.sh`; its line waits so that both change together." Tried against a search of the tracked Markdown, scripts and workflows. Leaving both is what the author was asked to do.

Every other figure and sentence I checked in the body and the comment holds. The body has 35 lines and its six headings are in order.

## Not verified

- A real session: whether one in a container goes on after the signal, or leaves files the runner may not delete. This stays open until a real eval run.
- HUP, INT, SIGKILL, and a signal after the session.
- GitHub's runner itself beyond its one green run: I imitated its docker-group path here, on another processor type.
- The whole `qa.test.sh` here. CI's run on this head is the whole run.
- `npm` lint, types, tests and build here: no file they test changed, and CI's jobs are green.

```json
{
  "verdict": "pass",
  "commit": "491366b41d0922646a7c6d9206c2764482feff83",
  "findings": [
    {
      "id": "N1",
      "severity": "note",
      "title": "Limit: a folder the runner makes outside TMPDIR and keeps is not seen",
      "evidence": [{ "file": "evals/review/run-case.test.mjs", "line": 239 }]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "Limit: a quick detached cleanup is judged by a race, which can only let a broken runner through",
      "evidence": [{ "file": "evals/review/run-case.test.mjs", "line": 245 }]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "The body's reason for leaving both probes covers run-case.sh only, not run-trial.sh",
      "evidence": [{ "file": "docs/quality/README.md", "line": 496 }]
    }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "plan-scope exits 0 with Route: none needed; one file, two single-parent commits on main; run-case.sh and run-trial.sh have main's blobs" },
    "tests_added": { "result": "pass", "reason": "the change is the test: the folders check fails for 17 broken cleanups or folder layouts that main's test passes" },
    "failing_first": { "result": "pass", "reason": "with the cleanup out of the EXIT trap main's test passes 6/6 and the head's fails 5/6, in the author's log and in my run A01" },
    "no_comments": { "result": "pass", "reason": "the comment search over the added lines finds nothing" },
    "no_secrets": { "result": "pass", "reason": "gitleaks over the two commits finds no leaks and no .env is tracked; no internal address or path in an added line" },
    "live_scenario": { "result": "pass", "reason": "done with the stand-in session, as no model may be called: broken runners, inotify and orphan probes, 30 of 30 steady runs; a real session stays unproven until an eval run" },
    "regression_case": { "result": "n/a", "reason": "plan-scope prints Route: none needed, so this is not a fix-route pull request" }
  }
}
```

Verdict: pass

