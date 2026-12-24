# Review 6498704760 on #94

- Reviewed commit: `a3e2dbd2b3e23c02275e8841a4d6c5467a612d74`
- Submitted: 2026-12-24T16:27:56Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/94#pullrequestreview-6498704760

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit a3e2dbd2b3e23c02275e8841a4d6c5467a612d74, run in a fresh scratch clone of that commit (it already holds `main` 601ecc57) on the build host.

**Pass with conditions.** The seed does what the title says and hides no failure of the product. The file went red in 3 of 500 runs on `main` and in none of 500 at the head, and the property held on 10,000,000 bowls drawn from 11,000 other seeds. But seed 20261224's 500 bowls contain no repaired bowl whose base and every protein reach the repair cap of 3. That kind of bowl appears in 96.8 % of random runs. So a break confined to it failed `main`'s random test in 195 of 200 runs and passes the seeded one (S1). One example test closes the gap.

Logs: [qa-logs `pr/94/a3e2dbd/review-20261224T162411Z`](https://github.com/KaneNguyen03/poke-life/tree/c2a533cefcedf102f12d1e73c72ec38add99a0f6/pr/94/a3e2dbd/review-20261224T162411Z) (`summary.md` first). No command made a model call. `main` moved to `e12408ad` (#95, the web header and favicons) while I worked. #95 touches no path this pull request or its checks read, and the head still merges cleanly. I reviewed `a3e2dbd2`.

## Answers, item by item

1. **The failure on `main` 601ecc57.** I ran the file 500 times as separate processes, with one added line that logs the count. 3 runs were red, each `expected 49` or `50 to be greater than 50` at `:137`. Counts: min 49, max 84, mean 65.94 (sd 7.12); 3 runs at 50 or below. Load was 3.5 to 7.9. The same property unseeded 2,000 times in one process: 21 red (1.05 %). Seeds 1 to 10,000: 147 red (1.47 %). One push runs this test 42 times. In three of those runs a red fails a job: `unit` (`npm test`), the `planted-defects` baseline (`npm test -w @poke-life/domain`) and the `planted-defects-v1` baseline (`cd packages/domain && npx vitest run --passWithNoTests`). In the other 39, a planted case runs it with its defect in place, and a red there cannot change the case's verdict. At 0.96 % a run (my 24 red in 2,500 unseeded runs) to 1.47 %, a push goes red with a chance of 2.9 % to 4.4 %, from 1 − (1 − p)³. The author's "about 4 %" is in that range.
2. **Steady at the head.** The file 500 times: 0 red, the count 60 every time (load 4.2 to 7.2). `npm test -w @poke-life/domain` 50 times: 0 red (load 3.0 to 5.7). I found no other source of chance. The file has one property, now seeded, and five fixed examples. `repairBowl`, `quoteBowl`, `bowlKcal` and `isOnTarget` read no clock and no random source, and walk arrays and `Map`s in insertion order. The domain Vitest config has no setup file, no shuffle and no retry, and no test calls `fc.configureGlobal`. `fast-check` is pinned at exactly 4.11.0 (`packages/domain/package.json:26` and the lockfile).
3. **Does another seed fail the property itself?** No. I set the count aside and swept two ranges. Seeds 1 to 10,000 at 500 runs each: 5,000,000 bowls, 665,192 of them repaired. Seeds 10,001 to 11,000 at 5,000 runs each: 5,000,000 bowls, 660,858 repaired. Across those 10,000,000 bowls the property never failed, and it never failed in the 2,000 unseeded runs either. The code explains why. Every bowl `repairBowl` returns is priced and checked by the same `quoteBowl` call the property makes (`repair.ts:33-36`, `:50-54`). It is built over the input's own items, in order, and only BASE and PROTEIN portions vary (`:38-43`). So random runs could only ever find a future regression, not a bug hiding today.
4. **What seed 20261224 covers.** Of its 500 bowls, `repairBowl` returns 430 null, 10 as they are and 60 repaired, as the author says.
   - Targets of all 500: 193 in 300–524, 90 in 525–749, 81 in 750–974, 136 in 975–1200 (fast-check leans toward the ends of a range). The 60 repaired: 4, 11, 18 and 27 in those bands, from 307 to 1200.
   - The repaired bowls by category: 1 or 2 proteins, 35/25; 1 or 2 sauces, 41/19; 0, 1 or 2 toppings, 35/21/4.
   - Their portions: the base ends at 1, 2 or 3 in 34/16/10 bowls; the proteins change in 56, the second protein in 22; 12 end above 1150 kcal.
   - Ten other seeds (1 to 5, 20261223, 20261225, 123456, 987654, 31337) give 47 to 74 repaired (seed 4 would be red), 24 to 39 with two proteins, 3 to 12 with two toppings, 17 to 33 with the second protein changed, and 7 to 21 above 1150 kcal. This seed is ordinary on all of those.
   - It is thin in two kinds, counted over seeds 1 to 2,000. It has no repaired bowl with base and every protein at 3; 96.8 % of seeds have one, 3.5 on average (S1). It has no repaired seven-item bowl; 57.2 % of seeds have one.
   - 60 sits at the 21.6th percentile of 10,000 seeds. With the seed fixed, the count is a constant, so the threshold is a guard against a vacuous property with a margin of 10 bowls. A change that loses up to 9 of the 60 repairs passes it. It is not a pin, which would be `toBe(60)`. 60 repaired bowls were enough to catch every break below except the two confined to kinds this seed lacks.
5. **The test still bites.** I made 15 breaks of `repair.ts`, shown in the table below. 13 turn the seeded file red. Two do not: b14 (every adjustable portion at the cap, S1) and b15 (seven-item bowls). `main`'s random test caught those in 195 and 104 of 200 runs.
6. **The planted cases.** No case patches `repair.ts` or names `repair.test.ts`. 39 cases run the domain tests: 36 with `npm test -w @poke-life/domain` and 3 v1 cases with `cd packages/domain && npx vitest run --passWithNoTests`. I ran the runner at the head with `--only` those 39. Both baselines pass, and all 39 are `CAUGHT`, each by its own `catches` line in `bowl.test.ts`, `order-status.test.ts`, `payment-status.test.ts` or `assert-never.test.ts`, or by the coverage gate. The repair property also fails in four of them: p13-crunch-min-1, p13-kcal-ignores-portions, p13-quote-kcal-zero and v1-c1-kcal-ignores-portions. None of the 39 needs it, so none relied on this property. CI's own `planted-defects` run on the head: 71 `CAUGHT` and no other verdict.
7. **The route.** The title passes `pr-title`. `## Scope` names the one changed file in backticks. `plan-scope --pr 94` prints `Route: fix between plan PRs. 1 changed.`, and `harness-change` prints `No harness files changed.`, so the PR gets no `harness` label. Its only label is `bug`, which no guard reads. On the planted case, I read the rule whole (`docs/quality/README.md:384-393`). For "a bug found after merge", it asks for a case that "puts the bug back and must fail the fix's new test". `add-case.mjs` saves the case "only when it is `CAUGHT`". The rule gives a Blocker only to "a fix with no case and no reason for none in its body". This body gives a reason, and the reason holds. Putting the bug back means removing the seed, and the test then fails in only 1 to 1.5 % of runs. So `add-case.mjs` would refuse the case about 99 times in 100, and a case saved by luck would come out `SURVIVED` in almost every `planted-defects` run. This fix also adds no new test for a `catches` line to name. The body does not argue that the rule leaves out bugs in tests; it argues that no case can be `CAUGHT`, and that reading holds. `regression_case` is `n/a`.
8. **The same fault elsewhere.** I searched 145 tracked test files for `fc.assert`, `Math.random`, `randomUUID`, `randomBytes` and time checks. The author's list matches what I found. Only this file asserts a count over random draws.
   - `bowl.test.ts:211`, `:229` and `solver.test.ts:176` assert something about each draw, so they fail only on a real bug.
   - `solver.test.ts:165` is guaranteed by its planted bowl. Its 60 s limit took 2.1 s on CI.
   - `allure.test.mjs:602` and `:1070`, the ids in the API's int tests and `deploy.test.mjs:25` are asserted by equality or absence.
   - The list misses `infra/test/backup.test.mjs:21-23`, which merged with #91 after the author's base. Its random keys are checked only by an `includes` that cannot collide.
   - None of these can fail a pull request at random through its draw. The host's load is a source the author did not list. Four time limits can fail at random under load: `apps/api/src/modules/http/rate-limiter.test.ts:74` (1,000 calls under 50 ms, the tightest), `apps/api/src/modules/ops/ops.test.ts:230` (under 1,000 ms), `apps/web/src/features/cart/cart-store.test.ts:353` (under 1,000 ms) and `.claude/hooks/guard.test.mjs:423` (under 5,000 ms). See N2.
9. **The merged head and CI.**
   - `a3e2dbd2` is signed by GitHub (`verified: true`, `reason: valid`). Its parents are `7aaf6cec` and `601ecc57`, and its tree equals `git merge-tree --write-tree 601ecc57 7aaf6cec`. Against `7aaf6cec` it changes 35 files, none of them `repair.test.ts`. Against `main` it changes one line.
   - On the head, from a clean clone: `npm ci`, `npm run lint`, `typecheck`, `test` (contracts 11, domain 204, api 150, web 636), `build`, then `lint` again. Each exits 0.
   - CI on the head: agent-guard, api, audit, build, defect-register, deploy-script, docs-links, e2e, guards-selftest, harness-change, image, lint, migrate-diff, plan-scope, planted-defects, planted-defects-db, planted-defects-v1, planted-runner-selftest, pr-title, qa-scripts, review-scorer-selftest, secret-scan, typecheck and unit all pass (24 jobs). `publish` is skipped.
   - The body has 36 lines of the author's own text before the attribution, with the fixed headings in order. Its figures match mine within chance: 4 red in 500 runs (mine: 3); counts 48 to 89 (mine: 49 to 84); 30 red among seeds 1 to 2,000 (mine: 30); and 430/10/60.
   - CodeRabbit hit its review limit on the first push. The `@coderabbitai review` comment at 14:17 UTC has produced no review yet (its check reads `skipping`), so there is no CodeRabbit finding to classify.

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Install | `npm ci` (11 GB free before) | exit 0 |
| Lint, types, tests, build | `npm run lint`, `typecheck`, `test`, `build`, `lint` | all exit 0; 11 + 204 + 150 + 636 tests |
| Guards | `plan-scope.mjs --pr 94`; `pr-title.mjs`; `harness-change.mjs` | `Route: fix between plan PRs. 1 changed.`; ok; `No harness files changed.` |
| Secrets, comments | `gitleaks git . --log-opts="origin/main..HEAD"`; added-line comment grep | no leaks; no added comment |
| `main`, file ×500 | `vitest run src/repair.test.ts`, separate processes, count logged | 3 red (49, 50, 50); 49–84, mean 65.94 |
| Head, file ×500 | same | 0 red; 60 every run |
| Head, domain ×50 | `npm test -w @poke-life/domain` | 0 red |
| Unseeded ×2,000 | property with count, fast-check's own seed, one process | 21 red, all by the count; property 0 |
| Seed sweep | property without count: seeds 1–10,000 ×500, 10,001–11,000 ×5,000 | 0 failures in 10,000,000 bowls |
| Coverage | every bowl of 20261224 and ten seeds; kinds over seeds 1–2,000 | item 4 |
| Breaks | 15 below, one at a time | 13 red with the seed |
| Planted | `node evals/planted/run.mjs --only <39 ids>` | 39/39 `CAUGHT` |

## Breaks of `repair.ts`

Each break was applied alone and then reverted. "Seeded" is the head's file, run once. "Unseeded" is `main`'s form of the property (no seed, count included), run 200 times in one process, each run with a fresh fast-check seed. "`main`'s file" also counts its five example tests, which are the same at the head. Tests are named by their first line.

| | Break | Seeded file | Tests that fail | Unseeded property red | `main`'s file red |
| --- | --- | --- | --- | --- | --- |
| b01 | returns its input unrepaired | red | `:45`, `:54`, `:72`, property | 200/200 | 200/200 |
| b02 | returns null always | red | `:36`, `:45`, `:54`, `:72`, property (count `expected 0`) | 200/200 (count) | 200/200 |
| b03 | a sauce's portions change (`ADJUSTABLE` gains `SAUCE`) | red | `:54`, `:72`, property | 200/200 | 200/200 |
| b04 | a topping's portions change | red | `:72`, property | 200/200 | 200/200 |
| b05 | lands up to 1 kcal outside the band | red | `:72` (its `:75`); property green | 105/200 | 200/200 |
| b06 | lands up to 10 kcal outside the band | red | `:72`, property | 199/200 | 200/200 |
| b07 | an ingredient id changes | red | `:45`, `:54`, `:72`, property | 200/200 | 200/200 |
| b08 | items come back reordered | red | `:45`, `:54`, `:72`, property | 200/200 | 200/200 |
| b09 | price of the input, not of its items | red | `:45`, property | 200/200 | 200/200 |
| b10 | kcal rounded to 5 | red | property only | 200/200 | 200/200 |
| b11 | second protein's new portions not applied (two proteins only) | red | property only | 200/200 | 200/200 |
| b12 | kcal capped at 1150 (upper end of the range only) | red | property only | 200/200 | 200/200 |
| b13 | keeps the last on-target variant, not the closest | red | `:54` (its `:65`) | 3/200, by the count | 200/200 |
| b14 | kcal − 1 only when base and every protein are at 3 | **green** | none | 195/200 | 195/200; 19/20 as processes |
| b15 | kcal − 1 only on seven-item bowls | **green** | none | 104/200 | 104/200; 10/20 as processes |

Each diff is under `breaks/<id>/break.diff` in the logs. b05 and b13 show two gaps the property never covered: the band's edge and "closest". The examples at `:75` and `:65` pin both on `main` and on the head alike.

## Should fix

**S1. Seed 20261224 has no repaired bowl at the repair cap, a kind that almost every random run checked.** `packages/domain/src/repair.test.ts:135`.

The seed fixes which 500 bowls the property sees. This seed's 60 repaired bowls include none whose base and every protein end at `MAX_REPAIR_PORTIONS` (3). Over seeds 1 to 2,000, 96.8 % of runs include at least one such bowl (mean 3.5, max 11). `sweep/kinds.txt` in the logs gives these counts, and `sweep/kinds-seed.txt` gives `60 0 0 1 12 49 22` for this seed. The examples do not reach that kind either: the one repair at the cap (`:73`) leaves rice at its `maxPortions` of 2.

Break b14 makes the kcal 1 less only on such bowls. The head's file passes it (`Tests  6 passed (6)`). `main`'s file failed it in 195 of 200 in-process runs and in 19 of 20 separate runs, for example `Property failed after 361 tests` with a base and a protein of 1 kcal each, a sauce of 111 kcal, and `- "kcal": 449`. Seven-item bowls (b15) show the same loss in a weaker form: 57.2 % of seeds, and 104 of 200 runs against none.

Fix: add one example that repairs to the cap. With the `three` catalog of `:55`, `repairBowl(three, portions(1, 1), 620)` should return `portions(3, 3)`, 620 kcal, `repaired: true`. I ran that example: it passes on the head and fails with b14 (`- "kcal": 620`, `+ "kcal": 619`). Another way: keep the property unseeded and seed only the count. The property never failed in 10,000,000 bowls, so it cannot make CI red at random, and it would keep drawing new bowls.

## Notes

**N1. The count stays at 60 only while fast-check draws the same bowls.** `packages/domain/package.json:26`. A fast-check update that changes generation redraws all 500 bowls. 1.47 % of seeds count 50 or less, so about 1 update in 70 would fail every run. Such an update comes on the deps route, which cannot edit the test. `## Tradeoffs` names this risk for a pinned count; it holds for the threshold too. No change is needed, but watch for it when Renovate updates fast-check.

**N2. Time limits that can fail a pull request at random under load** (item 8, for the record; not this pull request's to fix). The tightest is `apps/api/src/modules/http/rate-limiter.test.ts:74`: 1,000 calls under 50 ms. The others are `apps/api/src/modules/ops/ops.test.ts:230`, `apps/web/src/features/cart/cart-store.test.ts:353` and `.claude/hooks/guard.test.mjs:423`. I did not measure their margins on CI.

**N3. 430 of the 500 bowls come back null** (`packages/domain/src/repair.test.ts:120`), so each run checks 70 bowls. A generator that starts nearer the target would check more bowls in the same time. The same is true on `main`; this is a matter of taste.

## Not verified

- CodeRabbit: there is no review of this head to classify yet.
- How often a fast-check release changes what a seed draws: not measured. N1 assumes the update redraws.
- The margins of the time limits in N2 on a CI runner. I measured only the solver's 2.1 s.
- The unseeded counts in item 5 come from 200 runs in one process, each with fast-check's own random seed, not from 200 processes. For b14 and b15 I also ran 20 separate processes, and they agree.
- `npm run test:int -w @poke-life/api`: not run. The brief allows no database, and this change touches one domain test. CI's `api` job passed on the head.

```json
{
  "verdict": "pass with conditions",
  "commit": "a3e2dbd2b3e23c02275e8841a4d6c5467a612d74",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "Seed 20261224's 500 bowls hold no repaired bowl with base and every protein at the cap of 3 (96.8 % of seeds do); a break confined to it fails main's random test 195/200 and passes the seeded one",
      "evidence": [
        { "file": "packages/domain/src/repair.test.ts", "line": 135 },
        { "link": "https://github.com/KaneNguyen03/poke-life/tree/c2a533cefcedf102f12d1e73c72ec38add99a0f6/pr/94/a3e2dbd/review-20261224T162411Z/breaks/b14-kcal-off-at-search-top" },
        { "command": "SWEEP_MODE=kinds SWEEP_FROM=1 SWEEP_TO=2000 vitest run --config vitest.probe.config.mts", "output": "top share of seeds with >=1: 96.8%; seed 20261224: 0" }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "A fast-check update that changes generation redraws the 500 bowls; 1.47 % of seeds count 50 or less, on a deps route that cannot edit the test",
      "evidence": [{ "file": "packages/domain/package.json", "line": 26 }]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "Time limits that can fail a pull request at random under load, the tightest 1,000 calls under 50 ms; record only",
      "evidence": [{ "file": "apps/api/src/modules/http/rate-limiter.test.ts", "line": 74 }]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "430 of the 500 bowls come back null, so each run checks 70; same on main, taste",
      "evidence": [{ "file": "packages/domain/src/repair.test.ts", "line": 120 }]
    }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "One file, named in backticks under ## Scope; plan-scope prints 'Route: fix between plan PRs. 1 changed.'; pr-title ok; no harness file" },
    "tests_added": { "result": "pass", "reason": "The change is to the test itself: 500 runs at the head give 0 red and 60 every time; 13 of 15 breaks of repair.ts still turn the seeded file red (S1 names the two that do not)" },
    "failing_first": { "result": "pass", "reason": "The author's log shows main red 4 of 500 ('expected 48 to be greater than 50') and the head 0 of 500; mine: main 3 of 500, head 0 of 500" },
    "no_comments": { "result": "pass", "reason": "The one changed line adds no comment; the added-line grep finds none" },
    "no_secrets": { "result": "pass", "reason": "gitleaks git over origin/main..HEAD: no leaks; no .env tracked" },
    "live_scenario": { "result": "n/a", "reason": "A fix to one unit test, outside the plan's sections; no live scenario applies" },
    "regression_case": { "result": "n/a", "reason": "Route fix; the body says 'With the seed removed, the property fails on about 1.4 % of runs, so no case can be CAUGHT', and that holds: add-case.mjs saves only a CAUGHT case, and the fix adds no new test to name" }
  }
}
```

Verdict: pass with conditions

