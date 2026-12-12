# Review 6310840584 on #60

- Reviewed commit: `a27c75ef7f65d7ae4db803e24b66bcab074b5394`
- Submitted: 2026-12-12T05:02:18Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/60#pullrequestreview-6310840584

Independent QA review (re-review) by a Claude Opus 5.5 agent working for Kane, of commit a27c75ef7f65d7ae4db803e24b66bcab074b5394, run in a scratch clone on codebox (`scripts/qa/scratch.sh`; the head already holds `main` `fcc2d35`, so the merge result is the head itself).

**Pass with conditions.** S1, S2 and S3 of my review of `23a3d5c` are closed: each of my seven probes is now refused, and the printout holds nothing of the line. N1 to N6 are closed too, and none of my 39 ways around the proof got worse. Three things should still change on this PR:

- **The `qa-scripts` stall is in `qa.test.sh`'s own fixture builder (S1).** `fx`'s `nul_free_deflate` retries until a compressed blob holds no NUL byte, but each try changes only a suffix after the token. For 0.2 to 0.6% of fake tokens here, every try's blob holds a NUL, so the loop never ends. Both cancelled runs end with an orphan `python3`, and I reproduced the hang.
- **git hooks from the environment run after the new blob check (S2).** A `pre-commit` hook that rewrites a file and a `commit-msg` hook that appends to the message each got a fake token onto the throwaway remote.
- **One rule has no check (S3):** a copy that could not be made is named by its scan copy until the list of names is read clean. Mutant P6 breaks it and survives.

Logs: https://github.com/KaneNguyen03/poke-life/tree/687f9a0764ad849ead0c1f612335bff485d6c005/pr/60/a27c75e/review-20261212T050025Z (file names below are relative to it). I made every fake token and address at run time and pushed every save to a throwaway bare repository. Printouts in the logs mask any piece of a fake token.

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Self-test, three runs | `bash scripts/qa/qa.test.sh` on the clone, one at a time, each started at a 1-minute load of 1.7 or less | exit 0 each, 305/305 each, 219 s, 236 s, 220 s (`qa-1.txt` … `qa-3.txt`) |
| Install, lint, typecheck, unit, build, lint again | `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run lint` | exit 0 each |
| Guards, doc links | `node scripts/guards/guards.test.mjs`; `node scripts/guards/doc-links.test.mjs`; `node scripts/guards/doc-links.mjs` | exit 0 each; 75/75 |
| Scope and title guards | `node scripts/guards/plan-scope.mjs --pr 60`; `node scripts/guards/pr-title.mjs --title "<#60's title>"` | exit 0: "Route: none needed"; title ok |
| Secrets in the PR's commits | `gitleaks git . --log-opts=origin/main..HEAD --redact` | exit 0, no leaks |
| `npm audit --omit=dev` | | exit 1: the same low advisory in `minimatch` as on `main`; no manifest changed |
| The merge | `git diff --stat 77f893b^1 77f893b -- scripts/qa docs/quality/README.md`; `git merge-tree --write-tree 77f893b^1 77f893b^2` | empty: `main`'s side touches none of the five files; the merge is clean, with no change of its own |
| No force-push, scope | `git merge-base --is-ancestor 23a3d5c HEAD`; `git diff --stat origin/main...HEAD` | exit 0; the five files, 263 insertions and 38 deletions (301 lines) |
| CI on the head | `gh pr checks 60` | every check passes; `qa-scripts` ran `qa.test.sh` in 134 s |
| Shapes in the new commits, answer, replies, logs | `tools/hygiene.py` over the 10 commits since `23a3d5c` (not `main`'s), the answer, the 3 new thread replies, and the 77 files under `pr/60/a27c75e/` | no token, private address, host, port or machine path; the matches are the commits' usual identity, the `Co-Authored-By` address, and `save-log.sh:92`'s existing `x-access-token` URL template (`hygiene.json`) |
| My probes, `23a3d5c` against head | `tools/probes.py`, `tools/probes2.py` | below (`probes.txt`, `probes2.txt`) |
| Fail closed | `tools/failclosed.py`, 24 cases | below (`fail-closed.txt`) |
| All of `qa-logs` | the head's `save-log.sh` over `qa-logs` at `039a4e6` (13,454 files, every file read-only), to a throwaway remote, with gitleaks timed | exit 0 in 933 s; 13,291 files committed, 0 refused, 0 findings, nothing left in the temporary folder; the gitleaks step took 29.4 s (`qa-logs-tree-head.txt`) |
| The stall | both cancelled runs' logs; `stall/tries.py`, `stall/stuck.py`, `stall/repro.sh` | below (`stall/`) |
| Mutants | `tools/mutants2.py`: 19 single changes, a whole `qa.test.sh` each | below (`mutants/`) |

## The stall

**Where both runs stopped.** Neither run printed the SF2 line (`qa.test.sh:211`):

- #59's run 48823149579, attempt 1, at `cb8f0b0`, with `main`'s scripts;
- this PR's run 48892201307, at `736d72b`.

Both stopped 11 s in, right after "a gitleaks:allow comment in the folder does not hide a token". Both ran on the `ubuntu-26.04` image `20261129.15.1`. At cancellation the runner killed the same two leftovers in each: `Terminate orphan process: … (bash)` and `… (python3)` (`stall/*.excerpt.txt`). Attempt 2 of #59's run, on the same image, passed SF2 in 1 s.

**What runs before that line.** The case at `qa.test.sh:205-211`, the same at both commits and on the head, runs:

- `mkdir`;
- eleven `fx` fixtures, each a `python3 -c` with a fresh `$(fake_token)`;
- `mv`, `echo`, `ln -s`, `printf`;
- `save`, which on `736d72b` already ran gitleaks under `timeout`.

The only `python3` is `fx`.

**Every step that can fail to end, ruled in or out:**

| Step | Can it fail to end? | How I checked |
| --- | --- | --- |
| `nul_free_deflate` (`qa.test.sh:172-175`), used by `fx zlibtail` (`:184`) | **Yes.** `while True: blob = zlib.compress(d + b" " + os.urandom(8).hex().encode()); if b"\0" not in blob: return blob`. Each try changes only the 16 hex digits after `"authorization: token " + token`. The deflate output holds the zlib header, then fixed-Huffman codes in which every ASCII byte is an 8-bit code at a fixed bit offset. So the bytes that encode the prefix and the token are the same in every try, and when one of them is 0x00, no try can succeed. For some other tokens a NUL falls at a different place in every try. | 3,000 fake tokens drawn like `fake_token`: only 14 got a NUL-free blob within 5 tries, the slowest that finished took 6,357 tries, and 5 never finished within 20,000 (`stall/tries-result.txt`). A second sample: 3 of 500 never finished within 220,000 tries. For one of them, byte 53 of 82 was 0x00 in all 2,000 samples drawn; for the other two, the NUL moved but never went away (`stall/stuck-result.txt`). With such a token, `qa.test.sh`'s own `fx` (extracted from the head) ran until `timeout 60` stopped it: exit 124 (`stall/repro.sh`, `stall/repro-result.txt`). |
| `os.urandom`, `fake_token`'s `head \| base64 \| tr \| head` | No: neither blocks after boot, and `fake_token` reads a fixed 60 bytes. | code |
| `save` → gitleaks | Not since `7b91a5e`: `timeout -k 5 120` ends it with a named exit by 125 s. A run at `736d72b` would have printed its next line within that. | `fail-closed.txt`: a hung stub ends at 120.9 s, exit 1 |
| `save` → `git fetch`, `push` to the local bare repository | No lock or prompt: the remote is a local path, with no credential helper. | code; 22 local suite runs of the head (3 plain, 19 mutants), none stalled |
| a read from a pipe or the terminal, a wait on a child | None in the case: no command reads stdin, and `save-log.sh`'s loops read from `find` through a process substitution. | code |

**How often.** Here, 0.2 to 0.6% of fake tokens get stuck (zlib 1.3, Python 3.12.3, aarch64). On CI, 2 of about 115 `qa-scripts` attempts since 1 December were cancelled, both this way; the other re-run attempts and the 2 failures had no orphan `python3` (`stall/qa-runs.tsv`). The runner has Python 3.14.4; I could not see its zlib build, which may make stuck tokens more common there. The loop has run once per suite run since `5494e10` (2026-11-30), so this is not this PR's regression. It does sit in this PR's `qa.test.sh`, and it is the stall the body leaves open.

**The fix (S1).** In `fx`, make every try able to succeed, and bound it with a named error:

- draw the random part so it changes the bytes that encode the token: a fresh fake token per try, or a random byte of 0x90 or above (a 9-bit code) before the token;
- stop after, say, 100,000 tries with `sys.exit("fx zlibtail: no NUL-free deflate")`;
- run `fx` under `timeout 60`, so that anything else that hangs there fails by name instead of being cancelled at 5 minutes.

## 1. S1, S2 and S3 at the head, and attacks on each fix

My seven probes, on `23a3d5c` and then on the head (`probes.txt`, `fail-closed.txt`):

| Probe | `23a3d5c` | head |
| --- | --- | --- |
| `two-secrets-one-line` | exit 3; 19 characters of a token printed | exit 3; `RuleID`, `File`, `Line`, `Fingerprint` only; no piece of a token (longest common run 2) |
| `token-next-to-v6` | exit 3; four address groups and 19 token characters printed | exit 3; no group, no piece |
| `hostname-i-line` | exit 3; the whole IPv4 address printed | exit 3; nothing of the line |
| `v6-two-on-one-line` | exit 3; groups of both printed | exit 3; nothing of the line |
| `one-copy-not-made` (a `mkdir` that fails once) | exit 0, token on the remote | exit 1, `save-log: c.txt: no scan copy could be made; nothing was saved` |
| `git-utf7-transform` | exit 0, token on the remote | exit 3, "git would commit bytes the secret scan did not read" |
| `identity-token` (`GIT_AUTHOR_NAME`) | exit 0, token in the commit | exit 3, `File: (commit message and author)` |

**Attacks on S2:**

- A copy that fails midway (`cat` exits non-zero) stops the save. The read-only scan folder stops it too, with exit 1 and each file named "no scan copy could be made".
- A copy that is short but reported as done, by a `cat` on `PATH` that writes half and exits 0, still gets a token saved (`short-copy-reported-as-done`). The blob check hashes the stage file, not the bytes gitleaks read. That takes a lying tool on `PATH`, as a stub gitleaks reporting every mark would, so it is a Note (N4).
- Changing a file between the copy and the scan needs a write into the private stage folder.

**Attacks on S3** (`probes2.txt`). Each line gives `23a3d5c`, then the head:

- **refused on the head:**
  - a clean filter set through `GIT_CONFIG_*`, with a `.gitattributes` in the folder: exit 0 with the token, then exit 3;
  - the same filter through a global attributes file: exit 0 with the token, then exit 3;
  - `.gitattributes` `* text eol=lf` with CRLF lines: exit 0, then exit 3;
  - a nested repository: exit 3 both;
  - a file named `.git`: exit 0, then exit 3;
  - `user.name` set through `GIT_CONFIG_*`: exit 0 with the token, then exit 3.
- **saved on both:**
  - a `pre-commit` hook (set through `GIT_CONFIG_*` `core.hooksPath`) that appends a token to the staged file and re-adds it: exit 0, the token in the committed file (S2);
  - a `commit-msg` hook that appends a token to the message: exit 0, the token in the message (S2);
  - an executable file: saved, and its mode does not change its bytes.
- **a token in `GIT_AUTHOR_DATE`:** exit 128 on both, nothing saved, but git's `fatal: invalid date format: …` prints the whole value (N3).

**Attacks on S1:** a file name holding a token is refused, and the name is not printed. Rule names come from the repository's configuration, which a log folder cannot set.

## 2. N6, the time limit

- A stub gitleaks that never returns: exit 1, `save-log: gitleaks did not finish in 120 s; nothing was saved` at 120.9 s; remote unchanged, nothing left.
- With the limit set to 5 in a copy, the same stub stops at 5.9 s. One that ignores TERM is killed at 11.5 s and named "did not end normally (exit 137)".
- Room: the largest honest save, all of `qa-logs` in one run, spent 29.4 s in gitleaks here under load, against the 120 s limit. CI archives are at most 30 MB.

## 3. N1 to N5

- **N1 closed.** The README ranks the chunk cut (about 1 in 3,200) above the allowlist and names `true`, `false` and `null` (`docs/quality/README.md:125-131`).
- **N2 closed.**
  - The refusal says "did not report it as read to its end".
  - An entry with no file is exit 1 (`report-missing-fields`), not "found a secret".
  - Honest text that starts like a binary is still refused, as the body's tradeoff says.
- **N3 closed.**
  - A failing output quoting the rule id prints whole through `ran`.
  - A log holding a rule id or an old mark is saved (`clean-file-quoting-the-rule-id`, `clean-file-holding-a-mark`: exit 0).
  - A file ending with a mark of either shape that gitleaks skips is refused. The proof rests on the copy's last line, which only the script writes.
  - `ran` still holds back the one line of a failing output that holds an old mark (N5; `n3-ran.txt`).
- **N4 closed for `save-log.sh`.**
  - An unreadable file named with a token: exit 1, nothing of the name printed.
  - A single non-text file named with one: exit 3, nothing of the name printed.
  - `archive-ci-run.sh`'s `summary.md` is left, as the body says.
- **N5 closed.** A read-only sub-folder, with text only or with a binary, is saved (exit 0) and leaves nothing in the temporary folder; `23a3d5c` exited 1 and left 2 and 1 folders (`probes2.txt`).

## 4. The 39 ways around the proof, again

**23 refused, 11 saved with nothing secret, 5 saved a fake value** (last time 20, 11 and 8). The three that moved are the `.gitattributes` re-encoding, the token in `GIT_AUTHOR_NAME` and the copy never made; all three are now refused. Nothing changed for the worse: every route refused on `23a3d5c` is still refused, every clean save is still clean.

The five that still save a fake value:

- a token across the 125,000-byte chunk cut;
- a token holding `false`;
- a token ending in `null` (any case);
- a token holding the global stopword `abcdefghijklmnopqrstuvwxyz`;
- a `.ts.net` host starting `true`.

The README names four of them. The fourth is covered only by naming "gitleaks' default allowlist", whose description now lists the regex and not the stopwords (N1).

## 5. Mutants

Nineteen mutants, one whole `qa.test.sh` each (209 to 1,401 s; P4 waits out two 600-second stubs): the nine of mine the author did not re-run, and ten on the lines this round changed. Sixteen are caught. Three survive:

- **Z11 is now equivalent.** It shortens the IPv6 rule's secret group, which only shaped gitleaks' printed `Finding:` line. The head no longer prints that line, and the rule refuses the same lines either way.
- **P10 is equivalent.** A fixed mark of the same shape proves the same thing, because the proof is the mark on the copy's last line, which only the script writes. The per-save draw matters only for N3's rule shape.
- **P6 is a gap (S3).** Printing a copy that could not be made by its file name, before the list of names is read clean, breaks no check. The head prints the safe `2/file.txt` there (`probes2.txt`, `p6-…`), but nothing pins it.

On the new lines: P1 (the blob check skipped), P2 (the identity left out) and P5 (exit 137 accepted) are each caught by one check. With P5, a scanner that writes a whole report and is then killed is accepted, and the save goes through.

| Mutant | Change | Result |
| --- | --- | --- |
| Z11 | #53 review: the IPv6 rule's secret stops at the first colon after the prefix (V1) | **survived** (305/305 passed) |
| Z2 | #53 review: ran's mask is lazy | caught (297/305): "and ran masks it in place"; "and ran masks that form whole"; "and ran masks the address with its port" and 2 more |
| Z3 | #53 review: ran's mask stops one character before the end of the run | caught (297/305): "and ran masks it in place"; "and ran masks that form whole"; "and ran masks the address with its port" and 2 more |
| Z10 | #53 review: ran's mask stops at the first colon after the prefix (V2) | caught (297/305): "and ran masks it in place"; "and ran masks that form whole"; "and ran masks the address with its port" and 2 more |
| Mc1 | unread names printed although the list of names was not cleared | caught (304/305): "and the refusal names no file, not even the unread file whose name the list holds" |
| R2 | no blank line before the read mark | caught (304/305): "a clean log whose read mark would fall across gitleaks' 125,000-byte chunk cut is saved" |
| R4 | an unread file allowed through (no exit 3 for unread) | caught (297/305): "a text file holding a token behind a tar signature at byte 257 is refused: gitleaks skips it"; "and the refusal names the file and the reason, and prints none of its content"; "and nothing is on the branch" and 5 more |
| R6 | scan-check exits 0 when it cannot read or parse the report | caught (304/305): "a report entry without a file cannot be checked (exit 1), and is not called a found secret" |
| R10 | the last line counted one too far | caught (234/305): "layout ci/<date>/<workflow>-<run>-<attempt>-<sha7> is saved"; "the old layout ci/<date>/<run>-<sha7> is still accepted"; "M2 saving to an existing folder exits 1" and 64 more |
| P1 | the blob comparison skipped | caught (303/305): "S3 a .gitattributes that makes git decode a UTF-7 file holding a token is refused: the committed blob would di"; "SF-A no fake token made by this test is in any of them" |
| P2 | the author and committer left out of the scan | caught (304/305): "S3 a token in the author's name or the committer's email is refused: the identity is scanned with the message" |
| P3 | the copy count passed one short (the last copy never checked) | caught (198/305): "layout ci/<date>/<workflow>-<run>-<attempt>-<sha7> is saved"; "the old layout ci/<date>/<run>-<sha7> is still accepted"; "a review folder is saved" and 100 more |
| P4 | the time limit removed | caught (303/305): "N6 a gitleaks that never returns ends the save at the time limit (exit 1), and says so"; "N6 a gitleaks that writes a whole report, then ignores TERM, is killed and stops the save (exit 1)" |
| P5 | exit 137 treated like 0 or 1 | caught (304/305): "N6 a gitleaks that writes a whole report, then ignores TERM, is killed and stops the save (exit 1)" |
| P6 | a copy that could not be made named by its file name before the list is read | **survived** (305/305 passed) |
| P7 | findings name files by their file names before the list is read | caught (301/305): "and the finding names the commit message"; "a file named %PDF-<token>.txt holding a token is refused, and the printout holds no part of the name the scan "; "a file named with a token and holding one is refused, and the printout holds no part of the flagged name" and 1 more |
| P8 | the stage copy not made writable | caught (304/305): "N5 a read-only sub-folder saves its text (exit 0), and leaves nothing in the temporary folder" |
| P9 | the copy error printed (it holds the path) | caught (304/305): "N4 an unreadable file stops the save (exit 1), and the printout holds no part of its name" |
| P10 | one fixed mark for every save | **survived** (305/305 passed) |

## 6. Nothing the fixes broke

- `qa.test.sh` 305/305 three times; CI `qa-scripts` took 134 s.
- A clean thirty-file save, a one-file save and a capture's record still work. The capture is left out and recorded as `not text (NUL bytes): shot.png (21 bytes, sha256 …)` (`timing.txt`).
- Cost (rotating, six rounds, load 4.0 to 5.4): a thirty-file save takes 3.41 s on the head, 3.40 s on `23a3d5c` and 3.33 s on `main`; a one-file save 1.12 s, 1.12 s and 1.27 s. Nothing measurable, as the body says.
- The README's changed sentences are true at the head, with one exception. "After `git add`, each committed file must be byte for byte its scanned file … so a `.gitattributes`, a filter or an ignore rule that changes what git commits refuses the save" (`docs/quality/README.md:121-123`) does not hold for a hook that runs at `git commit` (S2).

## 7. The merge and the gates

- `77f893b` merges `main` cleanly and changes none of the five files; `23a3d5c` is an ancestor; the diff against `main` is the five files, 301 changed lines.
- The body has 40 lines and the six headings in order. Its figures match: 36 new checks (305 against `main`'s 269), 19 red on `23a3d5c`, 305/305, 134 to 150 s on CI.
- It names the stall in Verification ("cancelled at 5 min, stalled where #59's run 48823149579 stalled, outside the now-bounded scan") but not under what it leaves. S1 gives it a cause.
- No added code comment: the only added comment-like lines are shebangs inside stub strings in `qa.test.sh`.
- No token, private address or machine path in the new commits, the answer, the replies or `pr/60/a27c75e/`.
- CodeRabbit's two comments on `a27c75e` acknowledge the fixes; it raised nothing new.

## Findings

### Blockers

None.

### Should fix

- **S1. The `qa-scripts` stall: `fx`'s `nul_free_deflate` can loop forever.**
  - **Where:** `qa.test.sh:172-175`. Each try changes only the random suffix after the token, so for 0.2 to 0.6% of fake tokens every try's blob holds a NUL, and no try can succeed.
  - **Evidence:**
    - Both cancelled runs (48823149579 attempt 1, 48892201307) stop before SF2 and end with an orphan `python3`.
    - 3 of 500 tokens went 220,000 tries without success; for one, byte 53 was 0x00 in every sample.
    - `qa.test.sh`'s own `fx` with such a token: exit 124 at `timeout 60` (`stall/`).
  - **Fix:** as above. Draw the random part so it can change the token's bytes, or draw a fresh token per try; bound the loop with a named `sys.exit`; run `fx` under `timeout`.
- **S2. A git hook set in the environment changes the commit after the scan and the blob check.**
  - **Where:** `save-log.sh:176-182`. `git add`, then the blob comparison, then `git commit`, which runs `pre-commit`, `prepare-commit-msg` and `commit-msg` from `core.hooksPath` (global configuration, or `GIT_CONFIG_*`).
  - **Evidence:** `probes2.txt`, `env-hooks-pre-commit-rewrites-file` and `env-hooks-commit-msg-appends`. On both `23a3d5c` and the head, exit 0, with the fake token in the committed file or in the message on the throwaway remote.
  - **Why:** it needs intent, and the README (`:121-123`) and the body ("whatever attribute or filter applies") say the committed file is the scanned one.
  - **Fix:** commit with `git -C "$tmp" -c core.hooksPath=/dev/null commit --no-verify …`, or compare `git ls-tree -r HEAD` and the committed message after the commit and before the push. Add a check with each hook.

- **S3. No check pins that a copy that could not be made is named by its scan copy until the list of names is read clean.**
  - **Where:** `save-log.sh:142`.
  - **Evidence:** mutant P6 (`${copy[i]}` → `${label[i]}`) survives a whole run, 305/305. On the head, a file named with a token whose `mkdir` fails prints `save-log: 2/file.txt: no scan copy could be made` and nothing of the name (`probes2.txt`).
  - **Fix:** add that case as a check: the printout holds no part of the name.

### Notes

- **N1. The README describes the allowlist gap by its regex only.** A token holding the global stopword `abcdefghijklmnopqrstuvwxyz` also passes (`allowlist-stopword`, saved). It needs intent. One phrase fixes it: "its regex and its stopwords" (`docs/quality/README.md:127`).
- **N2. Git settings outside the folder can refuse an honest log.**
  - With `core.autocrlf=true`, or a global ignore rule such as `*.log`, the head refuses a clean CRLF log or a folder holding a `.log` with exit 3. That exit becomes a permanent `withheld.txt` through `archive-pr.sh`.
  - The message blames "an ignore rule in <the folder>" though the rule is global (`env-autocrlf-honest-crlf`, `env-global-ignore-honest`).
  - Before this PR, the same settings saved silently, dropping or re-encoding the file. This machine has none of them set.
  - Pinning `-c core.autocrlf=false -c core.excludesFile=` with S2's `-c core.hooksPath=/dev/null` on the temporary repository's git calls covers all three.
- **N3. A value in `GIT_AUTHOR_DATE` is printed whole by git** (`fatal: invalid date format: …`, exit 128, nothing saved; on both). It needs intent; it is outside "a refusal prints …".
- **N4. The blob check hashes the stage, not what gitleaks read.** A tool on `PATH` that lies (a `cat` that writes half and exits 0) saves a token. This is the same class as a stub gitleaks; I note it so the README's "its scanned file" is read as "the file the scan copy was made from".
- **N5. `ran` holds back a line holding an old mark.** The mark rule is in the shared configuration, so a failing output quoting an old mark loses that one line (`n3-ran.txt`). Dropping the mark rule's findings in `held` would keep it.
- **N6. The body names the stall but not its cause or that it is left.** S1 gives the cause.

## Not verified

- The runner's zlib build: Python 3.14.4 is listed in the image's README, zlib is not, and I cannot install it here. The stuck-token rate on the runner may differ from the 0.2 to 0.6% I measured.
- A real Actions run of the fixed `fx`: I did not push or re-run CI.
- Other gitleaks versions; a read-only file as root (no install, no sudo).
- A name that git rewrites (`core.precomposeUnicode`), which applies on macOS only.

## Checklist

- `scope`: pass. The five files (`git diff --stat origin/main...HEAD`); the merge `77f893b` changes none of them; plan-scope "Route: none needed"; nothing in `scripts/guards/`, `.coderabbit.yaml` or `packages/config/`.
- `tests_added`: pass. 16 more checks since `23a3d5c` cover S1 (a line with two tokens and two addresses), S2 (one failing `mkdir`, the copy count, beside a secret), S3 (UTF-7 attributes, author and committer), N2, N3, N4 (unreadable file, single non-text file, single-file name), N5 and N6 (a hung and a TERM-ignoring scanner). The hooks of S2 and the case of S3 have none.
- `failing_first`: pass. The author showed this round's 19 new or changed checks red on `23a3d5c`'s scripts, and CodeRabbit's on `77f893b` and `736d72b` (`pr/60/a27c75e/`). I turned the new checks red with the mutants in item 5.
- `no_comments`: pass. No added comment; the only comment-like added lines are shebangs inside stub strings in `qa.test.sh`.
- `no_secrets`: pass. gitleaks is clean on `origin/main..HEAD`. No token, address, host, port or machine path in the 10 new commits, the answer, the replies or the 77 log files.
- `live_scenario`: pass. On the head, to a throwaway remote: clean saves (thirty files, a capture, all 13,454 files of `qa-logs`) exit 0 with `saved:`, and refusals exit 3 or 1 naming the file and the reason. No product path changed, so there is no plan scenario.

```json
{
  "verdict": "pass with conditions",
  "commit": "a27c75ef7f65d7ae4db803e24b66bcab074b5394",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "The qa-scripts stall: fx's nul_free_deflate can loop forever, because each try changes only the suffix after the token and for 0.2 to 0.6% of fake tokens every try holds a NUL",
      "evidence": [
        {
          "file": "scripts/qa/qa.test.sh",
          "line": 172
        },
        {
          "command": "both cancelled qa-scripts runs (48823149579 attempt 1, 48892201307) stop before SF2 and end with 'Terminate orphan process ... (python3)'; stall/stuck.py over 500 fake tokens; stall/repro.sh runs qa.test.sh's own fx zlibtail with a stuck token under timeout 60",
          "output": "3 of 500 tokens: no NUL-free blob in 220,000 tries (one with byte 53 of 82 always 0x00); fx with such a token: exit 124 after 60 s"
        },
        {
          "link": "https://github.com/KaneNguyen03/poke-life/tree/687f9a0764ad849ead0c1f612335bff485d6c005/pr/60/a27c75e/review-20261212T050025Z"
        }
      ]
    },
    {
      "id": "S2",
      "severity": "should-fix",
      "title": "A git hook set in the environment (core.hooksPath) changes the commit after the scan and the blob check: a pre-commit hook rewriting a file and a commit-msg hook appending to the message each saved a fake token",
      "evidence": [
        {
          "file": "scripts/qa/save-log.sh",
          "line": 182
        },
        {
          "command": "save-log.sh with GIT_CONFIG_COUNT/KEY/VALUE setting core.hooksPath to a folder with a pre-commit hook that appends a fake token to each staged file and re-adds it, and one with a commit-msg hook that appends a fake token to the message (probes2.txt)",
          "output": "exit 0 on 23a3d5c and on the head; the fake token is in the committed file and in the commit message on the throwaway remote"
        },
        {
          "link": "https://github.com/KaneNguyen03/poke-life/tree/687f9a0764ad849ead0c1f612335bff485d6c005/pr/60/a27c75e/review-20261212T050025Z"
        }
      ]
    },
    {
      "id": "S3",
      "severity": "should-fix",
      "title": "No check pins that a copy that could not be made is named by its scan copy until the list of names is read clean (mutant P6 survives)",
      "evidence": [
        {
          "file": "scripts/qa/save-log.sh",
          "line": 142
        },
        {
          "command": "mutant P6: save-log.sh:142 prints ${label[i]} instead of ${copy[i]}; a whole qa.test.sh run (mutants/P6-a27c75e.txt)",
          "output": "305/305 passed; on the head a token-named file whose mkdir fails prints 2/file.txt and nothing of the name (probes2.txt)"
        },
        {
          "link": "https://github.com/KaneNguyen03/poke-life/tree/687f9a0764ad849ead0c1f612335bff485d6c005/pr/60/a27c75e/review-20261212T050025Z"
        }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "The README describes the allowlist gap by its regex only; a token holding the global stopword abcdefghijklmnopqrstuvwxyz also passes",
      "evidence": [
        {
          "file": "docs/quality/README.md",
          "line": 127
        }
      ]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "Git settings outside the folder (core.autocrlf=true, a global *.log ignore) refuse an honest log with exit 3, and the message blames a rule in the folder",
      "evidence": [
        {
          "file": "scripts/qa/save-log.sh",
          "line": 178
        }
      ]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "A value in GIT_AUTHOR_DATE is printed whole by git (fatal: invalid date format), exit 128, nothing saved",
      "evidence": [
        {
          "file": "scripts/qa/save-log.sh",
          "line": 107
        }
      ]
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "The blob check hashes the stage file, not the bytes gitleaks read: a cat on PATH that writes half and exits 0 saves a token (same class as a stub gitleaks)",
      "evidence": [
        {
          "file": "scripts/qa/save-log.sh",
          "line": 156
        }
      ]
    },
    {
      "id": "N5",
      "severity": "note",
      "title": "ran holds back the one line of a failing output that holds an old read mark, because the mark rule sits in the shared configuration",
      "evidence": [
        {
          "file": "scripts/qa/gitleaks-logs.toml",
          "line": 40
        }
      ]
    },
    {
      "id": "N6",
      "severity": "note",
      "title": "The body names the stall in Verification but not its cause or that it is left",
      "evidence": [
        {
          "file": "scripts/qa/qa.test.sh",
          "line": 206
        }
      ]
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "the five files (git diff --stat origin/main...HEAD); the merge 77f893b changes none of them; plan-scope Route: none needed; nothing in scripts/guards/, .coderabbit.yaml or packages/config/"
    },
    "tests_added": {
      "result": "pass",
      "reason": "16 more checks since 23a3d5c (305 against 289): S1 line, S2 one mkdir, copy count and beside a secret, S3 UTF-7 attributes and identity, N2, N3, N4, N5, N6 hang and TERM; none for the hooks of S2 or the case of S3"
    },
    "failing_first": {
      "result": "pass",
      "reason": "author: this round's 19 new or changed checks red on 23a3d5c's scripts, CodeRabbit's on 77f893b and 736d72b (qa-logs pr/60/a27c75e); reviewer: the new checks turned red by the mutants of item 5"
    },
    "no_comments": {
      "result": "pass",
      "reason": "no added comment; the only comment-like added lines are shebangs inside stub strings in qa.test.sh"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks clean on origin/main..HEAD; no token, private address, host, port or machine path in the 10 new commits, the answer, the 3 replies or the 77 files under pr/60/a27c75e"
    },
    "live_scenario": {
      "result": "pass",
      "reason": "on the head to a throwaway remote: clean saves (thirty files, a capture, all 13,454 files of qa-logs) exit 0 with saved:, refusals exit 3 or 1 naming file and reason; no product path changed"
    }
  }
}
```

Verdict: pass with conditions

