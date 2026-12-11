# Review 6304200992 on #60

- Reviewed commit: `23a3d5c30c0c4bf0cf3445a780035805f58ddfdc`
- Submitted: 2026-12-11T18:27:53Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/60#pullrequestreview-6304200992

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit 23a3d5c30c0c4bf0cf3445a780035805f58ddfdc, run in a scratch clone on codebox (`scripts/qa/scratch.sh`; the head already holds `main` `7d2a946`, so the merge result is the head itself).

**Pass with conditions.** The hole is closed. Every route that #53 and the author showed saves a fake token on `main`, and this head refuses each one, printing the file's name and the reason and none of its content. The whole of `qa-logs` (12,931 files) still saves, with 0 refused, and S1 and N2 of #53 are now pinned. Three things should change on this PR:

- the refusal printout still prints the 20 characters on each side of every finding, so a second token or a tailnet address on the same line reaches it (S1);
- a scan copy that cannot be made is neither read nor refused, so its file is committed unscanned (S2);
- git commits bytes the scan never saw, through a `.gitattributes` in the log folder or through the commit's author (S3).

Logs: https://github.com/KaneNguyen03/poke-life/tree/7509ecfcdfca8c3e0c022d860b7cacc860017b80/pr/60/23a3d5c/review-20261211T182319Z (file names below are relative to it). I made every fake token and address at run time and pushed every save to a throwaway bare repository. Printouts in the logs mask any piece of a fake token.

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Self-test, three runs | `bash scripts/qa/qa.test.sh` on the clone, one at a time, each started at a 1-minute load of 1.2 or less | exit 0 each, 289/289 each, 226 s, 198 s, 199 s (`qa-1.txt`, `qa-2.txt`, `qa-3.txt`) |
| Install, lint, typecheck, unit, build, lint again | `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run lint` | exit 0 each (`install.txt` … `lint-after-build.txt`) |
| Guards, doc links | `node scripts/guards/guards.test.mjs`; `node scripts/guards/doc-links.test.mjs`; `node scripts/guards/doc-links.mjs` | exit 0: 75/75; 15/15; 36 files, 212 links |
| Scope and title guards | `node scripts/guards/plan-scope.mjs --pr 60`; `node scripts/guards/pr-title.mjs --title "<#60's title>"` | exit 0: "Route: none needed"; title ok |
| Secrets in the PR's commits | `gitleaks git . --log-opts=origin/main..HEAD --redact`, default config, then `-c scripts/qa/gitleaks-logs.toml` | exit 0, no leaks; with the logs config exit 1 with 4 findings, all `save-log-read-mark` on the rule's own name (`scan-check.mjs:4`, `save-log.sh:82`, `qa.test.sh:253`, `:263`), as the body says |
| Shapes in commits, body, comments, logs | `tools/hygiene.py`: tokens, tailnet and RFC 1918 addresses, `.ts.net` hosts, machine paths, ports, report-server links over every added line and message of the 5 commits, the body, the evidence comment, the 5 thread replies and the 65 files under `pr/60/` | no token, address, host, port or machine path; the matches are regex text (`qa.test.sh:774`, the mutant diffs) and a `$t/sig/tmp/…` run-time path (`hygiene.json`) |
| `npm audit --omit=dev` | | exit 1: one low advisory in `minimatch`; no manifest changed in this PR |
| CI on the head | `gh pr checks 60` and the runs of `23a3d5c` | all 22 checks pass; `qa-scripts` (run 48800320496) ran `qa.test.sh` in 122 s, against 136 s on `main`'s push run 48789825076 |
| The scanned script is the head's | `git rev-parse 771bdfc:<f>` against `HEAD:<f>` for `save-log.sh`, `scan-check.mjs`, `gitleaks-logs.toml`, `is-text.sh`, `valid-utf8.mjs`, `not-text-exit` | the same blob for all six; `771bdfc` (a local commit, parent `8848fa0`) differs from `0b8b6a7` only in one line of `qa.test.sh` |
| Every route of items 2 and 3, `main` against head | `tools/probes.py` and follow-ups: 163 saves to a throwaway remote | below (`probes.txt`, `probes-extra.txt`, `probes-allowlist.txt`, `probes-honest.txt`) |
| Fail closed | `tools/failclosed.py`: 22 cases with stub `gitleaks`, stub `mkdir`, a crashing checker, bad remotes | below (`fail-closed.txt`) |
| The public archive path | `archive-ci-run.sh` with a stub `gh` on `main` and head (`tools/archive_probe.py`) | below (`archive-ci.txt`) |
| `qa-logs` read back | the head's `save-log.sh` over all of `qa-logs` at `1232db0` (12,931 files, every file read-only) to a throwaway remote | exit 0 in 772 s; 12,768 files committed, 0 refused, 0 findings; 164 old PNGs left out, as on `main` (`qa-logs-tree-head.txt`) |
| Mutants | `tools/mutants.py`: 18 single changes, a whole `qa.test.sh` each | 18 caught, 0 survived; 192 to 297 s per run, no stall (`mutants/summary.json`) |

## 2. The hole, on `main` and on the head

Each probe below holds a fake token. On `main`'s script the first six are exit 0 with the token on the throwaway remote, and the last is refused but prints the token whole. On the head each is exit 3, nothing is pushed, and the printout holds no piece of the token (`probes.txt`):

| Route | `main` | head |
| --- | --- | --- |
| text with `ustar` at byte 257 (#53's route) | exit 0, token saved | exit 3, `save-log: out.txt: the secret scan did not read it to its end (…binary file signature); nothing was saved` |
| `%PDF`, `MZ`, `PK\3\4`, `BZh`, `\x7fELF`, `{\rtf`, `!<arch>`, `Cr24`, `CWS` at byte 0 | exit 0, token saved (9 of 9) | exit 3, file named (9 of 9) |
| a file named `%PDF-<token>.txt` | exit 0, token saved in the name | exit 3, `the list of file names`, no name printed |
| the commit message holds a token | exit 0, token in the message | exit 3, `File: (commit message)` |
| `TMPDIR` under a `node_modules/` folder | exit 0, token saved | exit 3, `github-pat` |
| `--max-target-megabytes 1` added, 2.3 MB log, token on its last line | exit 0, token saved | exit 3, file named (`probes-extra.txt`) |
| a file named with a token and holding one | exit 3, but the printout holds the whole token (`File: <token>.txt`) | exit 3, `File: 2/file.txt`, no piece of the name |

`wOFF` at byte 0 (a control) is read by both.

## 3. Ways around the proof: what I derived before reading the fix

I wrote the list from gitleaks 8.30.1's source and from `main`'s script before opening the diff (`item3-derived-before-fix.md`), then tried every item on the head. Totals: **20 routes refused, 11 saved with nothing secret, 8 saved a fake value**. Of the 8, five are content gaps the README names, two need intent and the README is silent (S3), and one needs a filesystem fault (S2).

| Route (head) | Outcome |
| --- | --- |
| binary signature at byte 0 (9 kinds); `ustar` at 257; a signature at the start of a later chunk after a first line of 125,000 bytes (gitleaks re-checks every chunk until it has seen a newline, `sources/file.go:193`) | refused |
| the temporary folder's path: under `node_modules/`, or holding `.tar` (archive detection is by name, `file.go:53`) | refused |
| file names gitleaks ignores (`node_modules/`, `vendor/github.com/`, `gitleaks.toml`, `package-lock.json`, `.png`, `.zip`, `.gz`, `run-123.log`, `failed-jobs.log`) | refused (each read; only the two run-log names are kept, for the generic-rule relaxation) |
| a size limit; `.gitleaksignore` in the caller's folder or in the log folder; `gitleaks:allow` | refused |
| a hard link; a folder name or file name holding a token; a binary whose name holds one (`not-kept.txt`); the commit message; a `.gitignore` hiding the file | refused |
| UTF-8 BOM; CR-only and CRLF lines; a 330 KB line; the mark's text at the end of a file gitleaks skips | refused |
| a symlink, a FIFO, UTF-16 with or without BOM, NUL in the middle, invalid UTF-8, gzip | left out and recorded; nothing secret saved |
| an empty file; an empty folder named with a token (git keeps no empty folder); names with spaces, globs, tabs, newlines; the mark's text inside a clean file | saved clean, byte for byte |
| a file changed between scan and commit | not reachable: the scan copies and the commit both come from one private stage copy made first (`save-log.sh:64`, `:93`, `:144`) |
| a token across gitleaks' 125,000-byte chunk cut (no blank line in the 25,000-byte peek) | **saved** (named in the README) |
| default allowlist: a token holding `false`; a token ending in `null` (any case); a token holding the alphabet (global stopword); a `.ts.net` host whose name starts with `true` | **saved** (the README names the class) |
| a `.gitattributes` in the log folder with `working-tree-encoding=UTF-7` | **saved** (S3) |
| a token in `GIT_AUTHOR_NAME` | **saved** in the commit (S3) |
| one scan copy that cannot be made (`mkdir` fails once) | **saved**, exit 0 (S2) |

## 4. Does the mark prove what it claims?

- A file holding the mark's text in the middle or at its end is saved clean, and the mark is not printed. A skipped file ending with the mark's text is refused, because gitleaks reads none of it.
- I swept a clean log with no blank line from 124,975 to 125,004 bytes, so the added blank line and mark sit at every position around gitleaks' 125,000-byte peek limit. All 30 were saved (`probes.txt`, `mark-boundary-*`).
- Same relative names in two folders, names with spaces, tabs, globs and newlines: reports are keyed by the numbered scan copy, never by the name, so they are not confused. Mutant R7 (a mark on the same line number of any copy counts) is caught.
- No allowlist or other rule suppresses the mark. The global regexes and stopwords do not match `save-log-read-mark`, gitleaks' generic-rule dedupe touches only rule ids holding `generic`, and the one `[[allowlists]]` targets `generic-api-key`.
- The other direction: the inference holds only for copies that exist (S2). Clean files the head refuses are in item 11.

## 5. Fails closed

Every case below exits non-zero with a message saying which, and leaves the throwaway remote unchanged (`fail-closed.txt`):

- gitleaks missing from `PATH` (exit 1, "not installed");
- gitleaks killed mid-scan (exit 1, "could not be checked (gitleaks exit 137)");
- gitleaks exiting 2 with no report (exit 1);
- a report that is empty, `{}`, `null`, garbage, or cut in half (exit 1);
- a report that is `[]`, or whose files carry `./` (exit 3, the list of names and the message named);
- the checker throwing or killed (exit 1);
- `TMPDIR` read-only (exit 1, `mktemp`);
- a push to a path that is not a repository, or one a hook rejects (exit 1, "not a race").

Three exceptions:

- **One scan copy not made: exit 0, and the token is on the remote (S2).**
- The scan folder turned read-only after copies 0 and 1: exit 1, but only because the final `rm -rf "$scan"` (`save-log.sh:118`) fails. Copies 2 to 5 were never made, and the checker cleared the save.
- A hung gitleaks hangs the save; the script has no time limit of its own (N6).

## 6. What it prints

The refusals print no content of a skipped file and no token-holding name: the author's finding is confirmed on `main` (the whole token in `File:` and `Fingerprint:`) and closed on the head.

But the head still prints gitleaks' `Finding:` line, which carries up to 20 characters before and after each match, taken from the same line, redacting only that finding's own secret (S1):

| Line refused | Printed by `main` and by the head |
| --- | --- |
| `env A=<token> B=<token>` | 19 characters of one token and 15 of the other |
| `<token> <full tailnet IPv6>` | four groups of the address, 19 characters of the token |
| `192.0.2.5 <tailnet IPv4> <tailnet IPv6>`, as `hostname -I` prints them | the whole IPv4 address, and IPv6 groups |
| two tailnet IPv6 addresses on one line | groups of both |

`archive-ci-run.sh` prints the same through the public `test-logs` job (`archive-ci.txt`, run 901). It also `cat`s `summary.md` before `save-log.sh` runs, and that prints an artifact path holding a token whole, on both heads (N4). A clean archive (run 913) saves on the head.

## 7. Clean logs, and the cost

- These all save byte for byte on the head: a plain log, a 500 KB line, an empty file, thirty files, a read-only file, a capture (recorded as `not text (NUL bytes): capture.png (21 bytes, sha256 …)`), and a log quoting the mark.
- `qa.test.sh`'s own output does not print the rule name (0 matches in `qa-1.txt`).
- All of `qa-logs`: 0 refused.
- Cost (`timing.txt`, alternating, six rounds, load 2.2 to 3.7): a thirty-file save takes a median of 3.6 s on the head against 3.0 s on `main` (+0.6 s), and a one-file save 1.6 s against 1.3 s (+0.3 s). That is a node process, a JSON report and two more scan copies per save.
- The `test-logs` archive step cannot show the cost. `workflow_run` runs `main`'s scripts, so its 16 s for this PR's `qa-scripts` run (8 s and 21 s for `main`'s runs) measure `main`.

## 8. The shared rule

`gitleaks-logs.toml` is read by `save-log.sh` and by `qa.test.sh`: by `ran` (`guard_flags`, line 72) and by two direct scans that expect exit 0 (`qa.test.sh:640`, `:666`). No workflow reads it directly; `test-logs` and `qa-scripts` reach it through those two scripts. CI's `secret-scan` uses `.gitleaks.toml`.

- `save-log.sh`: a line holding the mark's text is a mark finding, which is neither a secret nor printed. Saved.
- `ran`: a failing output that quotes the mark's text is held back whole, including the `FAIL` line's title, as `FAIL <held back: … (still flagged after round 4)>`. The placeholder `<line held back by the log guard: save-log-read-mark>` names the rule, and the rule's id is its own regex, so the placeholder is flagged again every round (`item8-ran-mark.txt`; N3). Without the mark's text the same output prints in full.

## 9. S1 and N2 of #53, and mutants

Z11 fails exactly one check, the new S1 check (288/289).

Z2, Z3 and Z10 each fail the new N2 check ("and ran prints each refused form as its line with the whole run … replaced by one placeholder", `qa.test.sh:781`), together with the seven older exact-string checks (281/289 each). So each of them turns that new check red on its own.

On the author's mutants:

- Ma and Mb, re-run on the head, are caught.
- Mc's line no longer exists, so I re-anchored it as Mc1 and Mc2; both are caught.

R1 to R10 are mine, named for this PR's risks:

- the mark not appended (R1, R2);
- the last-line check loosened (author's Mb, R7, R10);
- the message left out (R3);
- an unread file let through (R4);
- the exit code swallowed (R5, R6);
- the names printed before the list is read (Mc1, Mc2, R9).

All 18 are caught, and none survives. Z11, Mb, Mc1, R2 and R6 are each caught by one check only. The gap S2 is not a mutant: today's code already lets a missing copy through, and no check makes one fail (`mutants/`).

| Mutant | Change | Result |
| --- | --- | --- |
| Z11 | #53 review: the IPv6 rule's secret stops at the first colon after the prefix (V1) | caught (288/289): "save-log.sh refuses a full and a compressed tailnet IPv6 address, and its printout holds no group of either" |
| Z2 | #53 review: ran's mask is lazy | caught (281/289): "and ran masks it in place"; "and ran masks that form whole"; "and ran masks the address with its port" and 2 more |
| Z3 | #53 review: ran's mask stops one character before the end of the run | caught (281/289): "and ran masks it in place"; "and ran masks that form whole"; "and ran masks the address with its port" and 2 more |
| Z10 | #53 review: ran's mask stops at the first colon after the prefix (V2) | caught (281/289): "and ran masks it in place"; "and ran masks that form whole"; "and ran masks the address with its port" and 2 more |
| Ma | author: read-mark findings printed again | caught (286/289): "and the refusal names the file and the reason, and prints none of its content"; "and the refusal names no file, not even the unread file whose name the list holds"; "and no read mark is printed" |
| Mb | author: a mark anywhere in a copy counts as read | caught (288/289): "a read mark found before a copy's last line does not count as read" |
| Mc1 | author Mc re-anchored: unread names printed although the list of names was not cleared | caught (288/289): "and the refusal names no file, not even the unread file whose name the list holds" |
| Mc2 | author Mc re-anchored: findings name files although the list of names was not cleared | caught (287/289): "a file named %PDF-<token>.txt holding a token is refused, and the printout holds no part of the name the scan "; "a file named with a token and holding one is refused, and the printout holds no part of the flagged name" |
| R1 | the read mark not appended to file copies | caught (227/289): "layout ci/<date>/<workflow>-<run>-<attempt>-<sha7> is saved"; "the old layout ci/<date>/<run>-<sha7> is still accepted"; "M2 saving to an existing folder exits 1" and 55 more |
| R2 | no blank line before the read mark | caught (288/289): "a clean log whose read mark would fall across gitleaks' 125,000-byte chunk cut is saved" |
| R3 | the commit message left out of the scan (its copy holds nothing but the mark) | caught (287/289): "a commit message holding a token is refused: the message is scanned"; "and the finding names the commit message" |
| R4 | an unread file allowed through (no exit 3 for unread) | caught (281/289): "a text file holding a token behind a tar signature at byte 257 is refused: gitleaks skips it"; "and the refusal names the file and the reason, and prints none of its content"; "and nothing is on the branch" and 5 more |
| R5 | the checker's exit code swallowed | caught (287/289): "a gitleaks that fails without a report stops save-log.sh (exit 1): try again"; "a scan check that exits 1, as node does on a crash, stops save-log.sh (exit 1), never 'found a secret'" |
| R6 | scan-check exits 0 when it cannot read or parse the report | caught (288/289): "a gitleaks that fails without a report stops save-log.sh (exit 1): try again" |
| R7 | a mark on the same line number of any copy counts (two copies' reports confused) | caught (285/289): "a file named %PDF-<token>.txt is refused: the list of file names starts with a signature"; "and the refusal names no file, not even the unread file whose name the list holds"; "a file named %PDF-<token>.txt holding a token is refused, and the printout holds no part of the name the scan " and 1 more |
| R8 | only one rule counts as a secret (github-pat) | caught (271/289): "Allure B2 save-log.sh refuses tailnet sample 1 (gitleaks-logs.toml)"; "Allure B2 save-log.sh refuses tailnet sample 2 (gitleaks-logs.toml)"; "Allure B2 save-log.sh refuses tailnet sample 3 (gitleaks-logs.toml)" and 15 more |
| R9 | an unread list of names does not withhold the names | caught (287/289): "and the refusal names no file, not even the unread file whose name the list holds"; "a file named %PDF-<token>.txt holding a token is refused, and the printout holds no part of the name the scan " |
| R10 | the last line counted one too far | caught (222/289): "layout ci/<date>/<workflow>-<run>-<attempt>-<sha7> is saved"; "the old layout ci/<date>/<run>-<sha7> is still accepted"; "M2 saving to an existing folder exits 1" and 60 more |

## The stall in #59's `qa-scripts` run (asked by the coordinator)

Run 48823149579 (#59, `main`'s scripts) stops printing 11 s into `qa.test.sh`, after "a gitleaks:allow comment in the folder does not hide a token". The job is then cancelled at its 5-minute limit (`.github/workflows/qa-scripts.yml:21`). The next case is SF2 (`qa.test.sh:206-211`, the same lines on both heads): eleven fixtures built by `fx` with `python3`, then one `save-log.sh`.

- **What can block there on `main`:**
  - `fx`'s `nul_free_deflate` (`qa.test.sh:172-173`) loops until the compressed blob holds no NUL byte. Each try succeeds about 77% of the time, so it ends almost surely: 100 builds of the eleven fixtures took 67 s here, with no stall.
  - The gitleaks call (`save-log.sh:89-90` on `main`) has no time limit (N6). It is the one step of the case that can wait without bound, and a stalled scanner would leave exactly this log.
  - `git fetch` and `git push` to the local bare repository have no limit either, but they are local.
  - Nothing in the case reads a pipe that could stay open, or waits on a stuck child.
- **#60's version:** the same unbounded gitleaks call (`:98-99`), plus a checker (`node scan-check.mjs`, which reads only files and never stdin) and two more scan copies per save. It adds no new way to block. I ran the SF2 case 8 times on each script under `timeout 120`: every save took 1.7 to 4.3 s, exit 0, `not kept: 12` (`sf2-stall-check.txt`).
- **Room under the 5-minute limit:** on CI the head's `qa.test.sh` took 122 s (`main`'s push run 136 s). On this two-core host my 21 runs took 192 to 297 s, at loads up to 5.9, so only a heavily loaded host comes near 300 s.
- **What follows:** I could not reproduce the stall, and the code names no certain cause, so it is a Note (N7). The fix for N6 (a `timeout` on the gitleaks call, exiting 1 to "try again") would turn such a stall into a named failure instead of a cancelled job.

## 10. The README

- Every changed sentence I tested is true at this head, with two exceptions. "refuses … a file it does not read to its end for any other reason" (`docs/quality/README.md:110-111`) fails when a copy is never made (S2). "Only a file the scan reads end to end is committed" (`:87-88`, unchanged, and false on `main`) fails for S2 and S3.
- One unchanged sentence is false on both heads: "Gitleaks prints its findings with `--redact`, so a refused secret never reaches a public Actions log" (`:38-39`; S1).
- What the scan does not promise is said, with the `false` case (`:115-118`).

The odds of the allowlist case by accident, for one token occurring in a log (`item10-arithmetic.txt`):

| Token | Passes the allowlist | About 1 in |
| --- | --- | --- |
| GitHub classic (`ghp_` + 36 of 62 characters, case ignored): `false` in the body | 32 × (2/62)^5 | 894,661 |
| the same, ending in `null` | (2/62)^4 | 923,521 |
| either, for a GitHub classic token | 2.2e-6 | 454,431 |
| GitHub fine-grained (`github_pat_` + 82) | 3.5e-6 | 283,230 |
| Anthropic key (93 characters then `AA`) | 2.6e-6 | 377,016 |
| AWS key id (`AKIA` + 16 of 36) | 7.9e-7 | 1,259,712 |
| for comparison: a 40-character token split by a chunk cut, in a log with no blank line | 39 / 125,000 | 3,205 |

Ranked by likelihood:

1. A `.ts.net` host named `true…`, such as a NAS's default name. It is not random: if such a host exists, every log naming it passes. The README's example names only `false`, but the regex `(?i)^true|false|null$` also passes a value that starts with `true` or ends with `null`.
2. The chunk cut, about 140 times likelier than the allowlist for a random token.
3. The allowlist for random tokens, about 1 in 280,000 to 1 in 1.3 million.

All of these are conditional on a real token reaching a log in the first place.

## 11. The author's departures

- **Exit 1 for an unchecked report.** Nothing depends on 3 for it. `archive-pr.sh:35-52` turns 3 into a `withheld.txt` for good and 1 into "tried again on the next run", so the change stops a crashed scanner from withholding a review for ever. `archive-review.sh`, `archive-ci-run.sh` and the skills pass the code through or ignore it. True, safe, costs nothing.
- **The commit message scanned.** True: `main` saved a token in it. The default and archive messages are clean. Costs nothing.
- **A rule added to the shared configuration.** Needed for the proof, and it is never suppressed. Cost: N3. Also, `gitleaks git` with this configuration over any later change to these files now exits 1 with mark findings, which a reviewer has to set aside.
- **Skipped files refused, not scanned another way.** This is honest text that the head refuses and `main` saved unscanned (`probes-honest.txt`):
  - a PostScript file and an RTF file;
  - logs starting `MZ `, `FWS `, `CWS `, `BZh9`, `%PDF-`;
  - `ustar` at byte 257.

  None is on `qa-logs`. Such a file in a review folder becomes a permanent `withheld.txt` through `archive-pr.sh` (exit 3). A cheaper route refuses none of them: start every scan copy with one fixed line. gitleaks then never sees a signature at offset 0, and stops checking once it has seen a newline. A file crafted for the shifted offsets would still be refused by the mark (N2).
- **One run over `qa-logs`, the head not run again.** Confirmed: `771bdfc`'s six script files are the head's blobs. My own run covers the current tree (12,931 files against 12,637 at `bb25bfa`).
- **Three mutants ran on an earlier version.** I re-ran Ma and Mb on the head. Mc's line no longer exists, so I re-anchored it as Mc1 and Mc2. All are caught (item 9).
- **The scanner's source fetched and removed.** The logs under `pr/60/` do not mention the fetch at all. There is no Go toolchain on `PATH`. The `gitleaks` on `PATH` is dated before this PR and reports 8.30.1, and I found no gitleaks source folder under the temporary folder or the home folder (three levels). Nothing was built or run from it, as far as the logs and the host show.
- **Not verified by the author.** I ran the public archive script with a stub `gh` (item 6), not a real Actions run. Other scanner versions and a read-only file as root I could not check either (no install, no sudo).

## 12. Scope and hygiene

- Five files, the five named: `scripts/qa/save-log.sh`, `scan-check.mjs` (new), `gitleaks-logs.toml`, `qa.test.sh`, `docs/quality/README.md`.
- Nothing in `scripts/guards/`, `.coderabbit.yaml` or `packages/config/`.
- Label `harness`; the plan-scope route is "none needed", and `harness-change` passed.
- The body has 40 lines and six headings in the fixed order, and names what it leaves.
- Its figures match: 20 new checks (counted in the diff), 289/289, 4 mark findings.
- The PR has five commits (four, and the merge of `main`), not eight. None of them, nor the body, the comment, the replies or the logs, holds a token, a private address or a machine path. The commits carry the account's usual identity.

## Findings

### Blockers

None.

### Should fix

- **S1. The refusal printout prints the text around every finding, so a second secret or a tailnet address on the same line is printed.**
  - **Where:** `save-log.sh:98-99` and `:103-109`. gitleaks runs with `--verbose` and without `--no-color`, and its `Finding:` line shows up to 20 characters before and after the match. `--redact` replaces only that finding's own secret (gitleaks 8.30.1 `detect/utils.go` `printFinding`, `report/finding.go` `Redact`).
  - **Evidence:** `probes.txt` (`two-secrets-one-line`, `token-next-to-v6`, `hostname-i-line`, `v6-two-on-one-line`) and `archive-ci.txt` (run 901), the same on `main` and head.
    - Two tokens on a line print 19 and 15 characters of them.
    - A line as `hostname -I` prints it shows the tailnet IPv4 address whole.
    - Two IPv6 addresses on a line print groups of both.
  - **Why:** `test-logs` runs this script in a public Actions job. #53's S1 asked that the printout hold no group of a refused address; the new check (`qa.test.sh:718-720`) pins that only for one address per line. `docs/quality/README.md:38-39` says a refused secret never reaches a public Actions log.
  - **Fix:** add `--no-color` to the call (`no-color-check.txt`: then gitleaks prints only `Finding: REDACTED`, no piece of either token and no group of the address), or print rule, copy and line from the JSON report instead of gitleaks' text. Add a check with two tokens and an IPv4 and an IPv6 address on one line. `ran`'s flags check (`qa.test.sh:815`) will need the same flag.
- **S2. A scan copy that cannot be made is neither read nor refused, so its file is committed unscanned.**
  - **Where:**
    - `save-log.sh:93` runs `mkdir "$scan/$n" && cat … && end_with_mark …` inside the loop. Under `set -e`, a failing `mkdir` in that `&&` list does not stop the script.
    - `scan-check.mjs:12-18` checks the numbered folders that exist, never the count of files that were to be scanned.
  - **Evidence:** `fail-closed.txt` (`one-copy-not-made`). A stub `mkdir` fails once, for copy 2 (as ENOSPC on a shared disk, or any one-off error, would), on a folder whose one file holds a fake token. The result is exit 0: `saved:`, and the token is on the throwaway remote. `main` has the same gap.
  - **Why:** this is the one way past the read proof that needs neither intent nor a scanner quirk, only a failing `mkdir`. With the whole scan folder read-only, the save stops only because the cleanup `rm` fails.
  - **Fix:** `|| { echo "save-log: ${label[n]}: no scan copy could be made; nothing was saved" >&2; exit 1; }` after the copy, and pass the expected count to `scan-check.mjs`, so that a missing number is `unread`. Add a check with a `mkdir` that fails once.
- **S3. git commits bytes the scan never saw: a `.gitattributes` in the log folder, and the commit's author.**
  - **Where:** `save-log.sh:144-147` copies the stage, including any `.gitattributes`, into the work tree and runs `git add -A`, which applies `working-tree-encoding` and other attributes. `:129-130` take the author from `GIT_AUTHOR_NAME` and `GIT_AUTHOR_EMAIL`, which are not scanned.
  - **Evidence:** `probes.txt` (`git-utf7-transform`, `identity-token`).
    - A `.gitattributes` saying `*.txt working-tree-encoding=UTF-7`, beside a pure-ASCII `out.txt` holding a token encoded as UTF-7, is scanned clean. git decodes it on `add`, so the blob on the remote holds the token: exit 0, on `main` and head.
    - A token in `GIT_AUTHOR_NAME` lands in the commit on both.
  - **Why:** both need intent. The README says "Only a file the scan reads end to end is committed" (`:87-88`) and names neither.
  - **Fix:**
    - Before the push, compare each committed blob with `git hash-object --no-filters` of its stage file (`git ls-files -s`), and refuse on a difference; or refuse a folder holding a `.gitattributes`.
    - Scan the author and committer with the message, or name both in the README.

### Notes

- **N1. Content gaps, named but not ranked.** The chunk cut and the default allowlist are the two ways a fake token still reaches the remote by accident (item 10). The chunk cut is the likelier, about 1 in 3,200 per token in a long log with no blank line. The README's allowlist example names only `false`; a token ending in `null`, and a host or generic value starting with `true`, pass the same way.
- **N2. Honest text that starts like a binary is refused, with a reason that is a guess.**
  - Item 11 lists the files.
  - Prefixing a line to every scan copy would read them all and refuse none.
  - The refusal always says "gitleaks skips a file whose first bytes carry a binary file signature" (`save-log.sh:114`). The real cause can be a size limit, or a report of `[]` (`fail-closed.txt`, `report-array-empty`, which names the commit message that way).
  - A malformed report entry with no `File` is reported as "found a secret" (exit 3, which `archive-pr.sh` turns into a permanent `withheld.txt`).
- **N3. `ran` holds back a failing output that quotes the mark, whole, title included** (item 8). A later PR that adds a test of `scan-check.mjs` will hit it. A rule id that is not its own regex, or a placeholder without the id, fixes it.
- **N4. Names printed before any scan (both heads).**
  - `cp`'s error for an unreadable file prints its path (`unreadable-token-name`).
  - A single-file source that is not text prints its name (`save-log.sh:71`).
  - `archive-ci-run.sh` `cat`s `summary.md`, which lists artifact paths, before it calls `save-log.sh` (run 902).

  Each printed a token-holding name whole. The last is outside this PR's files.
- **N5. A read-only sub-folder (both heads).**
  - With text only, the save pushes and then exits 1, because the cleanup `rm` cannot remove the copies, leaving the stage and the work tree in the temporary folder (`readonly-folder.txt`).
  - With a binary inside, it exits 1 before the scan, and leaves the stage copy there.
- **N6. No time limit of its own.** A hung gitleaks hangs the save until the caller's limit (10 minutes in `test-logs`); nothing is saved.
- **N7. The stall in #59's `qa-scripts` run (run 48823149579) is not reproduced.** I ran the SF2 case 16 times and the whole suite 21 times here without a stall. The one unbounded step in that case is the gitleaks call (N6); `fx`'s retry loop ends almost surely. #60 adds no new blocking step. See the stall section.

## Not verified

- A real Actions run of `test-logs` printing a refusal: I used `archive-ci-run.sh` with a stub `gh`.
- S2 with a real full disk: I injected the fault with a stub `mkdir` rather than fill a shared disk.
- Other gitleaks versions: no install was asked for.
- A read-only file or folder as root: no sudo.
- CodeRabbit's threads: read, not re-argued.

## Checklist

- `scope`: pass. The five files only (`git diff --stat origin/main...HEAD`); plan-scope exit 0, "none needed"; nothing in `scripts/guards/`, `.coderabbit.yaml` or `packages/config/`.
- `tests_added`: pass. 20 new checks in `qa.test.sh` cover the hole (tar, PDF, EXE, zip), the name list, the message, `node_modules/`, the report and checker failures, the early mark, the chunk cut, names, a read-only file, the mixed refusal, S1 (`:718-720`) and N2 (`:774`, `:781`). The size limit and `.gitleaksignore` routes have no check of their own; both are covered by the same mark check.
- `failing_first`: pass. The author showed 12 of the first 15 red on `main`'s script, the other 3 on Z11, Z2/Z3/Z10 and Ma, and the 5 later ones on `20fb758` and `8848fa0` (`pr/60/*/red-*`). I turned each red myself with the mutants in item 9.
- `no_comments`: pass. The only added comment lines rewrite `save-log.sh`'s existing header doc (`:21-25`, its exit codes, the script's public interface); the other matches are shebangs inside stub strings (`qa.test.sh:256`, `:261`).
- `no_secrets`: pass. gitleaks is clean on `origin/main..HEAD` with the default configuration, and with the logs configuration finds only the 4 mark findings. No token, address, host, port or machine path in the 5 commits, the body, the comment, the replies or `pr/60/`.
- `live_scenario`: pass. On the head, to a throwaway remote: clean saves (plain, thirty files, all of `qa-logs`) exit 0 with `saved:`, and refusals exit 3 with the file and reason (items 2 and 7). No product path changed, so there is no plan scenario.

```json
{
  "verdict": "pass with conditions",
  "commit": "23a3d5c30c0c4bf0cf3445a780035805f58ddfdc",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "The refusal printout prints the 20 characters around every finding, so a second token or a tailnet address on the same line is printed (main and head)",
      "evidence": [
        {
          "file": "scripts/qa/save-log.sh",
          "line": 98
        },
        {
          "command": "save-log.sh on lines holding two fake tokens, a token beside a tailnet IPv6 address, an IPv4 and an IPv6 address as hostname -I prints them, and two IPv6 addresses (probes.txt, archive-ci.txt)",
          "output": "exit 3 on main and head; printout holds 19 and 15 characters of the tokens, the whole IPv4 address and IPv6 groups; with --no-color only \"Finding: REDACTED\" (no-color-check.txt)"
        },
        {
          "link": "https://github.com/KaneNguyen03/poke-life/tree/7509ecfcdfca8c3e0c022d860b7cacc860017b80/pr/60/23a3d5c/review-20261211T182319Z"
        }
      ]
    },
    {
      "id": "S2",
      "severity": "should-fix",
      "title": "A scan copy that cannot be made is neither read nor refused, so its file is committed unscanned",
      "evidence": [
        {
          "file": "scripts/qa/save-log.sh",
          "line": 93
        },
        {
          "command": "save-log.sh with a stub mkdir that fails once, for copy 2, on a folder whose one file holds a fake token (fail-closed.txt, one-copy-not-made)",
          "output": "exit 0, saved:, the token is on the throwaway remote; scan-check.mjs:12-18 checks only the numbered folders that exist"
        },
        {
          "link": "https://github.com/KaneNguyen03/poke-life/tree/7509ecfcdfca8c3e0c022d860b7cacc860017b80/pr/60/23a3d5c/review-20261211T182319Z"
        }
      ]
    },
    {
      "id": "S3",
      "severity": "should-fix",
      "title": "git commits bytes the scan never saw: a .gitattributes working-tree-encoding in the log folder, and the commit author from GIT_AUTHOR_NAME",
      "evidence": [
        {
          "file": "scripts/qa/save-log.sh",
          "line": 145
        },
        {
          "command": "save-log.sh on a folder with .gitattributes \"*.txt working-tree-encoding=UTF-7\" and a UTF-7-encoded fake token; and with a fake token in GIT_AUTHOR_NAME (probes.txt, git-utf7-transform, identity-token)",
          "output": "exit 0 on main and head; the blob on the remote holds the decoded token; the commit author holds the token"
        },
        {
          "link": "https://github.com/KaneNguyen03/poke-life/tree/7509ecfcdfca8c3e0c022d860b7cacc860017b80/pr/60/23a3d5c/review-20261211T182319Z"
        }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "Chunk cut and default allowlist still pass a fake token by accident; the README example names only false (a token ending in null, a value starting with true pass too)",
      "evidence": [
        {
          "file": "docs/quality/README.md",
          "line": 115
        }
      ]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "Honest text that starts like a binary (PostScript, RTF, logs starting MZ, FWS, CWS, BZh9, %PDF-, ustar at 257) is refused; the refusal reason is always \"binary file signature\"",
      "evidence": [
        {
          "file": "scripts/qa/save-log.sh",
          "line": 114
        }
      ]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "ran holds back a failing output that quotes the mark whole, title included: the placeholder names the rule, whose id is its own regex",
      "evidence": [
        {
          "file": "scripts/qa/gitleaks-logs.toml",
          "line": 38
        }
      ]
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "Names printed before any scan: cp error on an unreadable file, a single-file non-text source, archive-ci-run.sh cat of summary.md (main and head)",
      "evidence": [
        {
          "file": "scripts/qa/save-log.sh",
          "line": 71
        }
      ]
    },
    {
      "id": "N5",
      "severity": "note",
      "title": "A read-only sub-folder: the save pushes and then exits 1, leaving the stage and work copies in the temporary folder (main and head)",
      "evidence": [
        {
          "file": "scripts/qa/save-log.sh",
          "line": 63
        }
      ]
    },
    {
      "id": "N6",
      "severity": "note",
      "title": "No time limit of its own: a hung gitleaks hangs the save; nothing is saved",
      "evidence": [
        {
          "file": "scripts/qa/save-log.sh",
          "line": 98
        }
      ]
    },
    {
      "id": "N7",
      "severity": "note",
      "title": "The stall in #59's qa-scripts run 48823149579 is not reproduced: SF2 run 16 times and the suite 21 times without a stall; the unbounded step is the gitleaks call (N6); #60 adds no new blocking step",
      "evidence": [
        {
          "file": "scripts/qa/qa.test.sh",
          "line": 211
        }
      ]
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "five files only: save-log.sh, scan-check.mjs (new), gitleaks-logs.toml, qa.test.sh, docs/quality/README.md; plan-scope exit 0 \"Route: none needed\"; nothing in scripts/guards/, .coderabbit.yaml or packages/config/"
    },
    "tests_added": {
      "result": "pass",
      "reason": "20 new checks in qa.test.sh: the hole (tar, PDF, EXE, zip), the name list, the message, node_modules TMPDIR, report and checker failures, the early mark, the chunk cut, names, a read-only file, the mixed refusal, S1 (qa.test.sh:720) and N2 (qa.test.sh:781); size limit and .gitleaksignore covered by the same mark check"
    },
    "failing_first": {
      "result": "pass",
      "reason": "author: 12 of the first 15 red on main's script, 3 on Z11, Z2/Z3/Z10, Ma, 5 more on 20fb758 and 8848fa0 (qa-logs pr/60/*/red-*); reviewer: each turned red again by the 18 mutants"
    },
    "no_comments": {
      "result": "pass",
      "reason": "the only added comment lines rewrite save-log.sh's existing header doc of its exit codes (save-log.sh:21-25); the other grep matches are shebangs inside stub strings (qa.test.sh:256, :261)"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks git origin/main..HEAD: no leaks (default config), only the 4 mark findings (logs config); no token, private address, host, port or machine path in the 5 commits, body, comment, replies or pr/60 logs"
    },
    "live_scenario": {
      "result": "pass",
      "reason": "on the head to a throwaway remote: clean saves (plain, thirty files, all 12,931 files of qa-logs) exit 0 with saved:, refusals exit 3 naming file and reason; no product path changed, so no plan scenario"
    }
  }
}
```

Verdict: pass with conditions

