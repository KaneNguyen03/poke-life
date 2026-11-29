## Comment 7259915208 at 2026-11-29T17:43:30Z

https://github.com/KaneNguyen03/poke-life/pull/26#issuecomment-7259915208

### QA fixes for review 6103881338

| Finding | Status | Commit |
| --- | --- | --- |
| S1 `inBundle` / `link` skip any entry | fixed: `inBundle` exempt only with no `resolved`; `link` only to a relative folder inside the repo | `2f1bf02` |
| S2 lockfile without `packages` passes | fixed: anything but `lockfileVersion` 3 with a `packages` object is refused, naming that format | `2f1bf02` |
| S3 CLI path and `overrides` untested; 11 survivors | fixed: CLI tests on a temporary repository, plus a test per survivor (table below) | `2f1bf02`, `21dbc38` |
| S4 `.npmrc` | fixed: harness file **and** product path at any depth, so no route accepts it | `2f1bf02` |
| S5 a registry tarball of another package | fixed: `resolved` must be `<registry>/<name>/-/<base>-<version>.tgz` for the entry's own name (`name` for an alias) | `2f1bf02` |
| N2 `4.17.21.tgz`, `1.tar` pass the range regex | fixed: ranges are a structured semver pattern | `2f1bf02` |
| N4 entries outside `node_modules` | fixed: allowed only as a workspace folder (no `resolved`, path inside the repo) | `2f1bf02` |
| N5 messages | fixed: a new dependency's message says where it belongs (its plan PR, or a `fix(<scope>)` PR naming the `package.json`) | `2f1bf02` |
| N1, N3, N6, N7, N8 | left: N3 fails closed in npm without S4, now closed; N6 predates this PR; N7/N8 are facts about the base copy | n/a |

**Red then green through the command line**, on hand-built fixtures (`package.json` + v3 lockfile, base `main`, head `pr`). Each guard copy was taken with `git archive` from the reviewed head `b4be80b` and from `21dbc38`. Nothing was installed.
```
S1   b4be80b   exit 0  Route: dependency update. 1 changed.
S1   21dbc38   exit 1  node_modules/a: resolved from https://registry.evil.invalid/x.tgz, not https://registry.npmjs.org/a/-/a-1.0.0.tgz
S2   b4be80b   exit 0  Route: dependency update. 1 changed.
S2   21dbc38   exit 1  package-lock.json is not lockfileVersion 3 with a "packages" object (npm 9 and later); regenerate it ...
S4   b4be80b   exit 0  Route: none needed (no product path changed).                     (fix(web) PR adding registry=... to .npmrc)
S4   21dbc38   exit 1  HARNESS FILE: .npmrc (harness changes go in their own PR)
S5   b4be80b   exit 0  Route: dependency update. 1 changed.                              (resolved = some-other-pkg's tarball)
S5   21dbc38   exit 1  node_modules/a: resolved from https://registry.npmjs.org/some-other-pkg/-/some-other-pkg-1.0.0.tgz, not .../a/-/a-1.0.0.tgz
ok   b4be80b   exit 0  Route: dependency update. 2 changed.                              (an honest bump of a, package.json + lockfile)
ok   21dbc38   exit 0  Route: dependency update. 2 changed.
```
The lockfiles of `main`, #13 (`a0f379c`) and #14 (`8575a12`) report 0 problems with the new rule.

**Mutation run** (each mutant applied alone to the new code, then `node scripts/guards/guards.test.mjs`, now 55/55):
```
F1 F3 F4 F5 F6 F7 F8 F10 F11 F12 F13 F14  KILLED, each by its named test
F2  KILLED by "F2: a package under a workspace node_modules is an installed package"
F9  covered by "a nested override object" (the prettier-formatted line differs from the review's)
S1-bundle S1-link S2 S4-harness S4-product S5  KILLED
```
F8, F10, F11 and F13 are killed by the CLI test ("S3: through the CLI ..."), which runs `plan-scope.mjs` as CI does.

**How the new rules were shown to work** other than by this PR's own green `plan-scope` job, which runs main's copy of the guards: the CLI runs above, the self-test (`guards-selftest` runs this PR's copy), and the mutation run.


