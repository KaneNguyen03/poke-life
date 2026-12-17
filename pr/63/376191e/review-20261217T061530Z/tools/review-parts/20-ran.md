## What I ran

All runs were in my own scratch clone of `376191e` merged with `main` (fast-forward, same tree), on codebox, with git 2.43.0, gitleaks 8.30.1 and node 26.13.1. Every save went to a throwaway bare remote or a loopback HTTPS server in the scratch folder. Every token was a fake made at run time.

| Check | Command | Result |
| --- | --- | --- |
| install | `npm ci` | exit 0 |
| QA self-test, run 1 | `bash scripts/qa/qa.test.sh` | 328/328, exit 0, 267 s |
| QA self-test, run 2 | same | 328/328, exit 0, 251 s |
| QA self-test, run 3 | same | 328/328, exit 0, 359 s |
| lint | `npm run lint` | exit 0, ESLint with --max-warnings 0 and Prettier clean, 73 s |
| typecheck | `npm run typecheck` | exit 0, 25 s |
| unit | `npm test` | exit 0, Vitest 11, 191, 116 and 421 tests, node 97 and 18, 57 s |
| guards-self-test | `node scripts/guards/guards.test.mjs` | exit 0, 75/75, 3 s |
| doc-links-self-test | `node scripts/guards/doc-links.test.mjs` | exit 0, 15/15, 1 s |
| doc-links | `node scripts/guards/doc-links.mjs --list` | exit 0, 36 files, 213 links, 0 s |
| plan-scope | `node scripts/guards/plan-scope.mjs --pr 63` | exit 0, "Route: none needed", 2 s |
| pr-title | `PR_TITLE=<title> node scripts/guards/pr-title.mjs` | exit 0, "PR title ok", 0 s |
| harness-change | `BASE_SHA=6b7598c node scripts/guards/harness-change.mjs` | exit 0, lists the 3 harness files, 0 s |
| gitleaks | `gitleaks git . --log-opts="origin/main..376191e" --redact` | exit 0, 6 commits, no leaks, 1 s |
| merge-tree | `git merge-tree --write-tree origin/main 376191e` | exit 0, tree 16afea7 = head tree = tested tree, 0 s |
| tracked-env | `git ls-files` for `.env` | exit 0, only `.env.example`, 0 s |
| CI on the head | `gh pr checks 63` | 20 checks pass; CodeRabbit "pending" on the checks list, but its review of `376191e` is posted (6385143873) |

### Mutants

Each row is one change to the head and one whole `qa.test.sh` run, then the change is reverted. Q4, Q6, Q7 and Q8 are the last round's. The check names are the suite's own, so their S and N labels belong to earlier reviews, not to this one.

| Mutant | Change | Result | Checks red |
| --- | --- | --- | --- |
| Q4 | the identity comparison removed | killed (327/328 passed, 426 s) | S2 a commit whose author is not the scanned identity is refused |
| Q6 | the bound removed from the fixture search | killed (327/328 passed, 321 s) | S3 a fixture search that can never succeed stops at its bound and fails the suite by name, within seconds |
| Q7 | the token given reused instead of a fresh one per try | killed (327/328 passed, 331 s) | S3 the fixture never depends on the token it is given |
| Q8 | the time limit on fx removed | killed (327/328 passed, 324 s) | S3 a fixture build that hangs is stopped at fx's time limit and fails the suite by name |
| M1 | env -i removed (the caller environment reaches git) | killed (324/328 passed, 314 s) | N3 a value in a git date variable is never printed; S1 GIT_EXEC_PATH from the caller's environment never reaches git; N1 an honest CRLF log is saved byte for byte when the caller's environment carries core.autocrlf=true; N1 an honest .log file is saved when the caller's environment carries an ignore rule |
| M2 | GIT_CONFIG_COUNT/KEY_0/VALUE_0 added to the passed list | killed (326/328 passed, 308 s) | N1 an honest CRLF log is saved byte for byte when the caller's environment carries core.autocrlf=true; N1 an honest .log file is saved when the caller's environment carries an ignore rule |
| M3 | GIT_EXEC_PATH added to the passed list | killed (327/328 passed, 339 s) | S1 GIT_EXEC_PATH from the caller's environment never reaches git |
| M4 | replace refs honoured again (GIT_NO_REPLACE_OBJECTS dropped) | survived (328/328 passed, 274 s) | - |
| M5 | the push names the branch instead of the read-back id | survived (328/328 passed, 271 s) | - |
| M6 | the remote is not asked after the push | killed (327/328 passed, 340 s) | a push the remote accepts while its qa-logs does not end up holding the commit is not a save (exit 1) |
| M7 | the ancestor check always true | killed (327/328 passed, 285 s) | a push the remote accepts while its qa-logs does not end up holding the commit is not a save (exit 1) |
| M8 | --no-verify removed from the commit and the push | survived (328/328 passed, 285 s) | - |
| M9 | core.hooksPath=/dev/null removed | survived (328/328 passed, 280 s) | - |
| M10 | the parent comparison removed | killed (326/328 passed, 356 s) | a commit with a parent besides the tip it was made on is refused; SF-A no fake token made by this test is in any of them |
| M11 | GH_CONFIG_DIR not passed to the gh helper | survived (328/328 passed, 275 s) | - |
| M12 | GIT_ALLOW_PROTOCOL dropped | survived (328/328 passed, 278 s) | - |
| M13 | GIT_CONFIG_PARAMETERS added to the passed list | survived (328/328 passed, 346 s) | - |
| M14 | both hook switches removed (hooksPath and --no-verify) | survived (328/328 passed, 292 s) | - |
| M15 | proxy and CA variables no longer passed | survived (328/328 passed, 302 s) | - |
| M16 | the tree compared as a subset (an extra entry passes) | survived (328/328 passed, 309 s) | - |

Survivors: M4, M5, M8, M9, M12 and M14 are the layers under `env -i`, which nothing can reach today (N2). M11, M15 and M16 are rules that something can still break, and no check covers them (S3, S4). M13 (`GIT_CONFIG_PARAMETERS` passed through) also survives, because the N1 checks set only `GIT_CONFIG_COUNT` (N2).
