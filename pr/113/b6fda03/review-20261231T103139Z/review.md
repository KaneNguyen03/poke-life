# Review 6573122134 on #113

- Reviewed commit: `b6fda030113f3a3fb21d23fd0c246c2f0ae857cd`
- Submitted: 2026-12-31T10:31:39Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/113#pullrequestreview-6573122134

Independent QA review (confirmation) by a Claude Opus 5.5 agent working for Kane, of commit b6fda030113f3a3fb21d23fd0c246c2f0ae857cd, run in a scratch clone on codebox against scratch bare remotes with a stub `gh`.

Pass. S1 and S2 of [my review of `eed2fa28`](https://github.com/KaneNguyen03/poke-life/pull/113#pullrequestreview-6564498119) are closed, no line of the script's code changed since then, and the merge brought in the `ws` pin and nothing else.

Logs: [scripts and outputs](https://github.com/KaneNguyen03/poke-life/tree/5f7c41ee184d8b6604965cb45e3b60f3fd9b98e9/pr/113/b6fda03/review-20261231T103105Z) (`README.md` lists each file).

## What I ran

| Check | Result |
| --- | --- |
| 1. The merge | two parents, `16234a8e` and `f7edce34`; its tree `86b73607` is what `git merge-tree --write-tree f7edce34 16234a8e` gives. Since `16234a8e`: `package.json` (+2 −2) and `package-lock.json` (+3 −3) only. The three files of this pull request are the same blobs as at `16234a8e` |
| 2. `eed2fa28` to `16234a8e` | one single-parent commit, three files. `archive-review.sh`: without its comment lines it is identical. The page: the words "(a script killed before the save ends shows none of it)" and no other word. `qa.test.sh`: the lost-output check only |
| 3. S1 | closed, below |
| 4. S2 and the wrong changes | closed, below |
| 5. The sentences | each true, below |
| 6. The three new checks alone, ten times | 10 of 10 (5/5 each). Load at each start: 6.75, 7.22, 6.84, 6.36, 6.25, 6.28, 5.79, 7.71, 10.77, 9.56 |
| 6. Whole `qa.test.sh`, run 1 | 451/451, 1,145 s, load 11.55 at the start |
| 6. Whole `qa.test.sh`, run 2 | 451/451, 4,565 s, load 5.17 at the start, up to 25 during it |
| 7. `plan-scope --pr 113`, `pr-title`, `harness-change`, `doc-links` and its self-test, `no-env-files`, `gitleaks git` over the range | each exit 0; "none needed"; 15/15 |
| 7. CI on `b6fda030` | all 25 jobs passed, `publish` skipped (list below). CodeRabbit read this head: no actionable comments |

Both numbers of item 6 were written in the brief before the runs. Nothing failed that should have passed, so nothing was repeated.

### S1

A review that quotes a made-up token, with the real `save-log.sh`; the exit code. Nothing was saved and the token was in no output, in every cell.

| Script | stderr closed | stderr full | both streams in one file at its size limit | output kept |
| --- | --- | --- | --- | --- |
| this head | 3 | 3 | 3 | 3 |
| `2>&1` removed | 1 | 1 | 153 | 3 |
| the last `\|\| true` removed | 3 | 3 | 1 | 3 |

The changed check, against ` 3:1 3:1 3:1 0:1 1:1 2:1 3` wanted:

| Script | The check | Got |
| --- | --- | --- |
| this head | green | as wanted |
| `2>&1` removed | red | ` 3:1 3:1 3:1 0:1 1:1 2:1 153` |
| the last `\|\| true` removed | red | ` 3:1 3:1 3:1 0:1 1:1 2:1 1` |
| `main`'s | red | ` 141:0 1:0 153:0 153:0 153:0 153:0 153` |

Can a correct script fail it? I found no way that depends on speed. The new run opens descriptor 8 for appending to a file that is already 1 MiB, under `ulimit -f 1024`, so a write fails whatever the load; no reader or timer takes part. `sh -e` stops the stand-in only when its own `echo` fails, and at this head both its streams go into memory. The other files the run writes are far below 1 MiB. On a disk with no room left the script cannot make its folders and the check is red, as are the checks around it: that is a real failure, not chance.

### The wrong changes

- "All 27 fail a check" is true. All 13 of the author's changes to rule 1 were run here, at this head's checks: each red. Of the 14 to rule 2, whose check and code have not changed since, four were run here (100,000,000 bytes, the size of the zip, no record, the script stops instead): each red. Nine were red in my first review, one of them ("both kept side by side") with another file name than the author's. The last, no limit at all, is what `main`'s script has, and that check was red with it there.
- "So does the last `|| true` dropped": red.
- The three that pass every check: as I found them. The `trap` before the save and `saved:` anywhere in a line pass here too. A failed `stat` read as 0 passed all three new checks in my first review, and the first two of them here; the third is unchanged.

### The sentences

- **N1**, in the page (`docs/quality/README.md:47`), the header (`archive-review.sh:18`) and the body: true. With a save that hangs until `timeout` kills the script, this head prints nothing; `main` prints what came before.
- **N5**, "still ends with a failure, as on `main`": true. A landed save with the output lost: this head 1; `main` 141, 153 or 1.
- **N2 and N3**, named as limits: true. A `stat` that ends 0 with no number leaves the record in place of a good log; a stderr line beginning with `saved:` gives exit 0 with nothing landed. Both need a stand-in.
- **The cost**, "33 s and held at most 212 MB … at load 10": holds. In my ten runs the three checks took 12 to 34 s at load 5.8 to 10.8, and I saw at most 211,664,896 bytes.
- **The driver**, run "against `eed2fa28`, whose script differs from this head's in its header only": true, by item 2.
- **The new comment**: its corrected row is true, and so are its two tables for S1. I also checked its CI claims: `audit` was the only red job at `16234a8e`; the two advisories it names were published on 30 December; the names of the 451 checks are the same at `eed2fa28`, `16234a8e` and `b6fda030`; the three checks took 5.8 s in CI. It speaks of `16234a8e`, as its first line says; its "`audit` is red" no longer holds at this head.
- The body has 39 lines and its six headings in order.

### CI on `b6fda030`

`agent-guard`, `api`, [`audit`](https://github.com/KaneNguyen03/poke-life/actions/runs/52930513671/job/163871893716), `build`, `defect-register`, `deploy-script`, `docs-links`, `e2e`, `guards-selftest`, `harness-change`, `image`, `lint`, `migrate-diff`, `plan-scope`, `planted-defects`, `planted-defects-db`, `planted-defects-e2e`, `planted-defects-v1`, `planted-runner-selftest`, `pr-title`, [`qa-scripts`](https://github.com/KaneNguyen03/poke-life/actions/runs/52930513638/job/163871892753) (`qa scripts self-test: 451/451 passed`), `review-scorer-selftest`, `secret-scan`, `typecheck`, `unit`: pass. `publish`: skipped.

### What stands from my first review

Neither the fix nor the merge changed the script's code, `save-log.sh`, `archive-pr.sh` or `run-log.sh`. These were not run again: rule 2 to the byte with the real save of 100 MiB, `archive-pr.sh` over three reviews, what runs after the `trap`, the twenty driver cases. Run again here: the refusal with the real `save-log.sh`, the killed script, the two stand-in limits, the landed saves with the output lost.

## Blockers

None.

## Should fix

None.

## Notes

- **N1 (a limit, named before).** `.claude/skills/review-pr/SKILL.md:204` still says the log of every CI run is kept. It waits for an eval run, by the coordinator's decision.
- **N2 (a limit, named before).** `scripts/qa/qa.test.sh:851`: the check shows a log of exactly the limit handed to `save-log.sh`, not saved. Its name says so.

## Not verified

- GitHub's own refusal of a file over 100 MiB, its answers to a push, and a real 410 or 404 for a log.
- A runner whose disk is nearly full: reasoned above, not run.
- The jobs outside `scripts/` and `docs/` were read from CI, not run here. The `ws` pin is another pull request's; I did not review it.

```json
{
  "verdict": "pass",
  "commit": "b6fda030113f3a3fb21d23fd0c246c2f0ae857cd",
  "findings": [
    {
      "id": "N1",
      "severity": "note",
      "title": "limit named before: the review skill still says the log of every CI run is kept",
      "evidence": [
        {
          "file": ".claude/skills/review-pr/SKILL.md",
          "line": 204
        }
      ]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "limit named before: the check shows a log of exactly the limit handed whole, not saved",
      "evidence": [
        {
          "file": "scripts/qa/qa.test.sh",
          "line": 851
        }
      ]
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "plan-scope --pr 113 exit 0, none needed; the pull request's three files; the merge adds only package.json and package-lock.json, which are main's"
    },
    "tests_added": {
      "result": "pass",
      "reason": "three checks; the lost-output one now also loses stderr, so both halves of rule 1 are held"
    },
    "failing_first": {
      "result": "pass",
      "reason": "at this head the lost-output check is red without 2>&1 (153 for 3), without the last || true (1 for 3) and with main's script; green as it is, ten of ten"
    },
    "no_comments": {
      "result": "pass",
      "reason": "the only comment changed since eed2fa28 is the script's header"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks git over origin/main..HEAD exit 0, no env file tracked, nothing internal in an added line"
    },
    "live_scenario": {
      "result": "pass",
      "reason": "my runs of the first review stand for rule 2, the callers and the driver, whose code is unchanged; run again here: the refusal with the real save-log.sh, the killed script, the stand-in limits, a landed save with its output lost"
    },
    "regression_case": {
      "result": "n/a",
      "reason": "not the fix route: plan-scope prints Route: none needed"
    }
  }
}
```

Verdict: pass

