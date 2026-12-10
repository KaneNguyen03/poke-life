# Review 6278851803 on #53

- Reviewed commit: `24f75b58e6649dd2869ddd1eb91ff54271373cca`
- Submitted: 2026-12-10T11:27:04Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/53#pullrequestreview-6278851803

Independent QA review (re-review) by a Claude Opus 5.5 agent working for Kane, of commit 24f75b58e6649dd2869ddd1eb91ff54271373cca, run in a scratch clone on codebox (`scripts/qa/scratch.sh`; merging `main` fb72dab changes nothing: `git merge-tree --write-tree origin/main HEAD` gives `91591c7`, the head's own tree).

**Fail.** S3, N1, N3, N5 and N7 of my review of `7783fb7` are closed, N2 is closed for what it named, and S2's Node form is fixed. But `24f75b5`'s rewrite of the IPv6 rule and mask no longer catches a full eight-group tailnet address followed by `:` and text, or by `:` at the end of a line. At `7783fb7`, `5b28710` and `6a0e3b1` both were refused and masked. At this head `ran` prints such an address raw, and `save-log.sh` keeps what it printed (B1). That is a raw form, which the README now says `ran` masks. Two README sentences also claim more than the filter does (S1, S2).

Logs: https://github.com/KaneNguyen03/poke-life/tree/7c46074a05e9b1c883fe07c02f42731191900eee/pr/53/24f75b5/review-20261210T111814Z (the file names below are relative to it)

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Ten whole runs | `GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid bash scripts/qa/qa.test.sh`, 10 times, one at a time, each at a 1-minute load of 4 or less | 10/10 exit 0, 263/263 each, 185-254 s; no process and no folder left after any run (`ten-runs/`) |
| Allure self-test | `node --test scripts/qa/allure.test.mjs` (unchanged since `7783fb7`) | inside each of the ten runs: `ok   Allure guard and video self-test`, 10/10 (`ten-runs/run-*.txt`) |
| Prettier 3.10.1 (lockfile) | `npx --no-install prettier --check --ignore-unknown` on the 4 files | clean (`gates-guards.txt`) |
| Guards' self-test | `node scripts/guards/guards.test.mjs` | exit 0, 75/75 (`gates-guards.txt`) |
| Docs links | `node scripts/guards/doc-links.test.mjs`; `node scripts/guards/doc-links.mjs` | exit 0, 15/15 (`gates-guards.txt`); exit 0, 21 files, 69 relative links (`gates-guards-2.txt`). The `doc-links.mjs` and title runs in `gates-guards.txt` exit 1 only because that copy had no git checkout and no PR title; they were re-run in the clone |
| Title guard | `node scripts/guards/pr-title.mjs --title "<#53's title>"` | exit 0, ok |
| Scope guard | `node scripts/guards/plan-scope.mjs --pr 53` | exit 0, "Route: none needed" |
| Scope | `git diff origin/main...HEAD --stat` | the four allowed paths (`gates-git.txt`) |
| No force-push | `git merge-base --is-ancestor 7783fb7 HEAD` | exit 0 |
| Secrets | `gitleaks git . --log-opts=origin/main..HEAD --redact`, with `.gitleaks.toml` and with `gitleaks-logs.toml` | no leaks with either (`gates-git.txt`) |
| Shapes in the five commits | added lines and messages, scanned for addresses, hosts, links, ports, tokens, emails (`tools/commit-scan.mjs`) | 10 matches: regex text (`gitleaks-logs.toml:21`, `qa.test.sh:25`), the README naming the report path without a host, and the `Co-Authored-By` address; no address (`commit-scan-5.txt`) |
| Author's new logs, both evidence comments | gitleaks with both configs; the shape scan | clean (`author-logs.txt`, `evidence-comments.txt`) |
| Comments | `git diff 7783fb7..HEAD \| grep -E '^\+.*(//\|/\*\|#)'` | 2 lines: a shebang inside a `printf` string (`qa.test.sh:683`) and a regex holding `\/` (`flags_of`); no comment |
| Body | 34 lines (`pr-body-count.txt`); Why, What changed, Scope, Tradeoffs, Blast Radius, Verification | in order; figures match the diff and the author's logs (one wording slip, N4) |
| CI | `gh pr checks 53` on `24f75b5` | every check on `24f75b5`, attempt 1, success; `qa-scripts` (run 48476591421) 263/263 (`ci-checks.txt`, `ci-qa-scripts.log`) |

## My review of `7783fb7`, finding by finding

**S1 (the filter's verdict moves with its surroundings), under the new bar.** I read the README's new paragraph (`docs/quality/README.md:43-61`) sentence by sentence and tested each one at this head (`readme-tests.txt`, `recheck-24f75b5.txt`):
- "It masks raw tailnet-range addresses, `.ts.net` host names and report-server links": **false for one raw form**, a full IPv6 address followed by `:` (B1). 43 of my first review's inputs still behave as before through the head's own `ran` (`adversarial-24f75b5.tsv`): the 16 raw ones are masked; the decoded, nested, Kelvin, label, NUL, CR and `gitleaks:allow` ones are held back; and each printed output passes `save-log.sh`, both alone and after other lines.
- "then runs the log guard's own rules … with `save-log.sh`'s flags … prints `<line held back …>`": true. The flags come from one array and a check compares them with `save-log.sh`'s call (S3).
- "If gitleaks is missing, fails or does not finish, it prints one line saying so and none of the output": true for each case I tried. Missing, exit 2, exit 1 without a report, a report that is not JSON, a new finding every round, and a hang each print one `FAIL <held back …>` line, and a passing file counts as a failure. Four small gaps are in N2.
- "This holds back the forms an accident produces: the raw forms, and the percent, base64, hex and `\u` encodings": **not always** (S1). It also holds back the Kelvin fold, which the checks pin: saved alone, what `ran` printed passes `save-log.sh` (exit 0).
- The three mechanisms are named one line each, with gitleaks' chunk sizes but no signature offsets and no real form. That is a description, not a recipe.
- "`save-log.sh` scans the saved log with the same scanner and rules, so it can miss the same crafted text: a log built around a signature at a fixed offset can pass it and reach `qa-logs`": true. A file with a binary signature at a fixed offset and an encoded report link, saved alone to a scratch remote, exits 0, and so does what `ran` prints of it.
- "So neither the public CI log of `qa-scripts` nor `qa-logs` is guaranteed to refuse such text": true.
- "An IPv6 tailnet address followed by a port shows the port only when the address is written in full or the port has five digits; otherwise the port is masked with the address": **false as written** (S2). The limit holds, and errs on the safe side, only for a compressed address that does not end in `::` and is not in brackets: there a port of four digits or fewer is masked with it.

**S2 (IPv6 `address:port`): fixed for what it named.**
- Node's refused-connection line with a five-digit port is refused and masked, with the port visible, for compressed, full and `::`-ending addresses (`v6-rule/forms-24f75b5.tsv`).
- All 33 forms of my first review still behave as required (`v6-rule/first-review-forms-24f75b5.tsv`): 18 caught by both, 5 encoded ones refused by the rule and so held back, and 10 matched by neither.
- ReDoS: the new mask took at most 19 ms and gitleaks at most 2.5 s on 8 hostile inputs of 0.4-1.6 MB (`v6-rule/redos-24f75b5.txt`).
- On `qa-logs` at `1d57db9` (9,742 files, staged as `save-log.sh` stages them), `main`'s config, `7783fb7`'s, this head's and the IPv6 rule alone all find 0. The prefix's 22 occurrences are the rule's own regex or keyword text in mutant logs (`v6-rule/qa-logs-scan-24f75b5.txt`). So the change refuses no log that was accepted before.
- But the rewrite lost a form (B1).

**S3 (one set of flags): closed.**
- `guard_flags` (`qa.test.sh:72`) feeds `ran`'s call, and the check at `:703` compares it with `save-log.sh`'s call.
- X10b, X11b and X12 are caught (each fails `ran scans with the same gitleaks flags as save-log.sh, apart from the output format`, 262/263).
- I broke `save-log.sh`'s call ten ways and ran the check alone (`s3-check-breaks.txt`). It fails when a flag is dropped, a flag is added before or after `-c`, two flags swap places, a flag is written `--log-level=error`, `$scan` is renamed, or `-c` points at another file. It passes when the call is wrapped in `timeout 300` or `--verbose` moves, which change nothing.
- It reads the array, not `ran`'s call: Y9 survives a whole `qa.test.sh`, 263/263 (N1).

**N1 (the call-site pin): closed.** N10c and N10d are caught (each fails `every node --test or unit file run through a temp file goes through ran (got 1 1, want 1 0)`, 263/264).

**N2 (gitleaks missing, slow, or never clear): closed for what it named** (`readme-tests.txt`, `n2-n3.txt`).
- Missing: one line naming it.
- Hanging with the default limit: after 120 s, `… (gitleaks did not finish in 120 s)`. The hung gitleaks (pid 182216, recorded by the stub) was gone, and no guard folder was left.
- Exit 2: `… (gitleaks exit 2, round 1)`.
- A new finding every round: `… (still flagged after round 4)`.
- Each prints one line and nothing of the output, and a passing file counts as a failure. Four small gaps remain (N2 below).

**N3 (`mktemp`): closed.** With `t` pointing at a folder that does not exist, `ran` prints `FAIL <held back: ran could not make a folder to scan this output in>`. The folder is not created, the empty working folder stays empty, and `/out.txt` is not written (`n2-n3.txt`).

**N5 (the evidence comment): closed.** The comment (edited at 01:04 UTC) now reads: "Corrected after review 6271815437 (N5): the long-s fold is not held back; it prints, and gitleaks does not flag it" (`evidence-comments.txt`).

**N7 (the README and the two configs): closed.** `.gitleaks.toml` refuses the IPv4 address, the `.ts.net` host and the report link, but passes the IPv6 address (exit 0), and `gitleaks-logs.toml` refuses all four (`readme-tests.txt`). That is what the README now says.

**N4, N6, N8, N9**: left on purpose, as the body says. I did not re-raise them.

## What the fixes added, broken on purpose

Ten mutants of my own, Y1-Y10, none from the earlier sets, each with a whole `qa.test.sh` (`mutants/Y*.diff`, `mutants/summary.txt`):

| Mutant | Change | Result |
| --- | --- | --- |
| Y1 | the IPv6 rule without its optional `:port` | caught, 259/263: `save-log.sh refuses Node's refused-connection line … with a five-digit port` (3 forms) and one more |
| Y2 | the mask's lookahead without the optional `:port` | caught, 259/263: `and ran masks the address and leaves the port visible` |
| Y3 | the mask's full-address branch takes four groups, not five | caught, 260/263: `and ran masks that form whole`, `and ran masks the address and leaves the port visible` |
| Y4 | the gitleaks call without its time limit | caught, 262/263: `a gitleaks that does not finish is stopped at the limit, and ran says so`; the stub ends after 30 s with no report, and the line then reads `still flagged after round 1` (N2) |
| Y5 | no check that gitleaks is installed | caught, 262/263: `without gitleaks, ran says it is not installed, and prints nothing else` |
| Y6 | no stop when the scan folder cannot be made | caught, 262/263: `when ran cannot make its scan folder, it says so and writes nothing` |
| Y7 | the time-limit message keyed on exit 125, not 124 | caught, 262/263: the same limit check (`gitleaks exit 124, round 1`) |
| Y8 | the round limit reported as `gitleaks exit 0` again | **survived**, 263/263: no check pins `still flagged` (N2) |
| Y9 | an extra flag in `ran`'s gitleaks call, outside the array | **survived**, 263/263: the flags check reads the array, not the call (N1) |
| Y10 | the mask's port lookahead takes four digits at most | caught, 260/263: `and ran masks the address and leaves the port visible` |

## Nothing the fixes broke

Every mutant that #51's two reviews and my review of `7783fb7` caught is still caught at this head, one at a time (`mutants/summary.txt`, `mutants/*.diff`).
- The Allure mutants ran with `--test-name-pattern 'S2: ' 'S4: ' 'cleanup still'`: the six `S2:` cases, the S4 cases and the new case. Their baseline passes, as does `qa.test.sh`'s with `allure.test.mjs` replaced by a passing one-case stub.
- The `qa.test.sh` mutants each ran a whole `qa.test.sh`, with that stub in place of the Allure suite. Only `ran` wraps it, and its own mutants ran above.
- X8, X9, X10, X11 and X13 named lines this round rewrote, so I re-expressed them on the new lines with the same meaning (X8b-X13b).

#51's reviews:

| Mutant | Change | Result |
| --- | --- | --- |
| K1 | the database armed before the load wait | caught: "S2: an existing database of this checkout, in any state, is ", "S2: an interrupt at the load gate removes nothing" |
| K2 | TERM leaving the suite running | caught: "S2: TERM during db:reset stops it, then leaves no container ", "S2: TERM to the script alone stops the running suite before ", "S2: an interrupt at the load gate removes nothing" |
| K3 | the database left behind | caught: "S2: TERM during db:reset stops it, then leaves no container ", "S2: TERM to the script alone stops the running suite before " |
| K4 | an interrupt leaving the load wait running | caught: "S2: an interrupt at the load gate removes nothing" |
| D1 | destroy before stop_children | caught: "S2: TERM during db:reset stops it, then leaves no container ", "S2: TERM to the script alone stops the running suite before " |
| O3 | 'until' made a fixed 1 s sleep | caught: "S2: TERM to the script alone stops the running suite before ", "S2: a signal case whose wait times out leaves nothing of its" |
| O11 | the 'date' line back | caught: "S4: the recording time comes from the run, not from the date" |
| O14 | the load gate waits for 'host busy', with K4 | caught: "S2: an interrupt at the load gate removes nothing" |
| M8 | 'until''s error without its description | caught: "S2: a signal case whose wait times out leaves nothing of its" |
| M10 | 'stopStub' checks the wrong path | caught: "S2: a signal case whose wait times out leaves nothing of its", "cleanup still removes the temp home when a stub exits betwee" |
| PA | 'cleanup()' without the group stop | caught: "S2: a signal case whose wait times out leaves nothing of its" |
| PB | 'cleanup()' without the stub stop | caught: "S2: a signal case whose wait times out leaves nothing of its", "cleanup still removes the temp home when a stub exits betwee" |
| PC | 'cleanup()' with the stops after the 'rmSync' | caught: "S2: a signal case whose wait times out leaves nothing of its", "cleanup still removes the temp home when a stub exits betwee" |
| PD | the group stop skipped only in the hung 'db:reset' run | caught: "S2: a signal case whose wait times out leaves nothing of its" |
| M1 | ran's mask without the IPv4 address rule | caught: "and shows each case's mismatch", "and masks every raw address, host and link in place, so no line is held bac" |
| M2 | ran's mask without the report-link rule | caught: "and shows each case's mismatch", "and masks every raw address, host and link in place, so no line is held bac" and 5 more |
| M3 | ran's mask without the ts.net rule | caught: "and shows each case's mismatch", "and masks every raw address, host and link in place, so no line is held bac" |
| M4 | the printed output without its final newline | caught: "and ends with a newline", "an empty output prints that it is empty, and a CR gets no second prefix" |
| M5 | the link mask's scheme back to any scheme | caught: "and an escaped newline before a link is kept", "and two different servers get two different placeholders" |
| O4 | ran prints its file on a pass | caught: "a passing test file prints its one ok line, and nothing else", "a label holding the run's last line goes through the guard too" and 1 more |
| O5 | ran always passes | caught: "a failing test file run through a temp file gets its FAIL line", "an empty output prints that it is empty, and a CR gets no second prefix" |
| O6 | ran prints no output | caught: "and its output, which names the failing case", "and the failing line" and 10 more |
| O8 | the Allure call site back to ok $? 0 | caught: "every node --test or unit file run through a temp file goes through ran" |

My review of `7783fb7` (X8b-X13b re-express X8-X13 on the rewritten lines):

| Mutant | Change | Result |
| --- | --- | --- |
| A1 | stopIf without its ESRCH catch | caught: "cleanup still removes the temp home when a stub exits betwee" |
| A7 | cleanup stops stubs after removing the home | caught: "S2: a signal case whose wait times out leaves nothing of its", "cleanup still removes the temp home when a stub exits betwee" |
| X2 | a gitleaks exit other than 1 counts as clean | caught: "when gitleaks exits 2 without a report, ran prints neither the label nor th", "and on a passing run it prints FAIL and counts a failure, when gitleaks exi" and 1 more |
| X3 | a passing run whose output the guard cannot clear still counts as a pass | caught: "and on a passing run it prints FAIL and counts a failure, when gitleaks exi" |
| X4 | held keeps the whole first line (the label) instead of its first word | caught: "a label holding the run's last line goes through the guard too" |
| X6 | the mask leaves a NUL byte in place | caught: "a NUL byte in the output is not printed", "and shows as <NUL>" |
| X8b | ran's IPv6 mask takes at most three groups before ::, so an address ending in :: is not masked whole (X8 re-expressed) | caught: "and ran masks that form whole" |
| X9b | the IPv6 rule takes at most three groups before :: (X9 re-expressed) | caught: "save-log.sh refuses tailnet IPv6 form 1 of 2 (ending in ::, then its expand", "save-log.sh refuses Node's refused-connection line for tailnet IPv6 form 3 " |
| X10b | ran's flag array without --ignore-gitleaks-allow (X10 re-expressed) | caught: "ran scans with the same gitleaks flags as save-log.sh, apart from the outpu" |
| X11b | ran's flag array with --max-decode-depth 1 (X11 re-expressed) | caught: "ran scans with the same gitleaks flags as save-log.sh, apart from the outpu" |
| X12 | save-log.sh decodes deeper (--max-decode-depth 8), ran unchanged | caught: "ran scans with the same gitleaks flags as save-log.sh, apart from the outpu" |
| X13b | the guard-failure line prints the label too (X13 re-expressed) | caught: "when gitleaks exits 2 without a report, ran prints neither the label nor th", "and on a passing run it prints FAIL and counts a failure, when gitleaks exi" and 2 more |
| X14 | the guard-failure line keeps the run's ok or FAIL word (CodeRabbit's third finding undone) | caught: "and on a passing run it prints FAIL and counts a failure, when gitleaks exi", "a gitleaks that does not finish is stopped at the limit, and ran says so" |
| N10a | a six-case link stub (four tail samples and the two sent-files links) | caught: "a failing link check's printed output names each of its 12 failing cases", "and shows each case's mismatch" |
| N10b | a new direct ok $? line for a test file, into a temp file named with letters | caught: "every node --test or unit file run through a temp file goes through ran" |
| N10c | a new direct ok $? line for a test file, into a temp file named with a digit | caught: "every node --test or unit file run through a temp file goes through ran" |
| N10d | a new direct ok $? line for a test file, with no space before the redirect | caught: "every node --test or unit file run through a temp file goes through ran" |

My ten new mutants are in the section above.

The whole `qa.test.sh` ten times, on this clone of `24f75b5`, one at a time, each started at a 1-minute load of 4 or less (06:06-06:43 UTC): 10/10 exit 0, 263/263 each, 185-254 s. Each wrapped Allure suite printed `ok   Allure guard and video self-test`. After each run, no process with the scratch `TMPDIR` in its command line and no entry in that `TMPDIR` was left, and the clone's `git status` was clean before and after (`ten-runs/`).

## Not verified

- **The S1 sentence on a real CI log.** I did not re-run CI (not allowed). It is shown on test output of ordinary shape, not on a real failure.
- **gitleaks' internals.** The chunk sizes are what the README states and my probes match; I did not read gitleaks' source.
- **The author's ten runs and mutants on `6a0e3b1`.** Their logs are clean and consistent; I repeated the runs and the mutants on `24f75b5` instead.
- **The real upload configuration.** I did not open it.

## Findings

### Blockers

- **B1. A full tailnet IPv6 address followed by `:` and text, or by `:` at the end of a line, is no longer refused or masked. `ran` prints it raw, and `save-log.sh` keeps what it printed.**
  - **Cause.** `24f75b5` (the CodeRabbit fix "a full address is exactly eight groups") rewrote the rule (`gitleaks-logs.toml:21`) and the mask (`qa.test.sh:25`). A full address is now exactly eight groups, optionally followed by `:` and 1-5 digits, and must then be followed by a character that is neither hex nor `:`. In `<address>: timed out`, the `:` after the eighth group is neither a port nor a terminator, and the other branches stop at five groups, so neither the rule nor the mask matches. At `7783fb7`, `5b28710` and `6a0e3b1` the pattern read that `:` as an empty sixth group, and both matched.
  - **Evidence.**
    - `v6-rule/forms-24f75b5.tsv` against `forms-7783fb7.tsv`, the same inputs, built at run time. A full address then `: ` and text, and a full address then `:` at the end of a line, give gitleaks exit 1 and are masked at `7783fb7`, and give gitleaks exit 0 and are unmasked here.
    - End to end (`v6-rule/regression-full-colon.txt`): a failing output with two such lines, through each commit's own `ran`, then saved alone with that commit's `save-log.sh` to a scratch remote. At `7783fb7`, `5b28710` and `6a0e3b1`: 2 placeholders, 0 lines holding the prefix, exit 0. Here: 0 placeholders, **2 lines holding a raw tailnet address**, exit 0.
  - **Why it blocks.** Under the new bar `ran` must hold back the raw forms. The README says it "masks raw tailnet-range addresses" and holds back "the raw forms" (`docs/quality/README.md:44`, `:48`), and both sentences are now false for this form. `<address>: <message>` is a common shape: `ping`'s `64 bytes from <address>: icmp_seq=…` line is one, and so is any error line that puts the address before `: <reason>`. A log holding it, saved through `save-log.sh`, reaches `qa-logs`, and so does any failing test output that prints it. It was caught one commit earlier.
  - **Also missed.** A full address then `:` and a port, then `: ` and text, is missed at all three commits. At both `7783fb7` and here, an address ending in `::` then `: ` and text, and a full address then `:` and six digits or a hex word, are missed too.
  - **Fix.** Let a `:` that is not followed by a hex digit end the match, in both:
    - the rule's terminator `(?:[^0-9a-f:]|:[^0-9a-f]|:$|$)` (RE2 has no lookahead);
    - the mask's lookahead `(?=(?::[0-9]{1,5})?(?![0-9a-f]|:[0-9a-f]))`.

    In a temporary copy, that catches and masks the B1 forms, the `::`-ending one, and a full address with a port then `: text` (port still visible). It changes nothing else: every port result and all 33 forms of my first review are unchanged (`v6-rule/fix-suggestion-*.tsv`). Then add checks, built at run time, for a full and a `::`-ending address followed by `: text` and by `:` at the end of a line.

### Should fix

- **S1. The README says the filter "holds back the forms an accident produces", but an accident can put an encoded form across one of gitleaks' chunk cuts.** `docs/quality/README.md:47-49`.
  - The next sentence limits the cut case to "output built around" gitleaks' mechanisms. But any output of `ran`'s longer than 125,000 bytes is cut at byte 125,000, and later, since it has no blank lines.
  - `recheck-24f75b5.txt` (a): 2,012 lines of ordinary test output, none longer than 141 bytes, with one base64 report link that happens to cross byte 125,000. `ran` prints it whole, holding nothing back, and the printed text saved alone passes `save-log.sh` (exit 0).
  - The chance for one encoded form is about its length over the distance between cuts, so it is rare, but it is not crafted.
  - Fix: say so, for example "in output longer than about 125,000 bytes, an encoded form that happens to fall across a cut prints whole as well".
- **S2. The README's port sentence is false as written.** `docs/quality/README.md:60-61` says the port shows "only when the address is written in full or the port has five digits; otherwise the port is masked with the address".
  - An address ending in `::` shows a 1-, 2- or 4-digit port, and a compressed address in brackets shows a 4-digit port (`v6-rule/forms-24f75b5.tsv`).
  - The limit holds only for a compressed address that does not end in `::` and is not in brackets: there a port of four digits or fewer is masked with it.
  - A private server's port is internal too, so the README should not tell a reader a port is masked where it prints.
  - Fix: "the port is masked with the address only when the address is compressed, does not end in `::`, is not in brackets, and the port has four digits or fewer; otherwise it shows".

### Notes

- **N1. The flags check reads the array, not the call.** `ran`'s call (`qa.test.sh:81`) is `"${guard_flags[@]}"` plus the output-format flags, and a flag written there beside the array is not compared. Y9 (`--max-decode-depth 1` added inline) survives a whole `qa.test.sh`, 263/263. Fix: compare the call's words after `"${guard_flags[@]}"`, or check that it holds only `--report-format` and `--report-path`.
- **N2. Four small gaps in the failure lines** (`n2-n3.txt`, `readme-tests.txt`).
  - A gitleaks that ignores `TERM` still hangs `ran`, because `timeout` has no `-k`. A stub doing `trap '' TERM` and sleeping ran until my outer `timeout -s KILL 20`, and I stopped it by its pid.
  - Without `timeout` on `PATH`, the line says `gitleaks exit 127`.
  - A report that is not JSON, with exit 0, prints `still flagged after round 1`.
  - No check pins the `still flagged` wording: Y8 survives, 263/263.
  - Real gitleaks honours `TERM`, so none of these hides output.
- **N3. Left as before:** N4, N6, N8 and N9 of my review of `7783fb7`, as the body says.
- **N4. The body's "All 37 mutants of the two #51 reviews and the last review are still caught, and the review's X10-X12 and N10c-d are caught now"** counts N10c and N10d in the 37, which my review saw survive. It is 35 of those plus those two; the substance holds.

## Checklist

- `scope`: pass. git diff origin/main...HEAD --stat lists scripts/qa/qa.test.sh, scripts/qa/allure.test.mjs, scripts/qa/gitleaks-logs.toml and docs/quality/README.md, the four allowed paths; plan-scope: no route needed; 7783fb7 is an ancestor of the head.
- `tests_added`: pass. checks for Node's address:port lines (three forms and the full-address short port), the flags comparison with save-log.sh, a missing gitleaks, the time limit, the scan folder, and the call-site pin in any spelling; but no check covers a full address followed by ":" (B1).
- `failing_first`: pass. author red on 7783fb7 for S2, S3 (X10-X12), N1 (N10c, N10d), N2 and N3 (qa-logs pr/53/6a0e3b1/fix-20261210T042920Z/red-green); reviewer made the new checks fail with Y1-Y7 and Y10, and X10b, X11b, N10c, N10d.
- `no_comments`: pass. the 2 grep matches in the five commits are a shebang inside a printf string (qa.test.sh:683) and a regex holding \/ in flags_of.
- `no_secrets`: pass. gitleaks clean on all seven commits with both configs; no address, link or token shape in the five commits' added lines or messages, the author's new logs under pr/53/6a0e3b1, or its two evidence comments; IPv6 fixtures built at run time.
- `live_scenario`: n/a. no product path changed (plan-scope: no route needed); test, harness and docs only.

```json
{
  "verdict": "fail",
  "commit": "24f75b58e6649dd2869ddd1eb91ff54271373cca",
  "findings": [
    {
      "id": "B1",
      "severity": "blocker",
      "title": "Since 24f75b5, a full tailnet IPv6 address followed by \":\" and text, or by \":\" at the end of a line, is neither refused by the rule nor masked by ran; ran prints it raw and save-log.sh keeps it (caught at 7783fb7, 5b28710 and 6a0e3b1)",
      "evidence": [
        {
          "file": "scripts/qa/gitleaks-logs.toml",
          "line": 21
        },
        {
          "file": "scripts/qa/qa.test.sh",
          "line": 25
        },
        {
          "command": "tools/regress-v6.sh <commit>: a failing output with \"<full address>: timed out\" and \"<full address>:\" (built at run time) through that commit's ran, then saved alone with that commit's save-log.sh to a scratch remote",
          "output": "7783fb7, 5b28710, 6a0e3b1: 2 placeholders, 0 lines with the prefix, exit 0; 24f75b5: 0 placeholders, 2 lines holding a raw tailnet address, exit 0"
        }
      ]
    },
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "The README says the filter holds back \"the forms an accident produces\", but an encoded form that happens to cross a gitleaks chunk cut in ordinary long output prints whole",
      "evidence": [
        {
          "file": "docs/quality/README.md",
          "line": 47
        },
        {
          "command": "tools/recheck-24f.sh (a): 2,012 ordinary lines (max 141 bytes) with one base64 report link crossing byte 125,000, through the head's ran, saved alone",
          "output": "held back 0; save-log.sh exit 0"
        }
      ]
    },
    {
      "id": "S2",
      "severity": "should-fix",
      "title": "The README's port sentence is false: an address ending in :: shows a short port, and a bracketed compressed address shows a 4-digit port",
      "evidence": [
        {
          "file": "docs/quality/README.md",
          "line": 60
        },
        {
          "command": "tools/v6-check2.sh at 24f75b5 (forms built at run time)",
          "output": "::-ending with 1-, 2-, 4-digit port: port visible; compressed in brackets with 4-digit port: port visible; compressed (not ::-ending) with 1-4 digits: port masked"
        }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "The flags check compares the array, not ran's call; a flag added inline in the call is not seen (Y9 survives)",
      "evidence": [
        {
          "file": "scripts/qa/qa.test.sh",
          "line": 81
        }
      ]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "timeout has no -k (a TERM-ignoring gitleaks still hangs); a missing timeout prints \"gitleaks exit 127\"; a non-JSON report with exit 0 prints \"still flagged\"; the \"still flagged\" wording is unpinned",
      "evidence": [
        {
          "file": "scripts/qa/qa.test.sh",
          "line": 88
        }
      ]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "N4, N6, N8, N9 of the review of 7783fb7 left on purpose",
      "evidence": []
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "Body: \"All 37 mutants ... still caught\" counts N10c and N10d, which survived at 7783fb7",
      "evidence": []
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "git diff origin/main...HEAD --stat lists scripts/qa/qa.test.sh, scripts/qa/allure.test.mjs, scripts/qa/gitleaks-logs.toml and docs/quality/README.md, the four allowed paths; plan-scope: no route needed; 7783fb7 is an ancestor of the head"
    },
    "tests_added": {
      "result": "pass",
      "reason": "checks for Node's address:port lines (three forms and the full-address short port), the flags comparison with save-log.sh, a missing gitleaks, the time limit, the scan folder, and the call-site pin in any spelling; but no check covers a full address followed by \":\" (B1)"
    },
    "failing_first": {
      "result": "pass",
      "reason": "author red on 7783fb7 for S2, S3 (X10-X12), N1 (N10c, N10d), N2 and N3 (qa-logs pr/53/6a0e3b1/fix-20261210T042920Z/red-green); reviewer made the new checks fail with Y1-Y7 and Y10, and X10b, X11b, N10c, N10d"
    },
    "no_comments": {
      "result": "pass",
      "reason": "the 2 grep matches in the five commits are a shebang inside a printf string (qa.test.sh:683) and a regex holding \\/ in flags_of"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks clean on all seven commits with both configs; no address, link or token shape in the five commits' added lines or messages, the author's new logs under pr/53/6a0e3b1, or its two evidence comments; IPv6 fixtures built at run time"
    },
    "live_scenario": {
      "result": "n/a",
      "reason": "no product path changed (plan-scope: no route needed); test, harness and docs only"
    }
  }
}
```

Verdict: fail

