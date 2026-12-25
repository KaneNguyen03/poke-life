## Comment 8050234966 at 2026-12-25T00:02:31Z

https://github.com/KaneNguyen03/poke-life/pull/100#issuecomment-8050234966

Verification for head `1be904c0` (the review's S1, N3, N4; N1 in the body). `main` has moved to `1ef51ea5` (#99, deploy files only); the branch was not brought up to date, and no file overlaps.

**S1 reproduced first** (the old test, `defect.patch` applied by hand, `--repeat-each 20`): quiet start (load 5.9, rising to 14.9 from other sessions) 2 passed, 18 failed; two busy loops of mine, stopped by pid (load 5.3 at start, up to 23.0), 1 passed, 19 failed.

**What the `vi` case reads now.** A `MutationObserver` installed by the init script records `document.documentElement.lang` and the heading when the `h1` first appears. Its callback runs at the microtask checkpoint that ends the task in which React commits: after that commit's layout effects (`useLayoutEffect`, the fix), before its passive effects (`useEffect`, the bug). React schedules those passive effects in a later Scheduler task for this default-lane first render. The three painted frames are still checked beside it. It would stop holding if the heading came in a later commit than the provider's first (a lazy route or a heading that waits for data), or if passive effects ran in the commit's own task (a sync-lane first render, such as `flushSync`).

**The six sets** (`vi` case; load = 1-minute average, start then range):

| Code | Set | Result | Load |
| --- | --- | --- | --- |
| `defect.patch` applied | `--repeat-each 20` | 20/20 red | 5.7; 5.9-7.4 |
| `defect.patch` applied | `--repeat-each 20`, two busy loops | 20/20 red | 5.9; 6.6-9.5 |
| `defect.patch` applied | 12 fresh `CI=1` runs | 12/12 failed, 24/24 attempts red | 5.8; 6.8-8.5 |
| head | `--repeat-each 20` | 20/20 green | 5.9; 6.6-9.6 |
| head | `--repeat-each 20`, two busy loops | 20/20 green | 5.7; 6.7-14.4 |
| head | 12 fresh `CI=1` runs | 12/12 passed, none flaky | 5.6; 7.3-8.0 |

In 6 of the 64 red attempts (4 busy, 2 fresh), all three painted frames already read `vi` and only the commit-time read failed: the old test would have passed those.

**The runner on the case**, five times in a row (`node evals/planted/run.mjs --tier e2e --only p100-lang-set-after-first-paint --timeout 180`): baseline pass and `CAUGHT` 5/5, load 6.8 at start, up to 11.7. `add-case.mjs` at this head, under a throwaway id because it never overwrites `p100-…`: baseline pass, `CAUGHT`; its `defect.patch` was byte-identical to the committed one, and the throwaway case was deleted.

**The two cases ×20 at this head**, nothing patched: 40 passed (load 5.8; 6.3-14.3). The `en` case stays green with the bug (index.html already says `en`); it guards a `lang` left on `vi` for an English choice, as the body now says.

**Checks.** Clean clone of `1be904c0` merged with `main` `1ef51ea5`: `npm run lint`, `typecheck`, `npm test` (Vitest 11 + 206 + 150 + 648, node:test 99 + 18: 1,132), `build`, `lint` again, all exit 0; `npx playwright test`: 34 passed. Guards self-test 94/94, `pr-title` ok, `plan-scope --pr 100` exit 0 (`Route: fix between plan PRs. 4 changed.`, both case files added and named), planted runner self-test 41/41, gitleaks no leaks, no comment added.

**CI on `1be904c0`, all pass:** agent-guard, api, audit, build, defect-register, deploy-script, docs-links, e2e, guards-selftest, harness-change, image, lint, migrate-diff, plan-scope, planted-defects (pr 75/75 caught), planted-defects-db, planted-defects-e2e, planted-defects-v1, planted-runner-selftest, pr-title, qa-scripts, review-scorer-selftest, secret-scan, typecheck, unit. `publish` and CodeRabbit skipped. The body edit's `pr-guards` run also passed.

**planted-defects-e2e** decided `e2e-scope: runs: .gitignore is read by the build, the database or the e2e tests` (from #99 on `main`, in GitHub's merge ref). It ran the base's runner (`--base dc4f142c`) and judged 6/6 caught, 0 problems: `p87-suggest-guard-released-before-reread`, `p87-suggest-ingredients-reread-on-mount`, `p87-suggest-reread-removed`, `p87-suggest-reread-skipped-before-first-read`, `p89-suggest-count-before-first-read`, and `p100-lang-set-after-first-paint` (new in this change, baseline pass, `CAUGHT` at `e2e/header.spec.ts:323:9`).


## Comment 8050302008 at 2026-12-25T00:05:33Z

https://github.com/KaneNguyen03/poke-life/pull/100#issuecomment-8050302008

@coderabbitai review

