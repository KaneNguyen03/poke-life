## Comment 7784195665 at 2026-12-16T20:10:09Z

https://github.com/KaneNguyen03/poke-life/pull/60#issuecomment-7784195665

### QA fixes for review 6310840584, verified at `4667e98`

Logs: https://github.com/KaneNguyen03/poke-life/tree/b5e82041e71b680e3cf45c1c51af17d59da74ee3/pr/60/4667e98/fix-20261216T195055Z (saved with `main`'s `save-log.sh`; this branch's saves the same folder). The file names below are relative to it. Every fake token was built at run time, and every test save went to a throwaway remote.

| Finding | Status | Commit |
| --- | --- | --- |
| S1 `fx`'s zlibtail search can loop for ever, the `qa-scripts` stall | fixed: a fresh fake token per try, at most 1,000 tries with a named exit, `fx` under `timeout 60`, a failure counted by fixture name | `184a862` |
| S2 hooks change the commit after the blob check | fixed by the coordinator's decision: the commit is read back before the push (tree, message, identity); the temporary repository reads no global or system configuration and no template | `bdba735` |
| N2 outside git settings refuse an honest log | fixed with S2 | `bdba735` |
| S3 an unmade copy's name is not pinned | fixed: a check, red on P6 | `24ac7a1` |
| N1 the allowlist's stop words | fixed: named beside its pattern | `f869df8` |
| N3 git's date variables printed | fixed: cleared for the temporary repository, and pinned | `bdba735`, `24ac7a1` |
| N4 "its scanned file" | fixed: "the files the scan copies were made from" | `f869df8` |
| N5 `ran` holds back an old mark | fixed: the guard ignores read-mark findings in both places, each pinned | `24ac7a1`, `4667e98` |
| N6 the body leaves the stall's cause out | fixed: the body names it | body |

**S1, the stall** (`s1/`):
- Among 792 fake tokens drawn like `fake_token`, 3 (0.4%) got no NUL-free blob in 20,000 tries of the old loop.
- With one of them, `a27c75e`'s `fx zlibtail` ran until `timeout 30` stopped it (exit 124, no file); this head's `fx` built it in 44 ms.
- A fresh fake token per try was needed. A fresh token without the hex suffix fails every try: the blob's last deflate byte is 0x00 in 2,000 of 2,000.
- With a fresh hex token plus the suffix, 17% of tries succeed, so 1,000 tries cannot all fail in practice.
- The fixture alone, built 3,000 times: no failure, median 48 ms, 99th percentile 168 ms, longest 704 ms.
- The new check, "a fixture fx cannot build fails the suite by name", is red with `a27c75e`'s `fx`, which counts nothing and names nothing (`s1-check-red.txt`).

**S2 and N2, `a27c75e` against the head** (`s2/`). The hooks were set through `GIT_CONFIG_*` `core.hooksPath`, as in the review; the honest logs ran under `GIT_CONFIG_GLOBAL`.

| Probe | `a27c75e` | head |
| --- | --- | --- |
| a `pre-commit` hook rewriting the staged file | exit 0, the fake token on the remote | exit 3, "the commit to be pushed is not what the scan read (its files)" |
| a `commit-msg` hook appending to the message | exit 0, the fake token in the message | exit 3, "(its message)" |
| a `pre-commit` hook adding an entry the scan never saw | exit 0, the fake token on the remote | exit 3, "(its files)" |
| a CRLF log under `core.autocrlf=true` | exit 3, refused | exit 0, committed byte for byte |
| a `.log` file under a global ignore rule | exit 3, refused | exit 0, committed byte for byte |

A hook set in the caller's environment still runs, and the read-back refuses the push when it changes the commit. A hook, `autocrlf` or ignore rule from the machine's global configuration is not read at all.

**Red, then green.**
- This head's `qa.test.sh` against `a27c75e`'s scripts gives 306/314 (`red-on-a27c75e.txt`). Red: the three S2 checks, the two N2 checks, N3, the UTF-7 check's new message, and "no fake token made by this test is in any of them" (2 fake tokens on the test remote).
- Mutants, one whole run each (`mutants/`):

| Mutant | Change | Result |
| --- | --- | --- |
| P6 | the review's: name an unmade copy by its file name | the S3 check fails (313/314) |
| S2-no-readback | read-back skipped | the 3 hook checks, the UTF-7 check and the fake-token check fail (309/314) |
| S2-outside-config | outside configuration read again | both N2 checks fail (312/314) |
| N5-guard | the guard's clean test back to all findings | both N5 checks fail (313/315) |
| N5-held | the hold-back's mark filter removed | the new mixed check fails (314/315) |

  A first N5 mutant, which reverted only the hold-back, survived: the guard's clean test alone prints a mark-only output whole. That is why the mixed check was added, in `4667e98`.

**The head, on a clean clone of `4667e98`** (`gates-4667e98/`):
- `qa.test.sh` 315/315 five times: 301, 374, 281, 256 and 251 s.
- `npm ci`, `npm run lint`, `npm run typecheck`, `npm test` (421 tests in its last workspace), `guards.test.mjs` 75/75, `doc-links.test.mjs`, `doc-links.mjs`, `pr-title.mjs` and `plan-scope.mjs` ("Route: none needed"): exit 0 each.
- `f869df8` gave the same: 314/314 five times (`gates-f869df8/`).

**CI on `4667e98`**, every run successful:
- [CI](https://github.com/KaneNguyen03/poke-life/actions/runs/49879943687)
- [qa-scripts](https://github.com/KaneNguyen03/poke-life/actions/runs/49879943658), 2m57s
- [docs](https://github.com/KaneNguyen03/poke-life/actions/runs/49879943671)
- [pr-guards](https://github.com/KaneNguyen03/poke-life/actions/runs/49879943672)
- [planted-defects](https://github.com/KaneNguyen03/poke-life/actions/runs/49879943897)
- [defect-register](https://github.com/KaneNguyen03/poke-life/actions/runs/49879943664)

**`qa-logs`, read-only** (`qa-logs-scan.txt`):
- All of it at `f251fed`, 13,700 files, through `f869df8`'s `save-log.sh` (byte for byte the head's) to a throwaway remote.
- Exit 0 in 837 s; 13,537 committed (the 164 old PNGs left out as on `main`, plus `not-kept.txt`); 0 refused, 0 findings.
- The commit's read-back took 2.1 s.

**CodeRabbit** is still paused (its last review covers `736d72b`), and this review opened no inline thread. I posted nothing to wake it.


