# Review 6542181524 on #109

- Reviewed commit: `a357eb8929bffe5df9076a36e5e4ff6fb97cbb99`
- Submitted: 2026-12-29T08:34:45Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/109#pullrequestreview-6542181524

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit a357eb8929bffe5df9076a36e5e4ff6fb97cbb99, run in a scratch clone on codebox.

Fit to merge once two sentences are corrected: 32 of the 34 new or changed sentences are true of the code on `main`, and two say something the code does not do in a case a reader will meet. No behaviour changes, nothing private is made public, and nothing that is being built is named as a limit.

Logs: [`pr/109/a357eb8/review-20261229T083041Z`](https://github.com/KaneNguyen03/poke-life/tree/57bab3715aa587736c497e974292ec587aecc1b4/pr/109/a357eb8/review-20261229T083041Z). "Read" means I read the lines and ran nothing.

## What I ran

| Check | Result |
| --- | --- |
| Scope | Six files, six single-parent commits on `main` (`01d86b60`), which has not moved. `plan-scope --pr 109`: `Route: none needed`. `pr-title` ok. `harness-change`: 5 files |
| Behaviour | `rebuild-run-logs.sh` differs by comment line 23 only. `guard.mjs` and `.claude/settings.json` are identical to `main`'s |
| Self-tests | guards 94/94, doc-links 15/15, `doc-links` exit 0, agent guard 19/19 |
| CI on this head | 25 jobs ran and passed: agent-guard, api, audit, build, defect-register, deploy-script, docs-links, e2e, guards-selftest, harness-change, image, lint, migrate-diff, plan-scope, planted-defects, planted-defects-db, planted-defects-e2e, planted-defects-v1, planted-runner-selftest, pr-title, qa-scripts, review-scorer-selftest, secret-scan, typecheck, unit. `publish` and `review-verdict` were skipped. `qa-scripts` prints 443/443, as on `main` |
| Secrets | gitleaks over the range: no leaks. No address, link or machine path in an added line |

### Each sentence

Labels are the review it comes from (r1 is that pull request's first QA review). Except for S1 and S2, each says what its review says, with no remedy or promise added.

| # | Where | Says | Rests on | How | Review |
| --- | --- | --- | --- | --- | --- |
| 1 | `docs/quality/README.md:50` | two reviews in one second share a folder; exit 1, `kept already` or skipped | `archive-review.sh:31-33,41`, `archive-pr.sh:33,53` | run, stand-in `gh` | #102 r1 N6 |
| 2 | `docs/quality/README.md:54` | kept by its path, or by the first line of `review.md` | `archive-pr.sh:33`, `archive-review.sh:31` | read | #105 r1 N1 |
| 3 | `docs/quality/README.md:55` | `pr/69/49e8558/…090755Z` holds 20 of 22; the rebuild adds no missing file | `rebuild-run-logs.sh:58,150` | run: 20 logs in the folder, GitHub lists 22 runs; missing 50467212776 and 50467212814 | #105 r1 N9 |
| 4 | `docs/quality/README.md:58` | the error line quotes the first line of gh's message | `archive-review.sh:69` | run | #105 r1 N3 |
| 5 | `docs/quality/README.md:58` | that line can hold the signed address | gh's own message | run: gh 2.45 through a stand-in proxy that cuts the download prints the whole redirected URL; on 403, 404 and 500 it prints only the status | #105 r1 N3 |
| 6 | `docs/quality/README.md:60` | not seen live | the review's words | read | #105 r1 N3 |
| 7 | `docs/quality/README.md:61` | only HTTP 410 is `log expired` | `run-log.sh:35`, `archive-review.sh:67` | read | #105 body, Left |
| 8 | `docs/quality/README.md:61` | a 404 skips the review on every run | `archive-review.sh:69`, `archive-pr.sh:53` | run, stand-in `gh`: exit 1, `skipped` | #105 body, Left |
| 9 | `docs/quality/README.md:63` | in memory twice, 648 MB for 256 MiB | `run-log.sh:29-30` | run: **untrue for a file with no final newline (S2)** | #105 r2 N3 |
| 10 | `docs/quality/README.md:64` | no time bound per review; a failing one is read again up to the run that fails | `archive-pr.sh:26-56`, `qa-log.yml:21` | read | #105 r1 N5 |
| 11 | `docs/quality/README.md:66` | a fetch or push that never returns is not bounded | `save-log.sh:258,303,305`; its one `timeout` is gitleaks', `:174` | read | #102 r1 N9 |
| 12 | `docs/quality/README.md:100` | the rebuild pauses once 2,000 or fewer are left | `rebuild-run-logs.sh:81` | run: asks at 2002 and 2001, pauses at 2000 and 1999 | #108 r1 N10 |
| 13 | `docs/quality/README.md:118` | pushes to `GITHUB_REPOSITORY`, else `origin` | `save-log.sh:129-130` | read | #108 r2 N1 |
| 14 | `docs/quality/README.md:140` | the stand-in clock moves only on `date +%s%3N` or `sleep` | `qa.test.sh:205-213` | read | #107 r1 S1 |
| 15 | `docs/quality/README.md:141` | real time outside those two is seen by no check | `qa.test.sh:215-217` | run: 5 s after the message, and 1 s more per retry, both pass | #107 r1 S1 |
| 16 | `docs/quality/README.md:143` | a deadline before the scan, or at the first retry, passes | `save-log.sh:243` | run: both pass; a doubled deadline fails the deadline check | #107 r1 N4 |
| 17 | `docs/quality/README.md:349` | the row count is checked once; a retry can put an older page back | `eval-trend.mjs:190-196,203-206`, `save-log.sh:279` | read | #102 r2 N3 |
| 18 | `evals/planted/README.md:132` | an unescaped `.` matches any character; no two titles differ only there | titles of the four files | run: 86 title literals, 0 hits | #103 r4 L3 |
| 19 | `evals/planted/README.md:133` | the tunnel case's window | `infra/deploy.sh:89-93`, `deploy.test.mjs:426-441` | read | #104 r2, Left |
| 20 | `evals/planted/README.md:243` | `catches` names no assertion | `run.mjs:311-320` | read | #103 r1 N2 |
| 21 | `evals/planted/README.md:279` | `STALE` when the pull line changes | its `defect.patch`, `lib.mjs:163-168` | run: `--quiet` added, `STALE`; **re-indented, `CAUGHT` (S1)** | #103 r1 N4 |
| 22 | `evals/planted/README.md:281` | three pairs of twin lines | `infra/deploy.sh:54,89`, `infra/restore.sh:94,138`, `infra/systemd/poke-life-job.sh:42,46` | read | #104 r1 N1 |
| 23 | `evals/planted/README.md:283` | edited or re-indented, the twin is removed, `SURVIVED`, not `STALE` | `lib.mjs:161-174` | run: `:54` edited and re-indented, `:89`, `:94` and `:42` edited, `SURVIVED` five times | #104 r1 N1 |
| 24 | `evals/planted/README.md:284` | `--regenerate` is named and does not refresh it | `run.mjs:359-361` | run: `not rewritten, it is not CAUGHT` | #104 r1 N1 |
| 25 | `evals/planted/README.md:303` | a move from `:54` to `:89` is not `CHANGED`, reads `SURVIVED` | `lib.mjs:127` | run, judged by `main`'s runner: `re-anchored`, then `SURVIVED` | #104 r1 N1 |
| 26 | `evals/review/README.md:109` | 143 on SIGTERM, pinned by the test | `run-case.sh:25`, `run-case.test.mjs:230-234` | read; the case passes in CI's `qa-scripts` | #106 r1 N2 |
| 27 | `evals/review/README.md:113` | the stub signals the pid whether or not the runner exists | `run-case.test.mjs:110` | read | #106 r1 N4 |
| 28 | `scripts/guards/README.md:107` | no check holds `paths` to "May touch" | `guards.test.mjs` | run: one path added, then one dropped: 94/94 both times | #96 r1 N7 |
| 29 | `scripts/qa/rebuild-run-logs.sh:23` | the pause, in the header | `rebuild-run-logs.sh:81` | run, as above | #108 r1 N10 |
| 30 | `.claude/hooks/README.md:131` | `yarn run env` | the hook | run: let through; yarn itself not run | #98 r2 N2 |
| 31 | `.claude/hooks/README.md:136` | a shell string that begins with `<` or `>` | `guard.mjs:462-463` | run: six forms let through | #98 r2 N1 |
| 32 | `.claude/hooks/README.md:138` | a redirection with `&` before the command | the hook | run: both let through | #98 r2 N2 |
| 33 | `.claude/hooks/README.md:139` | a named descriptor | the hook | run: let through | #98 r2 N2 |
| 34 | `.claude/hooks/README.md:140` | the `compgen` replacement under dash | the hook; `sh` is dash here and has no `compgen` | run: let through; the forms themselves were never run | #98 r2 N2 |

**Closed since?** No. I looked for a later fix in the code of all of them, since `main` is still at `01d86b60`, and found none.

### The agent guard's forms

Each was given to the hook as a string, and none was run in a shell.

| Form | Hook | In the README |
| --- | --- | --- |
| a `bash -c` or `sh -c` string that begins with `<` or `>` (six) | let through | yes |
| `2>&1 env`, `>&2 printenv` | let through | yes |
| `env {fd}>file` | let through | yes |
| `yarn run env` | let through | yes |
| the `compgen` replacement under `sh -c` (two) | let through | yes |
| `set '>'`, `printenv '>'`, `env '2>&1'` | refused, `env-dump` | no |
| `env 2>&1 npm test`, `env -u NAME 2>&1 node x.mjs` | refused, `env-dump` | no |

The new lines are as specific as their neighbours, which already give literal forms, and say nothing more useful to someone who wants past the guard.

### What is built, what is named, what is left out

- None of the things being built is named as a limit. The new paragraph on the deadline is about what the check sees (#107), not about an attempt that starts late.
- Rows the owner chose to have named are there: a hanging git call (11), time per review (10), the trend page (17), the twin line (22 to 24), the shared defect lines (25), `plan-scope.json` (28). The per-save 240 s is rightly left out: `scripts/qa/save-log.sh:31-35` says it, with both jobs.
- The two gaps of the review skill are rightly left out. `evals/review/README.md:10-12` and `docs/quality/README.md:495-499` both ask for a paid full run after a change to that skill.
- The body has 36 lines and the fixed headings in order. Its figures and the comment's agree with mine, except in S1, S2 and N1.

## Blockers

None.

## Should fix

**S1. Re-indenting the pull line does not make p88-deploy-traps-after-migration STALE; only an edit of its text does** (`evals/planted/README.md:279`).
"goes `STALE` when the pull line of `infra/deploy.sh` changes" is true of its text. With only its indent changed, the runner applies the defect ignoring whitespace and prints `CAUGHT … (applied by its lines, 6 context lines, whitespace ignored; …)`, exit 0. The next bullet does treat a re-indent as a trigger, so a reader will carry it over. True words: "`p88-deploy-traps-after-migration` goes `STALE` when the text of the pull line of `infra/deploy.sh` changes (a re-indent alone still applies): its one hunk holds that line as inner context." Tried against `infra/deploy.sh:82` with `--quiet` added (`STALE`) and re-indented by two spaces (`CAUGHT`). This is also CodeRabbit's one finding on this head (comment 5083382697): valid.

**S2. run-log.sh holds a file that does not end with a newline three times in memory, not twice** (`docs/quality/README.md:63`).
`scripts/qa/run-log.sh:30` adds the missing newline with one more copy. For a 64 MiB file the peak was 143,096 KiB when it ends with a newline (2.2 times its size) and 208,672 KiB when it does not (3.2 times). Such files are ordinary: 8 of the 92 in the log zip of this head's CI run have no final newline. The sentence repeats its review (#105 r2 N3), which was short in the same way. True words: "`run-log.sh` holds a file of the log zip in memory twice, or three times when it does not end with a newline: #105's review measured 648 MB at peak for one of 256 MiB." Tried against `run-log.sh`'s own Python on both files.

## Notes

**N1. The guard's two mistaken refusals from #98 are left out for a reason its README does not bear out** (`.claude/hooks/README.md:154-161`).
The body says "the guard's README gets only forms the hook lets through". That README has a paragraph of refusals by mistake, `env-dump`'s among them, and #98's second review (N2) asked for these two there, in its own words: a quoted `<` or `>`, and a redirection that holds `&` between `env` and its command. Leaving them out makes no sentence untrue, so it holds nothing.

**N2. The deadline and planted probes of this review overlapped in one clone.**
The planted-case probes started while the deadline probe still had a temporary change in `scripts/qa/save-log.sh`. No planted case or guard self-test I ran reads that file, and the deadline probe reads nothing the others changed.

## Not verified

- A remote that hangs, two real reviews in one second, GitHub's answer for a log deleted by hand, and a real failing storage download. The last three were tried with stand-ins only.
- The tunnel case's window, and yarn itself.
- The 648 MB figure for 256 MiB: memory here was too short, so I measured 64 MiB.
- The whole `qa.test.sh` and `npm run lint` on this machine: CI's runs on this head stand for them.

```json
{
  "verdict": "pass with conditions",
  "commit": "a357eb8929bffe5df9076a36e5e4ff6fb97cbb99",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "Re-indenting the pull line does not make p88-deploy-traps-after-migration STALE; only an edit of its text does",
      "evidence": [
        {
          "file": "evals/planted/README.md",
          "line": 279
        },
        {
          "link": "https://github.com/KaneNguyen03/poke-life/blob/57bab3715aa587736c497e974292ec587aecc1b4/pr/109/a357eb8/review-20261229T083041Z/planted-cases.txt"
        }
      ]
    },
    {
      "id": "S2",
      "severity": "should-fix",
      "title": "run-log.sh holds a file that does not end with a newline three times in memory, not twice",
      "evidence": [
        {
          "file": "docs/quality/README.md",
          "line": 63
        },
        {
          "link": "https://github.com/KaneNguyen03/poke-life/blob/57bab3715aa587736c497e974292ec587aecc1b4/pr/109/a357eb8/review-20261229T083041Z/run-log-memory.txt"
        }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "The guard's two mistaken refusals from #98 are left out for a reason its README does not bear out",
      "evidence": [
        {
          "file": ".claude/hooks/README.md",
          "line": 154
        }
      ]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "The deadline and planted probes of this review overlapped in one clone",
      "evidence": []
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "six documents and header paths, six single-parent commits on main 01d86b60; plan-scope --pr 109: Route: none needed; rebuild-run-logs.sh changes one comment line; guard.mjs and settings.json identical to main"
    },
    "tests_added": {
      "result": "n/a",
      "reason": "words only, no code or behaviour changes"
    },
    "failing_first": {
      "result": "n/a",
      "reason": "no test was added and none was needed"
    },
    "no_comments": {
      "result": "pass",
      "reason": "the only code comment touched is the one reworded header line, scripts/qa/rebuild-run-logs.sh:23"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks over the six commits: no leaks found; no private address, link or machine path in an added line; only .env.example tracked"
    },
    "live_scenario": {
      "result": "pass",
      "reason": "34 sentences compared with the code and their reviews, 32 true; the guard's forms fed to the hook as strings; short probes in a scratch clone"
    },
    "regression_case": {
      "result": "n/a",
      "reason": "not a fix pull request: plan-scope prints Route: none needed"
    }
  }
}
```

Verdict: pass with conditions

