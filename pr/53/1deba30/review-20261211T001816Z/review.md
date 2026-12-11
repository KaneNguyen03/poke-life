# Review 6290698276 on #53

- Reviewed commit: `1deba30a24b638de2ae9301a1da0b76f77f1a920`
- Submitted: 2026-12-11T00:18:16Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/53#pullrequestreview-6290698276

Independent QA review (second re-review) by a Claude Opus 5.5 agent working for Kane, of commit 1deba30a24b638de2ae9301a1da0b76f77f1a920, run in a scratch clone on codebox (`scripts/qa/scratch.sh`; the head already holds `main` `ad4f252`, so `git merge-tree --write-tree origin/main HEAD` gives `13a0f60`, the head's own tree).

**Pass with conditions.** B1, S1 and S2 of my review of `24f75b5` are closed: the new IPv6 shape refuses and masks every form of both my tables, including the full address followed by `:`, refuses no log on `qa-logs`, and the README now says what the filter keeps and what it does not, with every sentence I tested true. One thing should change on this PR: V1 is not an equivalent mutant, because nothing pins that `save-log.sh`'s printed finding, which `test-logs` publishes, hides the whole address (S1).

Logs: https://github.com/KaneNguyen03/poke-life/tree/3caadec7e643bc3835c6bba09b4d499cc5ad18f8/pr/53/1deba30/review-20261211T001318Z (the file names below are relative to it)

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Ten whole runs | `GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid bash scripts/qa/qa.test.sh`, 10 times on this clone, one at a time, each at a 1-minute load of 6 or less | 10/10 exit 0, 269/269 each, 190-344 s; each wrapped Allure suite `ok`; no process and no folder left after any run, `git status` clean before and after (`ten-runs/`) |
| Allure self-test | `node --test scripts/qa/allure.test.mjs` | exit 0, 37/37, 86 s, nothing left (`allure-1deba30.txt`) |
| Prettier 3.10.1 (lockfile) | `npx --no-install prettier --check --ignore-unknown` on the 4 files | exit 0, clean (`gates-guards.txt`) |
| Guards' self-test | `node scripts/guards/guards.test.mjs` | exit 0, 75/75 |
| Docs links | `node scripts/guards/doc-links.test.mjs`; `node scripts/guards/doc-links.mjs` | exit 0, 15/15; exit 0, 22 files, 94 relative links |
| Title guard | `node scripts/guards/pr-title.mjs --title "<#53's title>"` | exit 0, ok |
| Scope guard | `node scripts/guards/plan-scope.mjs --pr 53` | exit 0, "Route: none needed" |
| Scope | `git diff origin/main...HEAD --stat` | the four paths: `qa.test.sh`, `allure.test.mjs`, `gitleaks-logs.toml`, `docs/quality/README.md` (`gates-git.txt`) |
| The merge | `git diff --stat 342e909^1 342e909 -- scripts/qa docs/quality/README.md`; `git diff --stat fb72dab ad4f252 -- <same>`; `git merge-tree --write-tree 342e909^1 342e909^2` | empty; empty; equals `342e909`'s tree: a plain merge of `ad4f252` with no change of its own to #53's paths (`merge-check.txt`) |
| No force-push | `git merge-base --is-ancestor 24f75b5 HEAD` | exit 0 |
| Secrets | `gitleaks git . --log-opts=origin/main..HEAD --redact`, with `.gitleaks.toml` and with `gitleaks-logs.toml` | exit 0, no leaks with either (`gates-git.txt`) |
| Shapes in the PR's commits | added lines and messages of `origin/main..HEAD`, scanned for addresses, hosts, links, ports, tokens, emails (`tools/commit-scan.mjs`) | the new commits' matches are the rule's and the mask's regex text, the forms matrix's run-time templates (`qa.test.sh:679`, `:698-700`, `:724`, `:736`), a MAC-like near miss and the `Co-Authored-By` address; no address (`commit-scan-pr.txt`) |
| Author's new logs, the three evidence comments | gitleaks with both configs; the shape scan | clean (`author-logs.txt`, `evidence-comments.txt`) |
| Comments | `git diff 24f75b5..HEAD -- scripts/qa docs/quality/README.md \| grep -E '^\+.*(//\|/\*\|#)'` | 1 line: a shebang inside a `printf` string (`qa.test.sh:749`); no comment (`comments.txt`) |
| Body | 34 lines; Why, What changed, Scope, Tradeoffs, Blast Radius, Verification | in order; 62 forms, 10/10 at 269/269 and 0 refusals on `qa-logs` match (`pr-body-1deba30.md`) |
| CI | `gh pr checks 53` on `1deba30` | every check on `1deba30`, attempt 1, success; `qa-scripts` (run 48616498751) 269/269 (`ci-checks.txt`) |

## My review of `24f75b5`, finding by finding

**B1 (a full address followed by `:` printed raw): closed.**
- Both of my tables were re-run through this head's rule and mask, built at run time (`v6-rule/forms2-1deba30.tsv`, `v6-rule/first-review-forms-1deba30.tsv`):
  - 27 forms: the B1 forms, Node's lines, each port width, brackets, upper case, and the "also missed" list (`::`-ending then `: text`, a port then `: text`, six digits, a hex word).
  - My first review's 33 forms.
- Every form that must match is refused, and masked with no prefix left. What the mask prints passes the rule. The ten must-not forms are neither refused nor masked.
- My end-to-end case (`v6-rule/regression-full-colon-1deba30.txt`): two lines with a full address then `: timed out`, through this head's `ran`, saved alone to a scratch remote. It prints 2 placeholders and 0 lines holding the prefix, and `save-log.sh` exits 0.
- 43 of my first review's inputs still behave as before (`adversarial-1deba30.tsv`): the raw ones are masked; the decoded, nested, Kelvin, label, NUL, CR and `gitleaks:allow` ones are held back; each printed output passes `save-log.sh`, alone and after other lines.
- **The other direction** (`v6-rule/other-direction.tsv`, against `7783fb7`, `24f75b5` and this head). The prefix then `: ` and prose, the `/48` range, a path or a version glued after the prefix and `:`, a host-like word, a `/64` example network and the prefix as a JSON key are refused at all three, so nothing new there.
  - Only two inputs are refused here and kept before: the prefix then `:` and a 32-digit hex string, and ten colon groups. Neither is an address, and both start with the tailnet prefix and a colon, so masking or refusing them misleads no reader (N1).
  - An IPv4-embedded tail holding a tailnet IPv4 address is masked whole, the IPv4 part by its own rule first.
- **`qa-logs`** (`qa-logs-scan.txt`): 10,930 files at `fdd4904`, staged as `save-log.sh` stages them. `main`'s config, `24f75b5`'s, this head's and the IPv6 rule alone all find 0, so the new shape refuses no log that was accepted before.
- **V1 is not equivalent** (S1).

**S1 (an encoded form across a chunk cut, by accident): closed.** The README now says such a form "prints whole, crafted or not" (`docs/quality/README.md:49-51`). My ordinary-output case still prints whole and saves alone with exit 0, as the sentence says (`recheck-1deba30.txt` (a)).

**S2 (the port sentence): closed.** `docs/quality/README.md:62-64` now says a port directly after a tailnet IPv6 address is refused and masked with it, as one placeholder.
- True for every port form in `forms2-1deba30.tsv`: 1-, 2-, 4- and 5-digit ports after full, compressed and `::`-ending addresses, each one placeholder with no port left.
- In brackets the port is not directly after the address, and it prints, which is what "directly after" allows.

**The README's filter section, sentence by sentence** (`readme-tests-1deba30.txt`):
- It masks the pinned raw forms and holds back the pinned percent, base64, hex and `\u` forms and the Kelvin fold, with the chunk-cut exception stated.
- Each gitleaks failure (missing, exit 2, exit 1 without a report, not JSON, still flagging, hanging) prints one line and none of the output.
- A file with a binary signature at a fixed offset and an encoded report link passes `save-log.sh` to a scratch remote (exit 0), as the README now admits.
- `.gitleaks.toml` passes an IPv6 tailnet address and `gitleaks-logs.toml` refuses it.

I found no sentence that claims more than the filter does.

**N1 (Y9) and N2's unpinned wording (Y8): closed.** Y9b and Y8 are caught (below). The other N2 items stay, as the author says: a gitleaks that ignores `TERM` still hangs `ran`, `timeout` missing still reads `gitleaks exit 127`, and a non-JSON report with exit 0 still prints `still flagged after round 1` (`readme-tests-1deba30.txt`).

## What the fixes added, broken on purpose

Each mutant ran with a whole `qa.test.sh` on this clone, one at a time, with `allure.test.mjs` replaced by a passing one-case stub (only `ran` wraps it, and its own mutants ran separately). The baseline passes 269/269 (`mutants/summary.txt`, `mutants/*.diff`).

- **The forms matrix and the check that holds the rule and the mask together** (`qa.test.sh:676-733`):
  - Letting the rule match a bare prefix (Z1), accept a colon before the prefix (Z5) or lose `(?i)` (Z6) fails the matrix's rule check and its agreement check.
  - Dropping the mask's look-behind (Z4) fails its mask and agreement checks.
  - Making the mask stop early fails seven older exact-string checks, not the matrix: lazily (Z2), one character before the end (Z3), or at the first colon after the prefix (Z10, the author's V2). See N2.
  - Dropping a form from the matrix (Z7) is noticed by nothing, as expected for a test table.
  - V1, the rule's run stopping at the first colon (Z11), survives. It is not equivalent (S1).
- **Y8 and Y9's checks.** Y8 (the round-limit line back to `gitleaks exit 0`) fails `an output the guard still flags after its last round is held back, and ran says so`. Y9b (`--max-decode-depth 1` written into `ran`'s call beside the array) fails `ran's gitleaks call adds only the report format and path to guard_flags`.

## Nothing the fixes broke

Every mutant the earlier reviews caught, where it still applies, is still caught at this head.
- The Allure mutants ran with `--test-name-pattern 'S2: ' 'S4: ' 'cleanup still'`, and their baseline passes.
- X8 and X9 named the old rule and mask, so X8c and X9c put back `e4af794`'s five-group shape, as the author did.
- Y4 and Y9 matched twice once the Y9 check quoted the call line, so Y4b and Y9b anchor on the line before it.
- Y1-Y3 and Y10 broke the port parse this round removed, so they no longer apply.

#51's reviews:

| Mutant | Change | Result |
| --- | --- | --- |
| K1 | the database armed before the load wait | caught: "S2: an existing database of this checkout, in any state, is ", "S2: an interrupt at the load gate removes nothing" |
| K2 | TERM leaving the suite running | caught: "S2: TERM during db:reset stops it, then leaves no container ", "S2: TERM to the script alone stops the running suite before ", "S2: an interrupt at the load gate removes nothing" |
| K3 | the database left behind | caught: "S2: TERM during db:reset stops it, then leaves no container ", "S2: TERM to the script alone stops the running suite before " |
| K4 | an interrupt leaving the load wait running | caught: "S2: an interrupt at the load gate removes nothing" |
| D1 | destroy before stop_children | caught: "S2: TERM during db:reset stops it, then leaves no container ", "S2: TERM to the script alone stops the running suite before " |
| O3 | 'until' made a fixed 1 s sleep | caught: "S2: a signal case whose wait times out leaves nothing of its" |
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

My review of `7783fb7` (X8c and X9c put back e4af794's five-group mask and rule):

| Mutant | Change | Result |
| --- | --- | --- |
| A1 | stopIf without its ESRCH catch | caught: "cleanup still removes the temp home when a stub exits betwee" |
| A7 | cleanup stops stubs after removing the home | caught: "S2: a signal case whose wait times out leaves nothing of its", "cleanup still removes the temp home when a stub exits betwee" |
| X2 | a gitleaks exit other than 1 counts as clean | caught: "when gitleaks exits 2 without a report, ran prints neither the label nor th", "and on a passing run it prints FAIL and counts a failure, when gitleaks exi" and 1 more |
| X3 | a passing run whose output the guard cannot clear still counts as a pass | caught: "and on a passing run it prints FAIL and counts a failure, when gitleaks exi" |
| X4 | held keeps the whole first line (the label) instead of its first word | caught: "a label holding the run's last line goes through the guard too" |
| X6 | the mask leaves a NUL byte in place | caught: "a NUL byte in the output is not printed", "and shows as <NUL>" |
| X8c | ran's IPv6 mask back to e4af794's five-group shape (X8 re-expressed) | caught: "and ran masks that form whole" |
| X9c | the IPv6 rule back to e4af794's five-group shape (X9 re-expressed) | caught: "save-log.sh refuses tailnet IPv6 form 1 of 2 (ending in ::, then its expand", "save-log.sh refuses Node's refused-connection line for tailnet IPv6 form 1 " and 5 more |
| X10b | ran's flag array without --ignore-gitleaks-allow (X10 re-expressed) | caught: "ran scans with the same gitleaks flags as save-log.sh, apart from the outpu" |
| X11b | ran's flag array with --max-decode-depth 1 (X11 re-expressed) | caught: "ran scans with the same gitleaks flags as save-log.sh, apart from the outpu" |
| X12 | save-log.sh decodes deeper (--max-decode-depth 8), ran unchanged | caught: "ran scans with the same gitleaks flags as save-log.sh, apart from the outpu" |
| X13b | the guard-failure line prints the label too (X13 re-expressed) | caught: "when gitleaks exits 2 without a report, ran prints neither the label nor th", "and on a passing run it prints FAIL and counts a failure, when gitleaks exi" and 3 more |
| X14 | the guard-failure line keeps the run's ok or FAIL word (CodeRabbit's third finding undone) | caught: "and on a passing run it prints FAIL and counts a failure, when gitleaks exi", "a gitleaks that does not finish is stopped at the limit, and ran says so" and 1 more |
| N10a | a six-case link stub (four tail samples and the two sent-files links) | caught: "a failing link check's printed output names each of its 12 failing cases", "and shows each case's mismatch" |
| N10b | a new direct ok $? line for a test file, into a temp file named with letters | caught: "every node --test or unit file run through a temp file goes through ran" |
| N10c | a new direct ok $? line for a test file, into a temp file named with a digit | caught: "every node --test or unit file run through a temp file goes through ran" |
| N10d | a new direct ok $? line for a test file, with no space before the redirect | caught: "every node --test or unit file run through a temp file goes through ran" |

My review of `24f75b5` (Y4b and Y9b re-anchored on the call line):

| Mutant | Change | Result |
| --- | --- | --- |
| Y4b | the gitleaks call without its time limit (Y4 re-anchored) | caught: "a gitleaks that does not finish is stopped at the limit, and ran says so", "ran's gitleaks call adds only the report format and path to guard_flags" |
| Y5 | no check that gitleaks is installed | caught: "without gitleaks, ran says it is not installed, and prints nothing else" |
| Y6 | no stop when the scan folder cannot be made | caught: "when ran cannot make its scan folder, it says so and writes nothing" |
| Y7 | the time-limit message keyed on exit 125, not 124 | caught: "a gitleaks that does not finish is stopped at the limit, and ran says so" |
| Y8 | the round limit reported as gitleaks exit 0 again (N2 undone) | caught: "an output the guard still flags after its last round is held back, and ran " |
| Y9b | an extra flag in ran's gitleaks call, outside the array (Y9 re-anchored) | caught: "ran's gitleaks call adds only the report format and path to guard_flags" |

New, on the lines these commits changed:

| Mutant | Change | Result |
| --- | --- | --- |
| Z1 | the rule also matches a bare prefix (the colon after it optional) | caught: "the IPv6 rule refuses every tailnet form (full, compressed, ending in ::", "and the rule and the mask agree on every form" |
| Z2 | the mask takes as little as it can after the colon (lazy) | caught: "and ran masks it in place" |
| Z3 | the mask stops one character before the end of the run | caught: "and ran masks it in place" |
| Z4 | the mask without its look-behind (it also masks the prefix after hex or a colon) | caught: "and ran masks exactly the same forms, leaving no tailnet prefix in what it ", "and the rule and the mask agree on every form" |
| Z5 | the rule accepts a colon before the prefix | caught: "the IPv6 rule refuses every tailnet form (full, compressed, ending in ::", "and the rule and the mask agree on every form" |
| Z6 | the rule without (?i) | caught: "the IPv6 rule refuses every tailnet form (full, compressed, ending in ::", "and the rule and the mask agree on every form" |
| Z7 | drop the six-digit-suffix form from the new forms matrix | **survived** (269/269 passed) |
| Z10 | the mask stops at the first colon after the prefix (V2) | caught: "and ran masks it in place" |
| Z11 | the rule's secret stops at the first colon after the prefix (V1) | **survived** (269/269 passed) |

What the new ones mean: Z2, Z3 and Z10 are caught by the seven exact-string checks named above, not by the matrix (N2); Z7 is a test-table change; Z11 is S1.

## Not verified

- **CI's `test-logs` printing a refused tailnet IPv6 log.** I did not run CI. S1 is shown on `save-log.sh` itself, on this host, against a scratch remote.
- **gitleaks' source.** What `--redact` hides is inferred from its output here.
- **The author's ten runs and mutants.** I repeated both on this head rather than trust them.
- **The real upload configuration.** I did not open it.

## Findings

### Blockers

None.

### Should fix

- **S1. V1 is not an equivalent mutant: nothing pins that `save-log.sh`'s printed finding hides the whole IPv6 address, and with V1 it prints most of it.**
  - **The author's reasoning.** The evidence comment calls V1 (the rule's run stopping at the first colon) equivalent, "because any partial match already refuses the file … and nothing reads the reported secret".
  - **The flaw.** `save-log.sh` runs gitleaks with `--verbose --redact` and prints every finding (`save-log.sh:89-93`). `--redact` hides only the secret group, so that group's length decides how much of the address the printout keeps. `test-logs` runs `archive-ci-run.sh`, and so `save-log.sh`, in a public Actions job (`.github/workflows/test-logs.yml:42`). `qa.test.sh:121-122` already pins the same rule for tokens ("gitleaks' findings, printed in public Actions logs, say REDACTED … and never hold the token").
  - **Evidence.**
    - At this head, `save-log.sh` refuses a log holding a full and a compressed tailnet address (exit 3) and its printout holds no group of either.
    - With Z11 (= V1) it also exits 3, but its printout holds the later groups of both addresses (`savelog-redaction.txt`; gitleaks alone: `v1-redaction.txt`).
    - Z11 survives a whole `qa.test.sh`, 269/269.
  - **Fix.** A check, like P4's for tokens: save a log holding a full and a compressed address, built at run time, with `save-log.sh` to the test remote, and require that its printout holds none of the address's groups. Correct the evidence comment's "equivalent".

### Notes

- **N1. The new shape refuses two inputs that earlier heads kept,** the prefix then `:` and a 32-digit hex string, and ten colon groups (`v6-rule/other-direction.tsv`). Neither is an address, but both start with the tailnet prefix and a colon. No file on `qa-logs` is affected (0 findings), so I see no reader misled and no clean log refused.
- **N2. The forms matrix's mask check looks only for the prefix.** `qa.test.sh:724` counts a row as masked when a placeholder appears and the prefix is gone.
  - Z2, Z3 and Z10 make the mask stop early and print the rest of the address, for example `<tailnet address 1>ab12:4843::10`. All three pass the matrix's mask check and its agreement check. Seven exact-string checks on six forms catch them.
  - Since the mask is one expression, nothing survives today. But the matrix does not pin what its title says ("leaving no tailnet prefix" is true; "masks exactly the same forms" is not checked to the end of the address).
  - Fix: compare each refused row's printed line with the input line with the whole run replaced by one placeholder.
- **N3. Left, as the body says:** a gitleaks that ignores `TERM`, `timeout` missing from `PATH`, a non-JSON report with exit 0 (all still as in my review of `24f75b5`), and N4, N6, N8, N9 of my review of `7783fb7`.

## Checklist

- `scope`: pass. git diff origin/main...HEAD --stat lists scripts/qa/qa.test.sh, scripts/qa/allure.test.mjs, scripts/qa/gitleaks-logs.toml and docs/quality/README.md; the merge 342e909 changes none of them against its first parent; 24f75b5 is an ancestor; plan-scope: no route needed.
- `tests_added`: pass. a 62-form matrix with rule, mask and agreement checks, the end-to-end case of B1, and checks for Y8 and Y9; the redaction of save-log.sh's printed finding is not pinned (S1).
- `failing_first`: pass. author red on 24f75b5 for the B1 checks and the Y8 and Y9 checks (qa-logs pr/53/1deba30/fix-20261210T182747Z/red-green); reviewer made the new checks fail with Z1, Z4, Z5, Z6, Y8 and Y9b.
- `no_comments`: pass. the one grep match in the new commits is a shebang inside a printf string (qa.test.sh:749).
- `no_secrets`: pass. gitleaks clean on origin/main..HEAD with both configs; no address, link or token shape in the new commits' added lines or messages, the author's logs under pr/53/1deba30 or its evidence comments; forms built at run time.
- `live_scenario`: n/a. no product path changed (plan-scope: no route needed); test, harness and docs only.

```json
{
  "verdict": "pass with conditions",
  "commit": "1deba30a24b638de2ae9301a1da0b76f77f1a920",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "V1 is not equivalent: no check pins that save-log.sh's printed finding (public in test-logs) hides the whole IPv6 address, and with V1 it prints the address's later groups",
      "evidence": [
        {
          "file": "scripts/qa/gitleaks-logs.toml",
          "line": 21
        },
        {
          "file": "scripts/qa/save-log.sh",
          "line": 89
        },
        {
          "command": "tools/savelog-redact.sh: save-log.sh on a log holding a full and a compressed tailnet IPv6 address (built at run time), to a scratch remote, at 1deba30 and with Z11 (= V1); then a whole qa.test.sh with Z11",
          "output": "head: exit 3, printout holds no group of either address; Z11: exit 3, printout holds later groups of both; qa.test.sh with Z11: 269/269"
        }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "The new shape refuses two non-address strings that start with the prefix and a colon (a 32-digit hex string, ten groups) which earlier heads kept; no qa-logs file affected",
      "evidence": [
        {
          "file": "scripts/qa/gitleaks-logs.toml",
          "line": 21
        }
      ]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "The forms matrix's mask check only looks for the prefix: masks that stop early (Z2, Z3, Z10) pass it and are caught only by seven exact-string checks",
      "evidence": [
        {
          "file": "scripts/qa/qa.test.sh",
          "line": 724
        }
      ]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "Left as the body says: a TERM-ignoring gitleaks, timeout missing, a non-JSON report with exit 0; N4, N6, N8, N9 of the review of 7783fb7",
      "evidence": []
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "git diff origin/main...HEAD --stat lists scripts/qa/qa.test.sh, scripts/qa/allure.test.mjs, scripts/qa/gitleaks-logs.toml and docs/quality/README.md; the merge 342e909 changes none of them against its first parent; 24f75b5 is an ancestor; plan-scope: no route needed"
    },
    "tests_added": {
      "result": "pass",
      "reason": "a 62-form matrix with rule, mask and agreement checks, the end-to-end case of B1, and checks for Y8 and Y9; the redaction of save-log.sh's printed finding is not pinned (S1)"
    },
    "failing_first": {
      "result": "pass",
      "reason": "author red on 24f75b5 for the B1 checks and the Y8 and Y9 checks (qa-logs pr/53/1deba30/fix-20261210T182747Z/red-green); reviewer made the new checks fail with Z1, Z4, Z5, Z6, Y8 and Y9b"
    },
    "no_comments": {
      "result": "pass",
      "reason": "the one grep match in the new commits is a shebang inside a printf string (qa.test.sh:749)"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks clean on origin/main..HEAD with both configs; no address, link or token shape in the new commits' added lines or messages, the author's logs under pr/53/1deba30 or its evidence comments; forms built at run time"
    },
    "live_scenario": {
      "result": "n/a",
      "reason": "no product path changed (plan-scope: no route needed); test, harness and docs only"
    }
  }
}
```

Verdict: pass with conditions

