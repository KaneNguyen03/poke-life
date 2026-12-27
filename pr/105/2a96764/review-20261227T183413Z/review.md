# Review 6523049240 on #105

- Reviewed commit: `2a96764c953cc9b18ba0c0cc40263a2973f330d5`
- Submitted: 2026-12-27T18:34:13Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/105#pullrequestreview-6523049240

Independent QA review (confirmation) by a Claude Opus 5.5 agent working for Kane, of commit 2a96764c953cc9b18ba0c0cc40263a2973f330d5, run in a scratch clone of that head (a fast-forward of `main` d4007533) on the agents' shared host.

**Verdict: pass.** Both conditions of my re-review (6521702723) are closed: my X2 now fails the new check `qa.test.sh:797`, and my X3 fails `:783`. No other line moved, every wrong change of my table does what it did, and three whole runs passed 400/400.

Logs: [`pr/105/2a96764/review-20261227T183308Z`](https://github.com/KaneNguyen03/poke-life/tree/a616a6b9704257384a76c16b0ef92164d79d9e4e/pr/105/2a96764/review-20261227T183308Z) on `qa-logs`, saved with `main`'s `save-log.sh`.

I did not archive this review by hand. `main`'s `archive-review.sh` on this host saves empty run logs (my first review's B1). The `qa-log` job archives it at the next merge into `main`.

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Only this moved | `git log a6258c19..2a96764c`; `git diff --stat a6258c19 2a96764c`; `git merge-tree --write-tree origin/main HEAD` | One commit, parent `a6258c19`. `scripts/qa/qa.test.sh \| 8 ++++++--`, 1 file. Merge tree `937b299d`, equal to the head's tree |
| S1 (X2) | Focused runner from the head's `qa.test.sh` (33 checks: the archive checks from PR 7's block through the S1 check), with `archive-review.sh:72`'s refusal replaced by `\|\| : > "$scratch/log"` | 32/33 (load 9.86). Fails `:797`, "a log zip that gh api returns with exit 0 but cut short cannot be read": got `0 url: …/review-20261204T094500Z held`, so the review was saved and kept. The head gives `1 archive-review: the log zip of run 306 could not be read; nothing was saved none` |
| S2 (X3) | The same runner, with the zip's files sorted by name | 32/33 (load 9.63). Fails `:783`: the stand-in's zip lists `0_qa-scripts.txt`, `qa-scripts/system.txt`, `1_api.txt`, and name order puts `1_api.txt` second |
| The other wrong changes | The same runner, paced | Head 33/33. The fix undone (`e3356420`'s script): 25/33, by `:773`, `:776`, `:783`, `:786`, `:789`, `:793`, `:797`, `:802`. M11: `:751`. M10: `:793`. M10b: `:770`. X1: `:783`, `:786`, `:802`. X5: `:696`, `:697`, `:789`. X4 still survives 33/33 (in the body's Left, as my re-review's N4) |
| The rest of the file | Check names of a whole run at this head against my whole run at `a6258c19` | 399 checks at `a6258c19` and 400 here. One check renamed (the B1 check, `:783`, now "… in the zip's order, not the names' order"), one added (`:797`). The other 398 names are the same, all `ok` |
| Steady | Three whole runs of `qa.test.sh`, `nice -n 10`, one at a time, each started at a 1-minute load of 10 or less or after 6 minutes | Run 1: 17:03:57 UTC, load 8.82 at start, 1400.9 s, 400/400. Run 2: 17:33:18, waited 360 s, load 16.07, 2000.4 s, 400/400. Run 3: 18:12:56, waited 361 s, load 10.26, 1165.5 s, 400/400. No run failed a check |
| CI on `2a96764c` | `gh pr checks 105`; the job log of qa-scripts run 52120967010 (head `2a96764c`) | 25 pass: agent-guard, api, audit, build, defect-register, deploy-script, docs-links, e2e, guards-selftest, harness-change, image, lint, migrate-diff, plan-scope, planted-defects, planted-defects-db, planted-defects-e2e, planted-defects-v1, planted-runner-selftest, pr-title, qa-scripts, review-scorer-selftest, secret-scan, typecheck, unit. CodeRabbit passes; publish is skipping. `qa scripts self-test: 400/400 passed`, and the new check reads `ok` |
| Hygiene | `gitleaks git . --log-opts=a6258c19..HEAD`; added lines with `#`, `//` or `/*`; internal strings | `no leaks found`. The only added line holding `#` is `printf '#!/bin/sh…'`, a string. Nothing internal in the commit or the new comment |
| The body's Left | `gh pr view 105 --json body` | It holds N1 to N4 of my re-review in my words, with my figures: the 100 MB push limit, the review's own review-verdict run appearing about 3 s after the post, Python holding a large member twice (648 MB for 256 MiB), and X4 |

## The new check's zip

The stand-in `gh api` serves the first 60 bytes of a one-file zip with exit 0 (`qa.test.sh:796`). gh itself would not hand back a body cut in transit with exit 0: gh 2.45 returns the error of its `io.Copy` (`pkg/cmd/api/api.go:441-445`), so a short read exits 1 and takes the script's other refusal, `could not be read (<gh's line>)`. An exit-0 body that is not a readable zip has to arrive whole, for example from storage that serves a damaged object. Any such body (empty, HTML, cut, corrupt; all four refused in my re-review's probes) takes the Python refusal at `:72`. The check holds that path, and X2 shows that it bites.

## Notes (Left)

- **N1. CodeRabbit reviewed `a6258c19`** at 10:05 UTC (review 6520587551), after my check of that head. My re-review's "CodeRabbit has not reviewed `a6258c19`" was out of date by the time I posted it. Its findings:
  - First architecture finding: no archive caller keeps the review and its comments while marking the CI evidence incomplete, so a review whose evidence fails for good is retried at every merge. This is a limit already in the body's Left (logs deleted by hand, 1,000 runs, the 100 MB push limit).
  - Second architecture finding: the time budget. That is my first review's N5, already in Left.
  - Inline, `SKILL.md:195-196`: `gh run list --commit <sha>` shows 20 runs by default, so an older run still active can hide behind newer ones. Then `archive-review.sh`, which lists up to 1,000, meets that run, gets a 404 and exits 1 with nothing saved. So it costs a retry, not a loss, and the reviewed commits I counted hold 9 to 12 runs. Left: step 7's check reads 20 runs.
  - Inline, `qa.test.sh:565-567`: the stub comment. It was on `main` before #105, which only edits it to stay true; `AGENTS.md` names no exception for it. Left: an existing test comment kept.
- **N2. CodeRabbit on `2a96764c`.** Its summary comment now covers `a6258c19..2a96764c`, updated at 16:24 UTC: "No actionable comments were generated in the recent review." Its pre-merge checks passed and its check passes. It says it did not reassess its architecture findings (N1). Nothing to class.
- **N3. The body.** 43 lines: 42 without the attribution line, 22 of them non-empty under the six headings. Counted with blank lines, that is over the build skill's 40.

## Not verified

- gh 2.107 was not run live (no install on the host), as before.
- Whether any real storage answer is an exit-0 body that is not a zip: none was seen.

For everything else, my first review (6514116745) and my re-review (6521702723) stand.

```json
{
  "verdict": "pass",
  "commit": "2a96764c953cc9b18ba0c0cc40263a2973f330d5",
  "findings": [
    {
      "id": "N1",
      "severity": "note",
      "title": "CodeRabbit reviewed a6258c19 after my check; its four findings are limits in Left or pre-existing",
      "evidence": [
        {
          "file": ".claude/skills/review-pr/SKILL.md",
          "line": 195
        }
      ]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "CodeRabbit on 2a96764c",
      "evidence": [
        {
          "file": "scripts/qa/qa.test.sh",
          "line": 797
        }
      ]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "The body is 42 lines without the attribution, 22 non-empty under the headings: over 40 if blank lines count",
      "evidence": [
        {
          "file": ".claude/skills/build-plan-pr/SKILL.md",
          "line": 90
        }
      ]
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "one commit on a6258c19, one parent; only scripts/qa/qa.test.sh (+6 -2); merge tree equals the head's tree"
    },
    "tests_added": {
      "result": "pass",
      "reason": "qa.test.sh:797 (a zip gh api returns with exit 0 but cut short) fails with X2; qa.test.sh:783 (zip order differs from name order) fails with X3"
    },
    "failing_first": {
      "result": "pass",
      "reason": "with each wrong change in place the new checks fail: X2 32/33 at :797 (saved and kept), X3 32/33 at :783; the head passes 33/33"
    },
    "no_comments": {
      "result": "pass",
      "reason": "the commit adds no comment; the only added line with # is a printf of #!/bin/sh"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks git --log-opts=a6258c19..HEAD: no leaks found; nothing internal in the commit or the verification comment"
    },
    "live_scenario": {
      "result": "n/a",
      "reason": "this round moved only qa.test.sh; the read-only runs on #99, #102, #104 and the 27 cancelled runs in my re-review 6521702723 stand"
    },
    "regression_case": {
      "result": "n/a",
      "reason": "not a fix-route pull request: plan-scope prints Route: none needed (no product path changed)"
    }
  }
}
```

Verdict: pass

