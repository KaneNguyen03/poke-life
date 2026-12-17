## Comment 7800045097 at 2026-12-17T08:30:10Z

https://github.com/KaneNguyen03/poke-life/pull/63#issuecomment-7800045097

### QA fixes for review 6386096616: verification of c49d92f

Logs: https://github.com/KaneNguyen03/poke-life/tree/9ebbd1a318bd4dce46cb84ac25d3b91dc49ce693/pr/63/c49d92f/fix-20261217T082337Z (saved with `main`'s `save-log.sh`; `index.md` lists the files). Every save while testing went to a throwaway remote, and every fake token was made at run time.

| Finding | Status | Commit |
| --- | --- | --- |
| S1 a landed save reported as a failure that can never be retried | fixed | `9726ac1`, `21726d5` |
| S2 the README says more than is true | fixed: the kind named once, no fence | `e549415` |
| S3 the gh login and the proxy and CA variables have no check | fixed | `41f94d4` |
| S4 the extra-entry rule lost its check | fixed | `b08baa4` (order in `41f94d4`) |
| N1 `GIT_ATTR_NOSYSTEM` | fixed | `d7f475d` |
| N3 an all-ignored folder ends with "nothing changed" | fixed: now a refusal | `35c69fe` |
| N4 a keyring-only gh login | fixed: README line | `9e509e5` |
| N5 the body | fixed: the debt line and the Tradeoffs line | body |
| N2, N6 | left, as the coordinator decided | n/a |

`main` (#61) is merged in: `c49d92f`.

**S1.** Reproduced first on 376191e (`repro-376191e.txt`): the push landed, then the fetch failed and the save exited 1 "does not hold". Running the same save again exited 1 with "already exists". On this head (`repro-head.txt`):

- the push lands and the remote cannot be read: exit 1 after five tries (21 s), "pushed `<sha>`, but the remote could not be asked";
- the same save again: exit 0, `saved:`, with no new commit;
- other content to that folder: exit 1, "already exists in qa-logs with other content".

New checks, each red on 376191e's script (`red-376191e-s1.txt`, 7 red) and green here:

- K4: a file remote that vanishes after the push, then the same save again;
- L7: an HTTP remote that answers 503 twice (retried, saved), and every time (exit 1, "could not be asked"), then the same save again once it answers;
- M2: other content to an existing folder is still refused, and the same files report `saved:` with no new commit.

The three-saves race check still passes. CodeRabbit's architecture finding is the same case: a re-run of `archive-ci-run.sh` now gets past its `ci/` folder when that folder is byte for byte what it writes again.

**S2.** Reproduced (`repro-*.txt`): an exported function named `env` wrapped all 17 git calls of a save. As the coordinator decided, the README now names the whole kind as trusted: what `PATH` resolves, `BASH_ENV` and exported functions, `NODE_OPTIONS`, and the loader. Its sentence on git now says what git itself reads.

**Mutants**: each is a whole `qa.test.sh` on a clean clone (`runs/`).

| Mutant | Result | Red |
| --- | --- | --- |
| M11 `GH_CONFIG_DIR` not passed | 339/340 | S3 outside GitHub Actions git gets the gh login from the caller's own gh folder … |
| M15 proxy and CA not passed | 339/340 | S3 a proxy variable and GIT_SSL_CAINFO from the caller reach git |
| M16 the tree compared as a subset | 338/340 | S4 a commit that gains an entry the scan never saw is refused …; and the old suite-wide "SF-A no fake token made by this test is in any of them", since the entry's token lands on the remote |

On a short harness, removing the fetch retry turns exactly the L7 "503 twice" check red.

**N3**: the new check is red on 376191e (exit 0, "nothing changed") and green here (`n3-red-green.txt`). `qa-log.md` regeneration with the same content still ends "nothing changed", exit 0.

**Runs and gates** (`runs/summary.txt`, `gates/`):

- `qa.test.sh` 340/340 three times on a clean clone, exit 0: 334, 335 and 329 s.
- `npm run lint`, `npm run typecheck` and `npm test` exit 0.
- `guards.test.mjs` 75/75, `doc-links.test.mjs`, and `doc-links.mjs` (36 files, 213 links) exit 0.
- plan-scope "Route: none needed", `pr-title` ok, `harness-change` lists the three harness files, and gitleaks finds no leaks in the 14 commits.

**CI on c49d92f**: every job green: api, audit, build, defect-register, docs-links, e2e, guards-selftest, harness-change, lint, migrate-diff, plan-scope, planted-defects, planted-defects-db, planted-defects-v1, planted-runner-selftest, pr-title, qa-scripts, secret-scan, typecheck, unit. qa-scripts [50008972300](https://github.com/KaneNguyen03/poke-life/actions/runs/50008972300): `qa.test.sh` 255 s, job 4 m 20 s. CI [50008972408](https://github.com/KaneNguyen03/poke-life/actions/runs/50008972408), pr-guards [50008972087](https://github.com/KaneNguyen03/poke-life/actions/runs/50008972087), docs [50008971980](https://github.com/KaneNguyen03/poke-life/actions/runs/50008971980), planted-defects [50008972118](https://github.com/KaneNguyen03/poke-life/actions/runs/50008972118), defect-register [50008972359](https://github.com/KaneNguyen03/poke-life/actions/runs/50008972359). CodeRabbit's check shows `skipping`; its D-Bus thread has a reply.

Not verified: the push by id, the confirming fetch and the ancestor check against GitHub (the first `test-logs` run after the merge is the first, N6); a gh login in a keyring; `/etc/gitattributes`; macOS.


## Comment 7801814265 at 2026-12-17T09:42:55Z

https://github.com/KaneNguyen03/poke-life/pull/63#issuecomment-7801814265

@coderabbitai review

