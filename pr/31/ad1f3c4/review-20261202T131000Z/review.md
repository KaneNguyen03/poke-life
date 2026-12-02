# Review 6151368409 on #31

- Reviewed commit: `ad1f3c41048ab295cc648112d301707ab97fb019`
- Submitted: 2026-12-02T13:10:00Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/31#pullrequestreview-6151368409

Independent QA review by a Claude Opus 5.5 agent working for Kane. Reviewed commit: `ad1f3c41048ab295cc648112d301707ab97fb019`, GitHub's merge of `main` (`c705323`, #21) into `6e2b8f7`. The head did not move while I worked.

The merge changes only `docs/quality/v1-defects.{json,md}`, none of this PR's files. I tested in a fresh clone of `ad1f3c4`, pushing only to a local bare repository. No push to GitHub, no settings change, no status.

## Summary

My last condition (SF-1) is closed. Exactly one code, `10`, read from `scripts/qa/not-text-exit`, now means "not text". Any other result from the validator stops `save-log.sh` and `keep-reports.sh` with exit 1, before anything is saved. The honest paths still hold. Every check on the head is green, the self-test passes 140/140 and `qa-log.test.mjs` 7/7. 10 of my 12 mutants are caught; the 2 survivors cannot be reached through `is-text.sh`.

No Blocker and no Should-fix.

## SF-1, re-run on `ad1f3c4`

Each run used a folder of honest text, so a wrong reading would have saved an empty folder:

| Validator result | `save-log.sh` | `keep-reports.sh` |
| --- | --- | --- |
| a `node` stub exiting 1, 2, 3, 127 or 137 | "cannot check: the UTF-8 validator exited N; nothing was saved", exit 1, nothing on the remote | exit 1, nothing kept or dropped |
| real Node SIGKILLed during a 400 MB read | exit 137 → "cannot check", exit 1, nothing on the remote | a `node` that SIGKILLs itself: "exited 137", exit 1, nothing kept |
| real Node with `valid-utf8.mjs` missing | "exited 1", exit 1, nothing on the remote | exit 1 |
| `not-text-exit` missing | "cannot read …/not-text-exit; nothing was saved", exit 1 | exit 1 |
| `not-text-exit` holding `abc` | an invalid file gives `process.exit(NaN)` → `ERR_OUT_OF_RANGE` → "exited 1" → `is-text.sh` exit 2, so a save stops | |
| healthy Node (control) | saved, exit 0 | exit 0 |

**One code, one file.** `valid-utf8.mjs:3`, `is-text.sh:9`, `save-log.sh:59` and `keep-reports.sh:11` all read `scripts/qa/not-text-exit`, and no script hard-codes `10`. A copy that drifted is caught: N4 (validator hard-codes 11), N5 (`is-text.sh` hard-codes 11) and N6 (`save-log.sh` hard-codes 1) each fail the self-test. So does setting the file itself to `0`, `1` or `2` (N1–N3).

## The honest paths

- The two real B1 folders from `qa-logs`, `pr/32/5936a90/review-20261130T074946Z` and `pr/12/e7593b7/review-20261129T111507Z`, save in full: 8/8 and 4/4, exit 0.
- A hand-saved folder of an empty file, a BOM-only file, non-ASCII Markdown, an invalid-UTF-8 log and a log with a NUL saves exit 0. The first three are kept. `not-kept.txt` lists `nul.log` ("NUL bytes") and `bad.log` ("not valid UTF-8"), each with size and sha256.
- `keep-reports.sh` keeps a valid `junit.xml` and records an invalid `bad.xml` in `dropped.txt` ("not text (not valid UTF-8), kept as a CI artifact only"), exit 0.

## Mutants

12, each in its own clone, against `qa.test.sh` (baseline 140/140):

| # | Mutation | Result |
| --- | --- | --- |
| N1 | `not-text-exit` = 0 | caught (106/140) |
| N2 | `not-text-exit` = 1 | caught (121/140) |
| N3 | `not-text-exit` = 2 | caught (120/140) |
| N4 | validator hard-codes 11 | caught (114/140) |
| N5 | `is-text.sh` hard-codes 11 | caught (108/140) |
| N6 | `save-log.sh` hard-codes 1 | caught (125/140) |
| N7 | `keep-reports.sh` ignores "cannot check" | caught (135/140) |
| N8 | every decode-time error read as not text | survives (Note) |
| N9 | `is-text.sh` passes a failed validator as text | caught (124/140) |
| N10 | a NUL file stops the save instead of being recorded | caught (123/140) |
| N11 | validator accepts a non-file | survives (Note) |
| N12 | `save-log.sh` treats any failure as not text | caught (134/140) |

## Notes

- **N8 and N11 cannot be reached**, the same two as M7 and M11 last time. N8 needs a read error after a successful open, which I found no way to cause. For N11, `is-text.sh:11` refuses anything but a regular file before the validator runs.
- **Exit 10 is also one of Node's own codes**: "Internal JavaScript Run-Time Failure", a bootstrap failure Node's docs call extremely rare. If that ever happened during a check, it would read as "not text". A code Node does not reserve (say 65 or above, below 128) would remove the overlap. Not needed for this merge.
- **Comments.** The only comment change is the `is-text.sh` header exit contract (lines 5-7), a public interface doc on the keep list. `not-text-exit`, `valid-utf8.mjs`, `save-log.sh`, `keep-reports.sh` and `qa.test.sh` add none.
- **CI.** Every check on `ad1f3c4` is green, including `qa-scripts`, `unit`, `secret-scan`, `defect-register` and the planted-defect checks.

## What I could not verify

- `test-logs` and `qa-log` running this code on GitHub: they run from `main` after the merge.
- A real read error after a successful open (N8).

Verdict: pass

