## Comment 8248648662 at 2026-12-31T08:19:10Z

https://github.com/KaneNguyen03/poke-life/pull/113#issuecomment-8248648662

Verification of `16234a8ef271983b65b2bd109e82e077cdb65029`, by the author: the answer to [review 6564498119](https://github.com/KaneNguyen03/poke-life/pull/113#pullrequestreview-6564498119). Logs: [runs, wrong changes, probes](https://github.com/KaneNguyen03/poke-life/tree/6514203d159c8ee8e2881e0245bd210573bc73db/pr/113/16234a8/fix-20261231T081842Z).

**Since `eed2fa28`:** one commit. `scripts/qa/qa.test.sh`: the lost-output check only. `scripts/qa/archive-review.sh`: its header only. `docs/quality/README.md`: the sentence of N1, and the paragraph after it wrapped again. No line of the script's code changed, so the 676-case table of [the first comment](https://github.com/KaneNguyen03/poke-life/pull/113#issuecomment-8224560976) was not run again.

| Finding | Answer |
| --- | --- |
| S1 | Fixed. Reproduced first, with the real `save-log.sh` and a made-up token (below). The lost-output check now loses stderr too: its stand-in save writes a line there and stops at a failed write, and a last run with exit 3 sends both streams to the file at its size limit |
| S2 | Fixed in the body. **Correction of the first comment:** its row "none: stderr left live, stdout alone held: only the order and the stream of the lines change" was wrong. Where stderr cannot be written, a refused review ended with exit 1 or 153, not 3. That change is now red |
| N1 | "a script killed before the save ends shows none of it" is in the header, the page and the body. Seen: killed after 5 s, `main` shows the save's first message, this head nothing |
| N2, N3 | As the review says, seen with stand-ins. Named in the body as limits, no guard added |
| N4 | Not changed here: the coordinator has it |
| N5 | The body now says "still ends with a failure, as on `main`" |
| N6 | As the review says: the three pass every new check. Named in the body, no check added |
| N7 | Nothing to do |

**S1, reproduced: the exit code for a refused review**

| Script | stderr closed | stderr full | both streams in one file at its size limit | output kept |
| --- | --- | --- | --- | --- |
| `eed2fa28` | 3 | 3 | 3 | 3 |
| without `2>&1` | 1 | 1 | 153 | 3 |
| without the last `\|\| true` | 3 | 3 | 1 | 3 |
| `main` | 1 | 1 | 153 | 3 |

**S1, red then green.** At `eed2fa28` the checks were green for both wrong changes. The lost-output check now gives, against ` 3:1 3:1 3:1 0:1 1:1 2:1 3` wanted:

| Script | Got |
| --- | --- |
| this head | as wanted |
| without `2>&1` | ` 3:1 3:1 3:1 0:1 1:1 2:1 153` |
| without the last `\|\| true` | ` 3:1 3:1 3:1 0:1 1:1 2:1 1` |
| `main` | ` 141:0 1:0 153:0 153:0 153:0 153:0 153`; the two other new checks are red too |

**The 27 wrong changes of the first comment, run again:** all 27 fail a check. So does the last `|| true` dropped, which was not in that list. N6's three pass.

**Runs**, one at a time. Written before them: ten of ten, and 451 of 451 twice.

| Run | Load at the start | Seconds | Result |
| --- | --- | --- | --- |
| the new checks 1 | 6.98 | 11 | 5/5 |
| the new checks 2 | 6.52 | 9 | 5/5 |
| the new checks 3 | 5.74 | 11 | 5/5 |
| the new checks 4 | 5.64 | 70 | 5/5 |
| the new checks 5 | 8.40 | 32 | 5/5 |
| the new checks 6 | 7.40 | 29 | 5/5 |
| the new checks 7 | 6.43 | 43 | 5/5 |
| the new checks 8 | 8.77 | 71 | 5/5 |
| the new checks 9 | 8.08 | 56 | 5/5 |
| the new checks 10 | 7.82 | 27 | 5/5 |
| the whole `qa.test.sh` 1 | 6.93 | 2507 | 451/451 |
| the whole `qa.test.sh` 2 | 9.49 | 2036 | 451/451 |

A run of the new checks is five: the three, one existing check that sets them up, and the one that makes the remote. Timed once at load 10.1, the three took 33 s and held at most 211,652,608 bytes. In CI the three took 5.8 s.

**CI on this head:** `audit` is red, every other job passed, `publish` and CodeRabbit are skipped. [`qa-scripts`](https://github.com/KaneNguyen03/poke-life/actions/runs/52917900961/job/163830767154): 451/451, the same check names as at `eed2fa28`. [`audit`](https://github.com/KaneNguyen03/poke-life/actions/runs/52917901117/job/163830767802) stops on high advisories for `ws`; two of them, GHSA-rx28-c24h-x234 and GHSA-w7p6-25gg-jppr, were published on 30 December after `main`'s last run. The lockfile and every `package.json` here are `main`'s, and the same command fails on them on the shared host. The pin is a separate pull request.

**Guards, each exit 0:** `plan-scope --pr 113` ("none needed"), `pr-title`, `harness-change`, `doc-links` and its self-test 15/15, `no-env-files`, `gitleaks` over the range, `prettier --check` on the page.

**Not verified:** as in the first comment: GitHub's own refusal of a file over 100 MiB, its answers to a push, and a real 410 or 404 for a log.


## Comment 8248962036 at 2026-12-31T08:34:20Z

https://github.com/KaneNguyen03/poke-life/pull/113#issuecomment-8248962036

@coderabbitai review

