## Comment 7596232629 at 2026-12-10T18:28:05Z

https://github.com/KaneNguyen03/poke-life/pull/53#issuecomment-7596232629

### QA fixes for review 6278851803

Logs: https://github.com/KaneNguyen03/poke-life/tree/qa-logs/pr/53/1deba30/fix-20261210T182747Z


Final head `1deba30a24b638de2ae9301a1da0b76f77f1a920`. It follows the merge `342e909` of `6359206` with `origin/main` `ad4f252` (#54), which had no conflict.

Commits since `24f75b5`:
- `7781141` B1;
- `7f86a55` S1 and S2, README text;
- `6359206` the Notes' two checks (Y8, Y9);
- `342e909` the merge of `origin/main`;
- `1deba30` the review table's remaining forms.

Every heavy run was in a scratch clone (`scripts/qa/scratch.sh`), one at a time, each started at a 1-minute load of 6 or less. No tailnet-shaped address is written in any file here. Forms are built at run time and named in words.

## B1: one shape for the IPv6 rule and the mask

**The shape.** It matches the tailnet prefix the rule names, when the character before it is neither a hex digit nor a colon. Then it takes a colon and the longest run of hex digits and colons after it. All of it is refused, and `ran` masks all of it as one `<tailnet address N>`. There is no group counting and no terminator rule. A port directly after the address is part of the run.

**Results:**
- **`7783fb7` → `24f75b5`:** 264/267. Both the rule check and the mask check fail on the full and compressed address followed by `:` and text, by `:` at the end of a line, by a port then text, by six digits, and by a hex word. The review's end-to-end case prints 2 lines holding the prefix (`red-green/B1-red-24f75b5.txt`).
- **Head:** every check passes. The end-to-end case prints 0 lines holding the prefix, and `save-log.sh` keeps that output (exit 0) when saved alone to the test's scratch remote (`red-green/B1-green-head.txt`).
- **Forms** (`forms.txt`): 62 forms. 56 are refused and masked:
  - four address kinds: full, compressed, ending in `::`, and seven groups;
  - each alone, then followed by `:` and text, `:` at the end of the line, a five-, four-, two- or one-digit port, a port then text, six digits, a hex word, or a `/64` length;
  - each in brackets with a port, in upper case, and with a zone id.

  6 are kept and left alone: the prefix inside a longer hex string, the prefix after a colon inside another address, a hash, a MAC-like string, another unique-local range, and the bare prefix with no group. The rule and the mask disagree on no form; one check fails if they do.
- **`qa-logs`** (`qa-logs-scan.txt`): over all 10,255 files, `24f75b5`'s config and the head's both refuse 0 files.
- **Hostile input** (`hostile.txt`): four long inputs, each under `timeout 120`; all end well inside the limit, so neither the rule nor the mask backtracks. The slowest was 74 s for gitleaks to report 199,904 matches on one line. The counts that differ from the mask's come from gitleaks' chunk cuts, not from the shape.
- **No reason found to fall back** to the reviewer's terminator fix. The shape masks more than an address only where hex digits or colons follow it directly, such as a port, which the coordinator no longer needs shown.

## S1 and S2: README

`red-green/S1-S2-readme.txt` shows the paragraph at `24f75b5` and at the head.
- **S1:** in output longer than one of the scanner's chunks, an encoded form that happens to fall across a cut prints whole, crafted or not.
- **S2:** a port directly after a tailnet IPv6 address is refused and masked with it.
- The masking sentence now claims only the forms the checks pin.

## The review's Notes

- **N1 (Y9):** a check wants `ran`'s gitleaks call to add only the report format and path to `guard_flags`.
- **N2 (Y8):** a stub gitleaks that always flags line 1 pins the "still flagged after round 4" line.
- **Left:** the other N2 items: a gitleaks that ignores `TERM`, `timeout` missing from `PATH`, and a non-JSON report with exit 0.

## Mutants

All 50 mutants ran at the merged head `1deba30`, one at a time, each started at a load of 6 or less; one file each is in `mutants/`.

- Every mutant the two #51 reviews, the review of `7783fb7` and the last fix round caught is still caught: K1-K4, D1, O3, O4-O6, O8, O11, O14, M1-M5, M8, M10, PA-PD, A1, A7, X2-X4, X6, X8-X14, N10a-d.
- This review's Y4-Y9 are caught, Y8 and Y9 included, which survived at `24f75b5`. Y1-Y3 and Y10 broke the parse that B1 removed, so they no longer apply.
- X8 and X9 now put back `e4af794`'s five-group mask and rule in place of the new shape.
- V1-V4 break the new shape. V1 survives as an equivalent mutant: the rule refuses a file on any partial match, so a run that stops at the first colon still refuses every tailnet form, and nothing reads the reported secret. Its twin in the mask, V2, is caught.

| Mutant | Source | Caught by |
| --- | --- | --- |
| K1 | #51 review | ✖ S2: an existing database of this checkout, in any state, is refused and left as it was (and 1 more) |
| K2 | #51 review | ✖ S2: TERM during db:reset stops it, then leaves no container and no volume (and 2 more) |
| K3 | #51 review | ✖ S2: TERM during db:reset stops it, then leaves no container and no volume (and 1 more) |
| K4 | #51 review | ✖ S2: an interrupt at the load gate removes nothing; a load of exactly 4 passes the gate |
| D1 | #51 review | ✖ S2: TERM during db:reset stops it, then leaves no container and no volume (and 1 more) |
| O3 | #51 review | ✖ S2: TERM during db:reset stops it, then leaves no container and no volume (and 2 more) |
| O11 | #51 review | ✖ S4: the recording time comes from the run, not from the date command |
| O14 | #51 review | ✖ S2: an interrupt at the load gate removes nothing; a load of exactly 4 passes the gate |
| M8 | #51 re-review | ✖ S2: a signal case whose wait times out leaves nothing of its run alive, and nothing runs after its finally |
| M10 | #51 re-review | ✖ S2: a signal case whose wait times out leaves nothing of its run alive, and nothing runs after its finally (and 1 more) |
| PA | #51 re-review | ✖ S2: a signal case whose wait times out leaves nothing of its run alive, and nothing runs after its finally |
| PB | #51 re-review | ✖ S2: a signal case whose wait times out leaves nothing of its run alive, and nothing runs after its finally (and 1 more) |
| PC | #51 re-review | ✖ S2: a signal case whose wait times out leaves nothing of its run alive, and nothing runs after its finally (and 1 more) |
| PD | #51 re-review | ✖ S2: a signal case whose wait times out leaves nothing of its run alive, and nothing runs after its finally |
| A1 | #53 review of 7783fb7 | ✖ cleanup still removes the temp home when a stub exits between its check and its kill |
| A7 | #53 review of 7783fb7 | ✖ S2: a signal case whose wait times out leaves nothing of its run alive, and nothing runs after its finally (and 1 more) |
| O4 | #51 review | FAIL a passing test file prints its one ok line, and nothing else (and 2 more) |
| O5 | #51 review | FAIL a failing test file run through a temp file gets its FAIL line (and 1 more) |
| O6 | #51 review | FAIL and its output, which names the failing case (and 21 more) |
| O8 | #51 review | FAIL every node --test or unit file run through a temp file goes through ran |
| M1 | #51 re-review | FAIL and shows each case's mismatch (and 1 more) |
| M2 | #51 re-review | FAIL and shows each case's mismatch (and 6 more) |
| M3 | #51 re-review | FAIL and shows each case's mismatch (and 1 more) |
| M4 | #51 re-review | FAIL and ends with a newline (and 2 more) |
| M5 | #51 re-review | FAIL and an escaped newline before a link is kept (and 1 more) |
| X2 | #53 review of 7783fb7 | FAIL when gitleaks exits 2 without a report, ran prints neither the label nor the output (and 2 more) |
| X3 | #53 review of 7783fb7 | FAIL and on a passing run it prints FAIL and counts a failure, when gitleaks exits 2 (and 1 more) |
| X4 | #53 review of 7783fb7 | FAIL a label holding the run's last line goes through the guard too |
| X6 | #53 review of 7783fb7 | FAIL a NUL byte in the output is not printed (and 1 more) |
| X8 | #53 review of 7783fb7 | FAIL and ran masks that form whole (and 6 more) |
| X9 | #53 review of 7783fb7 | FAIL save-log.sh refuses tailnet IPv6 form 1 of 2 (ending in ::, then its expanded twin) (and 6 more) |
| X13 | #53 review of 7783fb7 | FAIL when gitleaks exits 2 without a report, ran prints neither the label nor the output (and 5 more) |
| X14 | #53 review of 7783fb7 | FAIL and on a passing run it prints FAIL and counts a failure, when gitleaks exits 2 (and 3 more) |
| N10a | #53 review of 7783fb7 | FAIL a failing link check's printed output names each of its 12 failing cases (and 1 more) |
| N10b | #53 review of 7783fb7 | FAIL every node --test or unit file run through a temp file goes through ran (and 1 more) |
| N10c | #53 review of 7783fb7 | FAIL every node --test or unit file run through a temp file goes through ran |
| N10d | #53 review of 7783fb7 | FAIL every node --test or unit file run through a temp file goes through ran |
| X10 | #53 fix round (S3) | FAIL ran scans with the same gitleaks flags as save-log.sh, apart from the output format |
| X11 | #53 fix round (S3) | FAIL ran scans with the same gitleaks flags as save-log.sh, apart from the output format |
| X12 | #53 fix round (S3) | FAIL ran scans with the same gitleaks flags as save-log.sh, apart from the output format |
| Y4 | #53 re-review of 24f75b5 | FAIL a gitleaks that does not finish is stopped at the limit, and ran says so (and 1 more) |
| Y5 | #53 re-review of 24f75b5 | FAIL without gitleaks, ran says it is not installed, and prints nothing else |
| Y6 | #53 re-review of 24f75b5 | FAIL when ran cannot make its scan folder, it says so and writes nothing |
| Y7 | #53 re-review of 24f75b5 | FAIL a gitleaks that does not finish is stopped at the limit, and ran says so |
| Y8 | #53 re-review of 24f75b5 | FAIL an output the guard still flags after its last round is held back, and ran says so |
| Y9 | #53 re-review of 24f75b5 | FAIL ran's gitleaks call adds only the report format and path to guard_flags |
| V1 | this round | survives (equivalent, see above) |
| V2 | this round | FAIL and ran masks it in place (and 6 more) |
| V3 | this round | FAIL and ran masks exactly the same forms, leaving no tailnet prefix in what it prints (and 1 more) |
| V4 | this round | FAIL the IPv6 rule refuses every tailnet form (full, compressed, ending in ::; alone, then : and text, : at the end, a port, a port then text, six digits, a hex word, brackets, upper case, a zone id) and none of the near misses (and 1 more) |

## Ten runs

The whole `qa.test.sh` ran ten times on a fresh scratch clone of `1deba30`, one at a time, each run started at a load of 6 or less (17:04-18:15 UTC). All ten exited 0 at 269/269, taking 202-620 s each on a busy machine. No test process and no test folder was left (`ten-runs.txt`).

## Guards

| Guard | Exit | Result |
| --- | --- | --- |
| `node scripts/guards/guards.test.mjs` | 0 | 75/75 |
| `node scripts/guards/doc-links.test.mjs` | 0 | 15/15 |
| `node scripts/guards/doc-links.mjs` | 0 | 22 files, 94 relative links |
| `node scripts/guards/doc-links.mjs --list` | 0 | listed |
| `pr-title.mjs` on the title of #53 | 0 | ok |
| `plan-scope.mjs --pr 53` | 0 | no route needed |

- `plan-scope.mjs --pr 53` judged GitHub's head, `24f75b5`. Run locally on `1deba30` against `origin/main`, it also needs no route.
- Prettier is clean.
- gitleaks over `origin/main..HEAD` finds nothing with either config.
- The comment grep's matches are links built at run time, shebangs inside strings and an escaped slash; none is a comment.

🤖 Generated with [Claude Code](https://claude.com/claude-code)


## Comment 7596439969 at 2026-12-10T18:35:52Z

https://github.com/KaneNguyen03/poke-life/pull/53#issuecomment-7596439969

<!-- coderabbit-ai-generated:v1 -->

@KaneNguyen03 CodeRabbit paused automatic reviews for this PR after reaching the reviewed commit limit. Later commits may go unreviewed while reviews are paused. Comment `@coderabbitai resume` to resume automatic reviews.

<!-- This is an auto-generated comment by CodeRabbit -->

