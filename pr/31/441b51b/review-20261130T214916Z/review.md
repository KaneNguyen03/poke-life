# Review 6121171125 on #31

- Reviewed commit: `441b51b4f6d30a28bbec6693886e938e9af6fca7`
- Submitted: 2026-11-30T21:49:16Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/31#pullrequestreview-6121171125

Independent QA review by a Claude Opus 5.5 agent working for Kane. Re-reviewed commit `441b51b4f6d30a28bbec6693886e938e9af6fca7`, after my fail at `3e79145`; the head remained unchanged.

**The previous Blocker is closed. This head can merge, with the follow-ups below.** I used a fresh clone and a local bare remote only; no pushes to GitHub, settings changes or commit statuses. All checks reported on this head are green, including `unit`, `qa-scripts` and the planted-defect checks. The documented self-test passed **96/96**, and the QA-log unit tests **7/7**.

## Previous findings

- **B1 closed.** I re-saved the actual `pr/32/5936a90/review-20261130T074946Z` and `pr/12/e7593b7/review-20261129T111507Z` folders from `qa-logs`, plus ten trial output folders containing the six previously misclassified files. All **12 saves exited 0**, with no files withheld as non-text. Their contents pass through the neutral-name scan. There is no longer a MIME/extension check.
- **SF1 substantially closed.** Q3 (remove UTF-8 check), Q4 (remove symlink check), Q9 (remove failed-log NUL stripping), and Q11 (check regular files only) now fail the self-test. Q14, changing the MIME allowlist, has no code left to mutate. New surviving mutants are reported below.
- **SF2 closed for hand saves.** A screenshot next to `notes.md` saves the text and a `not-kept.txt`, not the screenshot. The recorded PNG size was **70 bytes**, and its sha256 `497790947d4666760ce38f3c00e852c71fdb66cae849bae8e9ede352719e1581` matched the original exactly. Symlinks and FIFOs are recorded without following or hashing them. A non-text single-file source is still refused; the self-test checks that contract.
- **SF3 mostly closed.** The previously listed explanatory comments have been removed or replaced with script input/output contracts. One added private-helper comment remains outside the keep list (SF3 below).

## Should fix

**SF1. The decoder accepts code points above Unicode's limit, so the rule is not quite “valid UTF-8.”** `scripts/qa/is-text.sh:10` uses glibc `iconv -f UTF-8 -t UTF-8`. On this host it accepts `F4 90 80 80` (U+110000) and `F5 80 80 80`, although strict UTF-8 forbids both. Reproducer:
```
printf 'a\364\220\200\200b\n' > outofrange.txt
scripts/qa/is-text.sh outofrange.txt            # exit 0
python3 -I -c 'open("outofrange.txt","rb").read().decode("utf-8")'
# UnicodeDecodeError: invalid continuation byte
```
A folder holding that file was actually saved to my bare remote, exit 0. This is not a demonstrated secret-scan bypass, but downstream strict decoders cannot read a file the store promises is UTF-8. Use a strict Unicode UTF-8 decoder and add upper-bound fixtures. Ordinary overlong encodings, lone surrogates and truncated sequences **are correctly rejected** by the current implementation.

**SF2. Five fresh mutants survive 96/96; the tests lack empty/BOM and scalar-validity cases.** All mutants were applied separately in disposable clones. I ran 15 in total:

| Mutant | Result |
| --- | --- |
| Q3, Q4, Q9, Q11 from the previous review | all caught |
| R1: validate UTF-8 only in first MiB | caught |
| R2: inspect NULs only in first MiB | caught |
| R3: reject empty files | **survives** |
| R4: accept lone surrogates (`surrogatepass` decoder) | **survives** |
| R5: use Perl's decoder accepting lone surrogates | **survives** |
| R6: reject files beginning with a BOM | **survives** |
| R7: leave non-text files in the staged folder | caught |
| R8: record line count rather than byte size | caught |
| R9: return success for a refused single-file binary | caught |
| R10: stop scanning file names | caught |
| R11: validate byte structure only, accepting overlong sequences and surrogates | **survives** |

These are not hypothetical equivalent changes: R3/R6 discard legitimate text, and R4/R5/R11 accept invalid UTF-8. Add fixtures for empty, BOM-only, overlong encodings, lone surrogates and values above U+10FFFF. The existing tests now catch the late-tail compressed-token case, partial-file checks and missing redaction/name scanning.

**SF3. One comment still violates the stated keep list.** `scripts/qa/keep-reports.sh:20` adds `drop() { # <reason> <file> <rel> <size>`. This documents a private shell helper, not a public API, linked external constraint, licence or lint suppression. Remove it or make the signature self-explanatory. I found no other newly added non-Markdown comment outside the keep list: the remaining script-header additions describe their public command contracts; shebangs are executable directives and `# gitleaks:allow` is fixture data.

## Edge-case evidence

Each token was randomly generated and fake. I searched the outputs and local remote history for a 12-character piece of each token: **zero occurrences**.

| Input, next to honest `notes.md` | Outcome |
| --- | --- |
| Token in text named `.gif`, `.svg`, `.PNG` | `github-pat`, exit 3, redacted, nothing saved |
| Token in a JSON string; token base64-encoded inside text | `github-pat`, exit 3, redacted |
| Token in a filename, for either text or a PNG | exit 3; filename/record scan catches it |
| Token in a newline-containing filename's content | exit 3, redacted |
| Clean text with a newline in its filename | kept and scanned, exit 0 |
| PNG plus appended zip; compressed PNG `zTXt`; zip five deep | binary omitted, text and reason/size/hash record saved, exit 0 |
| Q3: 1,190,068-byte log with a NUL-free compressed token after the first MiB | rejected as invalid UTF-8; only text plus record saved |
| UTF-16 containing a token | omitted with reason `NUL bytes`, size and hash recorded |
| Symlink to `/etc/hostname` | omitted, record says not a regular file; target not copied |
| FIFO | omitted and recorded; hand save completes, including with `GH_TOKEN` set |
| Empty file; BOM-only; ordinary UTF-8/non-ASCII text | accepted by `is-text.sh` |
| Late NUL, truncated UTF-8 tail, overlong 2-/3-byte sequences, lone surrogate/CESU-8 pair | rejected by `is-text.sh` |

The new semantics intentionally keep the text and a record rather than returning exit 3 for an entire folder containing binaries. No binary payload from the SF-A forms reached the remote.

## Notes and limitations

- **FIFO in the other entry point:** `keep-reports.sh:22` hashes every non-symlink, including a FIFO. A directory containing a FIFO hung in `sha256sum`; both the 60-second first run and the 10-second retry timed out (124). The hand-save path is fixed and does not hang. I did not establish a way a GitHub artifact download creates a FIFO, so this is a Note, not a merge blocker; guard `-f` before hashing, as `save-log.sh` already does.
- A newline in a rejected file's name makes the record span lines. Likewise the awk filename mapping can shorten a displayed filename at a newline/tab. No content was lost or secret bypass demonstrated; structured/escaped names would make the records clearer.
- I checked the B1 folders and ten trial folders, not every historical folder. I did not repeat a full history secret scan or the previous real-CI artifact/link checks; the requested scope was this re-review's whole-file rule and fixes. I checked load before the baseline self-test and waited until it was below 4; no self-test timeout was used as evidence.
- The privileged workflows themselves still need observation after merge. Watch for real review folders being saved, `not-kept.txt` records where binaries were supplied, and no unexpected withheld/skipped reviews. Their GitHub execution was not verified here.

Verdict: pass with conditions

