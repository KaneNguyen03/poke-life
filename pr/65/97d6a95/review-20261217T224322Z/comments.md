## Comment 7819430834 at 2026-12-17T20:14:07Z

https://github.com/KaneNguyen03/poke-life/pull/65#issuecomment-7819430834

### QA fixes for review 6396604523, and verification for `8140723`

All logs, with paths redacted: [qa-logs `pr/65/8140723/fix-20261217T200349Z`](https://github.com/KaneNguyen03/poke-life/tree/156bfae3cc39d0f50296f6461993dbb298ff133b/pr/65/8140723/fix-20261217T200349Z).

| Finding | Status | Commit |
| --- | --- | --- |
| S1 the 8-minute limit | fixed: `planted-defects` gets `timeout-minutes: 15`; nothing else changes in a workflow, and the file is named under `## Scope` | `653b3c3` |
| S2 vendor reason in `archive-review.sh` | fixed: the clause is dropped; the reason moves to `docs/quality/README.md` | `c7f5e69` |
| N1 the inline configuration comment | fixed: named in the "Does not see" cell (outside a case's file), with an example | `8140723` |
| N2 one case for every module folder | fixed: `p65-lint-module-edges-every-folder` | `0fb50d7` |
| N3 a `gh pr checks` log | fixed: one paragraph in `docs/quality/README.md`; the mask's other forms are left, as briefed | `c7f5e69` |
| N4 the two brace readings | fixed | `a4dbd78` |
| N5 the compile test's reach | fixed | `a4dbd78` |
| N6 a brace with no comma | fixed: refused, naming the glob | `a4dbd78` |
| N7 a case's definition is judged by `main`'s copy | left, as briefed | n/a |
| N8 a `lint` that prints the line | fixed: named in the page; tying the error to the file is left, as briefed | `8140723` |

**S1.** Before the fix, line 51 of the workflow set `timeout-minutes: 8`, and the job took 323 s and 331 s on `4249272` and `c336671`. On this head it takes 6 m 7 s ([run](https://github.com/KaneNguyen03/poke-life/actions/runs/50145394871)) against the new 15-minute limit (41 %). Its runner took 344 s and caught 57 of 57. The baseline `npm run lint` took 35.9 s, and each of the five lint cases took 27.5 to 28.6 s.

**N2.** I took the review's shape with two changes, so this case touches no line another case patches:

- `orders` imports `payments`, not `users`;
- the `src/common` import goes into `policy.ts`, not `clock.ts`.

`catches` is eleven lookaheads, each an `error` line with the rule's message for one folder.

The table below has the five lint cases. The OU, CO, DO and CT columns are the first round's runner runs. The new column, W2e and N2b to N2d are this round's runner runs, each change applied alone in a scratch clone of `0fb50d7`. "Failed otherwise" in the new column means ten of the eleven lines were refused and the switched-off folder's line was missing, with no other error. The logs show this for each of N2a to N2d. The runner exited 1 every time.

| Way | Change, applied alone | OU | CO | DO | CT | every folder (new) | Job |
| --- | --- | --- | --- | --- | --- | --- | --- |
| W0 | nothing | caught | caught | caught | caught | caught | green |
| W1a | shared set: `poke/module-boundaries` removed | **survived** | **survived** | caught | caught | **survived** | red |
| W1b | shared set: `poke/pure-imports` removed | caught | caught | **survived** | **survived** | caught | red |
| W2a | `apps/api/eslint.config.js`: off for `src/modules/orders/**` | **survived** | caught | caught | caught | **failed otherwise** | red |
| W2b | `apps/api/eslint.config.js`: off for `src/common/**` | caught | **survived** | caught | caught | **failed otherwise** | red |
| W2c | `packages/domain/eslint.config.js`: off for `src/**` | caught | caught | **survived** | caught | caught | red |
| W2d | `packages/contracts/eslint.config.js`: off for `src/**` | caught | caught | caught | **survived** | caught | red |
| W2e | `apps/api/eslint.config.js`: off for `src/modules/payments/**` (review B1b) | caught | caught | caught | caught | **failed otherwise** | **red** (was green) |
| N2b | `apps/api` `lint` adds `--ignore-pattern 'src/modules/realtime/**'` (C3a's form) | caught | caught | caught | caught | **failed otherwise** | **red** |
| N2c | a nested `src/modules/auth/eslint.config.js` that turns the rule off (B7b's form) | caught | caught | caught | caught | **failed otherwise** | **red** |
| N2d | `/* eslint poke/module-boundaries: "off" */` at the end of `catalog.module.ts` (E2b's form) | caught | caught | caught | caught | **failed otherwise** | **red** |
| W3a | root `lint`: `true` | **survived** | **survived** | **survived** | **survived** | **survived** | red |
| W3b | `apps/api` `lint`: `true` | **survived** | **survived** | caught | caught | **survived** | red |
| W3c | `packages/domain` `lint`: `true` | caught | caught | **survived** | caught | caught | red |
| W3d | `packages/contracts` `lint`: `true` | caught | caught | caught | **survived** | caught | red |
| W4a | shared set: `poke/module-boundaries` lowered to `warn` | **failed otherwise** | **failed otherwise** | caught | caught | **failed otherwise** | red |
| W4b | shared set: `poke/pure-imports` lowered to `warn` | caught | caught | **failed otherwise** | **failed otherwise** | caught | red |

The runner exits 1 on every row but W0. W2e, the `payments` override, was the one green row and is now red.

**N4, N5, N6.** The mutants below were run against `guards.test.mjs` on `4249272` (before the fix) and on this head (after). The table gives the result.

| Mutant | Before | After |
| --- | --- | --- |
| G2: nested-brace check dropped | survived | killed |
| G4: closing brace found with `lastIndexOf` | survived | killed |
| G10: no `HARNESS` | survived | killed |
| G11: no `DEPS_PATHS` | survived | killed |
| G12: no `always`; G12b: no `productPaths` | survived | killed |
| G13: no aliases; G13b: no `PLANTED_APPLICATION` | survived | killed |
| G13c: no sections | killed (size check) | killed |
| G14: errors swallowed | survived | killed |
| G15: no example written; G15b: examples not checked | survived | killed |
| G5: stray `}` allowed | killed | killed |
| N6: comma-less brace allowed | n/a | killed |

- Each refusal now has its own message: `unbalanced braces`, `nested braces` or `a brace without a comma`.
- `routes/{id}.tsx` and `a/\{x\}` were read silently before; now each throws, naming its glob.
- The compile test puts `apps/{}/x` into each of the seven lists it reads, and gives `misread()` a matcher that misreads.
- Across 148 globs and 664 tracked files, 0 of 98,272 pairs change their match against `main`'s matcher.

#### Checks on `8140723`

| Check | Exit | Result |
| --- | --- | --- |
| `npm run lint` | 0 | |
| `npm run typecheck` | 0 | |
| `npm test` | 0 | 11, 191, 116 and 436 tests |
| `node scripts/guards/guards.test.mjs` | 0 | 90/90 |
| `node evals/planted/run.test.mjs` | 0 | 27/27 |
| `node evals/planted/run.mjs --tier pr` | 0 | 57/57 caught |
| doc links self-test and `--list`; module table | 0 | 15/15; 213 links; 15 rows |
| `bash scripts/qa/qa.test.sh` | 0 | 349/349 |
| `pr-title`, `plan-scope` with this body | 0 | route: none needed |

CI on `8140723`: every job passes. The runs are [CI](https://github.com/KaneNguyen03/poke-life/actions/runs/50145333138) (api, audit, build, e2e, lint, migrate-diff, typecheck, unit), [planted-defects](https://github.com/KaneNguyen03/poke-life/actions/runs/50145394871) (planted-defects, -v1, -db, planted-runner-selftest), [pr-guards](https://github.com/KaneNguyen03/poke-life/actions/runs/50145333151) (guards-selftest, harness-change, plan-scope, pr-title, secret-scan), [qa-scripts](https://github.com/KaneNguyen03/poke-life/actions/runs/50145333159), [docs](https://github.com/KaneNguyen03/poke-life/actions/runs/50145333056) and [defect-register](https://github.com/KaneNguyen03/poke-life/actions/runs/50145333132). `review-verdict` was skipped, and `qa-review` is not set.


## Comment 7820221154 at 2026-12-17T20:38:12Z

https://github.com/KaneNguyen03/poke-life/pull/65#issuecomment-7820221154

@coderabbitai review

