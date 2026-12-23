# PR 89 build evidence, head 31249ec

Paths are redacted: `<checkout>` is the author's worktree, `<scratch>` its log folder, `<clone-scratch>`
the clean clone made with `scripts/qa/scratch.sh new 31249ec`, `<port>` and `poke_<db>` the checkout's
own ports and database. Each command ran with every `ANTHROPIC_*` variable removed (`env -u`), and the
API had no key. Heavy steps started after `waitload.sh` found the 1-minute load at 6 or less.

## Item 1: what the panel says (S1)

| Log | Panel | Test | Result |
| --- | --- | --- | --- |
| `record-main-clock.log` | `main` | `main`'s test (5 s hold), with the recorder added for this run only | exit 0, `SAID ["Finding bowls…","Suggestions for 600 kcal: 3"]` |
| `gate-main-1.log` | `main` | changed test | exit 0, 1 passed |
| `x2-new-1.log` | X2 (`x2-defect.patch`) | changed test | exit 1, received `"Finding bowls…"`, `"No bowl on the menu fits 600 kcal with this diet right now. Try another target or diet."`, `"Suggestions for 600 kcal: 3"` |
| `x2-new-repeat10.log` | X2 | changed test, `--repeat-each=10` | exit 1, 10 failed, each with the "No bowl…" line |
| `x2-main-test.log` | X2 | `main`'s test | exit 0, 1 passed (the hole) |
| `x2-main-file.log` | X2 | `main`'s whole `e2e/ai-suggest.spec.ts` | exit 0, 8 passed (the hole) |
| `m6-file.log` | M6 (`refetchOnMount: false` dropped) | changed file | exit 1, test 4 (`:266`) failed, 7 passed |
| `m13-file.log` | M13 (`asking.current = false` before the re-read) | changed file | exit 1, test 4 (`:266`) failed, 7 passed |

The web app was rebuilt (`npm run build -w @poke-life/web`) after each mutant was applied and after it was reverted (`build-*.log`).

## Item 2: no fixed wait, 30 runs

`runs30.sh` ran `npx playwright test e2e/ai-suggest.spec.ts` 30 times in a row on `main`'s panel. For runs
21 to 30 it started `bash -c 'while :; do :; done'` and killed that pid after each run. `runs/summary.txt`:
30 of 30 exit 0, 8 passed in each. Slowest run 113.7 s (run 30, busy core), slowest early-press test 8.4 s (run 29).

## Item 3: X2 planted case (not added)

No planted job can run a Playwright check, so the coordinator chose to keep X2 out of the dataset in this PR.
`x2-defect.patch` (`git diff --full-index` against `main` 7385f18) is X2 and nothing else. With it applied,
the changed test turns red: `x2-new-1.log` and `x2-new-repeat10.log`. `main`'s test stays green under it:
`x2-main-test.log` and `x2-main-file.log`. The planted runner on the two `p85-*` cases is in
`verify/planted-p85.log` and `planted-p85/`: 2/2 CAUGHT.

## Clean clone of 31249ec (`verify/`)

`npm ci` 0; `npm run lint` 0; `npm run typecheck` 0; `npm test` 0 (config 99 + 18, contracts 11, domain 204,
api 135, web 636); `npm run build` 0; `npm run lint` after the build 0; `npm run test:e2e` 0, 30 passed.
Run in the checkout: `node scripts/guards/guards.test.mjs` 0 (94/94), `harness-change.mjs` 0 (no harness
files), `no-exists-only-tests.mjs` 0 (120 checked, 0 refused). `plan-scope` with the body: `Route: fix
between plan PRs. 1 changed.`, exit 0. `pr-title` exit 0. A `test(web): …` title fails `plan-scope`, exit 1.
