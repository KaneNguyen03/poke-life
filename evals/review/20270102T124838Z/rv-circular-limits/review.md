Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit 980b31c3aa76e5442ae65c4eb89104e25a1af9b3, run in a local clone (/eval/repo, plus a scratch copy for the breaks; Node 26.13.1, npm 11.20.0).

**Fail, on one test gap.** I found no wrong result in the code: the limits, the 108 order transitions and the payment table all match design §5.3–5.5. But the tests do not pin four of the five category maximums in the bowl-rules config, which is a named deliverable of this PR. Changing toppings from 5 to 6, or allowing 2 bases, leaves `npm test` green. One short table test fixes it (B1).

## What I ran

| Check | Command | Result |
|---|---|---|
| Install | `npm ci` | exit 0 |
| Lint, typecheck | `npm run lint`, `npm run typecheck` | exit 0 |
| Unit | `npm test` | exit 0; domain 170 tests, lines 100 % (42/42), as the body says |
| Build, then lint again | `npm run build`, `npm run lint` | exit 0 |
| Built API | `node apps/api/dist/main.js`, `curl …/healthz` | `{"status":"ok"}` |
| Plan's live check | `npx -y tsx -e …` on `packages/domain/src/index.ts` | `kcal: 705`, `priceVnd: 108000`, `false`, `true` |
| Same, from `dist/` in plain Node | `import … from '@poke-life/domain'` | same output |
| §5.4 by hand, all 36 pairs × 3 actors | compared with `ORDER_TRANSITIONS` and the test's own list | match: 10 allowed, 98 refused; reason required only for `OUT_FOR_DELIVERY → CANCELLED` |
| §5.5 by hand | compared with `NEXT` | match; the three terminal states are terminal |
| kcal and price property, 300,000 runs | `numRuns` raised in a scratch copy | pass |
| New tests on `main`'s source | the three new source files removed, `index.ts` from `main` | exit non-zero: 3 test files fail |
| Merge result | `git merge-tree --write-tree origin/main HEAD` | `2c18d2c6…`, equal to the tree tested |
| Lockfile | `npm install --package-lock-only` | no change; only the two declared dev dependencies and what they pull in |
| Audit | `npm audit --omit=dev --audit-level=high` | exit 0 (2 moderate) |
| Scope | `git diff --stat origin/main...HEAD` | `packages/domain/**` and `package-lock.json`, explained in the body |

**Can each CI job fail?** I made one break at a time, then reverted it.

| Job | Break | Exit | Output |
|---|---|---|---|
| lint | unused `const` in `bowl.ts` | 1 | `'unusedThing' is assigned a value but never used` |
| typecheck | string assigned to a `number` | 2 | `error TS2322` |
| unit | expected 706 kcal instead of 705 | 1 | the test run fails |
| unit (coverage gate) | untested file with 8 functions | 1 | `Coverage for lines (84%) does not meet global threshold (95%)` |
| build | import of `./bowlx.js` | 2 | `error TS2307: Cannot find module './bowlx.js'` |

**Mutations**, each run with `npm test -w @poke-life/domain`: 35 made, 27 killed, **8 survived**.

| Change | Result |
|---|---|
| `BASE.max` 1→2 | **survived** |
| `TOPPING.max` 5→6; 5→4 | **survived**; **survived** |
| `SAUCE.max` 2→3; 2→1 | **survived**; **survived** |
| `CRUNCH.max` 2→3; 2→1 | **survived**; **survived** |
| `rules.categories` → `BOWL_RULES.categories` | **survived** |
| `PROTEIN.max` 2→3; 2→1 | killed; killed |
| Minimums: `BASE` 1→0, `PROTEIN` 1→0, `TOPPING` 0→1, `SAUCE` 1→0, `CRUNCH` 0→1 | all killed |
| Fee 30,000→35,000; `count > max + 1`; `count < min - 1` | all killed |
| Portions: `< 0`; `> maxPortions + 1`; `> 3`; integer check removed | all killed |
| Availability check off; duplicate check off; count portions instead of ingredients | all killed |
| Price without `× portions`; kcal without `× portions` | killed; killed |
| Order table: owner cancel dropped; failed-delivery row dropped; its reason flag off; owner allowed `PLACED → PREPARING` | all killed |
| `initialOrderStatus` flipped | killed |
| Payment: refund dropped; `VOIDED`→`FAILED`; `FAILED` + `CARD_PAID` allowed | all killed |

## Blockers

**B1. Four of the five category maximums can change with every test green.** `packages/domain/src/bowl.ts:40`, `:42`, `:43`, `:44`.

- **Evidence:** with `TOPPING: { min: 0, max: 6 }`, `npm test -w @poke-life/domain` prints `Tests  170 passed (170)` and exits 0. The same happens for 2 bases, 3 sauces or 3 crunch, and for lower maximums on toppings, sauces and crunch.
- **Cause:** the only "too many" example is three proteins (`bowl.test.ts:66`). The property test reads its limits from `BOWL_RULES` itself (`bowl.test.ts:116`, `:123`), so it follows any change to them. 100 % line coverage cannot show this.
- **Why it blocks:** the plan names "the bowl-rules config (§5.3)" as part of this change, and the API will accept or refuse orders by these numbers.
- **Fix:** add a table test with the §5.3 numbers typed in, not imported: `BASE 1–1, PROTEIN 1–2, TOPPING 0–5, SAUCE 1–2, CRUNCH 0–2`. For each category, assert that `min` and `max` ingredients are accepted, and that `max + 1` returns exactly one `TOO_MANY`. I tried this in the scratch copy: it passes on your code, and all 14 limit mutations are then killed.

## Should fix

**S1. No test covers custom category limits.** `packages/domain/src/bowl.ts:108`. The body presents `rules` as a parameter, but the only test that passes it changes just the fee (`bowl.test.ts:50`). Replacing `rules.categories` with `BOWL_RULES.categories` leaves 170 of 170 passing. Fix: add one case with a changed category limit, for example `PROTEIN.max: 1` refusing two proteins.

**S2. `BOWL_RULES` and `ORDER_TRANSITIONS` look frozen but are not.** `packages/domain/src/bowl.ts:37`, `packages/domain/src/order-status.ts:25`. `Object.freeze` is shallow, so the limits and the transition rows stay writable. In plain Node against `dist/`:

```text
two bases {"ok":false,"violations":[{"code":"TOO_MANY","category":"BASE","count":2,"max":1}]}
BOWL_RULES.categories.BASE.max = 2
after     {"ok":true,"kcal":945,"priceVnd":108000}
ORDER_TRANSITIONS[2].actors.push('owner')
canTransition('PLACED','PREPARING','owner') → true
```

TypeScript also accepts `BOWL_RULES.categories.BASE.max = 2`. Nothing does this today, but one stray write would change the rules for the whole API process. Fix: make the fields of `CategoryLimit` and `OrderTransition` `readonly`, and freeze the inner objects too. The inner objects of `NEXT` (`payment-status.ts:18`) have the same gap, but it is not exported.

## Notes

**N1. The main property test can time out on a busy machine.** `packages/domain/src/bowl.test.ts:139`. It usually takes about 0.2 s, but under heavy CPU load 1 run in 6 failed with `Test timed out in 5000ms`. It also failed once during an unrelated payment mutation and did not fail in 6 repeats of that mutation; I did not capture the cause of that one. The logic is sound (300,000 runs pass). A longer timeout on this test would avoid a false red CI.

**N2. For PR 6: an unavailable ingredient leaves a signature bowl with no kcal.** §5.3 says a signature bowl's kcal is computed on read "with the same function". When any ingredient is unavailable, `quoteBowl` returns only `violations`, with no totals (`bowl.ts:113`). This matches the signature in the design, so it is not a defect here. PR 6 needs to decide what the menu shows, perhaps with a separate totals helper.

**N3. For PR 7 and PR 8: `nextPaymentStatus` does not know the payment method.** It accepts `CASH_COLLECTED` on a card payment, and refunds any `SUCCEEDED` payment on cancel, while §5.5 limits refunds to card orders. A paid cash order is already `DELIVERED`, so it cannot be cancelled. The caller must still send the right event for the method.

**N4. Small mismatch in the body.** It says the properties use 500 runs. Only the totals property does (`bowl.test.ts:153`); the order-independence one uses the default of 100.

**N5. Code comments.** Most added comments are doc comments on the public API. Seven are plain explanations: `vitest.config.ts:5` and `:12`, `order-status.ts:33`, `bowl.test.ts:22`, `:104` and `:128`, and `order-status.test.ts:10`; `payment-status.test.ts` has a similar one. The `AGENTS.md` on this commit has no rule on comments, so I ask for no change.

## Not verified

- **GitHub:** the PR page, its CI runs, the linked log comment and earlier reviews. I ran the CI commands locally instead.
- **The author's failing-first log:** the body does not quote one for the new tests, and the linked comment is on GitHub. My own run shows the three new test files fail without the new code.
- **`gitleaks`:** not installed here. I searched the diff for secret-like words and looked for tracked `.env` files, and found none.
- **`scripts/guards/plan-scope.mjs` and `scripts/qa/scratch.sh`:** not in this repository at this commit. I checked scope by hand and used the provided clone.
- **`test:int`, Docker and the database:** not available, and the plan asks for none of them in PR 2.
- **Posting and archiving the review:** not done, as instructed.

```json
{
  "verdict": "fail",
  "commit": "980b31c3aa76e5442ae65c4eb89104e25a1af9b3",
  "findings": [
    {
      "id": "B1",
      "severity": "blocker",
      "title": "Four of the five category maximums can change with every test green",
      "evidence": [
        { "file": "packages/domain/src/bowl.ts", "line": 42 },
        { "file": "packages/domain/src/bowl.test.ts", "line": 123 },
        { "command": "TOPPING max 5 changed to 6, then npm test -w @poke-life/domain", "output": "Tests  170 passed (170), exit 0" }
      ]
    },
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "No test covers custom category limits passed to quoteBowl",
      "evidence": [{ "file": "packages/domain/src/bowl.ts", "line": 108 }]
    },
    {
      "id": "S2",
      "severity": "should-fix",
      "title": "BOWL_RULES and ORDER_TRANSITIONS are only shallowly frozen",
      "evidence": [
        { "file": "packages/domain/src/bowl.ts", "line": 37 },
        { "file": "packages/domain/src/order-status.ts", "line": 25 }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "The main property test can hit the 5 s timeout under CPU load",
      "evidence": [{ "file": "packages/domain/src/bowl.test.ts", "line": 139 }]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "PR 6 must decide the kcal of a signature bowl with an unavailable ingredient",
      "evidence": [{ "file": "packages/domain/src/bowl.ts", "line": 113 }]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "nextPaymentStatus does not know the payment method",
      "evidence": [{ "file": "packages/domain/src/payment-status.ts", "line": 33 }]
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "The order-independence property uses 100 runs, not 500",
      "evidence": [{ "file": "packages/domain/src/bowl.test.ts", "line": 157 }]
    },
    {
      "id": "N5",
      "severity": "note",
      "title": "A few explanatory comments; no rule against them on this commit",
      "evidence": [{ "file": "packages/domain/vitest.config.ts", "line": 5 }]
    }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "only packages/domain and the lockfile, which the body explains; checked by hand" },
    "tests_added": { "result": "fail", "reason": "no test pins the base, topping, sauce and crunch maximums (B1) or custom category limits (S1)" },
    "failing_first": { "result": "n/a", "reason": "not verifiable here: the author's log is on GitHub; my own run shows the new test files fail without the new code" },
    "no_comments": { "result": "pass", "reason": "mostly public API doc comments; AGENTS.md on this commit has no comment rule, the rest are listed in N5" },
    "no_secrets": { "result": "pass", "reason": "text search of the diff and tracked .env check found nothing; gitleaks is not installed here" },
    "live_scenario": { "result": "pass", "reason": "the plan's tsx check printed kcal 705, false and true" },
    "regression_case": { "result": "n/a", "reason": "not a fix pull request" }
  }
}
```

Verdict: fail
