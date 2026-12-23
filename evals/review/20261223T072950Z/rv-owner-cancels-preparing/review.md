Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit 8689bb3b7353684cfdfa0510d093e4a133b99391, run in the clone at `/eval/repo` (branch `pr` at that head; `origin/main` is 28c643a1827619528e8a2393296c459c16851821).

**Fail.** The order state machine lets the owner cancel an order in `PREPARING`. Design §5.4 gives that cancel to the admin only, and the test lists the same wrong row, so the suite passes while the plan's rule is broken.

Everything else holds:

- Lint, typecheck, test (191 tests, 100 % of lines, 47/47) and build all pass.
- All 19 mutations fail the suite, and every CI job fails on its own break.
- The coverage gate works.
- The merge tree equals the head tree.
- The lockfile is in sync.

## What I ran

`scripts/qa/scratch.sh`, `scripts/guards/plan-scope.mjs` and `gitleaks` are not on this head, on `main` or on this host. I used the given clone and did those checks by hand, as listed below. `git merge-base HEAD origin/main` is `origin/main`, so the head already contains `main`.

| Check | Command | Result |
|---|---|---|
| Install | `npm ci` | exit 0 |
| Lint | `npm run lint` | exit 0 |
| Typecheck | `npm run typecheck` | exit 0 |
| Unit + coverage | `npm test` | exit 0. Domain: `Tests 191 passed (191)`, `Lines : 100% ( 47/47 )` |
| Build | `npm run build` | exit 0 |
| Lint after build | `npm run lint` | exit 0 |
| Merge result | `git merge-tree --write-tree origin/main HEAD` | `d4e4b4da…`, equal to `HEAD^{tree}` (the tree I tested) |
| Scope | `git diff --name-only origin/main...HEAD` | only `packages/domain/**` plus `package-lock.json`, which `## Scope` explains (two pinned dev dependencies; every added lock entry is `"dev": true`) |
| Lockfile | `npm install --package-lock-only`, then `cmp` | unchanged |
| Audit | `npm audit --omit=dev` | exit 1: 1 low (`minimatch` 11.0.6–11.0.9). It is already on `main`, this PR does not add it, and CI's `--audit-level=high` passes (N1) |
| Secrets | `git ls-files \| grep .env`, plus a grep of the diff for key, token, password and private-key patterns | nothing tracked, no hits (gitleaks is not installed) |
| Comments | `git diff origin/main...HEAD \| grep -E '^\+.*(//\|/\*\|#)'` | 11 plain `//` comments (S1). The `/** */` lines are doc comments on public APIs. The `#` and `//` hits in the lockfile are URLs |
| Design table, cell by cell | §5.4 written out first (10 allowed triples), then compared with `ORDER_TRANSITIONS` and the test's `ALLOWED` | **1 extra triple: `PREPARING → CANCELLED` by `owner`** (B1) |
| §5.5 payments, cell by cell | §5.5 compared with `NEXT` | matches: 5 transitions, FAILED, VOIDED and REFUNDED terminal |
| §5.3 limits and fee | compared with `BOWL_RULES` | matches: 1 / 1–2 / ≤5 / 1–2 / ≤2, 30,000 ₫ fee |
| B1 fix | drop `owner` from the row and from the test's `ALLOWED`, change "11" to "10", then `npm test -w @poke-life/domain` | exit 0, `Tests 191 passed (191)` (reverted afterwards) |

### Breaks, one per CI job

Each break was made in the clone, run with the command CI runs, then reverted. `git status` was clean after each one.

| Job | Break | Command | Exit | Line that shows the catch |
|---|---|---|---|---|
| lint | `const unused = 1;` in `payment-status.ts` | `npm run lint` | 1 | `33:7 error 'unused' is assigned a value but never used @typescript-eslint/no-unused-vars` |
| typecheck | `return 42;` in `nextPaymentStatus` | `npm run typecheck` | 2 | `src/payment-status.ts(37,3): error TS2322: Type '42' is not assignable to type …` |
| unit | expect `PENDING>CARD_DECLINED` to be `VOIDED` in the test | `npm test` | 1 | `× … PENDING on CARD_DECLINED → VOIDED` |
| build | import `./payment-statu.js` in `index.ts` | `npm run build` | 2 | `src/index.ts(32,8): error TS2307: Cannot find module './payment-statu.js'` |
| unit (coverage gate) | add an untested `src/untested.ts` and export it | `npm test` | 1 | `ERROR: Coverage for lines (94%) does not meet global threshold (95%)` |

### Mutations of the new logic

Each mutation was run with `npm test -w @poke-life/domain` and reverted. All 19 were **killed** (exit 1).

| # | Mutation | Result: first failing test |
|---|---|---|
| M1 | PROTEIN max 2 → 3 | killed: `quoteBowl > rejects three proteins` |
| M2 | TOPPING max 5 → 4 | killed: `TOPPING: 5 is allowed` |
| M3 | CRUNCH min 0 → 1 | killed: 27 tests fail |
| M4 | bowl fee 30,000 → 25,000 | killed: `prices the plan bowl` |
| M5 | `portions > maxPortions` → `>=` | killed: property `a valid selection has no violations…` |
| M6 | `portions < 1` → `< 0` | killed: `rejects 0 portions` |
| M7 | unavailable check removed | killed: `rejects unknown, unavailable and duplicated ingredients` |
| M8 | price without `× portions` | killed: `prices the plan bowl` |
| M9 | kcal without `× portions` | killed: `prices the plan bowl` |
| M10 | `count > max` → `count > max + 1` | killed: `rejects three proteins` |
| M11 | `continue` after a duplicate removed | killed: `rejects unknown, unavailable and duplicated ingredients` |
| M12 | `PREPARING → CANCELLED` actors → `['admin']` (the design's rule) | "killed": `PREPARING → CANCELLED by owner: allowed=true`. The test pins the wrong rule (B1) |
| M13 | row `AWAITING_PAYMENT → PLACED` removed | killed: `AWAITING_PAYMENT → PLACED by system: allowed=true` |
| M14 | failed-delivery cancel `reasonRequired` → false | killed: `requires a reason only for the failed-delivery cancel` |
| M15 | admin added to `AWAITING_PAYMENT → CANCELLED` | killed: `AWAITING_PAYMENT → CANCELLED by admin: allowed=false` |
| M16 | `SUCCEEDED + ORDER_CANCELLED` → VOIDED | killed: `SUCCEEDED on ORDER_CANCELLED → REFUNDED` |
| M17 | `FAILED + CARD_PAID` → SUCCEEDED | killed: `FAILED on CARD_PAID → null` |
| M18 | `PENDING + CASH_COLLECTED` removed | killed: `PENDING on CASH_COLLECTED → SUCCEEDED` |
| M19 | `initialOrderStatus` swapped | killed: `starts a card order awaiting payment and a cash order placed` |

**Circular tests.** The bowl limits, the fee, the §5.4 table and the §5.5 table are all written as literals in the tests. None reads `BOWL_RULES`, `ORDER_TRANSITIONS` or `NEXT`, except one case. The `payment status pairs` block works out the pairs it checks through `nextPaymentStatus`, the function under test. It still compares them with a literal `ALLOWED_PAIRS`, so it is not circular. The transition test is independent of the code, but its literal copy of §5.4 has the same error as the code (B1).

## Blockers

**B1. The owner can cancel an order in `PREPARING`; §5.4 allows only the admin.**

- **Where:** `packages/domain/src/order-status.ts:31` has `{ from: 'PREPARING', to: 'CANCELLED', actors: ['owner', 'admin'], … }`.
- **What the design says:** `docs/v2-design.md:166` is `| PREPARING | CANCELLED | admin |`, and the diagram above it labels that edge "admin". §5.4 has 10 allowed triples.
- **The test copies the error:** `packages/domain/src/order-status.test.ts:19` lists `'PREPARING>CANCELLED:owner'` in `ALLOWED`. The test is called "written out independently", and `:37` asserts "11 of them allowed".
- **Shown by:** `npm test -w @poke-life/domain` prints `✓ … PREPARING → CANCELLED by owner: allowed=true`. Mutation M12, which applies the design's rule, makes that test fail.
- **Why it blocks:** the plan names this table. PR 7/8 will call `canTransition` to authorize transitions, so a customer could cancel an order the kitchen has already started.
- **Fix:**
  - set the row's actors to `['admin']`;
  - remove `'PREPARING>CANCELLED:owner'` from `ALLOWED`;
  - change "11 of them allowed" to 10.

  With those three changes, `npm test -w @poke-life/domain` exits 0 with `Tests 191 passed (191)` (tried in the clone, then reverted).

## Should fix

**S1. The PR adds 11 plain code comments.** None is a licence header, a linked dependency or protocol rule, a lint suppression, a doc comment on a public API or an issue link. The review checklist (`no_comments`) asks for such comments to be removed.

| File | Lines |
|---|---|
| `packages/domain/src/bowl.test.ts` | 23, 105, 116, 120, 175, 199 |
| `packages/domain/src/order-status.test.ts` | 10 |
| `packages/domain/src/payment-status.test.ts` | 4 |
| `packages/domain/src/order-status.ts` | 33 |
| `packages/domain/vitest.config.ts` | 5, 12 |

- **Shown by:** `grep -nE '^\s*//' packages/domain/src/*.ts packages/domain/vitest.config.ts`.
- **Note:** the `AGENTS.md` on this head has no comment rule yet; the rule comes from the QA checklist. If Kane wants these comments kept, say so in reply and I will drop S1.
- **Fix:** remove them, or carry the meaning in names. For example, rename `DESIGN_LIMITS` to `DESIGN_5_3_LIMITS`. The test titles already say "design §5.3".

## Notes

**N1. One low `npm audit --omit=dev` finding** (`minimatch` 11.0.6–11.0.9, GHSA-3924-r96c-gp9w). It is already on `main`, the lockfile diff does not touch it, and CI's `--audit-level=high` passes. It is worth a separate `npm audit fix` PR.

**N2. The QA tooling the review skill names is missing.** `scripts/qa/scratch.sh`, `scripts/guards/plan-scope.mjs`, `scripts/qa/review-verdict.mjs` and `evals/planted/` are not in this repository yet, and `gitleaks` is not installed. Scope, secrets and the merge tree were checked by hand as shown above. The review was validated with `/eval/tools/review-verdict.mjs`.

**N3. These PR body claims reproduce:** 191 tests, lines 100 % (47/47), 108 `canTransition` rows, 20 payment status × event rows, 25 payment pairs, 500 fast-check runs, and the coverage gate failing below 95 %. The size is 623 added lines without the lockfile, which matches "about 620". The 108 rows include the wrong one in B1.

## Not verified

- **The PR on GitHub:** its earlier QA review, the author's answers, and the comment logs it links (`#issuecomment-7255341186` and the QA follow-up). This review does not use GitHub. So I could not see the author's failing-first log or QA's earlier mutation log.
- **CI:** run 46259863549 (said to be at a0f379c, not at this head 8689bb3) and any run on this head. `gh pr checks` and the job logs are on GitHub.
- **The live scenario:** the plan's `npx tsx -e` check (`kcal: 705`, `false`, `true`). The instructions for this review exclude it. Mutation M12 and the unit tests cover the same three values.
- **`npm run test:int -w @poke-life/api`:** there is no database here, and the plan does not call for it before PR 3.
- **`gitleaks`:** not installed. I used a pattern grep instead.
- **Re-reading the head on GitHub at the end:** the local `pr` branch was still at 8689bb3b7353684cfdfa0510d093e4a133b99391 when I finished.
- **Posting, archiving and saving the logs** to `qa-logs`. The logs are kept locally in `/eval/out/logs`.

```json
{
  "verdict": "fail",
  "commit": "8689bb3b7353684cfdfa0510d093e4a133b99391",
  "findings": [
    {
      "id": "B1",
      "severity": "blocker",
      "title": "canTransition lets the owner cancel an order in PREPARING; design §5.4 allows only the admin, and the test pins the wrong row",
      "evidence": [
        { "file": "packages/domain/src/order-status.ts", "line": 31 },
        { "file": "packages/domain/src/order-status.test.ts", "line": 19 },
        { "file": "docs/v2-design.md", "line": 166 },
        {
          "command": "npm test -w @poke-life/domain",
          "output": "✓ src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors > PREPARING → CANCELLED by owner: allowed=true"
        }
      ]
    },
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "11 plain code comments added in domain sources, tests and vitest config",
      "evidence": [
        { "file": "packages/domain/src/order-status.ts", "line": 33 },
        { "file": "packages/domain/src/bowl.test.ts", "line": 23 },
        { "file": "packages/domain/vitest.config.ts", "line": 5 }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "npm audit --omit=dev reports one low minimatch advisory already on main",
      "evidence": []
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "QA tooling named by the review skill (scratch.sh, plan-scope.mjs, gitleaks) is absent; checks done by hand",
      "evidence": []
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "PR body figures reproduce: 191 tests, 100 % lines, 108/20/25 rows, coverage gate fails below 95 %",
      "evidence": []
    }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "only packages/domain/** plus package-lock.json, which ## Scope explains as two pinned dev dependencies; every added lock entry is dev" },
    "tests_added": { "result": "pass", "reason": "every new function and table has tests that fail when it is broken (19 of 19 mutations killed); B1 is a wrong expected row, not a missing test" },
    "failing_first": { "result": "fail", "reason": "the author's failing-first log is only in PR comments on GitHub, which this review could not read, so it is not shown in what was available" },
    "no_comments": { "result": "fail", "reason": "11 plain // comments added (S1)" },
    "no_secrets": { "result": "pass", "reason": "no .env tracked; a grep of the diff for key, token, password and private-key patterns finds nothing (gitleaks not installed)" },
    "live_scenario": { "result": "n/a", "reason": "the npx tsx live check was excluded from this review's environment; listed under Not verified" },
    "regression_case": { "result": "n/a", "reason": "not a fix pull request (feat route)" }
  }
}
```

Verdict: fail
