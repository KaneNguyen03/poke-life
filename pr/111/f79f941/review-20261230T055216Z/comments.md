## Comment 8211271953 at 2026-12-30T05:37:29Z

https://github.com/KaneNguyen03/poke-life/pull/111#issuecomment-8211271953

### Verification at f79f941a, for review 6555826744

One commit on `8ab16ec9`, one sentence of `docs/quality/README.md`. `save-log.sh` and `qa.test.sh` are byte for byte as reviewed.

| Finding | Status | Where |
| --- | --- | --- |
| S1 a deadline taken at the first retry | fixed | `f79f941a` |
| N1 "starts no further fetch or push" | fixed | body, `What changed` |
| N2 the driver's count | fixed | body, `Verification`, and below |
| N3 two wrong changes that pass | named | body, `Tradeoffs` |
| N4 a partial folder without `review.md` | named | body, `Tradeoffs` |

**S1.** Reproduced once at `8ab16ec9`, with the deadline taken at the first retry (load 8.07, 86 s): 16 of 19 pass, and the three red checks are the review's: "a second save draws other waits", "a save whose one push lost a race", "the window starts at 0.1 s". A fourth, "at its 4 s deadline", is not printed. The hook says why: `arithmetic expression: expecting primary: "1798608895098 - "`. No reading of the clock exists yet at the first push, so the hook ends without its race refusal and the save gives up as "not a race". [Log and change](https://github.com/KaneNguyen03/poke-life/tree/41b363ec758e878bfc70432cb08d8dcd13ba27a2/pr/111/f79f941/fix-20261230T053646Z).

- Before: "A deadline taken at a wrong moment passes too: before the secret scan, so the save gives up early by the scan's time, or at the first retry, so late by the first push's time."
- After: "A deadline taken before the secret scan passes too, so the save gives up early by the scan's time. One taken at the first retry does not: the racing remote's hook needs a reading of the clock from before the first push."

**N1.** The script looks at the clock only before and after the wait, so a fetch that is slow carries the push past the deadline. The body now says: "starts no further try; a try begun in time may still push after it".

**N2.** Counted again from the saved tables: each file has 179 lines, one of them the text "replace part: cannot occur". This corrects the first comment and the last line of `driver-diff.txt`:

| | First comment | Right |
| --- | --- | --- |
| Cases | 179 | 178 |
| Full table | 170 | 170 |
| Extra cases (other bytes; an empty folder in the source) | nine | eight |
| No difference | 65 | 64 |
| Differences | 114 | 114 |

**N3, N4.** Read against the code, both are as the review says. Every script, skill and document that calls `save-log.sh` without `QA_LOGS_REPLACE` passes a folder.

**Guards**, each exit 0: `plan-scope --pr 111` ("none needed"), `pr-title`, `harness-change`, `doc-links`, `prettier --check` on the page. The whole `qa.test.sh` was not run here for this head; CI's `qa-scripts` runs it.


## Comment 8211462050 at 2026-12-30T05:46:55Z

https://github.com/KaneNguyen03/poke-life/pull/111#issuecomment-8211462050

@coderabbitai review

