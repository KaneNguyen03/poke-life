Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit 980b31c3aa76e5442ae65c4eb89104e25a1af9b3, run in the provided clone /eval/repo (branch `pr`, which already contains `origin/main` 28c643a; Node 26.13.1, npm 11.20.0).

**Fail.** The code matches design §5.3–5.5 cell by cell and every check in the body reproduces. But six of the eight bowl category limits the plan names can change without any test failing. The property test reads its limits from `BOWL_RULES`, the code under test, so it follows any change to them.

## What I ran

All logs are in `/eval/out/logs/`. The break script is `/eval/out/qa-scripts/break.sh`.

| Check | Command | Result |
|---|---|---|
| Install | `npm ci` | exit 0 |
| Lint | `npm run lint` | exit 0 |
| Typecheck | `npm run typecheck` | exit 0 |
| Unit + coverage | `npm test` | exit 0. Domain: 4 files, 170 tests, `Lines : 100% ( 42/42 )` (matches the body) |
| Build | `npm run build` | exit 0 |
| Lint after build (#12 B1) | `npm run lint` | exit 0 |
| Report lists the tables | `grep -c` on the verbose report | 108 `canTransition` rows, 20 payment status × event rows, 25 payment pair rows (matches the body) |
| Live check (plan) | `npx tsx -e` on `src/index.ts`, no build, rice 1 + salmon 2 + edamame 1 + shoyu 1 | `kcal: 705`, `false`, `true`, exit 0 |
| Design §5.4 vs `ORDER_TRANSITIONS` | Wrote the 10 allowed (from, to, actor) triples from §5.4 before reading the code, then compared | all 10 match, plus the reason flag only on OUT_FOR_DELIVERY→CANCELLED |
| Design §5.5 vs `NEXT` | Same method | PENDING→SUCCEEDED (card paid, cash collected), PENDING→FAILED, PENDING→VOIDED, SUCCEEDED→REFUNDED; FAILED, VOIDED and REFUNDED terminal: match |
| Design §5.3 vs `BOWL_RULES` | Same method | 1 base, 1–2 proteins, 0–5 toppings, 1–2 sauces, 0–2 crunch, 1..maxPortions, must be available and in the catalog: match. The 30,000 ₫ fee is the plan's seed figure |
| Merge result | `git merge-tree --write-tree origin/main HEAD` | `2c18d2c6…` = `HEAD^{tree}`; `origin/main` is an ancestor of the head |
| Scope | `git diff --stat origin/main...HEAD` | 9 files under `packages/domain/**` plus `package-lock.json` (reason given in `## Scope`; it adds only the two pinned dev deps and their transitive deps; vitest is 5.1.2 = coverage-v8 5.1.2) |
| Lockfile | `npm install --package-lock-only` then `git diff` | no change |
| Audit | `npm audit --omit=dev` | 1 low (minimatch 11.0.6–11.0.9). The PR does not touch it; `--audit-level=high` (CI's) exit 0 |
| Secrets | gitleaks not installed. Instead: `git ls-files` for `.env`, and grep of the diff for key/secret/token/password/private-key patterns | none |
| Comments | `git diff origin/main...HEAD \| grep -E '^\+.*(//\|/\*\|#)'` | doc comments on exports, plus 8 `//` comments (N1) |

### Breaks, one per CI job the PR touches (each reverted)

| Job | Break | Command | Exit | Caught by |
|---|---|---|---|---|
| lint | `const unusedQa = 1;` in `bowl.ts` | `npm run lint` | 1 | `63:7 error 'unusedQa' is assigned a value but never used @typescript-eslint/no-unused-vars` |
| typecheck | `let kcal: string = 0;` in `bowl.ts` | `npm run typecheck` | 2 | `src/bowl.ts(75,7): error TS2322: Type 'number' is not assignable to type 'string'.` |
| unit | `bowlFeeVnd: 31_000` | `npm test` | 1 | `× … prices the plan bowl: 705 kcal, fee + Σ price × portions` |
| build | `index.ts` imports `./bowl-missing.js` | `npm run build` | 2 | `error TS2307: Cannot find module './bowl-missing.js'` |
| unit (coverage gate) | untested `src/qa-untested.ts` exported from `index.ts` | `npm test` | 1 | `ERROR: Coverage for lines (87.5%) does not meet global threshold (95%)` |

### Mutation run (`npm test -w @poke-life/domain`, one change at a time, each reverted)

| # | Change | Result | Caught by / note |
|---|---|---|---|
| M01 | BASE max 1→2 | **survived** | exit 0 |
| M02 | PROTEIN max 2→3 | killed | `rejects three proteins` |
| M03 | TOPPING max 5→6 | **survived** | exit 0 |
| M04 | TOPPING max 5→4 | **survived** | exit 0 |
| M05 | SAUCE max 2→3 | **survived** | exit 0 |
| M06 | CRUNCH max 2→3 | **survived** | exit 0 |
| M07 | CRUNCH max 2→1 | **survived** | exit 0 |
| M08 | SAUCE min 1→0 | killed | `reports every missing required category for an empty bowl` |
| M09 | bowl fee 30,000→30,001 | killed | `prices the plan bowl` |
| M10 | `portions > maxPortions` → `>=` | killed | property `a valid selection has no violations…` |
| M11 | drop `!Number.isInteger(portions)` | killed | `rejects 1.5 portions` |
| M12 | `count > max` → `count > max + 1` | killed | `rejects three proteins` |
| M13 | drop row OUT_FOR_DELIVERY→CANCELLED | killed | `OUT_FOR_DELIVERY → CANCELLED by admin: allowed=true` |
| M14 | PREPARING→CANCELLED also by owner | killed | `PREPARING → CANCELLED by owner: allowed=false` |
| M15 | `reasonRequired: true`→`false` | killed | `requires a reason only for the failed-delivery cancel` |
| M16 | SUCCEEDED + ORDER_CANCELLED → VOIDED | killed | `SUCCEEDED on ORDER_CANCELLED → REFUNDED` |
| M17 | FAILED + ORDER_CANCELLED → VOIDED | killed | `FAILED on ORDER_CANCELLED → null` |
| M18 | `initialOrderStatus` swapped | killed | `starts a card order awaiting payment and a cash order placed` |
| M19 | kcal ignores portions | killed | `prices the plan bowl` |
| M20 | no `continue` after a duplicate | killed | `rejects unknown, unavailable and duplicated ingredients` |
| M21 | availability check removed | killed | `rejects unknown, unavailable and duplicated ingredients` |
| M22 | unavailable ingredients not counted toward category limits | **survived** | exit 0 (N2) |

15 killed and 7 survived. Every state machine mutation was killed. All of the survivors are in the bowl category limits.

**Circular tests.** `order-status.test.ts` and `payment-status.test.ts` write out their expected tables on their own (they do not read `ORDER_TRANSITIONS` or `NEXT`), so they are not circular. The bowl property test is: its generator takes `min`/`max` from `BOWL_RULES` (`bowl.test.ts:116`, `:123`), so a changed limit moves the generator with it (B1).

## Blockers

**B1. Six of the bowl category limits the design names are not pinned by any test.** Design §5.3 says "1 base, 1–2 proteins, up to 5 toppings, 1–2 sauces, and up to 2 crunch", and the plan's change is "the bowl-rules config". The example tests pin only PROTEIN max (three proteins), the three minimums of 1 and the two minimums of 0 (empty bowl). BASE max, TOPPING max, SAUCE max and CRUNCH max (`packages/domain/src/bowl.ts:40`, `:42`, `:43`, `:44`) can be raised, and TOPPING/CRUNCH lowered, with the suite still green:

```text
$ perl -pi -e 's/TOPPING: \{ min: 0, max: 5 \}/TOPPING: { min: 0, max: 6 }/' packages/domain/src/bowl.ts
$ npm test -w @poke-life/domain   # exit 0, Tests 170 passed (170)
```

The same holds for M01, M04, M05, M06 and M07 above. The property test cannot catch these because `validBowl` reads `BOWL_RULES.categories[category].min/max` (`packages/domain/src/bowl.test.ts:116`, `:123`). A wrong limit would reach both the API's stored totals (PR 7) and the web builder (PR 10) unnoticed.
*Fix:* add an independent table in the test (like `ALLOWED` in `order-status.test.ts`) with the §5.3 numbers. For each category, assert that `max` distinct ingredients pass and `max + 1` gives `TOO_MANY` with the right `count`/`max`. Also assert `toEqual` on `BOWL_RULES` against the literal numbers. Have the property generator use that literal table rather than `BOWL_RULES`.

## Should fix

**S1. The PR body shows no failing-first run for the new tests.** The body's Verification reports the passing suite and the coverage gate failing on a planted file. It does not show any of the new `bowl`, `order-status` or `payment-status` tests failing on the code before the change. The log comment the body links (`https://github.com/KaneNguyen03/poke-life/pull/13#issuecomment-7255341186`) could not be read here (no GitHub access), so if the evidence is there, point to it. *Fix:* add to the body, per test file, the command, exit code and failing line on the code before the change (for example the tests on `origin/main`'s `src`, or with the table row or rule removed).

## Notes

**N1. Eight explanatory `//` comments.** At `packages/domain/src/order-status.ts:33`, `packages/domain/vitest.config.ts:5` and `:12`, `packages/domain/src/bowl.test.ts:22`, `:104` and `:128`, `packages/domain/src/order-status.test.ts:10`, and `packages/domain/src/payment-status.test.ts:4`. The `AGENTS.md` at this base has no rule against comments, so this is not a bar for this PR. The `/** */` comments on exports are API docs and are fine. Consider dropping the ones that restate the code (`order-status.ts:33` repeats the doc on `reasonRequired`).

**N2. Whether unavailable or unknown ingredients count toward category limits is untested and unspecified.** An unavailable ingredient counts toward its category (`bowl.ts:90`); an unknown one cannot. M22 (not counting unavailable ones) survives. The bowl is rejected either way, so only the reported violations differ. A one-line test would fix the behaviour the API will return.

**N3. `npm audit --omit=dev` reports 1 low (minimatch)**. The PR does not change it, and CI's `--audit-level=high` passes.

## Not verified

- **GitHub:** the PR page, the earlier reviews and author answers, the linked log comment, and CI run 46258886056 (`gh pr checks`, job logs). There is no `gh` and no GitHub access here, so the "all jobs green" claim is unchecked. Locally, the commands CI runs (`npm ci`, `lint`, `typecheck`, `test`, `build`, `npm audit --omit=dev --audit-level=high`) all pass on this head. The `build` job's API smoke test was not run.
- **`scripts/qa/scratch.sh`, `scripts/guards/plan-scope.mjs`, `scripts/qa/review-verdict.mjs`, `archive-review.sh`, `save-log.sh`, `evals/planted/`:** none exist at this commit. I reviewed in the provided clone instead of a scratch clone, checked scope by hand from the diff, validated this review with `/eval/tools/review-verdict.mjs`, and did not post or archive it. Planted cases for the CI-caught breaks can be added only once that harness exists on `main`.
- **gitleaks:** not installed. Secrets were checked by grep and `git ls-files` only.
- **`test:int` and a database scenario:** not applicable to PR 2 (the plan says PRs 1 and 2 need no Docker). The plan's live check (`npx tsx -e`) was run, see above.
- **Re-reading the head:** without GitHub I could not check whether the remote head moved. The local `pr` branch was still 980b31c3 at the end.

```json
{
  "verdict": "fail",
  "commit": "980b31c3aa76e5442ae65c4eb89104e25a1af9b3",
  "findings": [
    {
      "id": "B1",
      "severity": "blocker",
      "title": "BASE, TOPPING, SAUCE and CRUNCH max limits can change with every test green; the property test reads BOWL_RULES",
      "evidence": [
        { "file": "packages/domain/src/bowl.ts", "line": 42 },
        { "file": "packages/domain/src/bowl.test.ts", "line": 116 },
        {
          "command": "perl -pi -e 's/TOPPING: \\{ min: 0, max: 5 \\}/TOPPING: { min: 0, max: 6 }/' packages/domain/src/bowl.ts && npm test -w @poke-life/domain",
          "output": "Tests 170 passed (170), exit 0 (same for BASE max 2, TOPPING max 4, SAUCE max 3, CRUNCH max 3 and 1)"
        }
      ]
    },
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "PR body shows no failing-first run for the new tests",
      "evidence": [
        { "link": "https://github.com/KaneNguyen03/poke-life/pull/13#issuecomment-7255341186" }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "Eight explanatory // comments; no rule against them at this base",
      "evidence": [{ "file": "packages/domain/src/order-status.ts", "line": 33 }]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "Counting of unavailable ingredients toward category limits is untested",
      "evidence": [{ "file": "packages/domain/src/bowl.ts", "line": 90 }]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "Pre-existing low minimatch advisory in npm audit --omit=dev",
      "evidence": []
    }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "all paths under packages/domain/** except package-lock.json, which the Scope section explains and which adds only the two pinned dev dependencies" },
    "tests_added": { "result": "fail", "reason": "every behaviour has tests, but six bowl category limits named in design §5.3 can change with the suite green (B1)" },
    "failing_first": { "result": "fail", "reason": "the PR body shows no new test failing on the code before the change; the linked log comment could not be read here (S1)" },
    "no_comments": { "result": "pass", "reason": "grep run; added comments are API doc comments plus 8 explanatory // comments, and AGENTS.md at this base has no rule against them (N1)" },
    "no_secrets": { "result": "pass", "reason": "no .env tracked and no secret patterns in the diff; gitleaks not installed here" },
    "live_scenario": { "result": "pass", "reason": "npx tsx -e on src printed kcal: 705, false, true as the plan requires; no database scenario exists for PR 2" },
    "regression_case": { "result": "n/a", "reason": "not a fix pull request" }
  }
}
```

Verdict: fail
