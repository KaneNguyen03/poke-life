## Comment 7640126308 at 2026-12-12T00:32:41Z

https://github.com/KaneNguyen03/poke-life/pull/60#issuecomment-7640126308

### QA fixes for review 6304200992, verified at `a27c75e`

Logs: https://github.com/KaneNguyen03/poke-life/tree/e18e9fa119934f4403874e6d50272bd3a8bf903a/pr/60/a27c75e/fix-20261212T001153Z (saved with `main`'s `save-log.sh`; this branch's saves the same folder). The file names below are relative to it. Every fake token and address was built at run time, and every test save went to a throwaway remote.

| Finding | Status | Commit |
| --- | --- | --- |
| S1 the refusal prints the text around each finding | fixed: each finding's rule, file and line from the report, nothing of the line | `3901e24` |
| S2 a scan copy that cannot be made | fixed: stops the save (exit 1), named once the list of names is clear; the checker counts copies | `90dc79a`, `736d72b` |
| S3 bytes git changes after the scan; the identity | fixed: each committed blob must be its scanned file (`git hash-object --no-filters`); author and committer scanned | `172f029` |
| N1 gaps not ranked | fixed: the README ranks the chunk cut (about 1 in 3,200) above the allowlist, names `true`, `false` and `null` | `b6dedd0` |
| N2 a reason that guesses; an entry with no file | fixed: "did not report it as read to its end"; such an entry is exit 1, not a secret | `3901e24` |
| N3 the mark's rule matches its own name | fixed: mark `save-log-read-mark-` and 16 hex digits drawn per save; the rule matches neither its id nor its regex | `5738ffe` |
| N4 names printed before the scan | fixed: the copy and `grep` errors, a file `is-text.sh` cannot check, a single file not text, and (CodeRabbit) a single-file source's path | `1b8454e`, `a27c75e` |
| N5 a read-only sub-folder | fixed: the stage copy is made writable; it saves, nothing left behind | `1b8454e` |
| N6 no time limit | fixed: `timeout -k 5 120`; 124 says so, any exit but 0 or 1 (137 included) stops the save, exit 1 | `7b91a5e`, `736d72b` |
| N7 the stall in #59's run | not reproduced locally; see CI below | n/a |

**Reproduced on `23a3d5c`, refused on the head** (`probe-23a3d5c.txt`, `probe-head.txt`):

| Probe | `23a3d5c` | head |
| --- | --- | --- |
| S1: two tokens, a tailnet IPv4 and IPv6 address on one line | exit 3; 4 printed lines hold pieces of them | exit 3; 0 lines: `RuleID`, `File`, `Line` only |
| S2: a `mkdir` that fails once, for the one file, which holds a token | exit 0, `saved:`, the token on the remote | exit 1, `out.txt: no scan copy could be made` |
| S3: `.gitattributes` `working-tree-encoding=UTF-7`, a UTF-7 token | exit 0; scanned file has no `ghp_`, the blob has it | exit 3, "git would commit bytes the secret scan did not read" |
| S3: a token in `GIT_AUTHOR_NAME` | exit 0; the token in the commit's author | exit 3, `File: (commit message and author)` |
| N6: a gitleaks that never returns | the save hangs (my probe gave up at 60 s) | exit 1 after 5 s (limit set to 5 in a copy), "did not finish" |

**Red, then green.** This head's `qa.test.sh` against `23a3d5c`'s scripts: 283/302, all 19 new or changed checks of this round red (`red-on-23a3d5c.txt`). The checks for CodeRabbit's later threads are red on `77f893b` (2, `red-on-77f893b.txt`) and on `736d72b` (1, `single-src.txt`).

**The review's mutants whose lines changed**, re-anchored, one whole run each (`mutants/`): Mb, Mc2, R1, R3, R5, R7, R8 and R9 are all caught.
- Ma's line no longer exists: nothing is printed from gitleaks' text now.
- Z2, Z3, Z10, Z11, Mc1, R2, R4, R6 and R10 mutate lines this round did not change, so they were not re-run.

**The head, on a clean clone of `a27c75e`** (`gates-a27c75e/`):
- `qa.test.sh` 305/305 three times: 231, 221 and 273 s, each started at a 1-minute load of 1.0 to 1.4.
- `npm run lint`, `npm run typecheck`, `npm test` (421 tests in its last workspace), `guards.test.mjs` 75/75, `doc-links.test.mjs`, `doc-links.mjs`, `pr-title.mjs` and `plan-scope.mjs` ("Route: none needed"): exit 0 each.

**CI**: every job on `a27c75e` succeeded:
- [CI](https://github.com/KaneNguyen03/poke-life/actions/runs/48900584042)
- [qa-scripts](https://github.com/KaneNguyen03/poke-life/actions/runs/48900584022), 2m30s
- [docs](https://github.com/KaneNguyen03/poke-life/actions/runs/48900584005)
- [pr-guards](https://github.com/KaneNguyen03/poke-life/actions/runs/48900584097)
- [planted-defects](https://github.com/KaneNguyen03/poke-life/actions/runs/48900584072)
- [defect-register](https://github.com/KaneNguyen03/poke-life/actions/runs/48900584020)

On `736d72b`, `qa-scripts` ([48892201307](https://github.com/KaneNguyen03/poke-life/actions/runs/48892201307)) was cancelled at its 5-minute limit; I did not re-run it. Its output stops 11 s in, after "a gitleaks:allow comment in the folder does not hide a token", exactly where #59's run 48823149579 stopped (`ci-qa-scripts-736d72b-cancelled.txt`). That head already bounded the gitleaks call at 125 s, and a bounded save would have printed its next check by then. So this stall is not in the scanner call, and its cause is still open.

**`qa-logs`, read-only:**
- All of it at `57abb96`, 13,263 files, went through `736d72b`'s script to a throwaway remote. Exit 0 in 711 s, 13,100 committed, 0 refused, 0 findings (`qa-logs-scan-736d72b.txt`). The 164 left out are the old PNGs, as on `main`.
- `a27c75e` differs from `736d72b` only in the wording of messages for a single-file source.

**Cost:** a thirty-file save (30 text files of 40 lines, six alternating rounds) has a median of 2.63 s here and 2.65 s on `23a3d5c` (`timing.txt`).

**CodeRabbit** reviewed `77f893b` and `736d72b` (three new threads, each answered once with a fix), then paused its reviews. I posted nothing to wake it, so `a27c75e` has not been reviewed by it.


