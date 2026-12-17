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
