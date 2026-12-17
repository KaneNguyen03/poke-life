## S1, the confirmation and the "already there" rule

| Case (`01-s1-rule.txt`, `05-https-live.txt`) | `376191e` | head |
| --- | --- | --- |
| K4: the push lands, then the file remote is gone | exit 1 after 2 s, "does not hold" | exit 1 after 21 s (five fetches, back-off 2+4+6+8 s), "pushed `<sha>`, but the remote could not be asked whether qa-logs holds it; run the same save again to find out" |
| K4, the same save again | exit 1, "already exists" | exit 0, "is in qa-logs already, byte for byte as scanned", `saved:`, no new commit, `commit:` the pushed id |
| L7: HTTPS, the server answers 503 to every fetch after the push | exit 1, "does not hold" | exit 1, "could not be asked" |
| L7, the same save again once the server answers | exit 1, "already exists" | exit 0, `saved:`, no new commit |

The new rule (`scripts/qa/save-log.sh:211` to `:217`) compares two sets of `<blob id> <path>` lines. One is the entries under the destination in the tip just fetched. The other is `scanned_blobs`, the hashes of the private copy that the scan copies were made from; it does not read the caller's folder. It runs inside the push loop, so only after this run's scan was read clean. A folder that the remote already holds, holding a fake token, is still refused at the scan (R-token: exit 3, nothing new on the remote). It cannot print `saved:` for bytes the remote does not hold: the entries come from the tip it fetched that moment, `qa-logs` cannot lose them, and on the orphan path (no tip fetched) the destination cannot exist in the fresh worktree.

| The destination already on the remote holds… | head |
| --- | --- |
| the same two files, committed by another writer with another message | exit 0, `saved:`, no new commit, `commit:` the remote's tip |
| one byte different / one file more / one file fewer / the same text with CRLF | exit 1, "already exists in qa-logs with other content" each |
| the same bytes, one file executable | exit 0, `saved:` (modes are not compared, as in the read-back) |
| the same folder with a binary left out (`not-kept.txt` included), saved twice | exit 0, `saved:`, no new commit |
| two identical saves to one folder at once, three rounds | both exit 0 every round, one new commit each round (twice the two commits were the same object, once the second save took the "already there" path) |

The rule is sound. It is new behaviour for every caller, and for them it only turns an exit 1 into an exit 0 when the remote holds exactly what this run scanned. Nothing new is published on that path, and the printed commit holds the folder. Two things it does not compare, and needs not: the file mode, and the message and author of the commit that put the folder there. One remark for `archive-ci-run.sh`: a re-run gets past its `ci/` folder only when it writes the same bytes again. Its `meta.json` takes `pull_requests` from the API at run time (`scripts/qa/archive-ci-run.sh:38` to `:39`), and the body says "as long as it writes the same files", which is accurate.

## S2, the README, and the coordinator's decision not to fence

C2, C3 and C4 give the same results as in the first round (this round's `02-probes.txt`; the first round's file of the same name):

```text
C2   BASH_ENV defines a shell function named env             main: exit 0 held 0 -> no effect         head: exit 0 held 1 -> fake token saved
C2b  BASH_ENV defines a shell function named git             main: exit 0 held 1 -> fake token saved  head: exit 0 held 0 -> no effect
C3   an exported shell function named env (BASH_FUNC_env%%)  main: exit 0 held 0 -> no effect         head: exit 0 held 1 -> fake token saved
C4   NODE_OPTIONS --require makes scan-check print nothing   main: exit 0 held 1 -> fake token saved  head: exit 0 held 1 -> fake token saved
```

`docs/quality/README.md:155` to `:160` now name each of them: what `PATH` resolves (`env` included), `BASH_ENV` and exported functions "which can stand in for `env` or `git`", `NODE_OPTIONS`, and the loader. The sentence on git (`:147` to `:149`) now says what git itself reads. That is true: the first round's `GIT_*` probes and full `strace` (`02-probes.txt` and `02-strace-files-read.txt` under `pr/63/376191e/review-20261217T061530Z/`) show git reading nothing of the caller's, and this round changes none of what git is given except adding `GIT_ATTR_NOSYSTEM`. The README promises nothing the script does not do, and it does not undersell it either: the list is of what the save trusts, not of routes it leaves open.

**The decision holds.** Every one of these routes is code the caller runs in its own process, as a `git` on `PATH` already is. A caller who can set `BASH_ENV` or export a function can as well put a program first on `PATH` or push to `qa-logs` directly, so `bash -p` would close one door of a room that has no wall. None of them has a form an agent meets by accident. An accidental `BASH_ENV` (an environment-modules init file, say) defines helpers, not an `env` that pushes. An accidental `NODE_OPTIONS` (an APM preload, a memory limit) either changes nothing or makes node fail, and a failed `scan-check.mjs` stops the save (exit 1). Naming the kind once in the README ends it, because the next instance is already covered by the words "the caller's process".

## S3

The helper check (`scripts/qa/qa.test.sh:402`) runs the real script with `QA_LOGS_REMOTE`, `GITHUB_ACTIONS` and the gh variables removed and `HOME` pointed at a test folder. A stand-in `git` on `PATH` lets the real `config credential.helper` happen. Then, inside that same process, so with exactly the environment the script gave git, it runs a real `git credential fill`, and stops the save with exit 9 before any network call. A stand-in `gh` answers only when `GH_CONFIG_DIR` names the folder that holds `hosts.yml`. It is a credential fill under the script's own environment, not a copy of the list, so it cannot drift. The proxy and CA check records the environment git gets at `init` the same way. On codebox, the same fill through the head's lines 97 to 115 from this agent's shell returns a username and a password (`03-credential-helper.txt`). M11 (`GH_CONFIG_DIR` not passed) turns exactly "S3 outside GitHub Actions git gets the gh login …" red, and M15 (proxy and CA not passed) exactly "S3 a proxy variable and GIT_SSL_CAINFO from the caller reach git" (339/340 each).

## S4

Six stand-in modes now cover the six parts of the read-back: `blob`, `entry`, `missing`, `parent`, `message` and `author` (`scripts/qa/qa.test.sh:389`). One mutant of mine for each part, each red on its own check:

- P1, names only: `blob`, with the UTF-7 check.
- P2, subset (last round's M16): `entry`.
- P3, superset: `missing`.
- P4, parent line removed: `parent`.
- P5, message line removed: `message`.
- P6, identity line removed: `author`.

Some also turn later checks red: once a mutant lets a token onto the shared test remote, later checks that look there for tokens fail too.

## The notes of the first round

- **N1:** fixed. Under the head's environment, `strace` counts 0 lookups of `/etc/gitattributes` in `add -A` and `push`, against 1 each without `GIT_ATTR_NOSYSTEM` (`02-strace-n1.txt`).
- **N3:** fixed. A folder whose `.gitignore` is `*` now exits 3 "its files" (`376191e`: exit 0, "nothing changed"). `qa-log.md` regenerated with the same content still ends "nothing changed", exit 0, with no commit. It is never confused with S1's rule, which skips `QA_LOGS_REPLACE`.
- **N4:** the README line at `:143` to `:146` tells a keyring-only machine to export `GH_TOKEN`. CodeRabbit withdrew its suggestion in the thread (comment 4959214835).
- **N5:** the body now says what was never run against GitHub, and its Tradeoffs and Blast Radius lines are true.
- **N2 and N6:** left, as the coordinator decided.

## Cost

| Measure | `376191e` | head |
| --- | --- | --- |
| 30-file save over HTTPS on loopback, three runs (load 7.5 to 8.6, while a suite ran) | 8.81, 5.43, 5.71 s | 4.24, 8.39, 5.99 s |
| the same to a file remote | 6.32, 3.15, 7.10 s | 5.81, 5.06, 4.95 s |
| `qa-scripts` in CI | 3 m 7 s | 4 m 20 s (author's run 50008972300; `qa.test.sh` 255 s) |

A save costs nothing measurable more: the noise is larger than any difference. The suite grew by about 70 s, and about 46 s of that is the real back-off slept through three times: K4 (about 20 s), L7 "every time" (about 20 s) and L7 "twice" (6 s); see N1 above. Ten minutes is still about 2.3 times the CI time, so the limit is right.

## Gates

`376191e` is an ancestor of the head. The merge `c49d92f` touches only `apps/web` and `e2e/header.spec.ts` against its first parent. The diff against `main` is the same four files, +200 −40. The body has 40 lines and the six headings in order. The one review thread (CodeRabbit's, on D-Bus) has one reply from the author, and CodeRabbit's answer withdrawing it. The only added comment lines are the script's usage header on its exit codes (`scripts/qa/save-log.sh:20` to `:24`), which documents a public interface. The scan for private data covered the 9 new commits, the body, the verification comment, the reply and the 27 files under `pr/63/c49d92f/`. It found nothing but the commit identity, the owner's as on `main`, and no CodeRabbit scope link (`08-scope-hygiene.txt`).
