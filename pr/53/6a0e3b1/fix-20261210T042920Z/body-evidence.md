# Evidence for #53, fix round on the review of 7783fb7

Head `6a0e3b12992432cea8da520793deec7da11e2387`, on `7783fb7`. Four commits: `5b28710` (S2), `3c3cd4d` (S3), `b044576` (S1 as README text, and N7), `6a0e3b1` (N1, N2, N3). Every run below was in a scratch clone (`scripts/qa/scratch.sh`), one heavy run at a time, each started at a 1-minute load of 4 or less.

## S1: written down, not scanned

As decided, there is no new scanning code. `docs/quality/README.md` now says:
- what the print filter holds back: the raw forms, and the encoded forms the checks pin;
- that it is not a sanitizer;
- the three gitleaks mechanisms that let crafted output print whole, one line each: chunk cuts, file-type signatures, and the keyword pre-filter;
- that `save-log.sh` then refuses the saved log, so `qa-logs` fails closed, and the public `qa-scripts` log is where such text could stay.

## S2: an IPv6 address followed by `:port`

- **The change:** the rule (`gitleaks-logs.toml`) and the mask both allow an optional `:` and up to five digits after the address. In the mask this is a lookahead, so the port stays visible.
- **New checks:** each builds Node's refused-connection line at run time (`Error: connect ECONNREFUSED <address>:<port>`), with a five-digit port, for three forms: a compressed address, a full address, and one ending in `::`. For each form:
  - `save-log.sh` refuses the raw line;
  - `ran` prints `<tailnet address 1>:<port>`;
  - `save-log.sh` keeps what `ran` prints.

| | Result |
| --- | --- |
| `7783fb7` with the new checks added | 251/257: every refusal and every mask check fails (`red-green/S2-red-7783fb7.txt`; the raw addresses in it are replaced) |
| Head | 261/261 (`red-green/S2-green-head.txt`) |

## S3: one set of gitleaks flags

- **The change:** `ran`'s flags live in `guard_flags`. A check reads `save-log.sh`'s gitleaks call and wants the same flags, apart from the output format (`--verbose`, `--report-format`, `--report-path`). The check fails if that call cannot be found.

| Mutant | `7783fb7` | Head |
| --- | --- | --- |
| X10: `ran` without `--ignore-gitleaks-allow` | survives, 248/248 | caught, 257/258 |
| X11: `ran` with `--max-decode-depth 1` | survives, 248/248 | caught, 257/258 |
| X12: `save-log.sh` with `--max-decode-depth 8` | survives, 248/248 | caught, 257/258 |

At the head, each is caught by "ran scans with the same gitleaks flags as save-log.sh, apart from the output format", which prints both flag lists.

## Notes

- **N1:** the call-site pin now reads either spacing around the redirect and any temp-file name. N10c (`"$t/rv2"`) and N10d (`>"$t/rvdirect"`) survived on `7783fb7` and are caught now.
- **N2:**
  - A missing gitleaks prints one line naming it.
  - The gitleaks call runs under `timeout` (120 s), and a stopped call has its own line. The check uses a 1 s limit and a gitleaks that sleeps.
  - An output still flagged after the last round says so, where it used to say `exit 0`.
- **N3:** when `mktemp` fails, `ran` prints one line and writes nothing. The check points `t` at a missing folder and confirms nothing was created.
- **N7:** the README now says only `gitleaks-logs.toml` refuses a tailnet IPv6 address, so a committed one passes `secret-scan`.
- **Left, as asked:** N4, N6, N8 and N9.

## Mutants

All 37 mutants the two #51 reviews and the #53 review caught are still caught at the head. N10c and N10d, which survived on `7783fb7`, are caught now. One file each is in `mutants/`.

| Mutant | Source | Caught by |
| --- | --- | --- |
| K1 | #51 review | ✖ S2: an existing database of this checkout, in any state, is refused and left as it was (and 1 more) |
| K2 | #51 review | ✖ S2: TERM during db:reset stops it, then leaves no container and no volume (and 2 more) |
| K3 | #51 review | ✖ S2: TERM during db:reset stops it, then leaves no container and no volume (and 1 more) |
| K4 | #51 review | ✖ S2: an interrupt at the load gate removes nothing; a load of exactly 4 passes the gate |
| D1 | #51 review | ✖ S2: TERM during db:reset stops it, then leaves no container and no volume (and 1 more) |
| O3 | #51 review | ✖ S2: TERM to the script alone stops the running suite before the database is removed (and 1 more) |
| O11 | #51 review | ✖ S4: the recording time comes from the run, not from the date command |
| O14 | #51 review | ✖ S2: an interrupt at the load gate removes nothing; a load of exactly 4 passes the gate |
| M8 | #51 re-review | ✖ S2: a signal case whose wait times out leaves nothing of its run alive, and nothing runs after its finally |
| M10 | #51 re-review | ✖ S2: a signal case whose wait times out leaves nothing of its run alive, and nothing runs after its finally (and 1 more) |
| PA | #51 re-review | ✖ S2: a signal case whose wait times out leaves nothing of its run alive, and nothing runs after its finally |
| PB | #51 re-review | ✖ S2: a signal case whose wait times out leaves nothing of its run alive, and nothing runs after its finally (and 1 more) |
| PC | #51 re-review | ✖ S2: a signal case whose wait times out leaves nothing of its run alive, and nothing runs after its finally (and 1 more) |
| PD | #51 re-review | ✖ S2: a signal case whose wait times out leaves nothing of its run alive, and nothing runs after its finally |
| A1 | #53 review | ✖ cleanup still removes the temp home when a stub exits between its check and its kill |
| A7 | #53 review | ✖ S2: a signal case whose wait times out leaves nothing of its run alive, and nothing runs after its finally (and 1 more) |
| O4 | #51 review | FAIL a passing test file prints its one ok line, and nothing else (and 2 more) |
| O5 | #51 review | FAIL a failing test file run through a temp file gets its FAIL line (and 1 more) |
| O6 | #51 review | FAIL and its output, which names the failing case (and 18 more) |
| O8 | #51 review | FAIL every node --test or unit file run through a temp file goes through ran |
| M1 | #51 re-review | FAIL and shows each case's mismatch (and 1 more) |
| M2 | #51 re-review | FAIL and shows each case's mismatch (and 6 more) |
| M3 | #51 re-review | FAIL and shows each case's mismatch (and 1 more) |
| M4 | #51 re-review | FAIL and ends with a newline (and 2 more) |
| M5 | #51 re-review | FAIL and an escaped newline before a link is kept (and 1 more) |
| X2 | #53 review | FAIL when gitleaks exits 2 without a report, ran prints neither the label nor the output (and 2 more) |
| X3 | #53 review | FAIL and on a passing run it prints FAIL and counts a failure, when gitleaks exits 2 (and 1 more) |
| X4 | #53 review | FAIL a label holding the run's last line goes through the guard too |
| X6 | #53 review | FAIL a NUL byte in the output is not printed (and 1 more) |
| X8 | #53 review | FAIL and ran masks that form whole (and 1 more) |
| X9 | #53 review | FAIL save-log.sh refuses tailnet IPv6 form 1 of 2 (ending in ::, then its expanded twin) (and 1 more) |
| X13 | #53 review | FAIL when gitleaks exits 2 without a report, ran prints neither the label nor the output (and 4 more) |
| X14 | #53 review | FAIL and on a passing run it prints FAIL and counts a failure, when gitleaks exits 2 (and 2 more) |
| N10a | #53 review | FAIL a failing link check's printed output names each of its 12 failing cases (and 1 more) |
| N10b | #53 review | FAIL every node --test or unit file run through a temp file goes through ran (and 1 more) |
| N10c | #53 review | FAIL every node --test or unit file run through a temp file goes through ran |
| N10d | #53 review | FAIL every node --test or unit file run through a temp file goes through ran |

The S3 mutants X10, X11 and X12 each survive on `7783fb7` (248/248) and are caught at the head (`red-green/S3-*`).

## Ten runs

The whole `qa.test.sh` ran ten times, one at a time, in a fresh scratch clone of the head, each run started at a load of 4 or less (03:49-04:21 UTC). All ten exited 0 at 261/261, taking 176-201 s each. No test process and no test folder was left after any run (`ten-runs.txt`).

## Guards

| Guard | Exit | Result |
| --- | --- | --- |
| `node scripts/guards/guards.test.mjs` | 0 | 75/75 |
| `node scripts/guards/doc-links.test.mjs` | 0 | 15/15 |
| `node scripts/guards/doc-links.mjs` | 0 | 21 files, 69 relative links |
| `node scripts/guards/doc-links.mjs --list` | 0 | listed |
| `pr-title.mjs` on the title of #53 | 0 | ok |
| `plan-scope.mjs --pr 53` | 0 | no route needed |

`plan-scope.mjs --pr 53` judged `7783fb7`, the PR's head on GitHub at the time. The same check run locally on the new head, which adds `docs/quality/README.md`, also needs no route. Details are in `guards.txt`.
