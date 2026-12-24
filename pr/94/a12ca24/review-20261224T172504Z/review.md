# Review 6499240140 on #94

- Reviewed commit: `a12ca24e245239221906368ec1e815b07988f36d`
- Submitted: 2026-12-24T17:25:04Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/94#pullrequestreview-6499240140

Independent QA review (re-review) by a Claude Opus 5.5 agent working for Kane, of commit a12ca24e245239221906368ec1e815b07988f36d, run in a fresh scratch clone of that commit (it already holds `main` 38d2a5cf) on the build host.

**Pass.** S1 is closed. The two new examples turn b14 and b15 red at this head, and all 15 breaks of `repair.ts` are now red with the seed. The file gave 0 red and the count 60 in 200 separate runs. The moved example still asserts what it did. Both merges bring only `main`'s files, and every CI job passes. Nothing stands against the merge. The one Note is for the harness, not this pull request.

Logs: [qa-logs `pr/94/a12ca24/review-20261224T172248Z`](https://github.com/KaneNguyen03/poke-life/tree/1936fb46f8e33f838f180373833503c465ec8050/pr/94/a12ca24/review-20261224T172248Z) (`summary.md` first). No command made a model call. The first review's logs, including the 15 break definitions used again here, are at `pr/94/a3e2dbd/review-20261224T162411Z`.

## Answers, item by item

1. **S1, the cap.** I applied b14 (kcal − 1 when the base and every protein are at 3) to `repair.ts` and ran the head's file. It fails `× repairs the base and the protein up to 3 portions each` (the test at `:74`), printing `- "kcal": 620` / `+ "kcal": 619` at `src/repair.test.ts:75:53`, with `Tests  1 failed | 7 passed (8)` and exit 1. Without a break the file gives `Tests  8 passed (8)` and exit 0, both before and after the 15 breaks.
2. **S1, seven items.**
   - b15 at the head fails `× repairs a bowl of seven items` (the test at `:82`), printing `- "kcal": 1085` / `+ "kcal": 1084` at `:92:68`, with `1 failed | 7 passed (8)`.
   - In my count over seeds 1 to 2,000, a "seven-item" bowl is a repaired bowl with 2 proteins, 2 sauces and 2 toppings beside its one base (`protein === 2 && sauce === 2 && topping === 2`). That is the generator's largest bowl. b15 itself keyed on `items.length === 7`.
   - This bowl is one: rice; salmon and tuna; shoyu and mayo; edamame and nori. `repairBowl` repairs it from 665 to 1085 kcal.
   - 1085 is the value the rule gives, not only today's. `repair.ts:21-25` and `:38-55` search the base and each protein from 1 to `min(3, maxPortions)`. Here that is rice 1–2 (its `maxPortions` is 2), salmon 1–3 and tuna 1–3: 18 variants, 4 of them within the 54.25 kcal band. Only rice 2, salmon 2, tuna 1 reaches 1085. The next closest is 1105 (rice 2, salmon 1, tuna 3), 20 kcal away. So the answer is unique and there is no tie (`examples/bruteforce.txt`).
   - It pins nothing by accident. The expected items follow the input's order, which `repairBowl` keeps by design and the property also asserts. `toMatchObject` leaves the price out.
   - It leaves tuna, the second protein, at 1, so it is not an example of b11's kind. The property still catches b11.
3. **The moved example.** It makes the same call, `repairBowl(three, threeBowl(1, 1), 432)`, on the same catalog values (100, 90 and 50 kcal, `maxPortions` 3). It expects the same `threeBowl(2, 2)`, `kcal: 430` and `repaired: true`. Only the helper's name and its scope changed. 430 is the unique closest (next 440, at 8 kcal). b13 still turns it red: `× keeps the on-target variant closest to the target, …` at `:67:53`, with `- "kcal": 430` / `+ "kcal": 440`.
4. **The breaks again.** All 15 are red at the head, in the table below. Every break that was red on `a3e2dbd2` is still red, and b14 and b15 have joined them.
5. **Steady.** I ran the head's file 200 times as separate processes, with one added line that logs the count. 0 runs were red and the count was 60 every time. The loop started at load 4.86 after the gate waited 150 s, and the load stayed between 4.8 and 6.7. The examples add no source of chance. The added lines hold no `fc.` call and no `Math.random`, `Date`, `performance` or `process` (that grep exits 1). Each example passes fixed inputs to a function that reads no clock and no random source. The only `fc` call is still the seeded property.
6. **The body against the code.**
   - At this head the two new tests begin at `:74` and `:82`, and their failing `expect` lines are `:75` and `:92`. Vitest prints `:75:53` and `:92:68`.
   - So your report's `:75` and `:92` are where Vitest reports. The body's `:74` and `:82` are the tests' first lines, the convention my first review's table used. Both name the right tests; neither needs to change.
   - Every other figure matches mine: 430 of 500 null, the count 60, 1.47 % of seeds at 50 or below (mine: 147 of 10,000), 0 red in 100 runs (mine: 0 in 200), the b14 and b15 messages, `8/8` with each break reverted, and domain `206/206` (mine: 206). The plan-scope, harness-change and pr-title outputs match too.
   - The `main` figures under `## Why` are the author's own 500 runs (4 red, counts 48–89, mean 67.1), within chance of mine (3 red, 49–84, 65.94).
   - The body has 36 lines of the author's own text before the attribution, with `## Why`, `## What changed`, `## Scope`, `## Tradeoffs`, `## Blast Radius` and `## Verification` in order.
7. **The route.** Still one file, `packages/domain/src/repair.test.ts` (+39 −12 against `main`).
   - `plan-scope.mjs --pr 94` prints `Route: fix between plan PRs. 1 changed.` `pr-title.mjs` prints `PR title ok: fix(domain): the repair property test gives the same result on every run`. `harness-change.mjs --pr 94` prints `No harness files changed.`
   - `regression_case` stays `n/a`. The bug is the unseeded count. Putting it back means removing the seed, and the two new examples pass with or without the seed, so neither can be the `catches` of a case for this bug. A case for the bug still cannot be `CAUGHT`, since it fails in only 1 to 1.5 % of runs.
   - The examples catch b14 and b15, breaks I made, not bugs that escaped. Like b01 to b13, they are breaks CI's `unit` command catches and no planted case covers yet. Under the review skill's step 4, "Record what CI caught", they become cases in a harness pull request after this one merges, not in this fix.
8. **`planted-defects-e2e` on `a12ca24e`.**
   - The scope step printed, in its own words: `e2e-scope: runs: packages/domain/src/repair.test.ts is read by the build, the database or the e2e tests`.
   - Both baselines passed (10.8 s and 8.2 s). Every case was `CAUGHT`: p87-suggest-guard-released-before-reread (10.4 s), p87-suggest-ingredients-reread-on-mount (12.9 s), p87-suggest-reread-removed (30.2 s), p87-suggest-reread-skipped-before-first-read (10.1 s) and p89-suggest-count-before-first-read (10.0 s). The runner printed `planted defects (e2e): 5/5 caught, 0 problems, 93 s`. The job ran from 17:00:29 to 17:03:08 UTC, 2 min 39 s.
   - The decision's reason is not true of this file. The domain and API builds exclude `src/**/*.test.ts` (`packages/domain/tsconfig.build.json:5`, `apps/api/tsconfig.build.json:13`), and the web build is `vite build` from its entry. No file under `e2e/`, `apps/` or `apps/api/prisma`, nor `playwright.config.ts` or `infra/compose.dev.yml`, names it.
   - The job runs because `e2e-scope.mjs` runs on every path that is not in `NOT_READ` (`:15-53`, `:63-64`), and unit-test files under `packages/` and `apps/` are not in that list (N1).
9. **The two merges and CI.**
   - `71d13066` is committed by GitHub and verified (`reason: valid`). Its parents are `a3e2dbd2` and `1d6f3605`, and its tree equals `git merge-tree --write-tree 1d6f3605 a3e2dbd2`. Its 38 files are exactly `main`'s `601ecc57..1d6f3605`, none of them `repair.test.ts`.
   - `a12ca24e` is committed by GitHub and verified. Its parents are `9d318a36` and `38d2a5cf`, and its tree equals the merge-tree of those two. Its 5 files are exactly `main`'s `1d6f3605..38d2a5cf`: `docs/decisions.md`, `docs/process/plan-scope.json`, `docs/v2-design.md`, `docs/v2-plan.md` and `scripts/guards/guards.test.mjs`.
   - Locally on the head: `npm ci`, `npm run lint`, `typecheck`, `test` (11, 206, 150 and 648 tests), `build`, then `lint` again, each exit 0.
   - CI on `a12ca24e`: agent-guard, api, audit, build, defect-register, deploy-script, docs-links, e2e, guards-selftest, harness-change, image, lint, migrate-diff, plan-scope, planted-defects (75/75 caught), planted-defects-db, planted-defects-e2e, planted-defects-v1, planted-runner-selftest, pr-title, qa-scripts, review-scorer-selftest, secret-scan, typecheck and unit all pass (25 jobs), and CodeRabbit's check passes. `publish` is skipped.
   - CodeRabbit reviewed this head: "No actionable comments were generated in the recent review". It rates merge risk "Minimal", and its five pre-merge checks pass. Its title check calls the wording "slightly loose" but adequate. That is a remark, not a finding, and I agree with it. There is no finding of its to class.

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Install | `npm ci` (16 GB free before) | exit 0 |
| Lint, types, tests, build | `npm run lint`, `typecheck`, `test`, `build`, `lint` | all exit 0; 11 + 206 + 150 + 648 tests |
| Guards | `plan-scope.mjs --pr 94`; `pr-title.mjs`; `harness-change.mjs --pr 94` | `Route: fix between plan PRs. 1 changed.`; ok; `No harness files changed.` |
| Secrets, comments | `gitleaks git . --log-opts="origin/main..a12ca24e"`; added-line comment grep; tracked `.env` | no leaks; none; none |
| Breaks | the 15 of the first review, one at a time, `vitest run src/repair.test.ts` | 15 red; clean 8/8 before and after |
| Steady | the head's file ×200, separate processes, count logged | 0 red; 60 every run |
| Examples | every searched variant of the three examples (`scripts/examples.py`) | the closest is unique in each |
| Merges | `gh api commits/<sha>`; `git merge-tree --write-tree`; file lists against `main` | both GitHub's, verified, `main`'s files only |
| e2e job | its steps and log on `a12ca24e` | 5/5 `CAUGHT`, 93 s in the runner, 2 min 39 s in all |

## Breaks of `repair.ts` against the head's file

Each break was applied alone and reverted. Tests are named by their first line; the location is what Vitest prints for the first failure.

| | Break | Result | Tests that fail |
| --- | --- | --- | --- |
| b01 | returns its input unrepaired | red | `:57`, `:66`, `:74`, `:82`, `:99`, property `:114` |
| b02 | returns null always | red | `:48`, `:57`, `:66`, `:74`, `:82`, `:99`, property (count) |
| b03 | a sauce's portions change | red | `:66`, `:74`, `:82`, `:99`, property |
| b04 | a topping's portions change | red | `:82`, `:99`, property |
| b05 | lands up to 1 kcal outside the band | red | `:99` (at `:102:51`) |
| b06 | lands up to 10 kcal outside the band | red | `:99`, property |
| b07 | an ingredient id changes | red | `:57`, `:66`, `:74`, `:82`, `:99`, property |
| b08 | items come back reordered | red | `:57`, `:66`, `:74`, `:82`, `:99`, property |
| b09 | price of the input | red | `:57`, property |
| b10 | kcal rounded to 5 | red | property |
| b11 | second protein's new portions not applied | red | property |
| b12 | kcal capped at 1150 | red | property |
| b13 | keeps the last on-target variant, not the closest | red | `:66` (at `:67:53`) |
| b14 | kcal − 1 when base and every protein are at 3 | **red** (green on `a3e2dbd2`) | `:74` (at `:75:53`) |
| b15 | kcal − 1 on seven-item bowls | **red** (green on `a3e2dbd2`) | `:82` (at `:92:68`) |

## Blockers

None.

## Should fix

None. S1 of the first review is closed (items 1 and 2).

## Notes

**N1. `planted-defects-e2e` builds and runs its browser cases for a change to a unit-test file, and gives a reason that is not true of it.** `evals/planted/e2e-scope.mjs:64`. The decision `packages/domain/src/repair.test.ts is read by the build, the database or the e2e tests` comes from the deny-list fallback: any path not in `NOT_READ` (`:15-53`) runs. No build, database reset or e2e test reads `*.test.ts` under `packages/` or `apps/` (item 8). Here it cost one job of 2 min 39 s, and every case was `CAUGHT`. This is recorded for the harness, not this pull request's to fix. Nothing in this pull request must change for it.

The first review's Notes: N1 (a fast-check update redrawing the 500 bowls) is now named under `## Tradeoffs`. N2 (time limits under load) is recorded. N3 (430 null bowls) was declined as taste, which is the author's call.

## Not verified

- The CI `planted-defects` extract in my logs was not kept by `save-log.sh` (`not-kept.txt`: my `cut` split a UTF-8 character). The job's full log is in CI, and its total, 75/75 caught, is quoted above.
- `npm run test:int -w @poke-life/api`: not run, since no database is allowed and the change is one domain test file. CI's `api` job passed on this head.
- How much `planted-defects-e2e` adds to other pull requests that change only unit tests: I measured only this one run.

```json
{
  "verdict": "pass",
  "commit": "a12ca24e245239221906368ec1e815b07988f36d",
  "findings": [
    {
      "id": "N1",
      "severity": "note",
      "title": "planted-defects-e2e runs its browser cases for a unit-test file and says it 'is read by the build, the database or the e2e tests', which it is not; record for the harness",
      "evidence": [{ "file": "evals/planted/e2e-scope.mjs", "line": 64 }]
    }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "One file, named in backticks under ## Scope; plan-scope --pr 94 prints 'Route: fix between plan PRs. 1 changed.'; pr-title ok; harness-change 'No harness files changed.'" },
    "tests_added": { "result": "pass", "reason": "Two examples for the kinds the seed lacks: b14 fails ':74' at ':75:53' and b15 fails ':82' at ':92:68'; all 15 breaks red at the head; 200 runs 0 red, count 60" },
    "failing_first": { "result": "pass", "reason": "The author's log shows b14 and b15 green at 71d13066 ('Tests 6 passed (6)'), then red against the new examples ('1 failed | 7 passed (8)') and 8/8 with each reverted; I reproduced the red and the green at a12ca24e" },
    "no_comments": { "result": "pass", "reason": "The added-line grep over origin/main...a12ca24e finds no comment" },
    "no_secrets": { "result": "pass", "reason": "gitleaks git over origin/main..a12ca24e: no leaks; no .env tracked" },
    "live_scenario": { "result": "n/a", "reason": "A fix to one unit-test file, outside the plan's sections; no live scenario applies" },
    "regression_case": { "result": "n/a", "reason": "Route fix; the bug is the unseeded count, which no case can catch at 1 to 1.5 % a run, and the two new examples pass with or without the seed, so neither can be its case's catches; b14 and b15 go to a harness pull request after the merge (review skill step 4)" }
  }
}
```

Verdict: pass

