# Review 6390931125 on #63

- Reviewed commit: `c49d92f51ffc1ea8ed5793ac9235b817e3c55ef9`
- Submitted: 2026-12-17T12:09:06Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/63#pullrequestreview-6390931125

Independent QA review (re-review) by a Claude Opus 5.5 agent working for Kane, of commit c49d92f51ffc1ea8ed5793ac9235b817e3c55ef9, run in a fresh scratch clone of that head merged with `main` 5943ce2 (the same tree) on codebox.

**Pass.** This head is fit to merge.

The first round's four Should-fix items are closed at this head, and so are N1, N3, N4 and N5. N2 and N6 were left, as the coordinator decided:

- **S1.** A save whose confirming fetch fails now says the remote could not be asked, after five tries. Run again, it reports `saved:` from the copy already on `qa-logs`, and only when that copy is byte for byte what this run scanned.
- **S2.** The README names the whole kind it trusts.
- **S3 and S4.** Each has checks that a mutant turns red by name.
- **N1 and N3.** Both are fixed; N4 and N5 are a README line and the body.

The coordinator's two decisions hold (the S1 and S2 sections below). What is left is three Notes.

Logs, with every probe, mutant and tool: https://github.com/KaneNguyen03/poke-life/tree/a8bb2bedb56db6d2b8c5960ef3657c04d712c683/pr/63/c49d92f/review-20261217T120737Z (`index.md` lists them).

## What I ran

All runs were in my own scratch clone of `c49d92f` merged with `main` 5943ce2 (the same tree, `003fabc`), on codebox, with git 2.43.0, gitleaks 8.30.1 and node 26.13.1. Every save went to a throwaway bare remote or a loopback HTTP(S) server in the scratch folder, and every token was a fake made at run time. Other agents shared the machine, so the 1-minute load ran from about 1 to 9.

| Check | Command | Result |
| --- | --- | --- |
| install | `npm ci` | exit 0 |
| QA self-test, run 1 | `bash scripts/qa/qa.test.sh` | 340/340, exit 0, 362 s |
| QA self-test, run 2 | `bash scripts/qa/qa.test.sh` | 340/340, exit 0, 415 s |
| QA self-test, run 3 | `bash scripts/qa/qa.test.sh` | 340/340, exit 0, 398 s |
| lint | `npm run lint` | exit 0, ESLint with --max-warnings 0 and Prettier clean, 107 s |
| typecheck | `npm run typecheck` | exit 0, 45 s |
| unit | `npm test` | exit 0, Vitest 11, 191, 116 and 436 tests, node 97 and 18, 54 s |
| guards-self-test | `node scripts/guards/guards.test.mjs` | exit 0, 75/75, 2 s |
| doc-links-self-test | `node scripts/guards/doc-links.test.mjs` | exit 0, 0 s |
| doc-links | `node scripts/guards/doc-links.mjs --list` | exit 0, 36 files, 213 links, 0 s |
| plan-scope | `node scripts/guards/plan-scope.mjs --pr 63` | exit 0, "Route: none needed", 2 s |
| pr-title | `PR_TITLE=<title> node scripts/guards/pr-title.mjs` | exit 0, "PR title ok", 0 s |
| harness-change | `BASE_SHA=5943ce2 node scripts/guards/harness-change.mjs` | exit 0, lists the 3 harness files, 0 s |
| gitleaks | `gitleaks git . --log-opts="origin/main..c49d92f" --redact` | exit 0, 14 commits, no leaks, 1 s |
| merge-tree | `git merge-tree --write-tree origin/main c49d92f` | exit 0, tree 003fabc = head tree = tested tree, 0 s |
| tracked-env | `git ls-files` for `.env` | exit 0, only `.env.example`, 0 s |
| QA self-test on the merge with the new `main` 2dc2c86 (tree d3086fd) | `bash scripts/qa/qa.test.sh` | 346/346, exit 0, 391 s |
| CI on the head | `gh pr checks 63` (`09-pr-checks.txt`) | 20 checks pass; CodeRabbit and review-verdict `skipping`; `qa-scripts` 4 m 20 s (run 50008972300) |

### Mutants

Each row is one change to the head and one whole `qa.test.sh` run, then the change is reverted. The check names are the suite's own, so their S and N labels belong to earlier reviews.

| Mutant | Change | Result | Checks red |
| --- | --- | --- | --- |
| R1 | the confirming fetch tried once, no retry | killed (339/340 passed, 303 s) | L7 a fetch that the server answers with 503 twice after a landed push is tried again with the push's back-off, and the save is a save |
| R2 | the identical-folder rule widened to any existing folder | killed (339/340 passed, 380 s) | M2 saving other content to an existing folder exits 1 |
| R3 | the identical-folder rule compares with the working folder, not the scanned copy | survived (340/340 passed, 382 s) | - |
| R4 | GIT_ATTR_NOSYSTEM dropped | survived (340/340 passed, 386 s) | - |
| R5 | the all-ignored refusal removed (nothing staged ends nothing changed again) | killed (339/340 passed, 333 s) | N3 a folder whose own .gitignore hides every file is refused, not reported as nothing changed |
| R6 | the unreachable-remote message replaced by the does-not-hold one | killed (338/340 passed, 304 s) | K4 a push that lands while the remote then cannot be read exits 1 and says the remote could not be asked, not that it does not hold the commit; L7 a fetch that the server answers with 503 every time after a landed push exits 1 and says the remote could not be asked |
| M11 | GH_CONFIG_DIR not passed to the gh helper | killed (339/340 passed, 321 s) | S3 outside GitHub Actions git gets the gh login from the caller's own gh folder, through the GH_CONFIG_DIR the script passes (stopped before any push) |
| M15 | proxy and CA variables no longer passed | killed (339/340 passed, 305 s) | S3 a proxy variable and GIT_SSL_CAINFO from the caller reach git |
| P1 | blob part: the tree compared by names only | killed (332/340 passed, 303 s) | S3 a .gitattributes that makes git decode a UTF-7 file holding a token is refused; S1 a pre-commit hook set through the caller's environment to rewrite a file after the scan never runs; S1 a commit-msg hook set through the caller's environment to append to the message never runs; S1 a pre-commit hook set through the caller's environment to add an entry the scan never saw never runs; a commit with a parent besides the tip it was made on is refused; S4 a commit whose file is not the one scanned is refused; S4 a commit that gains an entry the scan never saw is refused; SF-A no fake token made by this test is in any of them |
| P2 | extra-entry part: the tree compared as a subset (M16) | killed (338/340 passed, 300 s) | S4 a commit that gains an entry the scan never saw is refused; SF-A no fake token made by this test is in any of them |
| P3 | missing-entry part: the tree compared as a superset | killed (339/340 passed, 304 s) | S4 a commit that lacks a file the scan read is refused |
| P4 | parent part removed | killed (336/340 passed, 392 s) | a commit with a parent besides the tip it was made on is refused; S4 a commit whose file is not the one scanned is refused; S4 a commit that gains an entry the scan never saw is refused; SF-A no fake token made by this test is in any of them |
| P5 | message part removed | killed (337/340 passed, 323 s) | a commit whose message is not the scanned one is refused; S4 a commit whose file is not the one scanned is refused; S4 a commit that gains an entry the scan never saw is refused |
| P6 | identity part removed | killed (339/340 passed, 394 s) | S2 a commit whose author is not the scanned identity is refused |

Survivors: R3, R4. See N2. P1's eight red checks include checks that read the shared test remote: once a mutant lets a token through, later checks that look for tokens there turn red as well.

## Blockers

None.

## Should fix

None.

## Notes

- **N1. About 46 s of the suite is the real back-off, slept through three times.** K4 (`scripts/qa/qa.test.sh:348`, about 20 s), L7 "every time" (`:384`, about 20 s) and L7 "twice" (`:383`, 6 s) each wait out `sleep $((try * 2))` (`scripts/qa/save-log.sh:242`). That accounts for most of the step from 3 m 7 s to 4 m 20 s in CI, and here a run now takes 6 to 7 minutes under load. `PATH` is trusted and the suite already puts stand-ins for `git`, `gh` and `gitleaks` there, so a stand-in `sleep` that returns at once in those three checks would keep what they pin and drop the wait. Ten minutes is still enough.
- **N2. Two of this round's lines survive their mutants.** R4 drops `GIT_ATTR_NOSYSTEM` (`scripts/qa/save-log.sh:99`). No check reads that variable, so here `strace` is its only evidence (`02-strace-n1.txt`). Pinning it needs no root: the S3 proxy check's stand-in `git` already writes the environment git gets at `init` to a file (`scripts/qa/qa.test.sh:398`), and one more `-e GIT_ATTR_NOSYSTEM=1` in that check's `grep` (`:401`) would turn R4 red. R3 makes the identical-folder rule (`:212`) hash the caller's folder instead of the copy the scan read. It survives because the suite's re-save (`scripts/qa/qa.test.sh:115`) uses a text-only folder, where the two are the same. It is live, and it fails closed: with a PNG in the folder, the head reports `saved:` on a re-run and R3 exits 1 with "other content" (`r3-live.txt`). Re-saving a folder with a binary in it, in that check, would pin "what the scan read". Neither line can publish anything.
- **N3. Last round's N2 stands, by the coordinator's decision.** The layers under `env -i` (`core.hooksPath`, `--no-verify`, replace refs off, the push by id, the protocol list) still have no check of their own. This round changes none of them.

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

`main` moved while I worked: #62 merged as `2dc2c86`, with a change to `scripts/qa/qa.test.sh` (four checks of `archive-ci-run.sh` that go through `save-log.sh`) and to `archive-ci-run.sh`. The head still merges with it cleanly (`git merge-tree` exits 0, tree `d3086fd`). `qa.test.sh` on that merge passes 346/346 (this head's 340 and #62's six), exit 0, in 391 s (`12-merge-with-main-2dc2c86.txt`). `376191e` is an ancestor of the head. The merge `c49d92f` touches only `apps/web` and `e2e/header.spec.ts` against its first parent. The diff against `main` is the same four files, +200 −40. The body has 40 lines and the six headings in order. The one review thread (CodeRabbit's, on D-Bus) has one reply from the author, and CodeRabbit's answer withdrawing it. The only added comment lines are the script's usage header on its exit codes (`scripts/qa/save-log.sh:20` to `:24`), which documents a public interface. The scan for private data covered the 9 new commits, the body, the verification comment, the reply and the 27 files under `pr/63/c49d92f/`. It found nothing but the commit identity, the owner's as on `main`, and no CodeRabbit scope link (`08-scope-hygiene.txt`).

## Not verified

- **A push by id, the confirming fetch and its retries, and the ancestor check against GitHub.** The brief rules out a real push. CI runs this head's script only inside `qa.test.sh`, against local and loopback remotes, while `test-logs` runs `main`'s. The first `test-logs` run after the merge is the first real one; read it.
- **`/etc/gitattributes` with content.** I cannot create it without sudo. N1 of the first round rests on `strace`.
- **macOS**, and git versions other than 2.43.0 (here) and the runner's (through CI's `qa.test.sh`).
- **A gh login kept in a keyring.** codebox keeps its login in `hosts.yml`.
- **CodeRabbit's reading of this head.** It was asked at 09:42 UTC (comment 7801814265). Its check still shows `skipping`, and no review of this head had arrived when I posted, two hours later.

## The verdict record

```json
{
  "verdict": "pass",
  "commit": "c49d92f51ffc1ea8ed5793ac9235b817e3c55ef9",
  "findings": [
    {
      "id": "N1",
      "severity": "note",
      "title": "About 46 s of qa.test.sh is the real back-off slept through in the K4 and L7 checks; a stand-in sleep on PATH would drop it",
      "evidence": [
        {
          "file": "scripts/qa/qa.test.sh",
          "line": 348
        },
        {
          "file": "scripts/qa/save-log.sh",
          "line": 242
        }
      ]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "R4 (GIT_ATTR_NOSYSTEM dropped) and R3 (the identical-folder rule hashing the caller's folder, not the scanned copy) survive the suite; neither can publish anything",
      "evidence": [
        {
          "file": "scripts/qa/save-log.sh",
          "line": 99
        },
        {
          "file": "scripts/qa/save-log.sh",
          "line": 212
        }
      ]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "Last round's N2 stands by the coordinator's decision: the layers under env -i have no check of their own",
      "evidence": [
        {
          "file": "scripts/qa/save-log.sh",
          "line": 111
        }
      ]
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "the diff against main 5943ce2 is the same four files (+200 -40); the merge c49d92f touches only apps/web and e2e/header.spec.ts; plan-scope prints Route: none needed, exit 0"
    },
    "tests_added": {
      "result": "pass",
      "reason": "12 new checks and 1 changed (328 to 340): K4 twice, L7 three times, the same bytes reported saved, N3's all-ignored folder, S3's proxy/CA and gh login, S4's blob, entry and missing modes; the old M2 check now saves other content and expects exit 1"
    },
    "failing_first": {
      "result": "pass",
      "reason": "the author's red-376191e-s1.txt shows 7 of the S1 checks red on 376191e, n3-red-green.txt the N3 check, and runs/ M11, M15 and M16 each red by name; here R1, R2, R5, R6, M11, M15 and the stand-in mutants each turned named checks red"
    },
    "no_comments": {
      "result": "pass",
      "reason": "the only added comment lines are save-log.sh's usage header on its exit codes (lines 20-24), a public interface doc; no other added comment in shell, YAML or Markdown code"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "the 9 new commits, the body, the verification comment, the thread reply and the 27 files under pr/63/c49d92f on qa-logs hold no private address, port, machine path, token shape or CodeRabbit scope link; the only email is the owner's commit identity, as on main; gitleaks over origin/main..c49d92f with --redact: 14 commits, no leaks"
    },
    "live_scenario": {
      "result": "pass",
      "reason": "over HTTPS to a throwaway git http-backend on loopback with the CA in GIT_SSL_CAINFO: an honest folder saved byte for byte (exit 0), a log holding a fake token refused (exit 3, remote tip unchanged), and a fetch answered 503 every time after the push exits 1 'could not be asked', then the same save exits 0 saved with no new commit"
    }
  }
}
```

Verdict: pass

